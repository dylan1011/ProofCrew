# Work on ProofCrew

## Start

In GitHub Codespaces, everything is prepared. On your own computer you need Node.js 22, Git, and on Linux `bubblewrap` and `socat`.

```sh
npm ci
npm test
```

## Before a pull request

1. Make one branch for one topic.
2. For a repair, first write a test that fails.
3. Run `npm run types`, `npm test` and `npm run test:docs`.
4. Changed behavior also needs a change in `docs/content`, and a line in `docs/content/changelog.md`.
5. A new big decision goes into `docs/design/decisions.md`, with the reason and what was not chosen.

## Rules for the code

- No runtime packages in the tool.
- Check everything that comes from outside: agents, requests, files, services.
- Every problem for the user has an error code in `src/errors.js` with a cause and a next step.
- No secrets in code, tests, logs or issues.
- Simple English in all texts, because many users are not native speakers.
- New modules in `src` get strict types: add them to `tsconfig.json`.
