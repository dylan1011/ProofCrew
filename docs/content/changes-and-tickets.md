---
title: Ask for changes
description: Use a ticket for work, the chat for a rule, and a plan change before the build.
---
| When | Use | Example |
|---|---|---|
| Before the build begins | `proofcrew change` | `proofcrew change "Use SQLite"` |
| Something is wrong or missing | `proofcrew ticket` | `proofcrew ticket "The date is wrong after midnight"` |
| A rule for all work from now on | `proofcrew say` | `proofcrew say "Prices are always in euros"` |

You can write tickets and messages in the office too, under **Chat and team**.

## Write a ticket that gets fixed

Say what you did, what happened, and what you expected:

```sh
proofcrew ticket "I booked 10:00 on two phones at the same moment. Both got a yes. The second one must get a message that the time is taken."
```

Tickets are done after the phases. They pass the same tests as all other work.

## Change a finished project

```sh
proofcrew ticket "Add a page where the owner can block a day"
proofcrew start
```

## Ideas that wait for you

The User lab can suggest bigger ideas. They are not built by themselves. You find them in the office under **All sections**, and in the report. To build one, write it as a ticket.
