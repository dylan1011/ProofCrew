---
title: Environment variables
description: Every variable that ProofCrew reads, with its default.
---
You need none of them for normal use. They are checked at the start, and a wrong value stops the command with [PC107](errors.md#pc107).

{{env}}

## Variables of other programs

| Variable | Use |
|---|---|
| `HTTPS_PROXY`, `NODE_USE_ENV_PROXY`, `NODE_EXTRA_CA_CERTS` | Company proxy, see [Network and proxy](network.md) |
| `OLLAMA_MODELS` | Folder of the Ollama models |

Variables with names like `TOKEN`, `SECRET`, `PASSWORD` or `API_KEY` are not passed to the code of your project. For agents, they are removed too, but there is an exception: Claude Code with your Claude account gets your normal environment, and each other tool gets the variables with its own name.
