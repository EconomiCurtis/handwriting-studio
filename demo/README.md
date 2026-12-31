# Demo

The demo handwriting is invented. A program made it from simple shapes. No person wrote it. It has two styles, handwriting and cursive. Use **Style** in the app to switch between them.

| File | Contents |
|---|---|
| `handwriting-studio-demo.html` | The app with the demo handwriting. Download it and double-click it. |
| `example-output.svg` | A page that the app exported |
| `samples/` | Completed demo sheets |
| `model.js` | The model from these sheets |
| `demo_hand.py` | The shapes of the demo letters |
| `make_demo_samples.py` | Writes the demo letters on the blank sheets |
| `make_fallback.py` | Writes the backup alphabet for the app |

To build the demo again, run these commands in the main folder:

```bash
python3 demo/make_demo_samples.py
python3 02-model/build_model.py demo/samples --out demo/model.js --name "Demo handwriting (invented)"
python3 03-app/build_app.py --model demo/model.js --out demo/handwriting-studio-demo.html
```
