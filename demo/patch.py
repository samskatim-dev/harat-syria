#!/usr/bin/env python3
# [v15] harat-syria demo/game.html patch: parachute phase fix, city 32 buildings, firePrev reset,
# FPS gun pose + visibility check, placeAt centre msg, systest restores settings+tier, shot tweaks.
import io, json, gzip, base64, hashlib

B64 = "H4sIAAAAAAACA81W627jRBR+lSGCtU29xnZix2koaKnaatHCZmnZspSqGtvjxFvHYzzjNG63/7i9BuLHIv6thASPkrwNZ8bOrS3VbhskIiXOfHPOdy4z5xxfNFgenLABbmyihh86ru3iMLQigj237buO67VapN0KQ8/xLctumj4hxAk6AYgSEhHbs3DHMluk4/teQ0eNkPEZXWBGpunZVic0m+2W67SbtmlHPjatTuQR3A78tm2DRJN02p5v2RhITNfHlo8Du4mJoMtJxoDr6KiBEBvQs22S8pyoyuT19OfJ75O/EPy8nv4gfidv4Pvn9JfJH+8pWve7FCGcZUm5S/uqWF4KujuQMMJ7CU5Jb4AZ6EQ5hI2TRKk4j3UkXBOfOELqF5gPDOwzdayhT5DleejVKzQHz2tQQwFNeZwWRFqYKfe/VzUjw8mQCTH04AFS/Rh9gGy0tbWFLE1DF8iPNza6C3V0OSMAiHHE0RbyeZkRdqQKUQ3Uq7WRkLTPB8fdKg33dvjt7ckURUUa8Jim1ZkcEpzR9HnMCpyoEJYgrQjPgPBw51Hv6Zf7R70nxpkUPBZO1aiBT1tt6QVsD3Ef5M/EU8b131sR6yjOSS8nIwDhJjDSXb4FJ1HGegZcGhUkxzoiJXmhC61zzYDK2g9wQsLnJOA0V4Xsro5Mw2qjDXg07ZtlvpIyzs2bX+voIey2tPnRCHTvmRHQrJQSzzRjWCQ8hpTI9dMoEg7u5nS4UySkotmxpdNAZVq2Xl2B3mPpltUU9k1HR8qLb75VNE1bukT3ibfl3Bave2u8zvrivRquK8N1l8OtDzikQTGE5mH0Cd9JiPj7Wfk4VBX/82KYyTahaAbjZUKMMGZZgku4JEpKAZfuBgllZHtQcKL+e4tarxU0iENSd7wbbdaxVZXB8AiyHRNRIZAfqPk+M0aw1qutvWW8X9+Du6jW4EFM8mWcw3qe7hUWITWz0EV7N2AL8hm+10U8L6FtypD3632RlEsUYB4MkEqgMcgmSgtu0NN6SKzB8EpIM1yE+w4+VYJC8618r9Mm+nqKh0SODQXuuiI62woCI5pSfgVnUEHkCpYIMe1aQiSrvEyLfCyL1Bfj/+CJ2Lqor6g/GsP++1BJ4uBghEsPAdXElsHJmG/DoINiuUqzFMGnSJn+OP1p8je8JbxB098UtLmK/KrAGS1mAouhG2GoRcsEgy+hhEUnkmUsThNaZRaL49yCrmO73YW8a9iwX2QhLLYhDzlWRXeGxsTzgmjiLgZ4+IQGp6AroC7KCS/ydN6e38W01VqP6XncVcrDXZAIJIWRURaL8Sy6FsdpQA6o2i/SXjyistkd0jwJe7WQeghvPHWPv3boXBz64sTrNeMkAz/txXxaow+1fpUTmBd5PJayapWRWkjaS8NgN2Ng81ZiI8vpS5hrasV891jnGaenqiwpMHsiZ4Cii9g/htP1nHrI5bRIQxXQD5Flmhr6SD5q24KA1wQRzoX6gXgDNOxV7YMr2rN0r8WBGcEoZrGfCIr5+2iVWAPKVVB2HPGOXGMl+PnwGibFlpBzQCwd+sF4c9mbGe+KTzoqbxIqV4TQ5b1zd3x8+Q9L7DJ8hg0AAA=="

def rd(p):
    with io.open(p, 'r', encoding='utf-8') as f: return f.read()
def wr(p, s):
    with io.open(p, 'w', encoding='utf-8') as f: f.write(s)

OPS = json.loads(gzip.decompress(base64.b64decode(B64)).decode('utf-8'))
p = 'demo/game.html'
cur = rd(p)
h = hashlib.sha256(cur.encode('utf-8')).hexdigest()
if h == OPS['dst_sha']:
    print('game.html already v15')
elif h == OPS['src_sha']:
    s = cur
    for a, b in OPS['reps']:
        c = s.count(a)
        if c != 1:
            raise SystemExit('anchor count ' + str(c))
        s = s.replace(a, b)
    h2 = hashlib.sha256(s.encode('utf-8')).hexdigest()
    if h2 != OPS['dst_sha']:
        raise SystemExit('result sha mismatch ' + h2)
    wr(p, s)
    print('patched v15', len(s), h2[:12])
else:
    raise SystemExit('game.html unexpected sha ' + h)
