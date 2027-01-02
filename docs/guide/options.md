# Options

Write options after the text, for example `proofcrew build "your goal" --budget 5`.

| Option | What it does | Works with |
|---|---|---|
| `--budget 20` | Cost limit in US dollars for the whole project | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start) |
| `--hours 12` | Longest time for one run | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start) |
| `--every 30` | Minutes between work log notes | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start) |
| `--parallel 3` | Agents that work at the same time, at most 8 | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start) |
| `--ask` | Show the plan and wait for your yes before building | [build](commands.md#build) |
| `--accept` | With start: ignore the project tests that block the work | [start](commands.md#start) |
| `--level basic` | How much is done: basic, standard, complete or enterprise. Without it, complete | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start) |
| `--mode balanced` | Which models work with Claude Code: fast, balanced, best or own. Without it, balanced | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start) |
| `--step-ai STEP=TOOL:MODEL` | The model for one step: plan, design, hard, code, repair, test, judge, review, exam or small. You can use it several times | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start) |
| `--no-extras` | Basic and Standard: only what you asked for, without the features that people expect | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start) |
| `--no-kit` | Start without the design kit | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start) |
| `--skip panel,compare` | Stages to leave out: research, product, architecture, threats, design, attack, panel, compare, code, screens, safety, kit, guides, exam | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start) |
| `--with exam` | Stages to add to the level, with the same names | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start) |
| `--tools grafana,jira` | Tools that you already work with. The crew fits the product to them | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start) |
| `--change` | With access: ask for everything again | [access](commands.md#access) |
| `--simple` | A small plan with only what you asked for. No product brief, architecture, security plan, comparison, code review, safety check or guides | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start) |
| `--no-panel` | Skip the User lab, which reviews flow and screens (saves money) | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start) |
| `--no-exam` | Skip the final exam by Edith (saves money) | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start) |
| `--brutal` | The full test lab in every phase, and a second attack after the fixes | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start) |
| `--ai TOOL:MODEL` | Who thinks for everybody, for example ollama:qwen3.8:27b or claude | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start), [try](commands.md#try) |
| `--plan-ai TOOL:MODEL` | The same, only for the managers | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start), [try](commands.md#try) |
| `--build-ai TOOL:MODEL` | The same, only for the developers | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start), [try](commands.md#try) |
| `--test-ai TOOL:MODEL` | The same, only for the test lab | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start), [try](commands.md#try) |
| `--review-ai TOOL:MODEL` | The same, only for the User lab and Edith | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start), [try](commands.md#try) |
| `--allow-host HOST` | Let agents reach one more website while building. You can use it several times | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start) |
| `--url URL` | With connect: the address of the model service | [connect](commands.md#connect) |
| `--model MODEL` | With connect: the model to use when you write only the short name | [connect](commands.md#connect) |
| `--format openai` | With connect: the language of the service, openai or anthropic. Most services speak openai | [connect](commands.md#connect) |
| `--key-header api-key` | With connect: how the key is sent, bearer, api-key or x-api-key. The usual one is bearer | [connect](commands.md#connect) |
| `--no-key` | With connect: the service needs no key | [connect](commands.md#connect) |
| `--context 128000` | With connect: how many tokens the model can hold | [connect](commands.md#connect) |
| `--price IN,OUT` | With connect: dollars for one million tokens in and out, so the cost can be counted and limited | [connect](commands.md#connect) |
| `--command "PROGRAM {prompt}"` | With connect: the command that gives an agent tool one job | [connect](commands.md#connect) |
| `--stdin` | With connect: the tool reads the job from the standard input, so the command has no {prompt} | [connect](commands.md#connect) |
| `--folder FOLDER` | With connect: a folder in your home folder where the tool keeps its sign-in. You can use it several times | [connect](commands.md#connect) |
| `--pass-env NAME` | With connect: a variable that the tool may see, for example its key. You can use it several times | [connect](commands.md#connect) |
| `--title TEXT` | With connect: the name that people see | [connect](commands.md#connect) |
| `--remove` | With connect or access: delete the saved connection or keys from this computer | [access](commands.md#access), [connect](commands.md#connect) |
| `--log FILE` | With watch: read the log file of the app | [watch](commands.md#watch) |
| `--webhook URL` | Also send news to Slack, Discord or ntfy.sh, for example to your phone | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start) |
| `--no-sandbox` | Turn off protection. Only inside a container or a virtual machine | [build](commands.md#build), [plan](commands.md#plan), [start](commands.md#start), [try](commands.md#try) |
| `--yes` | With update: do not ask, for scripts | [update](commands.md#update) |
| `--help` or `-h` | Show the help | every command |
| `--version` or `-v` | Show the version | every command |
