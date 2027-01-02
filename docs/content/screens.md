---
title: Good screens
description: The design kit, the code check and the UI judge, and how your opinion makes the next product better.
---
An AI that invents every color and every button again makes a page that looks like all the others. So a new product with screens starts with finished parts, and a judge looks at the result.

## The design kit

Every new web product gets the folder `design/`, with one CSS file, a finished example and a short guide for the agents. It holds colors, text sizes, spacing, buttons, forms, tables, empty states and messages. It has a light and a dark mode and a phone layout, and every text can be read on its background.

Marcus chooses one of four styles in the plan:

| Style | Fits |
|---|---|
| Clear | Everyday tools and apps |
| Ledger | Business, money, tables and admin work |
| Studio | Reading, culture, shops and personal products |
| Night | Developer tools, monitoring and games |

To change it, write for example `Use the style Studio` while the plan waits for your yes. A project that already has its own CSS keeps it. To start without the kit, add `--no-kit`.

## The code check

After every phase, a program reads the code. It finds:

- buttons and links that do nothing
- colors and text sizes that are not from the kit
- unfinished work, example text, and tests that were switched off
- the same long code in two places, and files that nobody uses

The developers run the same check before they finish. So most mistakes are repaired in the same job, and that is cheaper than a new one. One or two small places do not start a repair. They wait for the code review and are in the report.

Dead buttons and unfinished work keep the release closed. If a place is right as it is, a developer can write `proofcrew-ok:` with the reason in the line before. The report lists every such place.

## The UI judge

When all phases are built, a browser takes pictures on a computer and on a phone. Henrik compares them with the example of the kit and answers ten fixed questions, such as: "Is it clear within five seconds what to do first?"

- Every answer needs a picture. An answer without a real picture does not count.
- A serious problem goes back to the developers, at most two times.
- If it is still there in the third look, the product is **not ready**.
- The judge needs Chrome, Chromium or Edge on your computer. Without a browser, the report says that nobody judged the screens.

## Your opinion

Try the finished product and say what you think, in the office under **Product** or in the terminal:

```sh
proofcrew good
proofcrew bad "Too many colors on one page"
```

The UI judge looks for these things in your next projects. To repair it in this product, [write a ticket](changes-and-tickets.md).

## What the crew learns

Models forget everything after a job. ProofCrew remembers which mistakes were there on the first try. When the same mistake comes back in three projects, it becomes a short rule for the developers. A rule that does not help is removed again.

```sh
proofcrew lessons
proofcrew lessons "dead button"
```

The first command shows the rules. The second one removes a rule, and it does not come back. All of this stays on your computer.

::: note
The judge is an AI and sees only the first view of each screen. It finds clear mistakes, but it does not have your taste. Always look at the product yourself.
:::
