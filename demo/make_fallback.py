"""Write the plain backup alphabet that the app uses for characters without samples.

You do not need to run this. The output is 03-app/src/fallback-glyphs.js.
"""
import json
from pathlib import Path

import demo_hand as hand

glyphs = {c: [[[round(x, 3), round(y, 3)] for x, y in s] for s in hand.write(c)] for c in hand.PRINT}
out = Path(__file__).resolve().parent.parent / '03-app' / 'src' / 'fallback-glyphs.js'
out.write_text('// Made by demo/make_fallback.py from the invented demo alphabet.\nwindow.FALLBACK_GLYPHS='
               + json.dumps(glyphs, separators=(',', ':')) + ';\n', encoding='utf-8')
print('Wrote', out.name)
