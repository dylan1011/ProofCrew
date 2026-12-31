---
title: Build your first project
description: A tutorial from an empty folder to a finished booking page. You need about 10 minutes, and the crew needs a few hours.
---
In this tutorial, the crew builds a booking page for a hair salon. You learn how to give a goal, follow the work and take the result.

You need a finished [setup](install.md), and `proofcrew try` must have passed.

::: tip You can do this without the terminal too
Run `proofcrew office`, write the goal, choose **Standard** and **Show me the plan first**, and press **Start the crew**. Then go on with step 3 in the office.
:::

## 1. Make an empty folder

```sh
mkdir salon && cd salon
```

One folder holds one project. ProofCrew refuses to work in your home folder.

## 2. Give the goal

`--level standard` keeps this first try small. Without it, the crew builds a complete product and needs much more time, see [From a goal to a finished product](quality.md).

```sh
proofcrew build "A booking page for a hair salon. Customers choose a service, a day and a free time, and write their name and phone number. The owner sees all bookings of a day. Two people can never book the same time. No payments and no customer accounts." --level standard --ask --budget 5 --hours 3
```

- `--ask` shows the plan before anything is built.
- `--budget 5` stops the work at about $5. Free models do not use this money.
- `--hours 3` stops the run after 3 hours.

If you use another AI than the free models, add it, for example `--ai claude`.

## 3. Read the plan

After a few minutes you see the plan: the choices, the phases, the people and the commands that will run on your computer. Now you can:

- Type `yes` to begin.
- Write what to change, for example `Use SQLite`. The plan is made again.
- Type `no` to leave. The plan is saved, and `proofcrew start` begins it later.

## 4. Follow the work

The terminal prints a link to the office. Open it. You can close the terminal now.

People at a desk are working, and you can point at a person to see the task. You do not have to do anything. If you want one line in the terminal:

```sh
proofcrew status
```

## 5. Read the result

```sh
proofcrew report
```

The first lines say if the product is ready for your review, or **NOT ready for release** with the reason. Then try it yourself in a safe copy, and book a time:

```sh
proofcrew preview
```

## 6. Take the result

The crew worked on its own git branch. When you like the result, merge it. A new folder may have `master` and not `main`:

```sh
git checkout main
git merge proofcrew/build
```

If git says that `main` does not exist, make it from the finished work with `git checkout -b main proofcrew/build`.

## What you learned

You gave a goal, approved a plan, followed the crew and took the result. Next:

- [Write a good goal](write-a-goal.md), because the goal decides the quality.
- [Ask for changes](changes-and-tickets.md) when something is wrong or missing.
- [How a phase passes](testing.md), to know what "tested" means here.
