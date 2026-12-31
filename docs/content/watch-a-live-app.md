---
title: Watch a live app
description: Check an app every 30 seconds, and get a cause and a suggestion when it breaks.
---
ProofCrew does not put your app online. When you have done that, Hana can check it. She is plain code, so checking costs nothing.

## Begin

Run this in the folder of the project:

```sh
proofcrew watch https://my-app.example.com/health
```

In the office, open **Live app** and write the same address there.

If the app runs on this computer, also read its log file:

```sh
proofcrew watch http://localhost:3000/health --log app.log
```

## What counts as a problem

- The app does not answer in 10 seconds, or answers with an error status.
- With `--log`: five new error lines between two checks.

After three failed checks in a row, an incident opens. You get a notification, and Clara looks for the cause one time. That is one AI job of at most $1. She changes nothing. If you agree with her, write a ticket.

## End

```sh
proofcrew watch stop
```

::: warning Private data in logs
When an incident opens, the latest error lines are sent to the AI of the developers. Do not write private data into logs.
:::

The Watcher works only while this computer is on. For an important app, also use a monitoring service that runs somewhere else.
