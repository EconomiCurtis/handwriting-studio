"""Draw the diagrams in docs/images from the demo handwriting. You do not need to run this."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / 'demo'), str(ROOT / '01-sample-collection')]
import demo_hand as hand  # noqa: E402
import make_sheets as ms  # noqa: E402

OUT = ROOT / 'docs' / 'images'
INK, SOFT, A, B = '#20383a', '#5b7174', '#236d66', '#c2632f'


def draw(strokes, x, y, k, color=INK, width=2):
    return ms.ink(strokes, x, y, k, color, width)


def save(name, w, h, body):
    (OUT / name).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
                            f'<rect width="{w}" height="{h}" fill="#fff"/>{body}</svg>\n', encoding='utf-8')


def width(strokes):
    return max(p[0] for s in strokes for p in s)


def demo(kind):
    return json.loads((ROOT / f'demo/styles/Demo {kind}.style.json').read_text(encoding='utf-8'))


def sampling():
    model = demo('handwriting')
    g = model['glyphs']['a']
    t, o = ms.text, ''
    for i, title in enumerate(('1. Your samples', '2. Forms', '3. New letter', '4. New word')):
        o += t(24 + i * 226, 32, title, 15, INK, 'bold')
        if i:
            o += f'<path d="M{8 + i * 226} 110l8 6l-8 6" stroke="{SOFT}" stroke-width="2" fill="none"/>'
    n = 0
    for f, color in zip(g, (A, B)):
        for s in f['samples']:
            x, y = 24 + n % 4 * 46, 48 + n // 4 * 46
            o += ms.box(x, y, 42, 42) + draw(s, x + 11, y + 31, 20, color, 1.8)
            n += 1
    o += t(24, 208, 'You write "a" 12 times.', 11, SOFT)
    for i, (f, color) in enumerate(zip(g, (A, B))):
        y = 88 + i * 66
        o += draw(f['samples'][f['medoid']], 262, y + 14, 34, color, 2.4)
        o += t(306, y - 2, f'Form {i + 1}', 12, INK, 'bold') + t(306, y + 14, f'{f["n"]} of 12 ({round(f["n"] / .12)}%)', 11, SOFT)
    o += t(250, 208, 'The model finds each shape', 11, SOFT) + t(250, 222, 'and how often you use it.', 11, SOFT)
    f = g[0]
    a, rest = f['samples'][f['medoid']], f['samples']
    o += draw(a, 490, 116, 46, A, 2.8) + f'<path d="M544 92l8 6l-8 6" stroke="{SOFT}" stroke-width="2" fill="none"/>'
    # Two samples give one direction of change. Move the chosen sample along it.
    for n, (i, j) in enumerate(((0, 1), (2, 3), (4, 5))):
        new = [[(p[0] + u[0] - v[0], p[1] + u[1] - v[1]) for p, u, v in zip(*s)] for s in zip(a, rest[i], rest[j])]
        o += draw(new, 572 + n * 38, 110, 30, A, 2.2)
    o += t(476, 208, 'The app picks one sample.', 11, SOFT) + t(476, 222, 'You can add stroke variation.', 11, SOFT)
    x = 706
    for label, color in (('st', A), ('at', B), ('ion', '#3c6fae')):
        s = model['glyphs'][label][0]['samples'][1]
        o += draw(s, x, 116, 27, color, 2.4) + t(x + width(s) * 13, 158, label, 12, color, 'bold', 'middle')
        x += width(s) * 27 + 4
    o += t(702, 208, 'It moves letters & letter-combos', 11, SOFT) + t(702, 222, 'together to look natural.', 11, SOFT)
    o += t(702, 236, 'You can adjust this.', 11, SOFT)
    save('how-sampling-works.svg', 920, 250, o)


def styles():
    o, t = '', ms.text
    for row, (style, labels) in enumerate((('handwriting', ('a', 'y', 'z', 'th', 'ing')), ('cursive', ('a', 'b', 'f', 'y', 'z')))):
        data, y, x = demo(style), 24 + row * 150, 150
        o += t(20, y + 50, style.capitalize(), 15, INK, 'bold') + t(20, y + 68, f'{data["samples"]} samples', 11, SOFT) + t(20, y + 82, f'{data["forms"]} forms', 11, SOFT)
        for label in labels:
            forms = data['glyphs'][label]
            w = 72 * len(forms)
            o += ms.box(x, y, w, 126) + t(x + 8, y + 16, label, 12, INK, 'bold')
            for i, f in enumerate(forms):
                s = f['samples'][f['medoid']]
                xs = [p[0] for st in s for p in st]
                o += draw(s, x + i * 72 + 36 - (max(xs) + min(xs)) * 12.5, y + 74, 25, (A, B)[i % 2], 2)
                o += t(x + i * 72 + 36, y + 117, f'{f["n"]} of {data["counts"][label]}', 10, SOFT, anchor='middle')
            x += w + 12
    save('what-is-a-style.svg', 920, 312, o)


def cursive_ways():
    o, t = '', ms.text
    ways = (('A. Short tails (use this one)', True, True, 0, ms.GOOD, 'Start with a short line up from the baseline.', 'Stop with a short line up to the right.'),
            ('B. Long tails', True, True, 1, SOFT, 'The tails touch the two sides of the box.', 'The app must remove more ink. Results vary.'),
            ('C. No tails', False, False, 0, SOFT, 'Only the letter, with no tails.', 'Use the handwriting sheets for this style.'))
    for i, (title, a, b, long, color, l1, l2) in enumerate(ways):
        x = 24 + i * 300
        o += t(x, 30, title, 14, color, 'bold')
        for j, ch in enumerate('ano'):
            bx, k = x + j * 90, 1.4
            o += ms.box(bx, 44, 84, ms.ROW * k, ms.GRID) + ms.guides(bx, 44, 84, k)
            lead, letter, out = hand.CURSIVE[ch]
            core = hand.parse(letter)[0]
            u, base, left = ms.XH * k, 44 + ms.BASELINE * k, bx + 31
            pts = [(px * u + left, py * u + base) for px, py in core]
            if a:
                p = [(px * u + left, py * u + base) for px, py in hand.parse(lead)[0]]
                pts = ([(bx + 1, base - 1)] if long else []) + p + pts[1:]
            if b:
                p = [(px * u + left, py * u + base) for px, py in hand.parse(out)[0]]
                pts = pts + p[1:] + ([(bx + 83, p[-1][1] - (2 if ch == 'o' else 9))] if long else [])
            o += draw([pts], 0, 0, 1, ms.SAMPLE, 2)
        o += t(x, 160, l1, 11, SOFT) + t(x, 175, l2, 11, SOFT)
    save('cursive-ways.svg', 920, 192, o)


def cursive_joins():
    o, t = '', ms.text
    k, base = 40, 96
    for x, pair, title, color in ((40, 'an', 'Low join: "a" stops near the baseline.', A), (480, 'on', 'High join: "b, o, v, w" stop near the midline.', B)):
        o += f'<path d="M{x - 16} {base}h330" stroke="{ms.BASE}"/><path d="M{x - 16} {base - k}h330" stroke="{ms.MID}" stroke-dasharray="4 3"/>'
        first, second = (hand.CURSIVE[c] for c in pair)
        o += draw(hand.parse(first[1]), x + 40, base, k, INK, 2.6) + draw(hand.parse(first[2]), x + 40, base, k, color, 3.4)
        o += draw(hand.parse(second[1]), x + 210, base, k, INK, 2.6) + draw(hand.parse(second[2]), x + 210, base, k, SOFT, 2.2)
        end = hand.parse(first[2])[0][-1]
        o += (f'<path d="M{x + 44 + end[0] * k:.1f} {base + end[1] * k:.1f}L{x + 206} {base - .9 * k}" stroke="{color}" stroke-dasharray="3 4" stroke-width="1.6" fill="none"/>')
        o += t(x - 16, 132, title, 12, INK, 'bold')
    save('cursive-joins.svg', 920, 150, o)


if __name__ == '__main__':
    sampling()
    styles()
    cursive_ways()
    cursive_joins()
    print('Wrote 4 diagrams.')
