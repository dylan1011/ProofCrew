// The tests start from the same place on every computer. In a Codespace, for example, the office has another address.
for (const name of Object.keys(process.env)) if (/^(?:CODESPACE|GITHUB_CODESPACES|PROOFCREW_|OLLAMA_)/.test(name)) delete process.env[name];
