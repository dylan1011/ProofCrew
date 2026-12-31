---
title: See changes and go back
description: Read what each step changed, and return to an earlier point without losing the newer work.
---
## See what was changed

Every task, fix and test is its own step in git. In the office, open **Changes** and press **Show**. In the terminal:

```sh
proofcrew changes
proofcrew changes 1
```

The first command lists the steps, newest first. The second shows the lines that step 1 added and removed.

## Go back

A checkpoint is saved after every phase, ticket and finishing step. It holds the code and the progress together.

```sh
proofcrew stop
proofcrew checkpoints
proofcrew back 3
proofcrew start
```

In the office, use **Changes** and then **Go back**.

| What | After you go back |
|---|---|
| Code, bugs, tests and phases | As they were at the checkpoint |
| Newer code | Safe on its own branch, for example `proofcrew/before-20261228` |
| Money, chat and your settings | Not changed. Money that was spent stays counted |
| Checkpoints after this one | Removed from the list |

To get the newer code again, merge or check out its branch with git.

## When to use it

- The crew went in a wrong direction, and a ticket would cost more than a new try.
- You want to try the same phase with another model. Go back, change the model in **Settings**, and start.
