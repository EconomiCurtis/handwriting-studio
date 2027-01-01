# Demo

The demo handwriting is invented. A program made it from simple shapes. No person wrote it. It has two styles, `Demo handwriting` and `Demo cursive`. Use **Style** in the app to switch between them.

| File | Contents |
|---|---|
| `handwriting-studio-demo.html` | The app with the demo handwriting. Download it and double-click it. |
| `example-output.svg` | A page that the app exported |
| `samples/` | Completed demo sheets, one folder for each style |
| `styles/` | The style files from these sheets. You can open them in the app with **Add style**. |
| `demo_hand.py` | The shapes of the demo letters |
| `make_demo_samples.py` | Writes the demo letters on the blank sheets |
| `make_fallback.py` | Writes the backup alphabet for the app |

To build the demo again, run these commands in the main folder:

```bash
python3 demo/make_demo_samples.py
python3 02-model/build_model.py demo/samples --out demo/styles
python3 03-app/build_app.py --styles demo/styles --out demo/handwriting-studio-demo.html
```
