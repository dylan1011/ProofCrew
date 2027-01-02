# ProofCrew

A tool for your own computer where a team of AI agents plans, builds and tests a software project. You write one sentence, watch the work in an office in your browser, and get a product with a report. The rule behind it: **AI does the work, and plain code decides if the work is good.**

![The office: rooms with the agents on the left, and a panel with the current work, open questions and a picture of the product on the right](docs/website/images/office.webp)

> **State: test version 0.21.** All automatic tests pass with a stand-in for the AI. Two very small projects were built with a real AI model on a real Mac. Larger ones, and the test lab with a real AI, are not proved yet. See [what is not proved yet](docs/guide/limits.md) and the [roadmap](docs/design/roadmap.md).

## Where to look

| If you want to | Open |
|---|---|
| Understand the design in ten minutes | [System design](docs/design/README.md) |
| See the parts and how a job runs | [Architecture](docs/design/architecture.md) |
| Know why it is built this way | [Decisions](docs/design/decisions.md) |
| Read about attacks and protection | [Security design](docs/design/security.md) |
| See how it is tested | [Testing](docs/design/testing.md) |
| Use the tool | [User docs](docs/guide/README.md), or `proofcrew docs` |
| See what comes next | [Roadmap](docs/design/roadmap.md) |

## The problem

One AI agent often says "done" when the work is not done. It checks its own work, forgets parts of the request, and nobody sees what happened. ProofCrew splits the work between separate roles and does not trust the words of any of them:

- A bug counts only when a test shows it two times in a row.
- A fix counts only when all old tests pass again.
- Every important wish gets a number, and a program looks for a test with this number.
- An exam is written before the work begins, and the builders never see it.
- Plain rules decide if the product is ready. No agent can change the result.

## How it works

```mermaid
flowchart TD
  G[Your sentence] --> D[Decide<br/>needs, structure, dangers]
  D --> P[Plan]
  P --> B[Build one phase]
  B --> A[Attack it]
  A -->|bug proved| F[Fix]
  F --> A
  A -->|all tests pass| N{More phases?}
  N -->|yes| B
  N -->|no| R[Compare, review, write guides]
  R --> E[Secret exam]
  E --> V{Plain rules}
  V -->|good| Y[Ready for your review]
  V -->|not good| X[Not ready, with the reasons]
```

## Built with

| Part | Technology |
|---|---|
| Engine and terminal | Node.js, plain JavaScript modules, no runtime packages |
| Office | One HTML page, canvas, no framework, strict content policy |
| Locked room | bubblewrap on Linux, Seatbelt on macOS |
| Website | React, Vite, Tailwind CSS |
| Docs builder | Strict TypeScript, zod |
| Windows installer | Go |
| Tests | Node.js test runner, a stand-in AI, real browser pictures |

## Try it

You need Node.js 18 or newer, Git, and one AI tool. On Linux, also `sudo apt install bubblewrap socat`.

```sh
npm pack
npm install -g ./proofcrew-0.21.0.tgz
proofcrew setup
proofcrew build "A page that counts words" --level basic
```

Start with a small project and code that is not private. The user docs explain [the choice of the AI](docs/guide/choose-ai.md), [the levels](docs/guide/levels.md) and [the cost limit](docs/guide/cost-control.md).

## Work on the code

You need Node.js 22 for the docs and the website. In GitHub Codespaces, the file in `.devcontainer` prepares the computer.

```sh
npm ci
npm test                 # the engine, a few minutes, no AI and no cost
npm run types            # strict type check
npm run test:docs        # docs, website and small parts
```

`npm run check` runs everything. It also needs `npm ci --prefix docs/web`, Go and `dpkg-deb`. See [how to work on it](CONTRIBUTING.md).

## What is where

| Folder | What is in it |
|---|---|
| `src` | The engine, the office and the terminal commands |
| `test` | Tests of the engine, and the stand-ins for AI tools and services |
| `docs/design` | System design, decisions, security, testing, roadmap |
| `docs/content` | The source of the user docs |
| `docs/guide` | The user docs to read on GitHub, made from the source |
| `docs/web`, `docs/website` | The website with the download page |
| `docs/build` | Makes the docs and the website, and checks them |
| `installers` | Packages for Windows, Mac and Linux |
| `skill` | A `/proofcrew` command for Claude Code |

## License

[MIT](LICENSE)
