import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import build_page as bp


def main():
    items = json.loads((bp.OUT / 'results.json').read_text(encoding='utf-8'))
    bp.load_all = lambda: items
    bp.build()


if __name__ == '__main__':
    main()
