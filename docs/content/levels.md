---
title: Choose how much is done
description: Four levels and fourteen single stages, so a small idea does not cost as much as a large product.
---
Not every idea needs the complete crew. You choose a level, and you can switch every stage on or off. Each stage costs AI jobs, so fewer stages cost less money, time and power.

## The four levels

{{levels}}

The numbers are for a project of a usual size and without repairs. A real project can need more. They are jobs, not dollars, because each AI has its own price.

```sh
proofcrew build "a page that counts words" --level basic
```

Without `--level`, ProofCrew uses **Complete**, or the defaults that you saved in the office.

## Features that you did not ask for

People expect more than the one sentence says. **Basic** adds 3 to 5 small features, such as edit, search and undo. **Standard** adds 8 to 12, such as filters, an overview, import and export. The plan lists them under "Added for you", and you can take out what you do not want before the build. For only your own words, add `--no-extras`.

## The stages

Planning, building and the tests of the project itself are always on. Everything else is your choice:

{{stages}}

Start from a level and change single stages:

```sh
proofcrew build "a booking page" --level basic --with exam,attack
proofcrew build "a booking app" --skip panel,compare
```

In the office, open **Projects**. The form shows how many AI jobs your choice needs. The plan then shows the numbers for your real project, before anything is built when you use `--ask`.

## Change it later

Open **Settings**, then **Stages**. You can switch a stage on or off while the crew works. Research, Product brief, Architecture, Security plan, Design and the size of the plan count only while the plan is made.

For the next start in the terminal:

```sh
proofcrew start --skip panel
```

## What you give up

The report always lists the stages that were not done, so nobody believes that something was checked. With **Basic**, no tester attacks the product. Do not give such a product to real users before you added `attack` and `exam`.
