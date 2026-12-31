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
        H --> I["Pick one sample.<br/>Mix it with a similar sample."]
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

The sheet name sets the style of the sample: handwriting or cursive. The model keeps the two styles apart. All the steps below use one style only.

## 2. Forms

You possibly write one letter in different ways. The demo handwriting has two types of *a*. The model puts each type into its own group. This group is a **form**.

The model also keeps the count. If 8 of 12 samples are form 1, the app uses form 1 about 67% of the time.

Samples with a different number of strokes always go into different forms.

## 3. New letters

The app does these steps for each letter:

1. It picks a form.
2. It picks one sample from that form.
3. It finds a similar sample in the same form, if there is one.
4. It mixes the two samples. The first sample has the larger effect.

The result is close to your handwriting, but it is not an exact copy.

## 4. Words

The app divides each word at random. It uses letters and combos that have three or more samples. For example, it can make *station* in these ways:

- `st` + `at` + `ion`
- `st` + `a` + `tion`

A word with fewer, longer pieces is more likely. Combos keep the natural space and joins that you wrote. The app uses only the combos that you recorded.

The app then moves each piece to the left until it almost touches the piece before it. This makes the word look natural. It does not change the space inside a combo.

You can adjust this. Use **Letter tracking** to change the space between pieces.

## 5. Draw again

Each word has a random number, called a **seed**. The same seed always makes the same word. **Rewrite selection** and **Regenerate all** use new seeds.
