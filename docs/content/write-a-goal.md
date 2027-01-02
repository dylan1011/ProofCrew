---
title: Write a good goal
description: What to say, what to leave out, and examples of weak and strong goals.
---
The crew asks you nothing while it works. So the goal is the most important thing you write. Edith also makes her secret final exam from it.

A short goal is fine. The crew finds out what people expect from such a product, for example history, accounts and settings, see [From a goal to a finished product](quality.md). Your words decide what is special about yours.

## Say these four things

1. **Who uses it.** "The owner of a hair salon and her customers."
2. **What they can do**, step by step. "Customers choose a service, a day and a free time."
3. **Rules that must be true.** "Two people can never book the same time."
4. **What it does not need.** "No payments and no accounts."

## Weak and strong goals

| Weak | Strong | Why |
|---|---|---|
| A booking app | Customers book a time without an account. The owner sees all bookings of a day | Says who does what |
| It must be fast | The list with 10,000 bookings opens in less than one second | Can be tested |
| Modern design | Large text and few colors, for people who do not use computers much | Says who it is for |
| Secure login | Sign in with email and password. After 5 wrong tries, wait 15 minutes | A rule and not a wish |

## Add technical wishes only when they matter

The managers choose the tools and explain why. Name a tool only when you need it, for example because your company uses it: "Use Python, FastAPI and PostgreSQL."

Never write passwords, keys or data about real people in a goal. The text is sent to the AI.

## Long goals

Put a long goal in a file and send its text:

```sh
proofcrew build "$(cat goal.txt)" --ask
```

Keep `goal.txt` outside the project folder, or commit it first.

## Big projects

Give a higher limit, because a complete product needs many steps. To check your idea first, add `--level basic`. That builds a small version with your wish and a few features that people expect, see [levels](levels.md). You can add more with [tickets](changes-and-tickets.md).
