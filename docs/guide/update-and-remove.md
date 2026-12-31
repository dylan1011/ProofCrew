# Update or remove

## Update

Stop the crew in the project folder first:

```sh
proofcrew stop
```

Then download the new file and install it in the same way as the first time. It replaces the old version.

Your projects, key and settings stay. Continue a project with `proofcrew start`.

Read the [changelog](changelog.md) before you update in the middle of a project.

## Remove

**Windows**

Open **Settings**, **Apps**, **Installed apps**, and remove **ProofCrew**. Ubuntu and WSL2 stay.

**Mac**

Move **ProofCrew** from the Applications folder to the Trash. Then run:

```sh
rm -r ~/Library/Application\ Support/ProofCrew ~/.local/bin/proofcrew
```

**Ubuntu and Debian**

```sh
sudo apt remove proofcrew
```

**Codespaces and others**

```sh
npm uninstall -g proofcrew
```

Then delete the settings:

```sh
rm -r ~/.proofcrew
```

This deletes your key, the settings and the list of projects. The projects stay. To delete the notes in a project too, run `rm -r .proofcrew` in its folder.
