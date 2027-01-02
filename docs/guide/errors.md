# Error codes

Each error has a code. The terminal explains it too, without internet:

```sh
proofcrew explain PC301
```

## Wrong input

Exit code 2. Nothing was changed. Correct the command and run it again.

### PC101: Unknown command

**Why:** The command has a typing mistake or belongs to another version.

**What to do:** Run `proofcrew help` to see every command.

### PC102: Wrong value for an option

**Why:** The option needs a number, and it must be above 0.

**What to do:** Write only the number, for example `--budget 20`.

### PC103: A text is missing

**Why:** The command needs a goal or a message, but it was empty.

**What to do:** Write the text in quotes after the command, for example `proofcrew ticket "The date is wrong"`.

### PC104: The live app cannot be watched

**Why:** The address or the log file is wrong, or the Watcher already works.

**What to do:** Use a full address that starts with `http://` or `https://`, and check the path of the log file. To begin again, run `proofcrew watch stop` first.

### PC105: Unknown AI tool or model

**Why:** The name is not in the form `tool:model`, or the model does not belong to this tool.

**What to do:** Use a tool from the list in the message. For example `ollama:qwen3.8:27b` or `claude`.

### PC106: A setting has a wrong value

**Why:** A number is outside its limits, or a website name is not complete.

**What to do:** Read the allowed values in the message, correct the field and save again.

### PC107: A variable of the environment is wrong

**Why:** A variable such as `PROOFCREW_HOME` has a value that cannot work, or its name has a typing mistake.

**What to do:** Correct the variable that is named in the message, or remove it with `unset NAME`.

### PC108: A connection is not right

**Why:** The address, the command or another value of a connected model or tool cannot work.

**What to do:** Read the message, correct the value and run `proofcrew connect` again. `proofcrew connect` alone shows everything that is connected.

### PC109: An answer or access cannot be used

**Why:** The question does not exist anymore, the value is empty, or a key was given at a place that the crew can read.

**What to do:** Run `proofcrew access` in the folder of the project. It shows everything that is needed and hides what you type.

### PC110: A risk cannot be closed

**Why:** The risk does not exist anymore, or the reason is missing.

**What to do:** Open **Risks** in the office and look at the list again. A closed risk needs a reason of a few words, because you read it later in the report.

## The computer or the AI is not ready

Exit code 3. `proofcrew doctor` shows all problems of this kind together.

### PC201: The computer is not ready

**Why:** A program that ProofCrew needs is missing, or the sandbox cannot start.

**What to do:** Run `proofcrew doctor`. On Linux and WSL2, run `sudo apt install bubblewrap socat`. If bubblewrap cannot start inside a cloud computer or a container, you can use `--no-sandbox` there. Do not use it on your normal computer.

### PC202: The AI is not ready

**Why:** There is no key, you are not signed in, the model is not downloaded, or it cannot use tools.

**What to do:** Follow the message. For OpenRouter, run `proofcrew key`. For Ollama, start the app and pull the model. For other tools, sign in one time in the terminal.

### PC203: OpenRouter does not accept the key

**Why:** The key has a typing mistake, was deleted, or is not an OpenRouter key.

**What to do:** Make a new key at openrouter.ai/keys and run `proofcrew key` again.

### PC204: The key could not be checked

**Why:** OpenRouter did not answer. The internet, a company proxy or OpenRouter itself can be the cause.

**What to do:** Check the internet and try again. Behind a company proxy, read the network page of the docs.

### PC205: The website for updates did not answer

**Why:** There is no internet, the website is down, or this version does not know its address.

**What to do:** Try again later. You can also download the new file and install it as you did the first time. Your projects stay.

### PC206: The new version was not accepted

**Why:** The file is damaged, or it does not fit to what the website says about it.

**What to do:** Nothing was changed. Run `proofcrew update` again. If it comes back, tell the people who make ProofCrew.

### PC207: The update could not be installed

**Why:** npm could not replace the program, often because your user may not write in the folder of global programs.

**What to do:** Read the message. Download the new file and install it in the same way as the first time.

## The project is in another state

Exit code 4. Nothing was changed.

### PC301: No project in this folder

**Why:** The command was run in another folder, or nothing was built here yet.

**What to do:** Go to the project folder with `cd`, or begin with `proofcrew build "your goal"`.

### PC302: The project is from an old version

**Why:** Version 0.1 saved projects in another form.

**What to do:** Delete the folder `.proofcrew` inside the project and plan again. Your code stays.

### PC303: This folder cannot be a project

**Why:** You are in your home folder or at the top of the disk. Agents would be able to change too much there.

**What to do:** Make a new folder and run the command inside it: `mkdir my-app && cd my-app`.

### PC304: A project is already in progress here

**Why:** One folder holds one project.

**What to do:** Run `proofcrew status`. To change something, use `proofcrew ticket`. For another project, use a new folder.

### PC305: ProofCrew is already working in this folder

**Why:** A crew runs in the background.

**What to do:** Watch it with `proofcrew office`, or stop it with `proofcrew stop`.

### PC306: The folder has files but no git project

**Why:** Without git, your own files could not be brought back after a change.

**What to do:** Run `git init && git add -A && git commit -m "Start"`, or use an empty folder.

### PC307: You have changes that are not committed

**Why:** Your changes would be mixed with the work of the crew.

**What to do:** Run `git add -A && git commit -m "My changes"`, then try again.

### PC308: The project is finished

**Why:** There is no open work.

**What to do:** Give the crew more work with `proofcrew ticket "what is missing"`.

### PC309: Another branch is open

**Why:** The crew works only on the branch `proofcrew/build`.

**What to do:** Run `git checkout proofcrew/build`, then try again.

### PC310: The folder is inside another git project

**Why:** Two git projects in each other cause lost changes.

**What to do:** Use the top folder of that project, or a new folder outside of it.

### PC311: The build branch already exists

**Why:** An earlier build left the branch `proofcrew/build`.

**What to do:** Merge it, or rename it with `git branch -m proofcrew/build old-build`.

### PC312: Git reported a problem

**Why:** Git could not finish a step. The message shows its own words.

**What to do:** Solve the problem that git names, then run the command again. No work of the crew is lost.

### PC313: The plan can no longer be changed

**Why:** The build has already begun.

**What to do:** Use `proofcrew ticket` for a change, or `proofcrew say` for a rule.

### PC314: The saved progress is damaged

**Why:** The file `.proofcrew/state.json` was changed by hand, or the disk had a problem.

**What to do:** Your code is safe on the branch `proofcrew/build`. Run `proofcrew checkpoints` and then `proofcrew back NUMBER` with the last number. The damaged file is kept as `state.json.damaged`. Without a checkpoint, delete the folder `.proofcrew` and plan again.

### PC318: Something cannot be saved

**Why:** The disk is full, you have no right to write in the folder, or another program uses the file.

**What to do:** Make space on the disk and check the rights of the folder in the message. Then run `proofcrew start`. The progress until the last saved step is not lost.

### PC319: The project comes from a newer version

**Why:** An older ProofCrew cannot understand everything that a newer one saved.

**What to do:** Install the newest version. Your project was not changed.

### PC320: An agent left a link instead of a file

**Why:** A link can lead to a private file outside of the project, so ProofCrew does not follow it.

**What to do:** Nothing was read. The job is tried again by itself. If it comes back, choose another AI for this group.

### PC315: This checkpoint does not exist

**Why:** The number is wrong, or the checkpoint is older than the last 60.

**What to do:** Run `proofcrew checkpoints` to see every number.

### PC316: This step does not belong to the project

**Why:** The page is old, or you went back to an earlier checkpoint.

**What to do:** Reload the office and open the step again.

### PC317: The plan is not ready yet

**Why:** The crew is still in research and planning.

**What to do:** Watch it with `proofcrew office`, and try again when the first phase has begun.

## The work stopped

The progress is saved. `proofcrew start` continues after the problem is solved.

### PC401: The cost limit was reached

**Why:** The project used the money that you allowed.

**What to do:** Everything is saved. Continue with a higher limit, for example `proofcrew start --budget 40`.

### PC402: The time limit was reached

**Why:** One run took as long as you allowed.

**What to do:** Everything is saved. Continue with `proofcrew start`, or give more time with `--hours`.

### PC403: The AI model cannot be used

**Why:** The sign-in ended, the credit is used up, or the model is gone.

**What to do:** Run `proofcrew doctor`, solve what it lists, then run `proofcrew start`. You can also choose another model in Settings.

### PC404: An agent failed three times

**Why:** The model did not give a usable report, or the connection was bad.

**What to do:** Run `proofcrew try` to test the model. Choose a stronger one if it fails, then run `proofcrew start`.

### PC405: The tests of the project still fail

**Why:** Six fixes and a meeting did not solve it. The crew stops, because building on a broken base wastes money.

**What to do:** Read `proofcrew report`. Give an idea with `proofcrew ticket`, then run `proofcrew start`. To continue without these tests, use `proofcrew start --accept`.

### PC406: The model is at its limit

**Why:** The free requests of the day are used up, or your plan has a limit.

**What to do:** Wait until midnight UTC, or test another model with `proofcrew try --ai tool:model`.

### PC408: The list of dangers is empty

**Why:** The security engineer must list what can go wrong before the first line of code. The AI gave no list, also after a second try.

**What to do:** Run `proofcrew start` to try again, or choose a stronger model with `--test-ai`. To build without this step, use `proofcrew start --skip threats`.

### PC407: The work was stopped

**Why:** You or another program asked the crew to stop.

**What to do:** Everything is saved. Continue with `proofcrew start`.

## ProofCrew or the office

Problems of the program itself.

### PC500: Unexpected problem

**Why:** This is probably a mistake in ProofCrew.

**What to do:** Run `proofcrew support`. It writes a file without your code and without secrets that helps to find the cause.

### PC501: The office did not start

**Why:** Another program or a security tool can block a local port.

**What to do:** Run `proofcrew log` and read the last lines, then try `proofcrew office` again.

### PC502: The project is not on the list

**Why:** The office opens only projects that were started on this computer.

**What to do:** Run `proofcrew office` inside the folder of that project one time.

### PC503: The office got an unknown request

**Why:** The office page is older than the program.

**What to do:** Reload the page. If it stays, close it and run `proofcrew office` again.

### PC504: The product did not start

**Why:** The start command failed, the product needs internet, or it opened no page.

**What to do:** Read its last words in the message. Give them to the crew with `proofcrew ticket`. Products without a web page cannot be shown here.
