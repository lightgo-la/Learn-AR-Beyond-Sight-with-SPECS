"""Writes tts/nNN.wav in the current folder, one per narration line, with a Microsoft neural voice
(edge-tts, online). Default voice: en-US-AndrewNeural, a warm male voice, slightly slowed.

Usage: python tts_edge.py [voice] [rate]     e.g. python tts_edge.py en-US-BrianNeural -5%
Needs edge-tts and ffmpeg. The narration text is sent to Microsoft's speech service."""
import asyncio
import json
import os
import subprocess
import sys

import edge_tts

HERE = os.path.dirname(os.path.abspath(__file__))
VOICE = sys.argv[1] if len(sys.argv) > 1 else "en-US-AndrewNeural"
RATE = sys.argv[2] if len(sys.argv) > 2 else "-4%"


async def main():
    items = json.load(open(os.path.join(HERE, "narration.json"), encoding="utf-8"))
    os.makedirs("tts", exist_ok=True)
    for i, (_, text) in enumerate(items):
        mp3 = os.path.join("tts", "n%02d.mp3" % i)
        wav = os.path.join("tts", "n%02d.wav" % i)
        await edge_tts.Communicate(text, VOICE, rate=RATE).save(mp3)
        # 48 kHz mono 16-bit like the rest of the mix; trim the leading silence the service adds.
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", mp3, "-af",
                        "silenceremove=start_periods=1:start_threshold=-50dB,aresample=48000",
                        "-ac", "1", "-sample_fmt", "s16", wav], check=True)
        os.remove(mp3)
    print("wrote", len(items), "lines with", VOICE, RATE)


asyncio.run(main())
