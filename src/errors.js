// @ts-check
// Every problem that a person can meet has a code. The terminal, the office and the docs all read this one list,
// so an error message always has an explanation, and the explanation cannot be about something that does not exist.

/**
 * @typedef {object} ErrorInfo
 * @property {string} title What happened, in a few words.
 * @property {string} why   The usual cause.
 * @property {string} fix   What to do. Markdown, shown in the docs and as text in the terminal.
 * @property {number} exit  Exit code of the command line: 1 unexpected, 2 wrong input, 3 the computer is not ready, 4 the project is in another state.
 */

/** @type {Readonly<Record<string, ErrorInfo>>} */
export const ERRORS = Object.freeze({
  PC101: { title: 'Unknown command', exit: 2, why: 'The command has a typing mistake or belongs to another version.', fix: 'Run `proofcrew help` to see every command.' },
  PC102: { title: 'Wrong value for an option', exit: 2, why: 'The option needs a number, and it must be above 0.', fix: 'Write only the number, for example `--budget 20`.' },
  PC103: { title: 'A text is missing', exit: 2, why: 'The command needs a goal or a message, but it was empty.', fix: 'Write the text in quotes after the command, for example `proofcrew ticket "The date is wrong"`.' },
  PC104: { title: 'The live app cannot be watched', exit: 2, why: 'The address or the log file is wrong, or the Watcher already works.', fix: 'Use a full address that starts with `http://` or `https://`, and check the path of the log file. To begin again, run `proofcrew watch stop` first.' },
  PC105: { title: 'Unknown AI tool or model', exit: 2, why: 'The name is not in the form `tool:model`, or the model does not belong to this tool.', fix: 'Use a tool from the list in the message. For example `ollama:qwen3.8:27b` or `claude`.' },
  PC106: { title: 'A setting has a wrong value', exit: 2, why: 'A number is outside its limits, or a website name is not complete.', fix: 'Read the allowed values in the message, correct the field and save again.' },
  PC107: { title: 'A variable of the environment is wrong', exit: 2, why: 'A variable such as `PROOFCREW_HOME` has a value that cannot work, or its name has a typing mistake.', fix: 'Correct the variable that is named in the message, or remove it with `unset NAME`.' },
  PC108: { title: 'A connection is not right', exit: 2, why: 'The address, the command or another value of a connected model or tool cannot work.', fix: 'Read the message, correct the value and run `proofcrew connect` again. `proofcrew connect` alone shows everything that is connected.' },
  PC109: { title: 'An answer or access cannot be used', exit: 2, why: 'The question does not exist anymore, the value is empty, or a key was given at a place that the crew can read.', fix: 'Run `proofcrew access` in the folder of the project. It shows everything that is needed and hides what you type.' },
  PC110: { title: 'A risk cannot be closed', exit: 2, why: 'The risk does not exist anymore, or the reason is missing.', fix: 'Open **Risks** in the office and look at the list again. A closed risk needs a reason of a few words, because you read it later in the report.' },
  PC201: { title: 'The computer is not ready', exit: 3, why: 'A program that ProofCrew needs is missing, or the sandbox cannot start.', fix: 'Run `proofcrew doctor`. On Linux and WSL2, run `sudo apt install bubblewrap socat`. If bubblewrap cannot start inside a cloud computer or a container, you can use `--no-sandbox` there. Do not use it on your normal computer.' },
  PC202: { title: 'The AI is not ready', exit: 3, why: 'There is no key, you are not signed in, the model is not downloaded, or it cannot use tools.', fix: 'Follow the message. For OpenRouter, run `proofcrew key`. For Ollama, start the app and pull the model. For other tools, sign in one time in the terminal.' },
  PC203: { title: 'OpenRouter does not accept the key', exit: 3, why: 'The key has a typing mistake, was deleted, or is not an OpenRouter key.', fix: 'Make a new key at openrouter.ai/keys and run `proofcrew key` again.' },
  PC204: { title: 'The key could not be checked', exit: 3, why: 'OpenRouter did not answer. The internet, a company proxy or OpenRouter itself can be the cause.', fix: 'Check the internet and try again. Behind a company proxy, read the network page of the docs.' },
  PC205: { title: 'The website for updates did not answer', exit: 3, why: 'There is no internet, the website is down, or this version does not know its address.', fix: 'Try again later. You can also download the new file and install it as you did the first time. Your projects stay.' },
  PC206: { title: 'The new version was not accepted', exit: 3, why: 'The file is damaged, or it does not fit to what the website says about it.', fix: 'Nothing was changed. Run `proofcrew update` again. If it comes back, tell the people who make ProofCrew.' },
  PC207: { title: 'The update could not be installed', exit: 3, why: 'npm could not replace the program, often because your user may not write in the folder of global programs.', fix: 'Read the message. Download the new file and install it in the same way as the first time.' },
  PC301: { title: 'No project in this folder', exit: 4, why: 'The command was run in another folder, or nothing was built here yet.', fix: 'Go to the project folder with `cd`, or begin with `proofcrew build "your goal"`.' },
  PC302: { title: 'The project is from an old version', exit: 4, why: 'Version 0.1 saved projects in another form.', fix: 'Delete the folder `.proofcrew` inside the project and plan again. Your code stays.' },
  PC303: { title: 'This folder cannot be a project', exit: 4, why: 'You are in your home folder or at the top of the disk. Agents would be able to change too much there.', fix: 'Make a new folder and run the command inside it: `mkdir my-app && cd my-app`.' },
  PC304: { title: 'A project is already in progress here', exit: 4, why: 'One folder holds one project.', fix: 'Run `proofcrew status`. To change something, use `proofcrew ticket`. For another project, use a new folder.' },
  PC305: { title: 'ProofCrew is already working in this folder', exit: 4, why: 'A crew runs in the background.', fix: 'Watch it with `proofcrew office`, or stop it with `proofcrew stop`.' },
  PC306: { title: 'The folder has files but no git project', exit: 4, why: 'Without git, your own files could not be brought back after a change.', fix: 'Run `git init && git add -A && git commit -m "Start"`, or use an empty folder.' },
  PC307: { title: 'You have changes that are not committed', exit: 4, why: 'Your changes would be mixed with the work of the crew.', fix: 'Run `git add -A && git commit -m "My changes"`, then try again.' },
  PC308: { title: 'The project is finished', exit: 4, why: 'There is no open work.', fix: 'Give the crew more work with `proofcrew ticket "what is missing"`.' },
  PC309: { title: 'Another branch is open', exit: 4, why: 'The crew works only on the branch `proofcrew/build`.', fix: 'Run `git checkout proofcrew/build`, then try again.' },
  PC310: { title: 'The folder is inside another git project', exit: 4, why: 'Two git projects in each other cause lost changes.', fix: 'Use the top folder of that project, or a new folder outside of it.' },
  PC311: { title: 'The build branch already exists', exit: 4, why: 'An earlier build left the branch `proofcrew/build`.', fix: 'Merge it, or rename it with `git branch -m proofcrew/build old-build`.' },
  PC312: { title: 'Git reported a problem', exit: 4, why: 'Git could not finish a step. The message shows its own words.', fix: 'Solve the problem that git names, then run the command again. No work of the crew is lost.' },
  PC313: { title: 'The plan can no longer be changed', exit: 4, why: 'The build has already begun.', fix: 'Use `proofcrew ticket` for a change, or `proofcrew say` for a rule.' },
  PC314: { title: 'The saved progress is damaged', exit: 4, why: 'The file `.proofcrew/state.json` was changed by hand, or the disk had a problem.', fix: 'Your code is safe on the branch `proofcrew/build`. Run `proofcrew checkpoints` and then `proofcrew back NUMBER` with the last number. The damaged file is kept as `state.json.damaged`. Without a checkpoint, delete the folder `.proofcrew` and plan again.' },
  PC318: { title: 'Something cannot be saved', exit: 3, why: 'The disk is full, you have no right to write in the folder, or another program uses the file.', fix: 'Make space on the disk and check the rights of the folder in the message. Then run `proofcrew start`. The progress until the last saved step is not lost.' },
  PC319: { title: 'The project comes from a newer version', exit: 4, why: 'An older ProofCrew cannot understand everything that a newer one saved.', fix: 'Install the newest version. Your project was not changed.' },
  PC320: { title: 'An agent left a link instead of a file', exit: 4, why: 'A link can lead to a private file outside of the project, so ProofCrew does not follow it.', fix: 'Nothing was read. The job is tried again by itself. If it comes back, choose another AI for this group.' },
  PC315: { title: 'This checkpoint does not exist', exit: 4, why: 'The number is wrong, or the checkpoint is older than the last 60.', fix: 'Run `proofcrew checkpoints` to see every number.' },
  PC316: { title: 'This step does not belong to the project', exit: 4, why: 'The page is old, or you went back to an earlier checkpoint.', fix: 'Reload the office and open the step again.' },
  PC317: { title: 'The plan is not ready yet', exit: 4, why: 'The crew is still in research and planning.', fix: 'Watch it with `proofcrew office`, and try again when the first phase has begun.' },
  PC401: { title: 'The cost limit was reached', exit: 1, why: 'The project used the money that you allowed.', fix: 'Everything is saved. Continue with a higher limit, for example `proofcrew start --budget 40`.' },
  PC402: { title: 'The time limit was reached', exit: 1, why: 'One run took as long as you allowed.', fix: 'Everything is saved. Continue with `proofcrew start`, or give more time with `--hours`.' },
  PC403: { title: 'The AI model cannot be used', exit: 1, why: 'The sign-in ended, the credit is used up, or the model is gone.', fix: 'Run `proofcrew doctor`, solve what it lists, then run `proofcrew start`. You can also choose another model in Settings.' },
  PC404: { title: 'An agent failed three times', exit: 1, why: 'The model did not give a usable report, or the connection was bad.', fix: 'Run `proofcrew try` to test the model. Choose a stronger one if it fails, then run `proofcrew start`.' },
  PC405: { title: 'The tests of the project still fail', exit: 1, why: 'Six fixes and a meeting did not solve it. The crew stops, because building on a broken base wastes money.', fix: 'Read `proofcrew report`. Give an idea with `proofcrew ticket`, then run `proofcrew start`. To continue without these tests, use `proofcrew start --accept`.' },
  PC406: { title: 'The model is at its limit', exit: 1, why: 'The free requests of the day are used up, or your plan has a limit.', fix: 'Wait until midnight UTC, or test another model with `proofcrew try --ai tool:model`.' },
  PC408: { title: 'The list of dangers is empty', exit: 5, why: 'The security engineer must list what can go wrong before the first line of code. The AI gave no list, also after a second try.', fix: 'Run `proofcrew start` to try again, or choose a stronger model with `--test-ai`. To build without this step, use `proofcrew start --skip threats`.' },
  PC407: { title: 'The work was stopped', exit: 1, why: 'You or another program asked the crew to stop.', fix: 'Everything is saved. Continue with `proofcrew start`.' },
  PC500: { title: 'Unexpected problem', exit: 1, why: 'This is probably a mistake in ProofCrew.', fix: 'Run `proofcrew support`. It writes a file without your code and without secrets that helps to find the cause.' },
  PC501: { title: 'The office did not start', exit: 1, why: 'Another program or a security tool can block a local port.', fix: 'Run `proofcrew log` and read the last lines, then try `proofcrew office` again.' },
  PC502: { title: 'The project is not on the list', exit: 4, why: 'The office opens only projects that were started on this computer.', fix: 'Run `proofcrew office` inside the folder of that project one time.' },
  PC503: { title: 'The office got an unknown request', exit: 2, why: 'The office page is older than the program.', fix: 'Reload the page. If it stays, close it and run `proofcrew office` again.' },
  PC504: { title: 'The product did not start', exit: 1, why: 'The start command failed, the product needs internet, or it opened no page.', fix: 'Read its last words in the message. Give them to the crew with `proofcrew ticket`. Products without a web page cannot be shown here.' },
});

/** A problem with a known cause. Its message is written for people and is safe to show. */
export class ProofCrewError extends Error {
  /**
   * @param {string} code One of the codes in ERRORS.
   * @param {string} message
   * @param {{ cause?: unknown }} [options]
   */
  constructor(code, message, options) {
    super(message, options);
    if (!Object.hasOwn(ERRORS, code)) throw new TypeError(`There is no error code ${code}`);
    this.name = 'ProofCrewError';
    /** @type {string} */
    this.code = code;
  }
  get exit() { return /** @type {ErrorInfo} */ (ERRORS[this.code]).exit; }
}

/** @param {string} code @param {string} message @param {unknown} [cause] */
export const fail = (code, message, cause) => new ProofCrewError(code, message, cause === undefined ? undefined : { cause });

/** The help for one code as text for the terminal, or null. @param {string} code */
export function explain(code) {
  const id = code.trim().toUpperCase();
  const info = Object.hasOwn(ERRORS, id) ? ERRORS[id] : undefined;
  return info ? `${id}: ${info.title}\n\nWhy: ${info.why}\nWhat to do: ${info.fix.replaceAll('`', '')}` : null;
}
