"""Builds the Walk Guide submission video from the recorded preview frames, the Lens Studio log of the
same demo run (captions, sound and vibration events), the narration WAVs with their word timings and the
Lens's own sound files.

Run in a work folder that holds frames/ (capture.ps1) and tts/ (tts_edge.py):
    python compose.py <LensStudioLog-...txt> walk-guide-demo.mp4
It also writes walk-guide-demo.srt (the narration as subtitles, for the video upload).
Needs Pillow, numpy and ffmpeg. See README "Recording the video".

The video: an opening card, then the preview beside a side panel (demo caption, chapters, the code and a
vibration track that draws every pulse the Lens sent), narration subtitles at the bottom, and an end card.
The preview cannot vibrate, so each logged pulse is also played as a short synthetic buzz."""
import glob
import json
import os
import re
import subprocess
import sys
import textwrap
import wave

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.join(SCRIPT_DIR, "..", "..", "Learn AR with SPECS")
HERE = os.getcwd()
LOG = sys.argv[1]
OUT = sys.argv[2]
SRT = os.path.splitext(OUT)[0] + ".srt"
SFX_DIR = os.path.join(PROJECT, "Assets", "GeneratedSFX")
ICON = os.path.join(PROJECT, "devpost", "lens-icon.png")
W, H = 1920, 1080
FPS = 30
PREV_W = 741  # 720 x 1050 preview scaled to 1080 high
PANEL_W = W - PREV_W
END_CARD = 5.5
SR = 48000
FONT = r"C:\Windows\Fonts\segoeui.ttf"
FONT_B = r"C:\Windows\Fonts\segoeuib.ttf"
FONT_SB = r"C:\Windows\Fonts\seguisb.ttf"
BG = (16, 20, 29)
YELLOW = (250, 204, 26)
# Pulse kinds as WalkGuidePlan sends them: select = on course, tick = route, low/medium/high = obstacle.
PULSE_STYLE = {
    "select": ((150, 210, 255), 0.35),
    "tick": ((150, 210, 255), 0.55),
    "low": ((150, 210, 255), 0.5),
    "medium": ((255, 215, 60), 0.75),
    "high": ((255, 140, 40), 1.0),
    "success": ((100, 240, 140), 0.8),
    "error": ((255, 90, 90), 0.8),
}
SIDE_BY_COUNT = {1: "ahead", 2: "left", 3: "right"}
STRENGTH = {"low": "weak", "medium": "medium", "high": "strong"}
GROUP_GAP = 0.45  # pulses closer than this belong to one pattern (Lens spacing is 0.18 s)
TRACK_SECONDS = 3.0


def t_of(hms):
    h, m, s = hms.split(":")
    return int(h) * 3600 + int(m) * 60 + float(s)


def font(path, size, _cache={}):
    key = (path, size)
    if key not in _cache:
        _cache[key] = ImageFont.truetype(path, size)
    return _cache[key]


# ---- log: captions, sounds and pulses of the last demo run ----
lines = open(LOG, encoding="utf-8", errors="ignore").read().splitlines()
start = max(i for i, l in enumerate(lines) if "Running scenario: walk-guide-demo" in l)
captions, sounds, pulses, elapsed = [], [], [], None
for l in lines[start:]:
    m = re.match(r"^. (\d\d:\d\d:\d\d\.\d+) .*?\[Demo\] (.*)$", l)
    if m and "[Demo][check failed]" not in l:
        text = m.group(2)
        if text.startswith("elapsed "):
            elapsed = text
            elapsed_at = t_of(m.group(1))
        else:
            captions.append((t_of(m.group(1)), text))
    m = re.match(r"^. (\d\d:\d\d:\d\d\.\d+) .*?\[WalkGuideAudio\] (\S+)", l)
    if m:
        sounds.append((t_of(m.group(1)), m.group(2)))
    m = re.match(r"^. (\d\d:\d\d:\d\d\.\d+) .*?\[WalkGuidePulse\] (\S+)", l)
    if m:
        pulses.append((t_of(m.group(1)), m.group(2)))
assert elapsed and "failed checks 0" in elapsed, elapsed
assert pulses, "no [WalkGuidePulse] lines: record with muteAudio = 1"
print(elapsed, len(captions), "captions", len(sounds), "sounds", len(pulses), "pulses")

T0 = captions[0][0] - 0.4
T_END = elapsed_at  # the demo clears its caption just before logging the elapsed time
DEMO_LEN = T_END - T0

# ---- narration timing (decides the opening length) ----
items = json.load(open(os.path.join(SCRIPT_DIR, "narration.json"), encoding="utf-8"))
narr = []
for k, (anchor, text) in enumerate(items):
    w = wave.open(os.path.join(HERE, "tts", "n%02d.wav" % k))
    length = w.getnframes() / w.getframerate()
    words = json.load(open(os.path.join(HERE, "tts", "n%02d.json" % k), encoding="utf-8"))
    narr.append((anchor, text, length, words))
assert narr[0][0] == "@opening"
OPEN_LEAD = 0.5
OPEN = round(OPEN_LEAD + narr[0][2] + 0.7, 2)
TOTAL = OPEN + DEMO_LEN + END_CARD


def video_time(log_t):
    return OPEN + log_t - T0


schedule = [(0, OPEN_LEAD)]
prev_end = OPEN_LEAD + narr[0][2]
report = []
for k in range(1, len(narr)):
    anchor = narr[k][0]
    at = [t for t, c in captions if c.startswith(anchor)]
    assert at, anchor
    st = max(video_time(at[0]) + 0.25, prev_end + 0.35)
    schedule.append((k, st))
    prev_end = st + narr[k][2]
    report.append("%-28s start %6.1f end %6.1f (anchor %6.1f)" % (anchor, st, prev_end, video_time(at[0])))
print("\n".join(report))
assert prev_end <= TOTAL - 0.3, (prev_end, TOTAL)
print("opening %.1f s, demo %.1f s, total %.1f s" % (OPEN, DEMO_LEN, TOTAL))
assert TOTAL <= 180.0, TOTAL


# ---- subtitles from the word timings ----
def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


def cues_of(text, words, offset):
    tokens = text.split()
    times = []
    j = 0
    last = (0.0, 0.0)
    for tok in tokens:
        n = norm(tok)
        if n and j < len(words) and (n.startswith(norm(words[j][2])) or norm(words[j][2]).startswith(n)):
            s = words[j][0]
            # a token can span several spoken words (e.g. "MIT" read as letters)
            while j + 1 < len(words) and norm(words[j + 1][2]) and n.endswith(norm(words[j + 1][2])) and not n.startswith(norm(words[j + 1][2])):
                j += 1
            last = (s, words[j][1])
            j += 1
        times.append(last)
    cues, cur = [], []
    for i, tok in enumerate(tokens):
        cur.append(i)
        txt = " ".join(tokens[c] for c in cur)
        nxt = len(txt) + 1 + len(tokens[i + 1]) if i + 1 < len(tokens) else 999
        end_sentence = tok[-1] in ".:?!" and len(txt) >= 18
        end_clause = tok[-1] == "," and len(txt) >= 34
        if i + 1 == len(tokens) or nxt > 60 or end_sentence or end_clause:
            cues.append([offset + times[cur[0]][0], offset + times[cur[-1]][1] + 0.3, txt])
            cur = []
    for a, b in zip(cues, cues[1:]):
        a[1] = min(a[1], b[0])
    return cues


cues = []
for k, st in schedule:
    cues.extend(cues_of(narr[k][1], narr[k][3], st))


def srt_time(t):
    ms = int(round(t * 1000))
    return "%02d:%02d:%02d,%03d" % (ms // 3600000, ms // 60000 % 60, ms // 1000 % 60, ms % 1000)


with open(SRT, "w", encoding="utf-8") as fh:
    for i, (a, b, txt) in enumerate(cues):
        fh.write("%d\n%s --> %s\n%s\n\n" % (i + 1, srt_time(a), srt_time(b), txt))
print(len(cues), "subtitle cues ->", SRT)

# ---- preview frames ----
frames = []
for f in sorted(glob.glob(os.path.join(HERE, "frames", "*.jpg"))):
    b = os.path.basename(f)[:-4]
    frames.append((t_of(b[0:2] + ":" + b[2:4] + ":" + b[4:6] + "." + b[7:10]), f))
frames = [fr for fr in frames if T0 - 0.2 <= fr[0] <= T_END + 0.2]
assert frames[0][0] <= T0 + 0.1 and frames[-1][0] >= T_END - 0.1, (frames[0][0] - T0, frames[-1][0] - T_END)
frame_times = np.array([t for t, _ in frames])
print("frames", len(frames), "avg fps %.1f" % (len(frames) / DEMO_LEN))

# ---- side panel per caption ----
CHAPTERS = ["Practice", "Check road, start", "Off course", "Alert mode", "Arm scan", "Phone", "Obstacles", "Arrival"]
X0 = 70
TRACK_Y = 780
TRACK_H = 125


def panel(caption, chapter):
    im = Image.new("RGB", (PANEL_W, H), BG)
    d = ImageDraw.Draw(im)
    for y in range(H):
        k = y / H
        d.line([(0, y), (PANEL_W, y)], fill=(int(16 + 8 * k), int(20 + 9 * k), int(29 + 12 * k)))
    d.text((X0, 46), "WALK GUIDE", font=font(FONT_B, 40), fill=YELLOW)
    d.text((X0, 98), "Navigation cues for low vision that you feel instead of read", font=font(FONT, 28), fill=(190, 200, 215))
    d.text((X0, 136), "Learn AR with SPECS  -  Lens Studio preview, recorded live", font=font(FONT, 23), fill=(120, 132, 150))
    y = 205
    for line in textwrap.wrap(re.sub(r"(\d) s\b", "\\1\u00a0s", caption), 36)[:3]:
        d.text((X0, y), line, font=font(FONT_SB, 46), fill=(255, 255, 255))
        y += 58
    y = 420
    for i, name in enumerate(CHAPTERS):
        cur = chapter == i + 1
        col = YELLOW if cur else ((150, 160, 175) if chapter > i + 1 else (90, 100, 115))
        cx, cy = X0 + 18, y + 18
        d.ellipse([cx - 16, cy - 16, cx + 16, cy + 16], outline=col, width=3, fill=YELLOW if cur else None)
        d.text((cx, cy), str(i + 1), font=font(FONT_B, 20), fill=BG if cur else col, anchor="mm")
        d.text((X0 + 50, y + 2), name, font=font(FONT_B if cur else FONT, 27), fill=col)
        y += 42
    bx, by = 560, 420
    d.rounded_rectangle([bx, by, PANEL_W - 60, by + 320], radius=18, fill=(28, 34, 48), outline=(52, 62, 82), width=2)
    d.text((bx + 28, by + 20), "The code", font=font(FONT_B, 30), fill=(255, 255, 255))
    yy = by + 68
    for a, b in [("1 pulse", "ahead"), ("2 pulses", "left"), ("3 pulses", "right")]:
        d.text((bx + 28, yy), a, font=font(FONT_SB, 26), fill=(140, 220, 255))
        d.text((bx + 170, yy), b, font=font(FONT, 26), fill=(220, 226, 235))
        yy += 38
    d.text((bx + 28, yy + 6), "Strength and speed = distance", font=font(FONT, 24), fill=(220, 226, 235))
    yy += 50
    x = bx
    for colr, label in [((150, 210, 255), "weak"), ((255, 215, 60), "medium"), ((255, 140, 40), "strong"), ((100, 240, 140), "arrived")]:
        d.ellipse([x + 30, yy + 6, x + 50, yy + 26], fill=colr)
        d.text((x + 60, yy), label, font=font(FONT, 22), fill=(200, 208, 220))
        x += 135
    foot = ("Demo only, not a walking aid. Hand and phone input simulated by LEAF. Lens sounds mixed in "
            "at the logged moments; pulses drawn and buzzed for the video.")
    y = 920
    for line in textwrap.wrap(foot, 100)[:2]:
        d.text((X0, y), line, font=font(FONT, 20), fill=(115, 126, 144))
        y += 26
    return im


def chapter_segments():
    out, chapter = [], 0
    for i, (t, text) in enumerate(captions):
        m = re.match(r"^(\d)\. ", text)
        if m:
            chapter = int(m.group(1))
        if text == "":
            continue
        out.append((video_time(max(t, T0)), text, chapter))
    return out


segments = chapter_segments()
panel_cache = {}


def panel_at(v):
    i = max(k for k, s in enumerate(segments) if s[0] <= v) if v >= segments[0][0] else 0
    if i not in panel_cache:
        panel_cache.clear()
        panel_cache[i] = panel(segments[i][1], segments[i][2])
    return panel_cache[i]


# ---- vibration track ----
pulse_v = [(video_time(t), kind) for t, kind in pulses if T0 <= t <= T_END]
groups = []  # (start, end, kind, count)
for v, kind in pulse_v:
    if groups and v - groups[-1][1] <= GROUP_GAP and groups[-1][2] == kind:
        g = groups[-1]
        groups[-1] = (g[0], v, kind, g[3] + 1)
    else:
        groups.append((v, v, kind, 1))


def describe(kind, count):
    if kind == "select":
        return "1 soft pulse  -  on course"
    if kind == "success":
        return "success pulse"
    if kind == "error":
        return "error pulse"
    text = "%d pulse%s" % (count, "" if count == 1 else "s")
    if count in SIDE_BY_COUNT:
        text += "  -  " + SIDE_BY_COUNT[count]
    if kind in STRENGTH:
        text += ", " + STRENGTH[kind]
    return text


def track(v):
    tw = PANEL_W - X0 - 60
    im = Image.new("RGB", (tw, TRACK_H), (24, 30, 43))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, tw - 1, TRACK_H - 1], radius=16, outline=(52, 62, 82), width=2)
    d.text((22, 14), "PHONE VIBRATION", font=font(FONT_B, 22), fill=(150, 160, 175))
    current = [g for g in groups if g[0] <= v + 1e-6 and v - g[1] < 2.5]
    if current:
        g = current[-1]
        count = sum(1 for pv, k in pulse_v if g[0] <= pv <= min(v, g[1]) + 1e-6)
        d.text((22, 44), describe(g[2], count), font=font(FONT_SB, 34), fill=PULSE_STYLE.get(g[2], ((220, 220, 220), 0.5))[0])
    # the last TRACK_SECONDS of pulses, newest on the right
    lx, rx, base = 520, tw - 24, TRACK_H - 22
    d.line([(lx, base), (rx, base)], fill=(60, 70, 90), width=2)
    for pv, kind in pulse_v:
        age = v - pv
        if age < 0 or age > TRACK_SECONDS:
            continue
        col, strength = PULSE_STYLE.get(kind, ((220, 220, 220), 0.5))
        x = rx - age / TRACK_SECONDS * (rx - lx)
        hgt = 18 + 70 * strength
        fade = 1.0 if age < 0.15 else max(0.35, 1 - age / TRACK_SECONDS)
        c = tuple(int(ch * fade + 24 * (1 - fade)) for ch in col)
        wdt = 16 if age < 0.15 else 11
        d.rounded_rectangle([x - wdt / 2, base - hgt, x + wdt / 2, base], radius=5, fill=c)
    return im


# ---- subtitles ----
sub_cache = {}


def subtitle(txt):
    if txt not in sub_cache:
        f = font(FONT_SB, 38)
        box = ImageDraw.Draw(Image.new("RGB", (1, 1))).textbbox((0, 0), txt, font=f)
        tw, th = box[2] - box[0], 46
        im = Image.new("RGBA", (tw + 48, th + 22), (0, 0, 0, 190))
        ImageDraw.Draw(im).text((24, 11 - box[1] + 4), txt, font=f, fill=(255, 255, 255, 255))
        sub_cache[txt] = im
    return sub_cache[txt]


def cue_at(v):
    for a, b, txt in cues:
        if a <= v < b:
            return txt
    return None


# ---- opening and end cards ----
def opening_card():
    i = int(np.argmin(np.abs(frame_times - (T0 + DEMO_LEN * 0.55))))
    src = Image.open(frames[i][1]).convert("RGB")
    s = W / src.width
    bgim = src.resize((W, int(src.height * s)), Image.LANCZOS)
    top = (bgim.height - H) // 2
    bgim = bgim.crop((0, top, W, top + H)).filter(ImageFilter.GaussianBlur(18))
    bgim = Image.blend(bgim, Image.new("RGB", (W, H), BG), 0.72)
    d = ImageDraw.Draw(bgim)
    icon = Image.open(ICON).convert("RGB").resize((150, 150))
    bgim.paste(icon, (140, 170))
    d.text((140, 380), "With low vision,", font=font(FONT_B, 78), fill=(255, 255, 255))
    d.text((140, 475), "reading the street is the hard part.", font=font(FONT_B, 78), fill=(255, 255, 255))
    d.text((140, 610), "Walk Guide turns directions into pulses you feel, not text you read.", font=font(FONT, 40), fill=YELLOW)
    d.text((140, 680), "A Spectacles Lens demo for Learn AR with SPECS  -  not a real walking aid", font=font(FONT, 28), fill=(160, 170, 185))
    return bgim


def end_card():
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    im.paste(Image.open(ICON).convert("RGB").resize((300, 300)), (W // 2 - 150, 150))
    d.text((W // 2, 520), "Walk Guide", font=font(FONT_B, 72), fill=(255, 255, 255), anchor="mm")
    d.text((W // 2, 595), "Direction by pulse count. Distance by strength and speed. Quiet means fine.", font=font(FONT, 34), fill=(200, 208, 220), anchor="mm")
    d.text((W // 2, 670), "github.com/lightgo-la/Learn-AR-Beyond-Sight-with-SPECS  -  MIT", font=font(FONT, 30), fill=(140, 220, 255), anchor="mm")
    d.text((W // 2, 740), "Demo only. Not a real walking aid.", font=font(FONT, 28), fill=(150, 160, 175), anchor="mm")
    return im


# ---- audio ----
mix = np.zeros(int(TOTAL * SR) + SR, dtype=np.float64)


def load(path):
    w = wave.open(path)
    n, sr, ch = w.getnframes(), w.getframerate(), w.getnchannels()
    a = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float64) / 32768.0
    if ch > 1:
        a = a.reshape(-1, ch).mean(axis=1)
    if sr != SR:
        x = np.arange(int(len(a) * SR / sr)) * sr / SR
        a = np.interp(x, np.arange(len(a)), a)
    return a


def add(a, at, gain):
    i = int(at * SR)
    if i < 0:
        a = a[-i:]
        i = 0
    j = min(len(mix), i + len(a))
    mix[i:j] += a[: j - i] * gain


def buzz(kind):
    """A phone-motor-like buzz: a rough low tone with a short attack and release."""
    dur = {"select": 0.07, "tick": 0.09, "low": 0.12, "medium": 0.12, "high": 0.13, "success": 0.3, "error": 0.26}.get(kind, 0.1)
    strength = PULSE_STYLE.get(kind, (None, 0.5))[1]
    t = np.arange(int(dur * SR)) / SR
    f0 = 165 + 25 * strength
    if kind == "success":
        f0 = 150 + 120 * t / dur
    phase = 2 * np.pi * np.cumsum(np.broadcast_to(f0, t.shape)) / SR
    tone = np.sin(phase) + 0.45 * np.sin(2 * phase) + 0.25 * np.sin(3 * phase) + 0.12 * np.sin(5 * phase)
    if kind == "error":
        tone *= 0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 22 * t))
    env = np.minimum(1, np.minimum(t / 0.006, (dur - t) / 0.02))
    return tone * env * (0.35 + 0.65 * strength) / 1.8


for t, name in sounds:
    if T0 <= t <= T_END:
        add(load(os.path.join(SFX_DIR, name + ".wav")), video_time(t), 0.35)
for v, kind in pulse_v:
    add(buzz(kind), v, 0.32)
for k, st in schedule:
    add(load(os.path.join(HERE, "tts", "n%02d.wav" % k)), st, 0.95)
peak = np.abs(mix).max()
if peak > 0.98:
    mix *= 0.98 / peak
pcm = (mix[: int(TOTAL * SR)] * 32767).astype(np.int16)
with wave.open(os.path.join(HERE, "audio.wav"), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(np.repeat(pcm[:, None], 2, axis=1).tobytes())

# ---- video: every frame drawn here, piped to ffmpeg ----
proc = subprocess.Popen([
    "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
    "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "%dx%d" % (W, H), "-r", str(FPS), "-i", "-",
    "-i", os.path.join(HERE, "audio.wav"),
    "-map", "0:v", "-map", "1:a",
    "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", OUT,
], stdin=subprocess.PIPE)

opening = opening_card()
ending = end_card()
black = Image.new("RGB", (W, H), (0, 0, 0))
n_frames = int(round(TOTAL * FPS))
last_idx, last_prev = -1, None
for n in range(n_frames):
    v = n / FPS
    if v < OPEN:
        frame = opening.copy()
        if v < 0.5:
            frame = Image.blend(black, frame, v / 0.5)
    elif v < OPEN + DEMO_LEN:
        log_t = T0 + v - OPEN
        idx = max(0, int(np.searchsorted(frame_times, log_t, side="right")) - 1)
        if idx != last_idx:
            last_prev = Image.open(frames[idx][1]).convert("RGB").resize((PREV_W, H), Image.LANCZOS)
            last_idx = idx
        frame = Image.new("RGB", (W, H))
        frame.paste(last_prev, (0, 0))
        frame.paste(panel_at(v), (PREV_W, 0))
        frame.paste(track(v), (PREV_W + X0, TRACK_Y))
        if v < OPEN + 0.4:
            frame = Image.blend(opening, frame, (v - OPEN) / 0.4)
    else:
        frame = ending.copy()
    txt = cue_at(v)
    if txt:
        s = subtitle(txt)
        frame.paste(s, ((W - s.width) // 2, H - s.height - 24), s)
    proc.stdin.write(frame.tobytes())
    if n % (FPS * 20) == 0:
        print("frame %d / %d" % (n, n_frames), flush=True)
proc.stdin.close()
assert proc.wait() == 0
dur = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", OUT], capture_output=True, text=True).stdout.strip()
print("video", OUT, "duration", dur)
