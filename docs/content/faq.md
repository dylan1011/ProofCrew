---
title: Questions and answers
description: Short answers to common questions.
---
## Does it cost money?

ProofCrew itself costs nothing. The AI can cost money. With free online models or Ollama you pay nothing.

## Can it work without internet?

Only with Ollama, and only when the packages of your project are already on the computer.

## Can I close the terminal?

Yes. The crew works in the background. Keep the computer on.

## Can two projects run at the same time?

Yes, in two folders. They share the limits of your AI. With Ollama this is too slow on a normal computer.

## Does it publish my app?

No. It never pushes, publishes or deploys. You decide that.

## Can I edit the code while it works?

No. Run `proofcrew stop` first, change and commit your code on the branch `proofcrew/build`, and run `proofcrew start`.

## Why do I need Claude Code for free models?

It is only the program that reads files and runs commands. The thinking is done by the model you chose. You need no Claude account.

## Which model is the best?

It changes every month. Measure it: `proofcrew try` tests a model on your computer, and **Cost and control** shows which model did good work in your project.

## Can I use Kimi or another model from OpenRouter?

Yes, every model that can use tools. Write its full name, for example `--build-ai openrouter:company/model`. Names without `:free` cost money.

## Is the code good enough for real users?

Treat it like the work of a new colleague. A person must read it, and you must try the product. See [what is not proved yet](limits.md).
