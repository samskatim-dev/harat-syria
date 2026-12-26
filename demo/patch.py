#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""[v17] حارات سوريا — بيئات حقيقية + طرق سورية + مباني متنوعة + لافتات + محطات بنزين + اختبار systest جديد + ١٨ لقطة.
يقرأ demo/v17_a.txt + v17_b.txt + v17_c.txt (مضغوطة) يتحقق من sha ثم يطبّق على demo/game.html و demo/tools/game_test.mjs."""
import base64, gzip, hashlib, io, json, lzma, os

OLD_SHA = "7690983f2c3245315c7b2e5c8e3717b441dcef6a40325f1fcbcf093cfa062a4c"
NEW_SHA = "bb528f0936b4dcb54df31f07296146bea57674e91bec26dea3e62f72ae72d6c3"
SHA_A = "2884038266642f4d7837b931e79806ba4675ba55dad4bfdc9659bdd6184f11bf"
SHA_B = "619cd853aa36f015e96d370f72638895aba0b9eff670e090d567989e5132d739"
SHA_C = "8f67f25b6f9d44f7f21eeda217d29ad7c446961e551224f2051d11428c05c68c"
START = "const SYRIA_CITIES = ["
END = "// ============================================================\n//  rig الجندي"


def rd(p):
    with io.open(p, "r", encoding="utf-8") as f:
        return f.read()


def wr(p, s):
    with io.open(p, "w", encoding="utf-8") as f:
        f.write(s)


def sha(s):
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def main():
    fs = ["demo/v17_a.txt", "demo/v17_b.txt", "demo/v17_c.txt"]
    if not all(os.path.exists(f) for f in fs):
        print("v17 parts missing — assuming already applied")
        return
    a = rd(fs[0]).strip(); b = rd(fs[1]).strip(); c = rd(fs[2]).strip()
    if sha(a) != SHA_A or sha(b) != SHA_B or sha(c) != SHA_C:
        raise SystemExit("v17 part sha mismatch a=%s b=%s c=%s" % (sha(a) == SHA_A, sha(b) == SHA_B, sha(c) == SHA_C))
    block = lzma.decompress(base64.b64decode(a + b)).decode("utf-8")
    cparts = c.split("\n")
    reps = json.loads(gzip.decompress(base64.b64decode(cparts[0])).decode("utf-8"))
    test_js = lzma.decompress(base64.b64decode(cparts[1])).decode("utf-8")

    p = "demo/game.html"
    cur = rd(p)
    h = sha(cur)
    if h != OLD_SHA:
        raise SystemExit("game.html unexpected sha " + h)
    ia = cur.index(START)
    ib = cur.index(END, ia)
    s = cur[:ia] + block + cur[ib:]
    for x, y in reps:
        cnt = s.count(x)
        if cnt != 1:
            raise SystemExit("rep anchor count %d :: %r" % (cnt, x[:100]))
        s = s.replace(x, y)
    h2 = sha(s)
    if h2 != NEW_SHA:
        raise SystemExit("game.html result sha mismatch " + h2)
    wr(p, s)
    wr("demo/tools/game_test.mjs", test_js)
    for f in fs:
        os.remove(f)
    print("v17 patched", len(s), h2[:12], "test", len(test_js))


if __name__ == "__main__":
    main()
