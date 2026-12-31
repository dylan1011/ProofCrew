---
title: Give access to your systems
description: Answers, developer keys and databases. What the crew asks for, and where your secrets stay.
---
Some things only you can give: which database you already have, a key from a developer portal, the address of an API. The plan lists them, and the crew asks you.

The crew never waits for it. It builds with a stand-in, such as a local database, and you connect the real system later.

## See what is needed

Open **Needed from you** in the office. A red number shows what is still open. In the terminal:

```sh
proofcrew access
```

It asks for one thing after the other. Press Enter to skip one.

## Two kinds

| | Answers | Keys, passwords, databases |
|---|---|---|
| Example | "We use PostgreSQL 16" | `DATABASE_URL`, a key for sending email |
| Where you type it | Office or terminal | Only in the terminal, and it stays hidden |
| Who reads it | The crew | Only your finished product. No AI ever sees it |
| Where it is saved | In the project, in `.proofcrew` | In `~/.proofcrew/access`, only for your user |

An answer that looks like a password is refused, because the crew would read it.

If you answer after the work began, the crew gets a ticket to check that the product fits.

## Try it with your real systems

```sh
proofcrew live
```

This starts the finished product with internet and with your keys. It asks for your yes first. `proofcrew preview` never uses your keys.

::: danger Use test accounts
The code was written by AI. With your real access, it can change or delete data in the systems that you connected. Use a test account and an empty database, not the data of real customers.
:::

The crew tested only with stand-ins. The first start with your real system can show new problems. Write them in a [ticket](changes-and-tickets.md), without the key.

## Databases

SQL and NoSQL both work: PostgreSQL, MySQL, SQL Server, MongoDB and others. Name yours in the goal, in `--tools`, or in your answer. The crew then writes for that database, and uses a local one for its tests when this computer has it.

## Delete the keys

```sh
proofcrew access --remove
```

This deletes them only from this computer. Remove them at the service too when you do not need them anymore.
