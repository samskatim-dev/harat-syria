# yalla-short: 18 Arabic lines, Gulf male voice (edge-tts ar-SA-HamedNeural)
import asyncio, json, os
import edge_tts

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
VOICE = "ar-SA-HamedNeural"
RATE = "+35%"
PITCH = "+0Hz"

async def synth(text, path):
    for attempt in range(4):
        try:
            c = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH)
            await c.save(path)
            if os.path.getsize(path) > 1000:
                return True
        except Exception as e:
            print("retry", attempt, e)
            await asyncio.sleep(3)
    return False

async def main():
    os.makedirs(OUT, exist_ok=True)
    lines = json.load(open(os.path.join(HERE, "lines.json"), encoding="utf8"))
    meta = {"voice": VOICE, "rate": RATE, "pitch": PITCH, "lines": {}}
    for ln in lines:
        p = os.path.join(OUT, ln["id"] + ".mp3")
        ok = await synth(ln["text"], p)
        print(ln["id"], "ok" if ok else "FAILED", os.path.getsize(p) if os.path.exists(p) else 0, flush=True)
        meta["lines"][ln["id"]] = {"text": ln["text"], "ok": ok, "bytes": os.path.getsize(p) if os.path.exists(p) else 0}
    json.dump(meta, open(os.path.join(OUT, "meta.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)

asyncio.run(main())
