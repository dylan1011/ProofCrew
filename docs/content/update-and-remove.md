---
title: Update or remove
description: Install a new version without losing projects, or remove everything.
---
## Update

If you installed ProofCrew with npm, one command is enough:

```sh
proofcrew update
```

It shows what is new and asks for your yes. Then it downloads the file, checks it, and starts the new version one time. If that does not work, the old version comes back. It does nothing while a crew is working, so stop the crew first with `proofcrew stop`, or wait until it is finished.

If you installed it with a file for Windows, Mac or Ubuntu, download the new file and install it in the same way as the first time. The command gives you the address.

Your projects, keys and settings stay. Continue a project with `proofcrew start`.

The office looks for a new version one time a day and sends nothing about you. To stop that, run `proofcrew update off`.

::: note
The check of the file finds a damaged download. It cannot help if somebody takes over the website itself, because the check number comes from the same place.
:::

Read the [changelog](changelog.md) before you update in the middle of a project.

## Remove

::: tabs os
@tab Windows
Open **Settings**, **Apps**, **Installed apps**, and remove **ProofCrew**. Ubuntu and WSL2 stay.
@tab Mac
Move **ProofCrew** from the Applications folder to the Trash. Then run:

```sh
rm -r ~/Library/Application\ Support/ProofCrew ~/.local/bin/proofcrew
```
@tab Ubuntu and Debian
```sh
sudo apt remove proofcrew
```
@tab Codespaces and others
```sh
npm uninstall -g proofcrew
```
:::

Then delete the settings:

```sh
rm -r ~/.proofcrew
```

This deletes your key, the settings and the list of projects. The projects stay. To delete the notes in a project too, run `rm -r .proofcrew` in its folder.
