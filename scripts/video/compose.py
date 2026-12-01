"""Builds the Walk Guide submission video from the recorded preview frames, the Lens Studio log of the
same demo run (captions, sound events), the narration WAVs and the Lens's own sound files.

Run in a work folder that holds frames/ (capture.ps1) and tts/ (tts.ps1):
    python compose.py <LensStudioLog-...txt> walk-guide-demo.mp4
Needs Pillow, numpy and ffmpeg. See README "Recording the video"."""
import glob
import json
import os
import re
import subprocess
import sys
import textwrap
import wave

import numpy as np
from PIL import Image, ImageDraw, ImageFont

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.join(SCRIPT_DIR, "..", "..", "Learn AR with SPECS")
HERE = os.getcwd()
LOG = sys.argv[1]
OUT = sys.argv[2]
SFX_DIR = os.path.join(PROJECT, "Assets", "GeneratedSFX")
ICON = os.path.join(PROJECT, "devpost", "lens-icon.png")
W, H = 1920, 1080
PREV_W = 741  # 720 x 1050 preview scaled to 1080 high
PANEL_W = W - PREV_W
END_CARD = 5.5
SR = 48000
FONT = r"C:\Windows\Fonts\segoeui.ttf"
FONT_B = r"C:\Windows\Fonts\segoeuib.ttf"
FONT_SB = r"C:\Windows\Fonts\seguisb.ttf"


def t_of(hms):
    h, m, s = hms.split(":")
    return int(h) * 3600 + int(m) * 60 + float(s)


# ---- log: captions and sound events of the last demo run ----
lines = open(LOG, encoding="utf-8", errors="ignore").read().splitlines()
start = max(i for i, l in enumerate(lines) if "Running scenario: walk-guide-demo" in l)
captions, sounds, elapsed = [], [], None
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
assert elapsed and "failed checks 0" in elapsed, elapsed
print(elapsed, len(captions), "captions", len(sounds), "sounds")

T0 = captions[0][0] - 0.4
T_END = elapsed_at  # the demo clears its caption just before logging the elapsed time
DEMO_LEN = T_END - T0

# ---- preview frames ----
frames = []
for f in sorted(glob.glob(os.path.join(HERE, "frames", "*.jpg"))):
    b = os.path.basename(f)[:-4]
    frames.append((t_of(b[0:2] + ":" + b[2:4] + ":" + b[4:6] + "." + b[7:10]), f))
frames = [fr for fr in frames if T0 - 0.2 <= fr[0] <= T_END + 0.2]
assert frames[0][0] <= T0 + 0.1 and frames[-1][0] >= T_END - 0.1, (frames[0][0] - T0, frames[-1][0] - T_END)
with open(os.path.join(HERE, "preview_list.txt"), "w") as fh:
    for (t, f), (t2, _) in zip(frames, frames[1:]):
        fh.write("file '%s'\nduration %.4f\n" % (f.replace("\\", "/"), t2 - t))
    fh.write("file '%s'\nduration %.4f\n" % (frames[-1][1].replace("\\", "/"), 0.04))
    fh.write("file '%s'\n" % frames[-1][1].replace("\\", "/"))
print("frames", len(frames), "avg fps %.1f" % (len(frames) / DEMO_LEN))

# ---- side panel per caption ----
CHAPTERS = ["Practice", "Check road, start", "Off course", "Alert mode", "Arm scan", "Phone", "Obstacles", "Arrival"]


def font(path, size):
    return ImageFont.truetype(path, size)


def panel(caption, chapter):
    im = Image.new("RGB", (PANEL_W, H), (16, 20, 29))
    d = ImageDraw.Draw(im)
    for y in range(H):
        k = y / H
        d.line([(0, y), (PANEL_W, y)], fill=(int(16 + 8 * k), int(20 + 9 * k), int(29 + 12 * k)))
    x0 = 70
    d.text((x0, 58), "WALK GUIDE", font=font(FONT_B, 40), fill=(250, 204, 26))
    d.text((x0, 112), "Navigation cues for low vision that you feel instead of read", font=font(FONT, 28), fill=(190, 200, 215))
    d.text((x0, 152), "Learn AR with SPECS  -  Lens Studio preview, recorded live", font=font(FONT, 24), fill=(120, 132, 150))
    # caption
    y = 250
    for line in textwrap.wrap(re.sub(r"(\d) s\b", "\\1\u00a0s", caption), 34):
        d.text((x0, y), line, font=font(FONT_SB, 50), fill=(255, 255, 255))
        y += 64
    # chapter list
    y = 520
    for i, name in enumerate(CHAPTERS):
        cur = chapter == i + 1
        col = (250, 204, 26) if cur else ((150, 160, 175) if chapter > i + 1 else (90, 100, 115))
        cx, cy = x0 + 18, y + 18
        d.ellipse([cx - 16, cy - 16, cx + 16, cy + 16], outline=col, width=3, fill=(250, 204, 26) if cur else None)
        d.text((cx, cy), str(i + 1), font=font(FONT_B, 20), fill=(16, 20, 29) if cur else col, anchor="mm")
        d.text((x0 + 50, y + 2), name, font=font(FONT_B if cur else FONT, 27), fill=col)
        y += 44
    # the code
    bx, by = 560, 520
    d.rounded_rectangle([bx, by, PANEL_W - 60, by + 340], radius=18, fill=(28, 34, 48), outline=(52, 62, 82), width=2)
    d.text((bx + 28, by + 22), "The code", font=font(FONT_B, 30), fill=(255, 255, 255))
    rows = [("1 pulse", "ahead"), ("2 pulses", "left"), ("3 pulses", "right")]
    yy = by + 72
    for a, b in rows:
        d.text((bx + 28, yy), a, font=font(FONT_SB, 26), fill=(140, 220, 255))
        d.text((bx + 170, yy), b, font=font(FONT, 26), fill=(220, 226, 235))
        yy += 38
    d.text((bx + 28, yy + 8), "Strength and speed = distance", font=font(FONT, 24), fill=(220, 226, 235))
    yy += 54
    for colr, label in [((150, 210, 255), "weak"), ((255, 215, 60), "medium"), ((255, 140, 40), "strong"), ((100, 240, 140), "arrived")]:
        d.ellipse([bx + 30, yy + 6, bx + 50, yy + 26], fill=colr)
        d.text((bx + 60, yy), label, font=font(FONT, 22), fill=(200, 208, 220))
        bx += 135
    # footer
    foot = ("Demo only, not a walking aid. Hand and phone input are simulated by the LEAF demo scenario. "
            "Lens sounds are the Lens's own sound files, mixed in at the moments the Lens played them, "
            "because the preview audio could not be recorded. The pulse light echoes each vibration for the video.")
    y = 930
    for line in textwrap.wrap(foot, 92):
        d.text((x0, y), line, font=font(FONT, 21), fill=(115, 126, 144))
        y += 29
    return im


os.makedirs(os.path.join(HERE, "panels"), exist_ok=True)
chapter = 0
seg = []
for i, (t, text) in enumerate(captions):
    m = re.match(r"^(\d)\. ", text)
    if m:
        chapter = int(m.group(1))
    if text == "":
        continue
    end = captions[i + 1][0] if i + 1 < len(captions) else T_END
    p = os.path.join(HERE, "panels", "p%02d.png" % i)
    panel(text, chapter).save(p)
    seg.append((max(t, T0) - T0, end - T0, p))
# end card
end_img = Image.new("RGB", (W, H), (16, 20, 29))
d = ImageDraw.Draw(end_img)
icon = Image.open(ICON).convert("RGB").resize((300, 300))
end_img.paste(icon, (W // 2 - 150, 170))
d.text((W // 2, 540), "Walk Guide", font=font(FONT_B, 72), fill=(255, 255, 255), anchor="mm")
d.text((W // 2, 615), "Direction by pulse count. Distance by strength and speed. Quiet means fine.", font=font(FONT, 34), fill=(200, 208, 220), anchor="mm")
d.text((W // 2, 690), "github.com/lightgo-la/Learn-AR-Beyond-Sight-with-SPECS  -  MIT", font=font(FONT, 30), fill=(140, 220, 255), anchor="mm")
d.text((W // 2, 760), "Demo only. Not a real walking aid.", font=font(FONT, 28), fill=(150, 160, 175), anchor="mm")
end_img.save(os.path.join(HERE, "panels", "end.png"))
with open(os.path.join(HERE, "panel_list.txt"), "w") as fh:
    pos = 0.0
    for a, b, p in seg:
        fh.write("file '%s'\nduration %.4f\n" % (p.replace("\\", "/"), b - pos))
        pos = b
    fh.write("file '%s'\n" % seg[-1][2].replace("\\", "/"))

# ---- audio ----
TOTAL = DEMO_LEN + END_CARD
mix = np.zeros(int(TOTAL * SR) + SR, dtype=np.float64)


def load(path):
    w = wave.open(path)
    n, sr, ch, sw = w.getnframes(), w.getframerate(), w.getnchannels(), w.getsampwidth()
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


sfx_cache = {}
for t, name in sounds:
    if T0 <= t <= T_END:
        if name not in sfx_cache:
            sfx_cache[name] = load(os.path.join(SFX_DIR, name + ".wav"))
        add(sfx_cache[name], t - T0, 0.35)

items = json.load(open(os.path.join(SCRIPT_DIR, "narration.json"), encoding="utf-8"))
prev_end = 0.0
report = []
for k, (anchor, text) in enumerate(items):
    at = [t for t, c in captions if c.startswith(anchor)]
    assert at, anchor
    a = load(os.path.join(HERE, "tts", "n%02d.wav" % k))
    st = max(at[0] - T0 + 0.25, prev_end + 0.35)
    add(a, st, 0.95)
    prev_end = st + len(a) / SR
    report.append("%-28s start %6.1f end %6.1f (anchor %6.1f)" % (anchor, st, prev_end, at[0] - T0))
print("\n".join(report))
assert prev_end <= TOTAL - 0.3, (prev_end, TOTAL)
peak = np.abs(mix).max()
if peak > 0.98:
    mix *= 0.98 / peak
pcm = (mix[: int(TOTAL * SR)] * 32767).astype(np.int16)
stereo = np.repeat(pcm[:, None], 2, axis=1)
with wave.open(os.path.join(HERE, "audio.wav"), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(stereo.tobytes())

# ---- video ----
cmd = [
    "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
    "-f", "concat", "-safe", "0", "-i", os.path.join(HERE, "preview_list.txt"),
    "-f", "concat", "-safe", "0", "-i", os.path.join(HERE, "panel_list.txt"),
    "-loop", "1", "-t", str(END_CARD), "-i", os.path.join(HERE, "panels", "end.png"),
    "-i", os.path.join(HERE, "audio.wav"),
    "-filter_complex",
    "[0:v]scale=%d:%d:flags=lanczos,fps=30,setsar=1,trim=duration=%.3f,setpts=PTS-STARTPTS[pv];"
    "[1:v]fps=30,setsar=1,trim=duration=%.3f,setpts=PTS-STARTPTS[pn];"
    "[pv][pn]hstack=inputs=2[main];"
    "[2:v]fps=30,setsar=1,format=yuv420p[end];"
    "[main]format=yuv420p[m];[m][end]concat=n=2:v=1:a=0[v]" % (PREV_W, H, DEMO_LEN, DEMO_LEN),
    "-map", "[v]", "-map", "3:a",
    "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", OUT,
]
subprocess.run(cmd, check=True)
dur = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", OUT], capture_output=True, text=True).stdout.strip()
print("video", OUT, "duration", dur)
