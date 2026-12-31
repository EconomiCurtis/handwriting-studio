"""Fill the blank sheets with the invented demo handwriting.

You do not need to run this. The output is in demo/samples.
  python3 demo/make_demo_samples.py
"""
import json
import random
from pathlib import Path

import demo_hand as hand

ROOT = Path(__file__).resolve().parent.parent
SHEETS = ROOT / '01-sample-collection'
STYLE = 'fill="none" stroke="#000" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"'


def main():
    info = json.loads((SHEETS / 'sheets.json').read_text(encoding='utf-8'))
    r = random.Random(20)
    out = ROOT / 'demo' / 'samples'
    out.mkdir(parents=True, exist_ok=True)
    for sheet, data in info['sheets'].items():
        blank = next((SHEETS / 'sheets').rglob(sheet + '.svg'))
        ink = []
        for row in data['rows']:
            unit = row['baseline'] - row['midline']
            for n in range(row['n']):
                strokes = (hand.write_cursive(row['label'], r) if data['style'] == 'cursive'
                           else hand.write(row['label'], r, gap=.13))
                xs = [p[0] for s in strokes for p in s]
                width = (max(xs) - min(xs)) * unit
                k = unit * min(1, (row['w'] - 8) / width)
                x = row['x'] + n * row['w'] + (row['w'] - width * k / unit) / 2 + r.uniform(-1.5, 1.5)
                y = row['baseline'] + r.gauss(0, .5)
                ink += [f'<path d="{hand.path(s, k, x, y)}"/>' for s in strokes]
        svg = blank.read_text(encoding='utf-8')
        svg = svg.replace('inkscape:label="handwriting"></g>', f'inkscape:label="handwriting" {STYLE}>\n' + '\n'.join(ink) + '\n</g>')
        (out / f'{sheet}-demo.svg').write_text(svg, encoding='utf-8')
        print('Wrote', f'demo/samples/{sheet}-demo.svg')


if __name__ == '__main__':
    main()
