# Task 2. Build the model and the app

**Before you start:** task 1 must end with `RESULT: OK`.

## Steps

1. Build the model:

   ```bash
   python3 02-model/build_model.py my-handwriting/samples --out my-handwriting/handwriting-model.js --name "My handwriting"
   ```

   The last line must start with `RESULT: OK. Wrote`.

2. Build the app:

   ```bash
   python3 03-app/build_app.py --model my-handwriting/handwriting-model.js --out my-handwriting/handwriting-studio.html
   ```

   The last line must start with `RESULT: OK. Wrote`.

3. Read the line `Forms found in ...` for each style.

   | Styles in the model | Result in the app |
   |---|---|
   | Handwriting only | The app has no style switch |
   | Handwriting and cursive | The app starts with handwriting. The user can switch to cursive. |
   | Cursive only | The app uses cursive |

4. Check that Git ignores the private files:

   ```bash
   git status --short my-handwriting
   ```

   The command must print nothing. If it prints a file, tell the user. Do not commit.

   If the message is `not a git repository`, go to step 5. This is not an error.

5. Tell the user to double-click the app file. Give the full path.

## If the user adds more samples

Do task 1 and task 2 again. Use the same `--name`. The app then keeps the user's text. Letter edits from the old model do not apply to the new model. Tell the user this before you build.

## Done when

- The app file exists.
- The user has the path to the app file.
