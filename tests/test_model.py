"""Tests for the sheets and the model builder. Run: python3 -m unittest discover tests"""
import json
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / '02-model' / 'build_model.py'
sys.path[:0] = [str(ROOT / '02-model'), str(ROOT / 'demo')]
import build_model as bm  # noqa: E402
import demo_hand as hand  # noqa: E402

CURSIVE = ROOT / 'demo/samples/Demo cursive'
DEMO = (ROOT / 'demo/samples/Demo handwriting/letters-lower-1-demo.svg').read_text(encoding='utf-8')


def run(files, *args):
    """Put each sheet in a style folder, run the tool, and return {kind: style}. A name with "/" sets its own folder."""
    with tempfile.TemporaryDirectory() as tmp:
        for name, svg in files.items():
            f = Path(tmp, 'samples', name if '/' in name else f'{"My cursive" if "cursive" in name else "My handwriting"}/{name}')
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(svg, encoding='utf-8')
        out = Path(tmp) / 'styles'
        p = subprocess.run([sys.executable, str(BUILD), str(Path(tmp) / 'samples'), *(args or ['--out', str(out)])], capture_output=True, text=True)
        styles = [(f.name, json.loads(f.read_text(encoding='utf-8'))) for f in sorted(out.glob('*'))]
        for name, style in styles:
            assert name == style['name'] + '.style.json'
        return p.returncode, p.stdout, {s['kind']: s for _, s in styles} or None


class Sheets(unittest.TestCase):
    def test_all_keyboard_characters(self):
        info = json.loads((ROOT / '01-sample-collection/sheets.json').read_text(encoding='utf-8'))
        labels = {r['label'] for k, s in info['sheets'].items() if k.startswith('letters') for r in s['rows']}
        self.assertEqual(labels, {chr(c) for c in range(33, 127)})
        for name, s in info['sheets'].items():
            svg = next((ROOT / '01-sample-collection/sheets').rglob(name + '.svg')).read_text(encoding='utf-8')
            self.assertIn('width="8.5in" height="11in"', svg)
            for r in s['rows']:
                self.assertLessEqual(r['x'] + r['n'] * r['w'], 780.1)
                self.assertLess(r['y'] + r['h'], 1000)

    def test_blank_sheet_has_no_ink(self):
        svg = next((ROOT / '01-sample-collection/sheets').rglob('letters-lower-1.svg')).read_text(encoding='utf-8')
        code, out, _ = run({'letters-lower-1.svg': svg})
        self.assertEqual(code, 1)
        self.assertIn('no pen strokes', out)
        # The guides must not become ink when an app removes the layer names.
        code, out, _ = run({'letters-lower-1.svg': svg.replace('id="guides"', '').replace('inkscape:label="guides"', '')})
        self.assertIn('no pen strokes', out)
        # PDF import can change a guide color a little.
        code, out, _ = run({'letters-lower-1.svg': svg.replace('id="guides"', '').replace('inkscape:label="guides"', '').replace('#3c8fc9', '#3d90c7')})
        self.assertIn('no pen strokes', out)


class Export(unittest.TestCase):
    def test_same_result_from_other_app_formats(self):
        _, _, base = run({'letters-lower-1.svg': DEMO})
        self.assertEqual(base['handwriting']['counts'], {c: 12 for c in 'abcdefghijk'})
        # Colors in style attributes, capital layer names, other page units, and a group transform.
        other = DEMO.replace('width="8.5in" height="11in"', 'width="100%" height="100%"').replace('id="guides"', 'id="Guides"')
        head, ink = other.split('<g id="handwriting"')
        attrs, ink = ink.split('>', 1)
        ink = ink.replace('"/>', '" style="fill:none;stroke:rgb(0,0,0);stroke-width:1px;"/>')
        moved = head + '<g id="Layer-1" transform="translate(10,-20) scale(2)"><g transform="matrix(.5,0,0,.5,-5,10)">' + ink.replace('</g>', '</g></g>', 1)
        code, out, model = run({'my letters-lower-1 done.svg': moved})
        self.assertEqual(code, 0, out)
        self.assertEqual(model['handwriting']['counts'], base['handwriting']['counts'])
        a, b = (m['handwriting']['glyphs']['b'][0]['samples'][0] for m in (base, model))
        self.assertTrue(all(abs(x - y) < .002 for s, t in zip(a, b) for p, q in zip(s, t) for x, y in zip(p, q)))
        # Colors in CSS classes.
        head, ink = DEMO.split('<g id="handwriting"')
        ink = ink.split('>', 1)[1].replace('<path ', '<path class="st0" ')
        code, out, model = run({'letters-lower-1.svg': head + '<style>.st0{fill:none;stroke:#000;}</style><g>' + ink})
        self.assertEqual(model['handwriting']['counts'], base['handwriting']['counts'], out)

    def test_mistakes_have_clear_messages(self):
        for name, svg, message in (
            ('letters-lower-1.svg', DEMO.replace('viewBox="0 0 816 1056"', 'viewBox="0 0 700 700"'), 'page shape changed'),
            ('scan.svg', DEMO, 'file name has no sheet name'),
            ('letters-lower-1.svg', DEMO.replace('fill="none" stroke="#000"', 'fill="#000" stroke="none"'), 'filled shapes, not lines'),
            ('letters-lower-1.svg', '<svg', 'not a valid SVG'),
        ):
            code, out, model = run({name: svg})
            self.assertEqual((code, model), (1, None))
            self.assertIn(message, out)

    def test_ink_out_of_box_is_not_used(self):
        svg = DEMO.replace('</g>\n</svg>', '<path d="M100 250L190 250"/>\n</g>\n</svg>')
        code, out, model = run({'letters-lower-1.svg': svg})
        self.assertIn('goes too far out of the box', out)
        self.assertEqual(model['handwriting']['counts']['a'], 11)

    def test_repeat_sheets_add_samples(self):
        _, _, model = run({'letters-lower-1-r1.svg': DEMO, 'letters-lower-1-r2.svg': DEMO})
        self.assertEqual(model['handwriting']['counts']['a'], 24)

    def test_path_commands(self):
        ends = {'m1 1l2 0h3v4H0V0z': (1, 1), 'M0 0c1 0 2 1 2 2s1 2 2 2': (4, 4), 'M0 0q1 1 2 0t2 0': (4, 0),
                'M0,0a5 5 0 0110 0': (10, 0), 'M.5.5-1-1': (-1, -1)}
        for d, end in ends.items():
            got = bm.path_strokes(d)[-1][-1]
            self.assertAlmostEqual(got[0], end[0], 5, d)
            self.assertAlmostEqual(got[1], end[1], 5, d)
        self.assertAlmostEqual(min(y for _, y in bm.path_strokes('M0,0a5 5 0 0110 0')[0]), -5, 3)


class Cursive(unittest.TestCase):
    def test_cursive_sheet(self):
        info = json.loads((ROOT / '01-sample-collection/sheets.json').read_text(encoding='utf-8'))
        ink = ''
        for r in info['sheets']['cursive-lower-1']['rows']:
            lead, letter, out = (hand.parse(t)[0] for t in hand.CURSIVE[r['label']])
            for n in range(r['n']):
                ink += f'<path d="{hand.path(lead + letter[1:] + out[1:], 19, r["x"] + n * r["w"] + 25, r["baseline"])}"/>'
        svg = next((ROOT / '01-sample-collection/sheets').rglob('cursive-lower-1.svg')).read_text(encoding='utf-8')
        svg = re.sub(r'></g>\n</svg>', ' fill="none" stroke="#000">' + ink + '</g>\n</svg>', svg)
        code, out, model = run({'cursive-lower-1.svg': svg})
        self.assertEqual(code, 0, out)
        self.assertEqual(model['cursive']['counts'], {c: 8 for c in 'abcdefghijk'})
        self.assertTrue(model['cursive']['trimLeadIns'])

    def test_styles_never_mix(self):
        cursive = (CURSIVE / 'cursive-lower-1-demo.svg').read_text(encoding='utf-8')
        _, _, print_only = run({'letters-lower-1.svg': DEMO})
        _, _, cursive_only = run({'cursive-lower-1.svg': cursive})
        code, out, both = run({'letters-lower-1.svg': DEMO, 'cursive-lower-1.svg': cursive})
        self.assertEqual(code, 0, out)
        self.assertEqual({s['name'] for s in both.values()}, {'My handwriting', 'My cursive'})
        self.assertEqual(both, {**print_only, **cursive_only})

    def test_folder_is_one_style(self):
        cursive = (CURSIVE / 'cursive-lower-1-demo.svg').read_text(encoding='utf-8')
        code, out, styles = run({'Anna/letters-lower-1.svg': DEMO, 'Anna/cursive-lower-1.svg': cursive})
        self.assertEqual((code, styles), (1, None))
        self.assertIn('Each folder is one style', out)
        code, out, styles = run({'./letters-lower-1.svg': DEMO})
        self.assertEqual((code, styles), (1, None))
        self.assertIn('The folder name is the name of your style', out)

    def test_app_has_all_style_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / 'app.html'
            cmd = [sys.executable, str(ROOT / '03-app/build_app.py'), '--out', str(out), '--styles']
            p = subprocess.run([*cmd, str(ROOT / 'demo/styles')], capture_output=True, text=True)
            self.assertEqual(p.returncode, 0, p.stderr)
            self.assertIn('Styles in the app: Demo handwriting, Demo cursive.', p.stdout)
            self.assertEqual(out.read_text(encoding='utf-8'), (ROOT / 'demo/handwriting-studio-demo.html').read_text(encoding='utf-8'))
            p = subprocess.run([*cmd, tmp], capture_output=True, text=True)
            self.assertIn('No style files', p.stderr)


if __name__ == '__main__':
    unittest.main()
