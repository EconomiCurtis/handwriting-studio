"""Make the blank sample sheets (SVG), the sheet map (sheets.json) and PDFs.

You do not need to run this. The sheets are already in this folder.
Run it only if you change the characters or the layout.
  python3 01-sample-collection/make_sheets.py          SVG sheets and map
  python3 01-sample-collection/make_sheets.py --pdf    also PDFs (needs Google Chrome)
Standard library only.
"""
import json
import shutil
import subprocess
import sys
import tempfile
from html import escape
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'demo'))
import demo_hand as hand  # noqa: E402  (invented handwriting for the examples)

# US Letter, 8.5 x 11 inches, 96 units for each inch.
W, H, LEFT, RIGHT = 816, 1056, 36, 780
TOP, ROW, ROWS = 236, 68, 11
# Heights inside a box, from the top of the box.
TOPLINE, MIDLINE, BASELINE, BOTTOM = 9, 26, 45, 61
XH = BASELINE - MIDLINE
LABEL_W = 60
INK, SOFT, GRID, MID, BASE, FAINT = '#42566a', '#64748b', '#b4c2cf', '#e08a3c', '#3c8fc9', '#d5dee6'
GOOD, RISK, BAD, SAMPLE = '#2b8a5b', '#b7860b', '#c2452f', '#1f3a5f'

NAMES = {
 '`': 'backtick', '~': 'tilde', '!': 'exclamation', '@': 'at', '#': 'hash', '$': 'dollar', '%': 'percent',
 '^': 'caret', '&': 'and', '*': 'asterisk', '(': 'open paren', ')': 'close paren', '-': 'hyphen',
 '_': 'underscore', '=': 'equals', '+': 'plus', '[': 'open bracket', ']': 'close bracket', '{': 'open brace',
 '}': 'close brace', '\\': 'backslash', '|': 'bar', ';': 'semicolon', ':': 'colon', "'": 'apostrophe',
 '"': 'quote', ',': 'comma', '.': 'period', '<': 'less than', '>': 'more than', '/': 'slash', '?': 'question',
 '0': 'zero', '1': 'one', 'O': 'capital o', 'I': 'capital i', 'l': 'small L',
}
LOWER, UPPER = 'abcdefghijklmnopqrstuvwxyz', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
TWO = 'th he in er an re on at en nd ti es or te of ed is it al ar st to nt ng se ha as ou io le ve co me de hi ri ro ic ea ch sh ck qu ll'.split()
THREE = 'the and ing ion ent her for tha nth int ere tio ter est ers ati hat ate all eth hes ver his oft ith fth sth oth res ont ill are ess'.split()
FOUR = 'tion ings that with ther ment ence ight ough ould ally able here ness tive ated have this from ever less ting'.split()

# id, folder, title, characters or groups, boxes in each row
SETS = [
 ('letters-lower', 'handwriting/1-letters', 'Handwriting: small letters', list(LOWER), 12),
 ('letters-upper', 'handwriting/1-letters', 'Handwriting: capital letters', list(UPPER), 12),
 ('letters-digits', 'handwriting/1-letters', 'Handwriting: numbers', list('0123456789'), 12),
 ('letters-symbols', 'handwriting/1-letters', 'Handwriting: keyboard symbols', list('`~!@#$%^&*()-_=+[]{}\\|;:\'",.<>/?'), 12),
 ('combos-2', 'handwriting/2-letter-combos', 'Handwriting: 2-letter combos', TWO, 8),
 ('combos-3', 'handwriting/3-letter-combos', 'Handwriting: 3-letter combos', THREE, 6),
 ('combos-4', 'handwriting/4-letter-combos', 'Handwriting: 4-letter combos', FOUR, 5),
 ('cursive-lower', 'cursive', 'Cursive: small letters', list(LOWER), 8),
 ('cursive-upper', 'cursive', 'Cursive: capital letters', list(UPPER), 8),
]


def text(x, y, s, size=9, fill=INK, weight='normal', anchor='start'):
    return (f'<text x="{x:g}" y="{y:g}" font-family="Helvetica, Arial, sans-serif" font-size="{size}" '
            f'font-weight="{weight}" fill="{fill}" text-anchor="{anchor}">{escape(s)}</text>')


def line(x1, y1, x2, y2, color, width=.8, dash=''):
    d = f' stroke-dasharray="{dash}"' if dash else ''
    return f'<path d="M{x1:g} {y1:g}L{x2:g} {y2:g}" stroke="{color}" stroke-width="{width}" fill="none"{d}/>'


def box(x, y, w, h, color=GRID, fill='none', width=.8):
    return f'<rect x="{x:g}" y="{y:g}" width="{w:g}" height="{h:g}" rx="2" stroke="{color}" stroke-width="{width}" fill="{fill}"/>'


def guides(x, y, w, k=1.0):
    """Midline (orange, dashed) and baseline (blue, solid)."""
    return (line(x + 3, y + TOPLINE * k, x + w - 3, y + TOPLINE * k, FAINT, .6)
            + line(x + 3, y + MIDLINE * k, x + w - 3, y + MIDLINE * k, MID, .8, '4 3')
            + line(x + 3, y + BASELINE * k, x + w - 3, y + BASELINE * k, BASE, .9))


def ink(strokes, x, y, k, color=SAMPLE, width=1.7):
    return ''.join(f'<path d="{hand.path(s, k, x, y)}" stroke="{color}" stroke-width="{width}" fill="none" '
                   'stroke-linecap="round" stroke-linejoin="round"/>' for s in strokes)


def cursive(ch, entry=True, exit_=True):
    lead, letter, out = hand.CURSIVE[ch]
    pts = hand.parse(letter)[0]
    if entry:
        pts = hand.parse(lead)[0] + pts[1:]
    if exit_:
        pts = pts + hand.parse(out)[0][1:]
    return [pts]


def example(x, y, strokes, caption, color, dx=0, dy=0, k=XH, w=54):
    """A small box with one example and a caption."""
    xs = [p[0] for s in strokes for p in s]
    left = x + (w - (max(xs) - min(xs)) * k) / 2 - min(xs) * k + dx
    out = box(x, y, w, ROW, color, '#fff', 1.1) + guides(x, y, w) + ink(strokes, left, y + BASELINE + dy, k)
    for n, part in enumerate(caption.split('|')):
        out += text(x + w / 2, y + ROW + 10 + n * 9, part, 7.6, color, 'bold', 'middle')
    return out


def header(set_id, title, n, total, sheet):
    is_cursive, is_combo = set_id.startswith('cursive'), set_id.startswith('combos')
    o = text(LEFT, 46, title, 19, INK, 'bold') + text(RIGHT, 38, f'Page {n} of {total}', 10, SOFT, 'normal', 'end')
    o += text(RIGHT, 51, f'Sheet: {sheet}', 10, SOFT, 'normal', 'end')
    o += box(LEFT, 58, RIGHT - LEFT, 168, GRID, '#f7fafc')
    # The lines
    x, y, k = 50, 84, 1.55
    o += text(x, 75, 'The lines', 10.5, INK, 'bold') + box(x, y, 152, ROW * k, GRID, '#fff') + guides(x, y, 152, k)
    if is_cursive:
        for ch, dx in (('l', 34), ('a', 82)):
            o += ink(cursive(ch), x + dx, y + BASELINE * k, XH * k, SAMPLE, 2)
    else:
        o += ink(hand.write('bag', None, gap=.35), x + 24, y + BASELINE * k, XH * k, SAMPLE, 2)
    for level, name, color in ((TOPLINE, 'top line', SOFT), (MIDLINE, 'midline', MID), (BASELINE, 'baseline', BASE)):
        o += text(x + 157, y + level * k + 3, name, 8.5, color, 'bold')
    o += text(x, y + ROW * k + 12, 'Small letters (a, c, e) touch the midline.', 8, SOFT)
    o += text(x, y + ROW * k + 22, 'Tall letters (b, d, l) go to the top line.', 8, SOFT)
    # Good and bad examples
    gx, by = 262, 84
    o += text(gx, 75, 'Do this', 10.5, GOOD, 'bold')
    if is_cursive:
        good = [(cursive('a'), 'Short tails'), (cursive('l'), 'Tall letter'), (cursive('o'), 'High exit:|b, o, v, w')]
        w = 58
        bad = [(cursive('a', False, False), 'No tails', {}), (cursive('a'), 'Outside|the box', {'dx': 18})]
        risky = cursive('a')
    elif is_combo:
        w = 58
        good = [(hand.write('th'), 'On the|baseline'), (hand.write('in'), 'Natural|spacing'), (hand.write('ng'), 'Inside|the box')]
        bad = [(hand.write('in', None, gap=1.1), 'Too far|apart', {}), (hand.write('th'), 'Outside|the box', {'dx': 24})]
        risky = hand.write('in')
    else:
        w = 54
        good = [(hand.write('a'), 'To the|midline'), (hand.write('b'), 'To the|top line'), (hand.write('g'), 'Below the|baseline')]
        bad = [(hand.write('b'), 'Outside|the box', {'dx': 21}), (hand.write('aa'), 'Two in|one box', {})]
        risky = hand.write('a')
    for i, (st, cap) in enumerate(good):
        o += example(gx + i * (w + 7), by, st, cap, GOOD, w=w)
    rx = gx + 3 * (w + 7) + 16
    o += text(rx, 75, 'Risky', 10.5, RISK, 'bold')
    o += example(rx, by, risky, 'Small', RISK, w=w, k=9) + example(rx + w + 7, by, risky, 'Not on the|baseline', RISK, w=w, dy=-13)
    bx = rx + 2 * (w + 7) + 16
    o += text(bx, 75, 'Do not do this', 10.5, BAD, 'bold')
    for i, (st, cap, kw) in enumerate(bad):
        o += example(bx + i * (w + 7), by, st, cap, BAD, w=w, **kw)
    # Rules
    unit = 'group of letters' if is_combo else 'letter' if is_cursive or 'digits' not in set_id and 'symbols' not in set_id else 'character'
    rules = [f'1. Write the {unit} one time in each box. Keep all of it inside the box.',
             '2. Use a thin pen that makes vector lines. Use black ink.',
             '3. Start at the height of the blue mark. Stop at the height of the orange mark.' if set_id == 'cursive-lower'
             else '3. Write as you usually write. Small differences are good.',
             '4. Do not move or change the size of the page. Export the page as SVG.']
    for i, s in enumerate(rules):
        o += text(gx, 183 + i * 9.6, s, 8.4, INK)
    o += text(gx, 183 + 4 * 9.6, 'Risky: change the usual position or size only if it is always part of the style that you want to copy.', 8.4, RISK, 'bold')
    return o


def page(set_id, title, labels, cols, n, total, sheet):
    o, rows = header(set_id, title, n, total, sheet), []
    cw = (RIGHT - LEFT - LABEL_W) / cols
    x0 = LEFT + LABEL_W
    for i, label in enumerate(labels):
        y = TOP + i * ROW
        o += box(LEFT, y, LABEL_W, ROW, GRID, '#edf3f7')
        size = 25 if len(label) < 3 else 19 if len(label) == 3 else 16
        o += text(LEFT + LABEL_W / 2, y + 38, label, size, INK, 'bold', 'middle')
        if label in NAMES:
            o += text(LEFT + LABEL_W / 2, y + 56, NAMES[label], 7.6, SOFT, 'normal', 'middle')
        for c in range(cols):
            x = x0 + c * cw
            o += box(x, y, cw, ROW) + guides(x, y, cw)
            if set_id == 'cursive-lower':
                # Join marks: where the tails start and stop.
                high = label in 'bovw'
                o += line(x + 3, y + BASELINE - 4, x + 3, y + BASELINE + 4, BASE, 1.6)
                ey = MIDLINE if high else (MIDLINE + BASELINE) / 2
                o += line(x + cw - 3, y + ey - 4, x + cw - 3, y + ey + 4, MID, 1.6)
        rows.append(dict(label=label, x=x0, y=y, w=round(cw, 4), h=ROW, n=cols, baseline=y + BASELINE, midline=y + MIDLINE))
    o += text(LEFT, H - 32, f'Put "{sheet}" in the file name when you save. Put the file in the folder with the name of your style.', 9, SOFT)
    o += text(RIGHT, H - 32, 'Handwriting Studio', 9, SOFT, 'normal', 'end')
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" '
           f'width="8.5in" height="11in" viewBox="0 0 {W} {H}">\n<title>{sheet}</title>\n'
           f'<g id="guides" inkscape:groupmode="layer" inkscape:label="guides">\n<rect width="{W}" height="{H}" fill="#fff"/>\n'
           + o.replace('/><', '/>\n<').replace('</text><', '</text>\n<')
           + '\n</g>\n<g id="handwriting" inkscape:groupmode="layer" inkscape:label="handwriting"></g>\n</svg>\n')
    return svg, rows


def main():
    sheets, pdfs = {}, {}
    root = HERE / 'sheets'
    for set_id, folder, title, labels, cols in SETS:
        pages = [labels[i:i + ROWS] for i in range(0, len(labels), ROWS)]
        for n, part in enumerate(pages, 1):
            sheet = f'{set_id}-{n}'
            svg, rows = page(set_id, title, part, cols, n, len(pages), sheet)
            out = root / folder / f'{sheet}.svg'
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_text(svg, encoding='utf-8')
            sheets[sheet] = dict(style=set_id.split('-')[0] == 'cursive' and 'cursive' or 'handwriting', rows=rows)
            pdfs.setdefault(folder, []).append(svg)
    colors = sorted({c.lower() for c in (INK, SOFT, GRID, MID, BASE, FAINT, GOOD, RISK, BAD, SAMPLE)})
    (HERE / 'sheets.json').write_text(json.dumps(dict(width=W, height=H, guide_colors=colors, sheets=sheets), indent=1), encoding='utf-8')
    print(f'Wrote {len(sheets)} sheets.')
    if '--pdf' in sys.argv:
        chrome = next((c for c in ('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', shutil.which('google-chrome'),
                                   shutil.which('chromium'), shutil.which('chrome')) if c and Path(c).exists()), None)
        if not chrome:
            raise SystemExit('Google Chrome was not found. The SVG sheets are complete, but no PDFs were made.')
        for folder, svgs in pdfs.items():
            with tempfile.TemporaryDirectory() as tmp:
                src = Path(tmp) / 'p.html'
                src.write_text('<meta charset="utf-8"><style>@page{size:8.5in 11in;margin:0}body{margin:0}svg{display:block;break-after:page}svg:last-child{break-after:auto}</style>'
                               + ''.join(svgs), encoding='utf-8')
                out = root / folder / (folder.replace('/', '-') + '.pdf')
                subprocess.run([chrome, '--headless=new', '--disable-gpu', f'--user-data-dir={tmp}/c', '--no-pdf-header-footer',
                                f'--print-to-pdf={out}', src.as_uri()], check=True, capture_output=True, timeout=60)
                print('Wrote', out.relative_to(HERE))


if __name__ == '__main__':
    main()
