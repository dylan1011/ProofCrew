# Choose your AI

You can use one AI for everybody, or another one for each group. You can change it at any time.

These seven are built in:

| AI | Write it as | Good to know |
|---|---|---|
| OpenRouter | `openrouter:z-ai/glm-5.3:free` | Open models online. Models that end in ":free" cost nothing, but have a daily limit. |
| Ollama | `ollama:qwen3.8:27b` | Models on your own computer. Free and private, but slower. |
| Claude Code | `claude` | Uses your Claude account. |
| Google Antigravity | `antigravity` | Uses your Google account. |
| Snowflake Cortex Code | `cortex` | Uses your Snowflake account. |
| OpenAI Codex | `codex` | Uses your ChatGPT account. |
| Cursor | `cursor` | Uses your Cursor account. |

Everything else can be connected with one command: OpenAI, Gemini, Mistral, DeepSeek, Groq, LM Studio, Copilot, OpenCode, a service of your company, and more. See [Connect any AI](connect.md).

## Which one is right for me?

- **You want to pay nothing and have a normal computer:** free online models with OpenRouter.
- **Your code must not leave the computer:** Ollama. You need at least 24 GB of memory for a useful model.
- **You already pay for a tool:** use it. Strong models finish more work with fewer fixes.
- **You want the best check:** let one model build and a different one test. See [Mix models](mix-models.md).

## Connect it

`proofcrew setup` does this for the first four. These are the steps by hand:

**Free online models**

Claude Code reads and writes the files. You need no Claude account for it.

```sh
npm install -g @anthropic-ai/claude-code
```

Make a key at [openrouter.ai/keys](https://openrouter.ai/keys). Use this key only for ProofCrew and give it a credit limit. Then save it. It stays hidden while you paste:

```sh
proofcrew key
proofcrew try
```

You get 50 free requests each day. That is enough for a test, but a real project needs many more. After you buy $10 of credits one time, it is 1,000 each day, and the free models still cost nothing.

**Ollama**

Install Claude Code, which reads and writes the files, and [Ollama](https://ollama.com/download), which runs the model.

```sh
npm install -g @anthropic-ai/claude-code
ollama pull qwen3.8:27b
```

Set the context length to 64k in the Ollama settings. With less, the model forgets your project. Then test it:

```sh
proofcrew try --ai ollama:qwen3.8:27b
```

**Claude Code**

```sh
npm install -g @anthropic-ai/claude-code
claude
```

Sign in one time and leave with `/exit`. Then test it:

```sh
proofcrew try --ai claude
```

**Antigravity**

```sh
curl -fsSL https://antigravity.google/cli/install.sh | bash
agy
```

Sign in with your Google account one time and close it. Then test it:

```sh
proofcrew try --ai antigravity
```

**Cortex Code**

```sh
curl -LsS https://ai.snowflake.com/static/cc-scripts/install.sh | sh
cortex
```

Choose your Snowflake connection one time and close it. Then test it:

```sh
proofcrew try --ai cortex
```

**Codex**

```sh
npm install -g @openai/codex
codex login
proofcrew try --ai codex
```

**Cursor**

```sh
curl https://cursor.com/install -fsS | bash
cursor-agent login
proofcrew try --ai cursor
```

If the terminal does not know `cursor-agent`, use `agent login`.

## Make it the default

New projects use the free models. To change that, open **Settings** in the office of any project, choose the AI of each group, and save it as the default for new projects.

`proofcrew doctor` checks the default crew. `proofcrew connect` can also set the default at its end. If you always write `--ai` yourself, it can ask for an OpenRouter key that you do not need.
