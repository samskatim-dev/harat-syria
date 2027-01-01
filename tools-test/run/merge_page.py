import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import build_page as bp


def main():
    res_path = bp.OUT / 'results.json'
    items = json.loads(res_path.read_text(encoding='utf-8'))
    by_id = {r.get('id'): r for r in items}

    new = {}
    if bp.COLLECTED.exists():
        for d in sorted(bp.COLLECTED.iterdir()):
            if not d.is_dir():
                continue
            rj = d / 'result.json'
            if not rj.exists():
                continue
            try:
                r = json.loads(rj.read_text(encoding='utf-8'))
            except Exception:
                continue
            bp.copy_media(d, r)
            new[r.get('id', d.name)] = r

    if not new:
        print('no new results to merge')
        sys.exit(1)

    merged = dict(by_id)
    merged.update(new)
    ordered = [merged[t] for t in bp.ORDER if t in merged]
    ordered += [v for k, v in merged.items() if k not in bp.ORDER]
    bp.load_all = lambda: ordered
    bp.build()


if __name__ == '__main__':
    main()
