# Task 2. Build the style files and the app

**Before you start:** task 1 must end with `RESULT: OK`.

## Steps

1. Build the style files:

   ```bash
   python3 02-model/build_model.py my-handwriting/samples --out my-handwriting/styles
   ```

   The last line must start with `RESULT: OK. Wrote`. The folder `my-handwriting/styles` has one file for each style.

2. If the output has the line `Also in this folder, not changed`, show it to the user. These files are from other people, or from styles with an old name. Do not delete them. The app will contain them.

3. Build the app:

   ```bash
   python3 03-app/build_app.py --styles my-handwriting/styles --out my-handwriting/handwriting-studio.html
   ```

   The last line must start with `RESULT: OK. Wrote`. The line before it shows the styles in the app. The first style is the default.

4. Check that Git ignores the private files:

   ```bash
   git status --short my-handwriting
   ```

   The command must print nothing. If it prints a file, tell the user. Do not commit.

   If the message is `not a git repository`, go to step 5. This is not an error.

5. Tell the user to double-click the app file. Give the full path.

## If the user adds more samples

Do task 1 and task 2 again. Use the same folder names and the same `--out` paths. The app then keeps the user's text. Letter edits for a style do not apply after its samples change. Tell the user this before you build.

## If the user has a style file from a different person

Tell the user to click **Add style** in the app. Or put the file in `my-handwriting/styles` and do step 3 again.

## Done when

- The app file exists.
- The user has the path to the app file.
