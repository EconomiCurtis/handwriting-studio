"""Put the app and one handwriting model into one HTML file.

  python3 03-app/build_app.py --model my-handwriting/model.js --out my-handwriting/handwriting-studio.html

Double-click the HTML file to open it. Standard library only.
"""
import argparse
import re
from pathlib import Path

SRC = Path(__file__).resolve().parent / 'src'


def main():
    ap = argparse.ArgumentParser(description='Put the app and one handwriting model into one HTML file.')
    ap.add_argument('--model', type=Path, required=True, help='model file from build_model.py')
    ap.add_argument('--out', type=Path, required=True, help='HTML file to write')
    a = ap.parse_args()
    if not a.model.is_file():
        raise SystemExit(f'ERROR   The model file {a.model} does not exist. Build the model first.')
    if not a.model.read_text(encoding='utf-8').startswith('window.HANDWRITING_MODEL='):
        raise SystemExit(f'ERROR   {a.model} is not a model from build_model.py.')
    if '"styles":' not in a.model.read_text(encoding='utf-8')[:1000]:
        raise SystemExit(f'ERROR   {a.model} has an old format. Build the model again.')
    files = {'model.js': a.model}

    def inline(m):
        js = files.get(m[1], SRC / m[1]).read_text(encoding='utf-8')
        if re.search(r'</script|<!--', js, re.I):
            raise SystemExit(f'ERROR   {m[1]} contains text that cannot go inside an HTML script.')
        return f'<script>\n{js}\n</script>'
    html, n = re.subn(r'<script src="([^"]+)"></script>', inline, (SRC / 'index.html').read_text(encoding='utf-8'))
    if n != 3:
        raise SystemExit(f'ERROR   Expected 3 scripts in index.html, but found {n}.')
    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_text(html, encoding='utf-8')
    print(f'RESULT: OK. Wrote {a.out} ({a.out.stat().st_size / 1e6:.1f} MB).')


if __name__ == '__main__':
    main()
