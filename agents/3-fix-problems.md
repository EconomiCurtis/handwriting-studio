# Task 3. Correct problems

Find the message. Do the action. Then run the command again.

## Messages from `build_model.py`

| Message contains | Cause | Action |
|---|---|---|
| `folder ... does not exist` | The path is wrong | Run the command from the main folder |
| `No SVG files` | The folder is empty, or the files are PDF | Tell the user to export the sheets as SVG |
| `file name has no sheet name` | The file has a different name | Ask which sheet it is. Then rename the file. |
| `not a valid SVG file` | The export is damaged | Tell the user to export again |
| `page shape changed` | The page was cropped, or only the selection was exported | Tell the user to export the full page |
| `ink is filled shapes, not lines` | The pen tool made outlines | Tell the user to use a vector pen tool and write the sheet again |
| `no pen strokes found` | The layer is hidden, or the ink is in the `guides` layer | Tell the user to move the ink to the `handwriting` layer and export again |
| `goes too far out of the box` | The letter is outside its box | Warning only. Tell the user which box. |
| `strokes outside the boxes` | There are marks between the boxes | Warning only |
| `put this file in a folder` | The file is directly in `samples` | Ask the user for the name of the style. Make that folder and move the file. |
| `has handwriting sheets and cursive sheets` | Two styles are in one folder | Move the cursive sheets to a new folder. Ask the user for its name. |
| `no samples for` | A sheet is missing | Warning only. Tell the user which letters. |
| `is not a style file` (from `build_app.py`) | A different JSON file is in the styles folder | Show the user the file name. Ask before you move it. |
| `No style files` (from `build_app.py`) | The styles are not built | Do step 1 of task 2 |
| `Two style files have the name` (from `build_app.py`) | There are two copies of one style | Ask the user which file to keep |

## Problems in the app

| Problem | Cause | Action |
|---|---|---|
| A letter looks plain | It has no samples | Collect samples for that letter |
| A letter has a wrong line | One sample is bad | Use **Explore learned forms**, then **Edit** |
| A letter looks like a different letter | A sample is in the wrong row | Find the sheet and the box. Tell the user to write it again. |
| There is a space inside a combo | The user wrote the combo with a space | Write the combo again, or clear **Use letter combinations** |
| A style is not in the **Style** menu | Its file is not in `my-handwriting/styles` | Do task 2 again |
| **Add style** does not accept a file | It is not a style file, or it is damaged | Read the message below the button. Ask the sender to save the file again. |
| Cursive and handwriting are mixed | The user wrote cursive on a handwriting sheet | Tell the user to write it again on the correct sheet |
| Numbers look plain in cursive | There are no cursive number sheets | This is correct. Do not add handwriting numbers to cursive. |
| The page is old after a new build | The old app file is open | Close the tab. Open the new file. |
| Tails of cursive letters are missing | The app removes long first tails | Build the style files again with `--keep-lead-ins` |

## If the problem is not in this list

1. Run the tests:

   ```bash
   python3 -m unittest discover tests
   ```

2. If the tests fail, the code has a problem. Show the user the output.
3. If the tests pass, the samples have a problem. Tell the user the exact message and the file name.
4. Do not change `build_model.py` to hide an error.
