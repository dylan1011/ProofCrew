---
title: Use free and local models
description: Work without cost. Limits of free online models, and how to run a model on your own computer.
---
## Free online or on your computer?

| | Free online models | Ollama on your computer |
|---|---|---|
| Cost | Nothing | Nothing, only electricity |
| Your code | Is sent to a company, and can be saved there | Stays on your computer |
| Limit | 50 requests a day, or 1,000 after you bought $10 of credits one time | Only the speed of your computer |
| Computer | Any | 24 GB of memory or more |
| Quality | Large models | Small models |

## Free online models

The free crew has three models from three companies. If a free model disappears, ProofCrew gives its job to another free model that can use tools, and writes that in the log.

When the daily limit is reached, the crew waits until midnight UTC and goes on by itself. This waiting does not count as working time.

::: danger Not for private code
Companies that offer free models can save what they get. Use Ollama for code that must stay private.
:::

## A model on your computer

| Memory | Model | Download |
|---|---|---|
| 16 GB | `qwen3.5:9b`, only for tiny projects | about 7 GB |
| 24 to 32 GB | `qwen3.8:27b` | about 18 GB |

Set the context length to 64k. You can do it in the Ollama app, or before you start Ollama:

```sh
export OLLAMA_CONTEXT_LENGTH=65536
ollama serve
```

Then build with one agent at a time:

```sh
proofcrew build "your goal" --ai ollama:qwen3.8:27b --parallel 1
```

Local jobs always run one after the other, because one model fills the memory. They also get three times more time.

### Not enough disk space

Save the models on an external drive:

```sh
export OLLAMA_MODELS=/path/to/your/drive/ollama
```

If the computer is too weak, use the free online models. They need no disk space.

### Ollama on another computer

```sh
export OLLAMA_HOST=192.168.1.20:11434
```

Your code then goes over your own network without encryption. Do this only in a network that you trust.

Models with "cloud" in the name are blocked. They run on the servers of Ollama and cost money that ProofCrew cannot count.
