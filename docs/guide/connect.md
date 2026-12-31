# Connect any AI

ProofCrew has no fixed list of AI. There are two ways in, and together they cover almost everything:

- **A model service**: anything with an API address that speaks like OpenAI or like Anthropic. Online, in your company, or on your own computer.
- **An agent tool**: any program that takes one job in the terminal, works on files, and ends.

After that, it works like the built-in ones: for all groups or one, in the terminal and in the office.

## With only a name

For well-known ones, the address or the command is already there:

```sh
proofcrew connect openai
proofcrew connect opencode
```

It asks for the key, which stays hidden, tries it, and lets you choose from the models that the service offers. Then give it a small test, before a real project:

```sh
proofcrew try --ai openai
proofcrew build "your goal" --ai openai
```

`proofcrew connect` alone shows everything that is connected.

### Model services

| Service | Name | Address |
|---|---|---|
| [OpenAI](https://platform.openai.com/api-keys) | `openai` | `https://api.openai.com/v1` |
| [Anthropic API](https://console.anthropic.com/settings/keys) | `anthropic` | `https://api.anthropic.com` |
| [Google Gemini](https://aistudio.google.com/apikey) | `gemini` | `https://generativelanguage.googleapis.com/v1beta/openai` |
| [xAI](https://console.x.ai) | `xai` | `https://api.x.ai/v1` |
| [Mistral](https://console.mistral.ai/api-keys) | `mistral` | `https://api.mistral.ai/v1` |
| [DeepSeek](https://platform.deepseek.com/api_keys) | `deepseek` | `https://api.deepseek.com/v1` |
| [Moonshot (Kimi)](https://platform.moonshot.ai) | `moonshot` | `https://api.moonshot.ai/v1` |
| [Z.ai (GLM)](https://z.ai) | `zai` | `https://api.z.ai/api/paas/v4` |
| [Alibaba Cloud (Qwen)](https://www.alibabacloud.com/product/modelstudio) | `qwen` | `https://dashscope-intl.aliyuncs.com/compatible-mode/v1` |
| [MiniMax](https://platform.minimax.io) | `minimax` | `https://api.minimax.io/anthropic` |
| [Groq](https://console.groq.com/keys) | `groq` | `https://api.groq.com/openai/v1` |
| [Together AI](https://api.together.ai) | `together` | `https://api.together.xyz/v1` |
| [Fireworks AI](https://fireworks.ai) | `fireworks` | `https://api.fireworks.ai/inference/v1` |
| [Cerebras](https://cloud.cerebras.ai) | `cerebras` | `https://api.cerebras.ai/v1` |
| [Hugging Face](https://huggingface.co/settings/tokens) | `huggingface` | `https://router.huggingface.co/v1` |
| [NVIDIA](https://build.nvidia.com) | `nvidia` | `https://integrate.api.nvidia.com/v1` |
| [Vercel AI Gateway](https://vercel.com/docs/ai-gateway) | `vercel` | `https://ai-gateway.vercel.sh` |
| LM Studio, on your computer | `lmstudio` | `http://127.0.0.1:1234/v1` |
| llama.cpp, on your computer | `llamacpp` | `http://127.0.0.1:8080/v1` |
| vLLM, on your computer | `vllm` | `http://127.0.0.1:8000/v1` |
| LiteLLM, on your computer | `litellm` | `http://127.0.0.1:4000` |

### Agent tools

| Tool | Name | Good to know |
|---|---|---|
| [OpenCode](https://opencode.ai/docs) | `opencode` | Sign in: `opencode auth login`. |
| [GitHub Copilot CLI](https://docs.github.com/copilot/how-tos/copilot-cli) | `copilot` | Sign in: `copilot login`. |
| [Gemini CLI](https://geminicli.com/docs) | `gemini-cli` | Sign in: `gemini`. |
| [Qwen Code](https://qwenlm.github.io/qwen-code-docs) | `qwen-code` | Sign in: `qwen`. |
| [Grok Build](https://docs.x.ai/build/overview) | `grok` | Sign in: `grok`. |
| [Goose](https://goose-docs.ai) | `goose` | Sign in: `goose configure`. |
| [Factory Droid](https://docs.factory.ai) | `droid` | Sign in: `droid`. |
| [Kiro CLI](https://kiro.dev/docs/cli) | `kiro` | Sign in: `kiro-cli login`. Choose its model with its own settings. |
| [Cline CLI](https://docs.cline.bot/cli/overview) | `cline` | Sign in: `cline auth`. Choose its model with its own settings. |
| [Amp](https://ampcode.com/manual) | `amp` | Sign in: `amp login`. Amp chooses the model itself. |
| [Aider](https://aider.chat/docs) | `aider` | Sign in: `aider`. It changes files, but it runs few commands itself. It fits the developers better than the test lab. |
| [Crush](https://github.com/charmbracelet/crush) | `crush` | Sign in: `crush`. Choose its model with its own settings. |

Install the tool and sign in to it first. These commands come from the docs of each tool. ProofCrew has not tested them with real accounts, so begin with `proofcrew try`. When a tool changes its options, correct the command with `--command`.

## Any other model service

Choose a short name and give the address from its docs:

```sh
proofcrew connect my-model --url https://api.example.com/v1 --model big-coder
```

| When | Add |
|---|---|
| The service speaks like Anthropic (`/v1/messages`) | `--format anthropic` |
| It needs no key, for example on your computer | `--no-key` |
| It wants the key in another header, for example Azure | `--key-header api-key` |
| You want the cost to be counted and limited | `--price 0.5,2` |
| The model holds more or less than 128,000 tokens | `--context 200000` |

For Azure OpenAI, the address looks like `https://YOUR-NAME.openai.azure.com/openai/v1`, and the model is the name of your deployment.

Services with a sign-in of their own, such as Google Vertex AI, need a gateway in between. LiteLLM is one: start it, then run `proofcrew connect litellm`.

The model must be able to use tools. If it cannot, `proofcrew try` shows it.

> **Without a price, the cost limit does not work.** Only OpenRouter tells ProofCrew what was spent. For other services, give the price of the model. Without it, the cost is not counted, so set a limit at the service itself.

## Any other agent tool

Write the command that gives the tool one job, without questions, and then ends:

```sh
proofcrew connect my-tool --command "mytool run --yes [--model {model}] {prompt}" --folder .config/mytool
```

| Part | Meaning |
|---|---|
| `{prompt}` | ProofCrew puts the job here |
| `{model}` | The model, when you write one, for example `my-tool:big-coder` |
| `[ ... ]` | Left out when no model is chosen |
| `{dir}` and `{tmp}` | The project folder and a temporary folder |
| `--stdin` | The tool reads the job from the standard input. Then leave `{prompt}` out |
| `--folder` | Where the tool keeps its sign-in, inside your home folder. Without it, the tool cannot see its sign-in in the locked room |
| `--pass-env` | A variable that the tool may see, for example `MYTOOL_API_KEY` |

The command is not a shell line: `|`, `;` and `$` do nothing. For a chain of commands, write a small script and connect that.

The tool must do three things: work without asking, change files in the folder where it starts, and end by itself. A tool that only works in a window, such as an editor without a terminal command, cannot be connected.

## How it works

For a model service, Claude Code reads and writes the files. Install it with `npm install -g @anthropic-ai/claude-code`. You need no Claude account.

ProofCrew starts a small gateway on your computer for each job. It translates between the two languages, counts the tokens and stops at the cost limit. It also holds your key: the agent gets only a password that works for this one job.

An agent tool runs in the locked room, like Codex and Cursor. It sees the project and its own sign-in folder, but not your other files.

## Change or remove

```sh
proofcrew key my-model
proofcrew connect my-model --model small-coder
proofcrew connect my-model --remove
```

When you change the address to another server, the saved key is deleted, so it can never go to the wrong place.
