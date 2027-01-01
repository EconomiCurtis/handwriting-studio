"""Put the app and all the style files in one folder into one HTML file.

  python3 03-app/build_app.py --styles my-handwriting/styles --out my-handwriting/handwriting-studio.html

Each *.style.json file becomes one choice in the Style menu of the app.
Double-click the HTML file to open it. Standard library only.
"""
import argparse
import json
import re
from pathlib import Path

SRC = Path(__file__).resolve().parent / 'src'


def read_styles(folder):
    """Return the styles in the order of the menu: handwriting first, then cursive, by name."""
    styles = {}
    for f in sorted(folder.glob('*.json')):
        try:
            s = json.loads(f.read_text(encoding='utf-8'))
        except ValueError:
            s = None
        if not isinstance(s, dict) or s.get('type') != 'handwriting-studio-style' or not s.get('name') or not s.get('glyphs'):
            raise SystemExit(f'ERROR   {f} is not a style file from build_model.py.')
        if s['name'] in styles:
            raise SystemExit(f'ERROR   Two style files have the name "{s["name"]}". Remove one of them from {folder}.')
        styles[s['name']] = s
    if not styles:
        raise SystemExit(f'ERROR   No style files in {folder}. Run build_model.py first.')
    return sorted(styles.values(), key=lambda s: (s.get('kind') == 'cursive', s['name'].lower()))


def main():
    ap = argparse.ArgumentParser(description='Put the app and the style files into one HTML file.')
    ap.add_argument('--styles', type=Path, required=True, help='folder with the style files from build_model.py')
    ap.add_argument('--out', type=Path, required=True, help='HTML file to write')
    a = ap.parse_args()
    if not a.styles.is_dir():
        raise SystemExit(f'ERROR   The folder {a.styles} does not exist. Run build_model.py first.')
    styles = read_styles(a.styles)
    data = json.dumps(styles, separators=(',', ':')).replace('</', '<\\/').replace('<!--', '<\\u0021--')

    def inline(m):
        js = f'window.HANDWRITING_STYLES={data};' if m[1] == 'styles.js' else (SRC / m[1]).read_text(encoding='utf-8')
        if re.search(r'</script|<!--', js, re.I):
            raise SystemExit(f'ERROR   {m[1]} contains text that cannot go inside an HTML script.')
        return f'<script>\n{js}\n</script>'
    html, n = re.subn(r'<script src="([^"]+)"></script>', inline, (SRC / 'index.html').read_text(encoding='utf-8'))
    if n != 3:
        raise SystemExit(f'ERROR   Expected 3 scripts in index.html, but found {n}.')
    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_text(html, encoding='utf-8')
    print('Styles in the app: ' + ', '.join(s['name'] for s in styles) + '.')
    print(f'RESULT: OK. Wrote {a.out} ({a.out.stat().st_size / 1e6:.1f} MB).')


if __name__ == '__main__':
    main()
