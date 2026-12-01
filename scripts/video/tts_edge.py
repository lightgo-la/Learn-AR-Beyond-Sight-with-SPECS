"""Writes tts/nNN.wav in the current folder, one per narration line, with a Microsoft neural voice
(edge-tts, online), and tts/nNN.json with the time of each spoken word for the subtitles.
Default voice: en-US-AndrewNeural, a warm male voice, slightly slowed.

Usage: python tts_edge.py [voice] [rate]     e.g. python tts_edge.py en-US-BrianNeural -5%
Needs edge-tts 7, numpy and ffmpeg. The narration text is sent to Microsoft's speech service."""
import asyncio
import json
import os
import subprocess
import sys
import wave

import edge_tts
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
VOICE = sys.argv[1] if len(sys.argv) > 1 else "en-US-AndrewNeural"
RATE = sys.argv[2] if len(sys.argv) > 2 else "-4%"
SR = 48000
LEAD_THRESHOLD = 10 ** (-50 / 20)  # -50 dBFS: where the speech starts


async def speak(text, mp3):
    words = []
    with open(mp3, "wb") as fh:
        async for chunk in edge_tts.Communicate(text, VOICE, rate=RATE, boundary="WordBoundary").stream():
            if chunk["type"] == "audio":
                fh.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                # offsets are in 100 ns units from the start of the audio
                words.append([chunk["offset"] / 1e7, (chunk["offset"] + chunk["duration"]) / 1e7, chunk["text"]])
    return words


async def main():
    items = json.load(open(os.path.join(HERE, "narration.json"), encoding="utf-8"))
    os.makedirs("tts", exist_ok=True)
    for i, (_, text) in enumerate(items):
        mp3 = os.path.join("tts", "n%02d.mp3" % i)
        raw = os.path.join("tts", "n%02d.raw.wav" % i)
        wav = os.path.join("tts", "n%02d.wav" % i)
        words = await speak(text, mp3)
        assert words, "no word timings for line %d" % i
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", mp3, "-ar", str(SR), "-ac", "1", "-sample_fmt", "s16", raw], check=True)
        with wave.open(raw) as w:
            a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
        # Trim the leading silence the service adds and shift the word times by the same amount.
        lead = int(np.argmax(np.abs(a) / 32768.0 > LEAD_THRESHOLD))
        lead = max(0, lead - int(0.02 * SR))
        with wave.open(wav, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(a[lead:].tobytes())
        shift = lead / SR
        json.dump([[max(0.0, s - shift), max(0.0, e - shift), t] for s, e, t in words],
                  open(os.path.join("tts", "n%02d.json" % i), "w", encoding="utf-8"))
        os.remove(mp3)
        os.remove(raw)
    print("wrote", len(items), "lines with", VOICE, RATE)


asyncio.run(main())
