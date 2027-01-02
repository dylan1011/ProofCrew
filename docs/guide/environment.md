# Environment variables

You need none of them for normal use. They are checked at the start, and a wrong value stops the command with [PC107](errors.md#pc107).

| Variable | Default | What it does |
|---|---|---|
| `PROOFCREW_HOME` | `~/.proofcrew` | Folder for the key, your default settings and the list of projects. It must be a full path. |
| `PROOFCREW_WAIT_MS` | `600000` (10 minutes) | Pause before a model at its limit is asked again, in milliseconds. |
| `PROOFCREW_WATCH_MS` | `30000` (30 seconds) | Time between two checks of a live app, in milliseconds. |
| `PROOFCREW_OPENROUTER_URL` | `https://openrouter.ai/api` | Address of OpenRouter or of a company gateway that speaks the same language. Your key is sent there, so it must begin with `https://`. Only this computer may use `http://`. |
| `PROOFCREW_SITE` | the website of ProofCrew | Another website for `proofcrew update`, for example inside a company. The program that it offers is installed, so use only an address that you trust. |
| `PROOFCREW_CLAUDE_BIN` | `claude` | Another place for the Claude Code program. |
| `PROOFCREW_ANTIGRAVITY_BIN` | `agy` | Another place for the Antigravity program. |
| `PROOFCREW_CORTEX_BIN` | `cortex` | Another place for the Cortex Code program. |
| `PROOFCREW_CODEX_BIN` | `codex` | Another place for the Codex program. |
| `PROOFCREW_CURSOR_BIN` | `cursor-agent` | Another place for the Cursor program. |
| `PROOFCREW_PROJECTS` | `~/proofcrew-projects` | Folder for projects that you begin in the office. It must be a full path. |
| `PROOFCREW_BROWSER` | Chrome, Chromium or Edge | The browser that takes pictures of the screens. `none` switches it off. |
| `OLLAMA_HOST` | `127.0.0.1:11434` | Address of Ollama. It is the same variable that Ollama itself uses. |
| `OLLAMA_CONTEXT_LENGTH` | `65536` | How much text a local model can hold. Set the same value for Ollama itself. |

## Variables of other programs

| Variable | Use |
|---|---|
| `HTTPS_PROXY`, `NODE_USE_ENV_PROXY`, `NODE_EXTRA_CA_CERTS` | Company proxy, see [Network and proxy](network.md) |
| `OLLAMA_MODELS` | Folder of the Ollama models |

Variables with names like `TOKEN`, `SECRET`, `PASSWORD` or `API_KEY` are not passed to the code of your project. For agents, they are removed too, but there is an exception: Claude Code with your Claude account gets your normal environment, and each other tool gets the variables with its own name.
