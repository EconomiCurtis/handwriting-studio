# Task 1. Check the samples

**Input:** SVG files in `my-handwriting/samples/handwriting/` or `my-handwriting/samples/cursive/`.

**Result:** a report that ends with `RESULT: OK`.

## Steps

1. List the files:

   ```bash
   ls my-handwriting/samples/handwriting my-handwriting/samples/cursive
   ```

   If there are no SVG files, stop. Tell the user to do [the sample collection steps](../01-sample-collection/README.md).

2. Check that each file name has a sheet name, for example `letters-lower-1`. If a name is missing, ask the user which sheet it is. Do not guess.

3. Run the check. It reads both folders:

   ```bash
   python3 02-model/build_model.py my-handwriting/samples --check
   ```

4. Read the last line.

   | Last line | Action |
   |---|---|
   | `RESULT: OK...` | Go to step 5 |
   | `RESULT: FAILED...` | Find each `ERROR` line in [3-fix-problems.md](3-fix-problems.md) |

5. Tell the user:
   - the number of sheets and samples for each style
   - the letters with no samples
   - the boxes that were not used, if there are any

## Done when

- The last line is `RESULT: OK`.
- The user knows which letters are missing.
