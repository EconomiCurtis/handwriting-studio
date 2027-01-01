# How sampling works

This page explains how your samples become new text.

```mermaid
flowchart TD
    subgraph S["Sample sheets"]
        A["You write the letter a 12 times"]
    end
    subgraph M["Model"]
        B["Read the pen strokes in each box"] --> C["Change to one scale<br/>and one baseline"]
        C --> D["Compare the shapes"]
        D --> E["Form 1<br/>8 samples, 67%"]
        D --> F["Form 2<br/>4 samples, 33%"]
    end
    subgraph P["App, for each word"]
        G["Divide the word into<br/>letters and combos"] --> H["Pick a form<br/>by how often you use it"]
        H --> I["Pick one sample.<br/>Bend its strokes a little<br/>(Stroke variation)"]
        I --> J["Move it to the left<br/>until it almost touches"]
        J --> K["Word"]
    end
    A --> B
    E --> H
    F --> H
```

![Samples, forms, new letter, new word](images/how-sampling-works.svg)

## 1. Samples

A sample is one box on a sheet. It has one or more pen strokes. For example, the letter *t* usually has two strokes.

Each samples folder is one style, with its own name. Styles stay apart. All the steps below use one style only.

## 2. Forms

You possibly write one letter in different ways. The demo handwriting has two types of *a*. The model puts each type into its own group. This group is a **form**.

The model also keeps the count. If 8 of 12 samples are form 1, the app uses form 1 about 67% of the time.

Samples with a different number of strokes always go into different forms.

All the forms together are a **style**. The tool saves each style in one file. This picture shows some forms from the two demo styles:

![Forms in the demo handwriting and the demo cursive](images/what-is-a-style.svg)

## 3. New letters

The app does these steps for each letter:

1. It picks a form.
2. It picks one sample from that form.
3. If **Stroke variation** is more than 0%, it bends the strokes of that sample.

### Stroke variation

![The same letter y at 0%, 50%, and 100% stroke variation](images/stroke-variation.svg)

The app calculates the change for each letter in this way:

1. It calculates the average shape of the form.
2. It finds the difference between each sample and the average shape.
3. It multiplies each difference by a small random number, and adds them together. This makes a new, smooth change that agrees with how you write.
4. It adds the change to the sample. The slider sets the size of the change.

A form with few samples shows few differences. For these forms, the app also adds slow, smooth bends. Their size comes from all your other letters in the same style. A form with one sample uses only these bends.

The same letters and the same samples stay in place when you move the slider. Only the size of the change is different.

## 4. Words

The app divides each word at random. It uses letters and combos that have three or more samples. For example, it can make *station* in these ways:

- `st` + `at` + `ion`
- `st` + `a` + `tion`

A word with fewer, longer pieces is more likely. Combos keep the natural space and joins that you wrote. The app uses only the combos that you recorded.

The app then moves each piece to the left until it almost touches the piece before it. This makes the word look natural. It does not change the space inside a combo.

You can adjust this. Use **Letter tracking** to change the space between pieces.

## 5. Draw again

Each word has a random number, called a **seed**. The same seed always makes the same word. **Rewrite selection** and **Regenerate all** use new seeds.
