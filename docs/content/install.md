---
title: Install ProofCrew
description: Prepare your computer, install the command, and check that everything works.
---
The download page finds the right file for your computer. You do the setup one time.

::: warning The files for Windows and Mac are new
They were built and checked on Linux, but never opened on a real Windows or Mac. They also have no paid signature yet, so your computer warns you. Only go on when the SHA-256 of your file is the same as on the download page.
:::

## Step 1: Install

::: tabs os
@tab Windows
You need Windows 11, or Windows 10 with version 2004 or newer.

1. Open `ProofCrew-Setup-{{version}}.exe`. If Windows shows "Windows protected your PC", choose **More info**, then **Run anyway**.
2. Answer yes to its questions. It prepares WSL2, the small Linux inside Windows, and installs ProofCrew in it.
3. If WSL2 is new on your computer, restart one time. Then open **ProofCrew** from the Start menu.

It opens the setup, and later the office. Keep its window open while the crew works. To check the file first, run this in PowerShell:

```powershell
Get-FileHash .\ProofCrew-Setup-{{version}}.exe
```

In the next pages, run the commands in **Ubuntu** from the Start menu.
@tab Mac
You need macOS 12 or newer, and [Node.js](https://nodejs.org) 18 or newer.

1. Open `ProofCrew-{{version}}-mac.zip`, and move **ProofCrew** to your Applications folder.
2. Open it. If macOS cannot check the app, open **System Settings**, then **Privacy & Security**, and choose **Open Anyway**.
3. The setup opens in the Terminal. When it is finished, open **ProofCrew** again to see the office.

To check the file first:

```sh
shasum -a 256 ProofCrew-{{version}}-mac.zip
```

The setup window also shows how to use the command `proofcrew` in every Terminal. If Git is missing, run `xcode-select --install`.
@tab Ubuntu and Debian
Run this in the folder with the file. It also installs Node.js, npm, Git and the two programs for the sandbox:

```sh
sudo apt install ./proofcrew_{{version}}_all.deb
```

Ubuntu 22.04 is too old for this file, because its Node.js is too old. Install Node.js 18 or newer first.
@tab Codespaces and others
Use this on Fedora, Arch, and in the browser. For the browser, start the **Blank** template at [github.com/codespaces](https://github.com/codespaces) and drag the file into the file list on the left.

Install Git, `bubblewrap` and `socat` with your package manager. In a Codespace:

```sh
sudo apt-get update && sudo apt-get install -y bubblewrap socat
```

Then, with Node.js 18 or newer:

```sh
npm install -g ./proofcrew-{{version}}.tgz
```

If npm says `EACCES`, your Node.js belongs to the system. Write `sudo` before `npm`. A Codespace stops after 30 minutes without activity, see [Work while you are away](while-away.md#in-a-codespace).
:::

You need about 1 GB of free disk space. [Local models](free-and-local.md) need much more.

## Step 2: Check it

```sh
proofcrew --version
```

You should see `{{version}}`.

## Step 3: Run the setup

The Windows program and the Mac app start it by themselves. Everywhere else, run:

```sh
proofcrew setup
```

It asks one question at a time: the computer, your AI, and the key or sign-in. Then your AI gets a tiny test job. Every command is shown before it runs. You can stop with Ctrl+C and start it again at any time.

::: warning If the test fails, do not start a project
A weak model wastes hours. Choose another one in the setup.
:::

### When the locked room does not work

On your own computer, the setup stops there and says what is missing. In a Codespace or a container, it asks if you want to work without the room. Say yes only when nothing else is on that computer and your key has a credit limit, because agents can then read the key. The crew always shows you the plan first in this case.

## Check it later

`proofcrew doctor` lists what is missing. `proofcrew try` repeats the test job. To set up another tool by hand, see [Choose your AI](choose-ai.md).

## Open the office

```sh
proofcrew office
```

Outside of a project, this opens the list of all your projects. Write one sentence there and press **Start the crew**. You do not need the terminal again.

## Next step

[Build your first project](first-project.md).
