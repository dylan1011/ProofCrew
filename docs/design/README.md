# System design

These pages explain how ProofCrew is built and why. They describe the code as it is in version 0.20, also where it is not good yet.

1. [Goals](goals.md): the problem, what the tool must do, and what it does not do
2. [Architecture](architecture.md): programs, modules, and the way of one job
3. [Data](data.md): what is saved, where, and how a crash is survived
4. [Security](security.md): what is protected, from whom, and which risks stay
5. [Testing](testing.md): how a tool that uses AI is tested without AI
6. [Office](office.md): the design of the screen
7. [Decisions](decisions.md): the big choices, with the reason and what was not chosen
8. [Roadmap](roadmap.md): what is done, what is not proved, and the next phases

## The idea in five sentences

- Agents have separate jobs, so the one who builds is not the one who tests.
- Each agent is a separate process with its own instructions, and it must return a report in a fixed form.
- A runner in plain code gives out the work, runs all tests itself and saves every step.
- Agents work in a locked room and cannot change the tests that attack their work.
- The result comes from exit codes and counted facts, never from the opinion of an agent.

## Words

| Word | Meaning |
|---|---|
| Runner | The background program that leads one project |
| Crew | All agents together. Some members are plain code |
| Phase | A part of the plan that ends with something that works |
| Attack test | A small program that fails when a bug is there |
| Locked room | The sandbox where agents and project code run |
| Office | The page in the browser that shows the work |
