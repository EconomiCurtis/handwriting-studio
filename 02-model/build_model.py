"""Build style files from completed sample sheets.

  python3 02-model/build_model.py SAMPLES_FOLDER --check
  python3 02-model/build_model.py SAMPLES_FOLDER --out STYLES_FOLDER

Each folder in SAMPLES_FOLDER is one style. The folder name is the style name.
The tool writes one file for each style: STYLES_FOLDER/<style name>.style.json
A style has handwriting sheets or cursive sheets, never both.

--check reads the samples and prints a report. It does not write style files.
Needs Python 3.9 or later. Standard library only. No network access.
"""
import argparse
import hashlib
import json
import math
import re
import sys
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from pathlib import Path

SHEET_MAP = Path(__file__).resolve().parent.parent / '01-sample-collection' / 'sheets.json'
OUTSIDE = 8         # units a stroke can go past its box before the sample is rejected
SAME_FORM = .40     # largest shape distance inside one form
MIN_COMBO = 3       # the app uses a combo only with this many samples
FILE_TYPE = 'handwriting-studio-style'
BASIC = 'abcdefghijklmnopqrstuvwxyz'

# ---------- SVG reading ----------


def multiply(m, n):
    a, b, c, d, e, f = m
    g, h, i, j, k, l = n
    return (a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f)


def parse_transform(text):
    m = (1, 0, 0, 1, 0, 0)
    for name, args in re.findall(r'(\w+)\s*\(([^)]*)\)', text or ''):
        v = [float(x) for x in re.findall(r'[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?', args)]
        if name == 'matrix' and len(v) == 6:
            n = tuple(v)
        elif name == 'translate':
            n = (1, 0, 0, 1, v[0], v[1] if len(v) > 1 else 0)
        elif name == 'scale':
            n = (v[0], 0, 0, v[1] if len(v) > 1 else v[0], 0, 0)
        elif name == 'rotate':
            t = math.radians(v[0])
            n = (math.cos(t), math.sin(t), -math.sin(t), math.cos(t), 0, 0)
            if len(v) == 3:
                n = multiply(multiply((1, 0, 0, 1, v[1], v[2]), n), (1, 0, 0, 1, -v[1], -v[2]))
        elif name == 'skewX':
            n = (1, 0, math.tan(math.radians(v[0])), 1, 0, 0)
        elif name == 'skewY':
            n = (1, math.tan(math.radians(v[0])), 0, 1, 0, 0)
        else:
            continue
        m = multiply(m, n)
    return m


def arc_points(x0, y0, rx, ry, turn, large, sweep, x, y, n=16):
    """Points along an SVG elliptical arc (SVG specification, appendix F.6)."""
    if not rx or not ry or (x0 == x and y0 == y):
        return [(x, y)]
    rx, ry, t = abs(rx), abs(ry), math.radians(turn)
    cs, sn = math.cos(t), math.sin(t)
    dx, dy = (x0 - x) / 2, (y0 - y) / 2
    a, b = cs * dx + sn * dy, -sn * dx + cs * dy
    big = (a / rx) ** 2 + (b / ry) ** 2
    if big > 1:
        rx, ry = rx * math.sqrt(big), ry * math.sqrt(big)
    den = (rx * b) ** 2 + (ry * a) ** 2
    q = math.sqrt(max(0, ((rx * ry) ** 2 - den) / den)) * (-1 if large == sweep else 1)
    u, v = q * rx * b / ry, -q * ry * a / rx
    cx, cy = cs * u - sn * v + (x0 + x) / 2, sn * u + cs * v + (y0 + y) / 2
    a1 = math.atan2((b - v) / ry, (a - u) / rx)
    d = math.atan2((-b - v) / ry, (-a - u) / rx) - a1
    if sweep and d < 0:
        d += 2 * math.pi
    if not sweep and d > 0:
        d -= 2 * math.pi
    out = []
    for i in range(1, n + 1):
        w = a1 + d * i / n
        px, py = rx * math.cos(w), ry * math.sin(w)
        out.append((cs * px - sn * py + cx, sn * px + cs * py + cy))
    return out


def path_strokes(d, steps=12):
    """Convert SVG path data to lists of points. Each M command starts a new stroke."""
    if re.search(r'nan|inf', d, re.I):
        raise ValueError('path has invalid numbers')
    tokens = re.findall(r'[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?', d)
    out, pts, i, cmd, x, y, start, last = [], [], 0, None, 0., 0., (0., 0.), None
    size = dict(M=2, L=2, H=1, V=1, C=6, S=4, Q=4, T=2, A=7)

    def curve(*p):
        for k in range(1, steps + 1):
            q, t = list(p), k / steps
            while len(q) > 1:
                q = [((1 - t) * a[0] + t * b[0], (1 - t) * a[1] + t * b[1]) for a, b in zip(q, q[1:])]
            pts.append(q[0])
    while i < len(tokens):
        if tokens[i].isalpha():
            cmd = tokens[i]
            i += 1
            if cmd in 'Zz':
                pts.append(start)
                x, y = start
                last = None
                continue
        if cmd is None or cmd in 'Zz':
            raise ValueError('path data is not valid')
        up, rel, n = cmd.upper(), cmd.islower(), size[cmd.upper()]
        if up == 'A':
            # Arc flags can be written without spaces, for example "a5 5 0 01 10 10".
            flat = []
            while len(flat) < 7:
                s = tokens[i]
                i += 1
                if len(flat) in (3, 4) and len(s) > 1:
                    flat.append(float(s[0]))
                    i -= 1
                    tokens[i] = s[1:]
                else:
                    flat.append(float(s))
            v = flat
        else:
            v = [float(t) for t in tokens[i:i + n]]
            i += n
        if len(v) < n:
            raise ValueError('path data is not complete')
        if rel and up in 'MLCSQT':
            v = [a + (x if k % 2 == 0 else y) for k, a in enumerate(v)]
        here, control = (x, y), None
        if up == 'M':
            if len(pts) > 1:
                out.append(pts)
            pts, start = [(v[0], v[1])], (v[0], v[1])
            cmd = 'l' if rel else 'L'
        elif up == 'L':
            pts.append((v[0], v[1]))
        elif up == 'H':
            v = [v[0] + (x if rel else 0), y]
            pts.append(tuple(v))
        elif up == 'V':
            v = [x, v[0] + (y if rel else 0)]
            pts.append(tuple(v))
        elif up in 'CS':
            if up == 'S':
                c1 = (2 * x - last[1][0], 2 * y - last[1][1]) if last and last[0] == 'C' else here
                v = [*c1, *v]
            curve(here, (v[0], v[1]), (v[2], v[3]), (v[4], v[5]))
            control = ('C', (v[2], v[3]))
        elif up in 'QT':
            if up == 'T':
                c1 = (2 * x - last[1][0], 2 * y - last[1][1]) if last and last[0] == 'Q' else here
                v = [*c1, *v]
            curve(here, (v[0], v[1]), (v[2], v[3]))
            control = ('Q', (v[0], v[1]))
        else:
            if rel:
                v[5] += x
                v[6] += y
            pts += arc_points(x, y, *v)
        x, y, last = v[-2], v[-1], control
    if len(pts) > 1:
        out.append(pts)
    return out


def color(value):
    """Return #rrggbb for the usual color formats."""
    value = (value or '').strip().lower()
    m = re.match(r'rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)', value)
    if m:
        return '#%02x%02x%02x' % tuple(int(v) for v in m.groups())
    if re.fullmatch(r'#[0-9a-f]{3}', value):
        return '#' + ''.join(c * 2 for c in value[1:])
    return {'white': '#ffffff', 'black': '#000000'}.get(value, value)


class GuideColors(frozenset):
    """Printed sheet colors. Small changes are accepted, because PDF import can change a color a little."""

    def __contains__(self, value):
        if not re.fullmatch(r'#[0-9a-f]{6}', value or ''):
            return False
        rgb = [int(value[i:i + 2], 16) for i in (1, 3, 5)]
        return any(all(abs(a - int(g[i:i + 2], 16)) <= 4 for a, i in zip(rgb, (1, 3, 5))) for g in self)


def tag(e):
    return e.tag.rsplit('}', 1)[-1] if isinstance(e.tag, str) else ''


def css_classes(root):
    """Read simple class rules from <style> blocks. Some apps put colors there."""
    rules = {}
    for e in root.iter():
        if tag(e) == 'style':
            for names, body in re.findall(r'([^{}]+)\{([^}]*)\}', e.text or ''):
                for name in re.findall(r'\.([\w-]+)', names):
                    rules.setdefault(name, {}).update(css(body))
    return rules


def css(text):
    return {k.strip(): v.strip() for k, v in (p.split(':', 1) for p in (text or '').split(';') if ':' in p)}


def read_ink(root, guide_colors):
    """Return pen strokes and the number of filled shapes that look like ink."""
    strokes, filled, bad, classes = [], 0, 0, css_classes(root)

    def visit(e, m, style):
        nonlocal filled, bad
        name = tag(e)
        if name in ('defs', 'clipPath', 'mask', 'text', 'style', 'title', 'symbol', 'pattern', 'metadata'):
            return
        label = next((v for k, v in e.attrib.items() if k.endswith('}label')), '')
        if name == 'g' and re.match(r'guides?\b', e.get('id', '') + ' ' if e.get('id') else label, re.I):
            return
        own = {}
        for c in e.get('class', '').split():
            own.update(classes.get(c, {}))
        style = {**style, **{k: e.get(k) for k in ('stroke', 'fill', 'display', 'visibility') if e.get(k)}, **own, **css(e.get('style'))}
        if style.get('display') == 'none' or style.get('visibility') == 'hidden':
            return
        m = multiply(m, parse_transform(e.get('transform')))
        found = []
        if name == 'path':
            stroke, fill = color(style.get('stroke', 'none')), color(style.get('fill', '#000000'))
            if stroke in ('none', '', 'transparent', '#ffffff') or stroke in guide_colors:
                if stroke not in guide_colors and fill not in ('none', '#ffffff', 'transparent') and fill not in guide_colors:
                    filled += 1
                return
            try:
                found = path_strokes(e.get('d', ''))
            except (ValueError, IndexError):
                bad += 1
        elif name in ('polyline', 'line'):
            stroke = color(style.get('stroke', 'none'))
            if stroke in guide_colors or stroke in ('none', '', '#ffffff'):
                return
            if name == 'line':
                v = [float(e.get(k, 0)) for k in ('x1', 'y1', 'x2', 'y2')]
            else:
                v = [float(x) for x in re.findall(r'[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?', e.get('points', ''))]
            found = [list(zip(v[::2], v[1::2]))]
        a, b, c, d, x, y = m
        strokes.extend([(a * p + c * q + x, b * p + d * q + y) for p, q in s] for s in found if len(s) > 1)
        for child in e:
            visit(child, m, style)
    for child in root:
        visit(child, (1, 0, 0, 1, 0, 0), {})
    return strokes, filled, bad


def page_size(root):
    v = [float(x) for x in re.findall(r'[-+]?[\d.]+', root.get('viewBox', ''))]
    if len(v) == 4:
        return v
    size = [re.match(r'\s*([\d.]+)', root.get(k, '')) for k in ('width', 'height')]
    return [0, 0, float(size[0][1]), float(size[1][1])] if all(size) else None


def bounds(strokes):
    xs, ys = [p[0] for s in strokes for p in s], [p[1] for s in strokes for p in s]
    return min(xs), min(ys), max(xs), max(ys)


def find_sheet(name, sheets):
    # Longest name first, so that "combos-2-10" is not read as "combos-2-1".
    return next((s for s in sorted(sheets, key=len, reverse=True) if re.search(re.escape(s) + r'(?!\d)', name.lower())), None)


def read_samples(folder, info, log):
    """Return {style name: {label: [sample]}}, sheets used, and {style name: kind}. A sample has strokes and a baseline."""
    raw, used, kinds = defaultdict(lambda: defaultdict(list)), Counter(), defaultdict(set)
    files = sorted(p for p in folder.rglob('*') if p.suffix.lower() == '.svg')
    if not files:
        log('ERROR', f'No SVG files in {folder}. Export your completed sheets as SVG into this folder.')
    for f in files:
        if f.parent == folder:
            log('ERROR', f'{f.name}: put this file in a folder inside {folder}. The folder name is the name of your style.')
            continue
        style = f.relative_to(folder).parts[0]
        sheet = find_sheet(f.name, info['sheets'])
        if not sheet:
            log('ERROR', f'{f.name}: the file name has no sheet name. Add the name printed at the bottom of the page, for example "letters-lower-1".')
            continue
        try:
            root = ET.parse(f).getroot()
        except ET.ParseError as e:
            log('ERROR', f'{f.name}: this is not a valid SVG file ({e}).')
            continue
        size = page_size(root)
        W, H = info['width'], info['height']
        if not size or not size[2] or not size[3] or abs(size[2] / size[3] - W / H) > .01:
            log('ERROR', f'{f.name}: the page shape changed. Export the full page. Do not crop it or export only the selection.')
            continue
        strokes, filled, bad = read_ink(root, GuideColors(info['guide_colors']))
        sx, sy = W / size[2], H / size[3]
        strokes = [[((x - size[0]) * sx, (y - size[1]) * sy) for x, y in s] for s in strokes]
        if not strokes:
            log('ERROR', f'{f.name}: the ink is filled shapes, not lines. Use a pen or pencil tool that makes vector strokes.' if filled
                else f'{f.name}: no pen strokes found. Make sure that the handwriting is visible and is not in the "guides" layer.')
            continue
        if filled > 3:
            log('WARNING', f'{f.name}: {filled} filled shapes were ignored. Use only a pen tool that makes vector strokes.')
        if bad:
            log('WARNING', f'{f.name}: {bad} damaged strokes were ignored.')
        kinds[style].add(info['sheets'][sheet]['style'])
        cells, reject, loose = defaultdict(list), set(), 0
        for s in strokes:
            x0, y0, x1, y1 = bounds([s])
            cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
            row = next((r for r in info['sheets'][sheet]['rows'] if r['y'] <= cy < r['y'] + r['h'] and r['x'] <= cx < r['x'] + r['n'] * r['w']), None)
            if not row:
                loose += 1
                continue
            n = int((cx - row['x']) / row['w'])
            left = row['x'] + n * row['w']
            key = (row['label'], n)
            if max(left - x0, row['y'] - y0, x1 - left - row['w'], y1 - row['y'] - row['h']) > OUTSIDE:
                reject.add(key)
            cells[key].append((s, row))
        kept = 0
        for key, items in cells.items():
            if key in reject:
                log('WARNING', f'{f.name}: "{key[0]}", box {key[1] + 1}: the ink goes too far out of the box. This sample was not used.')
                continue
            raw[style][key[0]].append(dict(strokes=[s for s, _ in items], baseline=items[0][1]['baseline'], unit=items[0][1]['baseline'] - items[0][1]['midline']))
            kept += 1
        if loose:
            log('WARNING', f'{f.name}: {loose} strokes outside the boxes were ignored.')
        total = sum(r['n'] for r in info['sheets'][sheet]['rows'])
        log('OK', f'{f.name}: {kept} of {total} boxes used.')
        used[style] += 1
    for style, found in kinds.items():
        if len(found) > 1:
            log('ERROR', f'The folder "{style}" has handwriting sheets and cursive sheets. Put the cursive sheets in a different folder. Each folder is one style.')
    return {k: v for k, v in raw.items() if v}, used, {k: min(v) for k, v in kinds.items()}


# ---------- Model ----------


def length(points):
    return sum(math.dist(a, b) for a, b in zip(points, points[1:]))


def resample(points, n):
    """Return n points at equal distances along the stroke."""
    at = [0.]
    for a, b in zip(points, points[1:]):
        at.append(at[-1] + math.dist(a, b))
    if at[-1] < 1e-7:
        return [points[0]] * n
    out, j = [], 1
    for k in range(n):
        d = at[-1] * k / (n - 1)
        while j < len(points) - 1 and at[j] < d:
            j += 1
        t = (d - at[j - 1]) / ((at[j] - at[j - 1]) or 1)
        a, b = points[j - 1], points[j]
        out.append((a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])))
    return out


def median(values):
    v = sorted(values)
    return (v[len(v) // 2] + v[(len(v) - 1) // 2]) / 2


def group(dist):
    """Join similar samples until no two groups are fully within SAME_FORM (complete linkage)."""
    groups = [[i] for i in range(len(dist))]
    while len(groups) > 1:
        d, a, b = min((max(dist[i][j] for i in g for j in h), x, y) for x, g in enumerate(groups) for y, h in enumerate(groups) if x < y)
        if d > SAME_FORM:
            break
        groups[a] += groups.pop(b)
    return groups


def make_forms(samples, xheight):
    forms = []
    for count in sorted({len(s['strokes']) for s in samples}):
        items = [s for s in samples if len(s['strokes']) == count]
        ns = [min(44, max(5, math.ceil(median([length(s['strokes'][j]) for s in items]) / (xheight * .0855)))) for j in range(count)]
        rows, shapes = [], []
        for s in items:
            x0 = bounds(s['strokes'])[0]
            row = [[((x - x0) / xheight, (y - s['baseline']) / xheight) for x, y in resample(st, n)] for st, n in zip(s['strokes'], ns)]
            pts = [p for st in row for p in st]
            my = sum(p[1] for p in pts) / len(pts)
            rows.append(row)
            shapes.append([(x, y - my) for x, y in pts])
        m = len(rows)
        dist = [[0.] * m for _ in range(m)]
        for i in range(m):
            for j in range(i):
                dist[i][j] = dist[j][i] = math.sqrt(sum((a - c) ** 2 + (b - d) ** 2 for (a, b), (c, d) in zip(shapes[i], shapes[j])) / len(shapes[i]))
        for ix in group(dist):
            ix.sort()
            medoid = min(range(len(ix)), key=lambda a: sum(dist[ix[a]][j] for j in ix))
            forms.append(dict(n=len(ix), medoid=medoid,
                              samples=[[[[round(x, 4), round(y, 4)] for x, y in st] for st in rows[i]] for i in ix]))
    return sorted(forms, key=lambda f: -f['n'])


def build_style(name, kind, raw, keep_lead_ins):
    small = [s for c in 'acemnorsuvwxz' for s in raw.get(c, [])]
    if len(small) >= 5:
        xheight = median([bounds(s['strokes'])[3] - bounds(s['strokes'])[1] for s in small])
    else:
        xheight = next(s for v in raw.values() for s in v)['unit']
    glyphs = {label: make_forms(samples, xheight) for label, samples in raw.items()}
    return dict(type=FILE_TYPE, version=1, name=name, kind=kind, id=hashlib.sha256(json.dumps(glyphs, sort_keys=True).encode()).hexdigest()[:12],
                 samples=sum(len(v) for v in raw.values()), labels=len(glyphs), forms=sum(len(g) for g in glyphs.values()),
                 trimLeadIns=not keep_lead_ins, counts={k: len(v) for k, v in raw.items()}, glyphs=glyphs)


def main():
    ap = argparse.ArgumentParser(description='Build style files from completed sample sheets.')
    ap.add_argument('samples', type=Path, help='folder with one folder of completed SVG sheets for each style')
    ap.add_argument('--out', type=Path, help='folder for the style files, for example my-handwriting/styles')
    ap.add_argument('--check', action='store_true', help='print the report only')
    ap.add_argument('--keep-lead-ins', action='store_true', help='keep the long entry strokes of cursive letters')
    a = ap.parse_args()
    if not a.check and not a.out:
        ap.error('use --check, or give a folder for the style files with --out')
    errors = []

    def log(kind, message):
        if kind == 'ERROR':
            errors.append(message)
        print(f'{kind:8}{message}')
    if not a.samples.is_dir():
        raise SystemExit(f'ERROR   The folder {a.samples} does not exist.')
    if a.out and a.out.is_file():
        raise SystemExit(f'ERROR   {a.out} is a file. Give a folder for the style files.')
    raw, used, kinds = read_samples(a.samples, json.loads(SHEET_MAP.read_text(encoding='utf-8')), log)
    for style, found in raw.items():
        print(f'\nStyle: {style} ({kinds[style]}). Sheets used: {used[style]}. Samples: {sum(map(len, found.values()))}. Different characters and combos: {len(found)}.')
        missing = [c for c in BASIC if c not in found]
        if missing:
            log('WARNING', f'{style}: no samples for: {" ".join(missing)}. The app uses a plain backup letter for these.')
        few = [k for k, v in found.items() if len(v) < MIN_COMBO]
        if few:
            log('WARNING', f'{style}: fewer than {MIN_COMBO} samples for: {" ".join(few)}.')
    if errors or not raw:
        print(f'\nRESULT: FAILED. Correct {len(errors)} error(s). Then run the command again.')
        sys.exit(1)
    if a.check:
        print('\nRESULT: OK. You can build the style files.')
        return
    a.out.mkdir(parents=True, exist_ok=True)
    print()
    for style, found in raw.items():
        data = build_style(style, kinds[style], found, a.keep_lead_ins)
        out = a.out / f'{style}.style.json'
        out.write_text(json.dumps(data, separators=(',', ':'), ensure_ascii=False) + '\n', encoding='utf-8')
        print(f'Wrote {out} ({out.stat().st_size / 1e6:.1f} MB). Forms found: {data["forms"]}.')
    others = sorted(p.name for p in a.out.glob('*.style.json') if p.name[:-len('.style.json')] not in raw)
    if others:
        print(f'Also in this folder, not changed: {", ".join(others)}.')
    print(f'\nRESULT: OK. Wrote {len(raw)} style file(s) to {a.out}.')


if __name__ == '__main__':
    main()
