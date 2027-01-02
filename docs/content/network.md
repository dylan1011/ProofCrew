---
title: Network and proxy
description: Addresses to allow in a firewall, and how to work behind a company proxy.
---
## Addresses to allow

| For | Address |
|---|---|
| Packages | `registry.npmjs.org`, `*.npmjs.org`, `pypi.org`, `files.pythonhosted.org` |
| OpenRouter | `openrouter.ai` |
| Claude Code, Antigravity, Cortex Code, Codex, Cursor | See the network page of that tool |
| Updates | The website of ProofCrew, one time a day and for `proofcrew update`. Switch the daily look off with `proofcrew update off` |
| Office | `127.0.0.1` only. No port is open to other computers |

## Behind a company proxy

ProofCrew asks OpenRouter itself, and the AI tool makes its own connection. Set both:

```sh
export HTTPS_PROXY=http://proxy.example.com:8080
export NODE_USE_ENV_PROXY=1
export NODE_EXTRA_CA_CERTS=/path/to/company-ca.pem
```

- `NODE_USE_ENV_PROXY` needs Node.js 22.21 or newer. Older versions ignore the proxy.
- `NODE_EXTRA_CA_CERTS` is needed when your company checks encrypted traffic with its own certificate.

Then test it with `proofcrew key`. It asks OpenRouter before it saves the key.

## Use a company gateway

If your company has its own gateway that speaks the language of OpenRouter:

```sh
export PROOFCREW_OPENROUTER_URL=https://ai-gateway.example.com/api
```

Your key is sent to this address, so ProofCrew accepts only `https://`. The gateway needs the paths `/v1/messages`, `/v1/key` and `/v1/models`.

## Let agents reach one more website

```sh
proofcrew build "your goal" --allow-host api.example.com
```

You can also do this in **Settings** under **Permissions**. The website is allowed only for this project. It works for OpenRouter, Ollama and Claude Code. The other tools have open internet.

## When a service does not answer

ProofCrew waits at most 15 seconds and tries three times with growing pauses. After five calls in a row that failed, it leaves that service alone for 30 seconds. Wrong keys and wrong requests are not tried again.
