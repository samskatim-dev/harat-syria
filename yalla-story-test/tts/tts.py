# yalla-story test: Arabic voice lines with edge-tts (runs in GitHub Actions)
import asyncio, json, os
import edge_tts

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
VOICES = [("voice", "ar-SA-HamedNeural", "+15%")]

async def synth(text, voice, rate, path):
    for attempt in range(3):
        try:
            c = edge_tts.Communicate(text, voice, rate=rate)
            await c.save(path)
            if os.path.getsize(path) > 1000:
                return True
        except Exception as e:
            print("retry", voice, attempt, e)
            await asyncio.sleep(2)
    return False

async def main():
    os.makedirs(OUT, exist_ok=True)
    lines = json.load(open(os.path.join(HERE, "lines.json"), encoding="utf8"))
    meta = {}
    for name, voice, rate in VOICES:
        d = os.path.join(OUT, name)
        os.makedirs(d, exist_ok=True)
        for ln in lines:
            p = os.path.join(d, ln["id"] + ".mp3")
            ok = await synth(ln["text"], voice, rate, p)
            print(ln["id"], voice, "ok" if ok else "FAILED", os.path.getsize(p) if os.path.exists(p) else 0)
            meta.setdefault(name, {})[ln["id"]] = {"voice": voice, "rate": rate, "text": ln["text"], "ok": ok}
    json.dump(meta, open(os.path.join(OUT, "meta.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)

asyncio.run(main())
