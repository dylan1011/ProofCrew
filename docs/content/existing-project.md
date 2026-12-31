---
title: Use a project that you already have
description: Let the crew work on existing code without risk for your own branches.
---
## Before you begin

ProofCrew works only in the top folder of a git project, and only when all your changes are committed. This protects your own work.

```sh
cd my-project
git status
git add -A && git commit -m "Before ProofCrew"
```

## Say what must stay

The crew reads the code, but it does not know what matters to you. Write it in the goal:

```sh
proofcrew build "This is a running shop. Add a page with the order history for signed-in customers. Do not change the checkout, the database tables that exist, or the public API." --ask
```

Use `--ask` here. Check the phases and the commands in the plan before you say yes.

## What changes in your project

- A new branch `proofcrew/build`. Your other branches are not changed.
- A folder `proofcrew-tests` with the tests that proved bugs. Keep it, because it stops old bugs from coming back.
- A folder `.proofcrew` with notes. Git ignores it.

## Check the result

```sh
git diff main...proofcrew/build --stat
git diff main...proofcrew/build
```

Use the name of your own branch if it is not `main`. Let a person read the changes before you merge them.

## Undo everything

```sh
git checkout main
git branch -D proofcrew/build
rm -r .proofcrew
```
