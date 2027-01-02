# From a goal to a finished product

If you ask an AI for "a chess game", you usually get a board and two buttons. A person who opens it asks: Where are my old games? Where is my account? Why did it forget my settings?

ProofCrew treats a short goal as a wish for a **finished product**. You do not have to list history, accounts or settings. The crew finds out what people expect.

## What the crew adds to your goal

1. **Research.** Amara looks for 3 to 5 products of the same kind. She notes what they do well, what users dislike, and which features every good one has.
2. **What "finished" means.** Sofia writes a numbered list, Anton decides the structure, and Yara and Paul list the dangers and the rules for personal data. Each point later needs a proof, see [From wish to proof](proof.md).
3. **A complete plan.** Every important point gets a task in a phase. There is also an answer and a proof for eight areas, see below. Plain code compares the plan with the lists. If something is missing, the plan goes back, up to two times.
4. **A design.** The product starts with a finished [design kit](screens.md). Elena decides what each screen shows first, its words and its states.
5. **Build and attack**, phase by phase, see [How a phase passes](testing.md).
6. **Comparison.** Amara gets real pictures of the screens, uses the finished product and compares it with the professional ones. Important gaps are built, at most 6 each time. Then she looks one more time.
7. **Code review.** Walter reads the code with another model than the one that wrote it. Careless AI work is removed.
8. **UI judge.** Henrik looks at pictures of the real screens. Serious problems keep the release closed.
9. **Safety check.** Plain code looks for keys in the code and for packages with known security holes.
10. **Instructions.** Tessa writes five documents, see below.
11. **Final exam** by Edith.

The plan also answers a list of [parts of a professional system](enterprise.md), such as roles, backups and automatic checks.

## Eight areas that every plan must answer

| Area | What the plan must say |
|---|---|
| Security | Sign-in, roles, protection of data and input, secrets, limits against abuse |
| Data | How data is stored, backed up, moved to a new version, exported and deleted |
| Scale | What happens with 10 and 100 times more users and data, and which part is the first limit |
| Availability | What happens when a part fails, after a restart, and during an update |
| Speed | Target times for the main actions, and how they are reached |
| Observability | Health checks, logs that explain a failure, and what somebody must look at first |
| Usability | First use, empty and error states, phone, keyboard and screen reader |
| Future | What will probably be needed next, and how the design keeps the way open without building it now |

## All tests

| Test | By | What is attacked |
|---|---|---|
| Unit | Leila | Single functions and edge cases |
| Integration | Tom | Parts working together, saved data and old features |
| API | Nia | Every API route: rights, wrong input, status codes |
| Security | Viktor | Tries to break in |
| UI | Freya | Behaviour of complete user flows on the screens |
| Speed | Jamal | Load, large amounts of data and slow paths |
| Access | Grace | Use with a keyboard and a screen reader |
| Chaos | Ruby | Availability: crashes, restarts, lost connections and bad timing |
| Recovery | Noor | Data safety: backup, restore, updates of the database and lost data |

In the last phase, the complete test lab works. Screen and accessibility tests are left out when the product has no screens.

## Code review without AI slop

"AI slop" is code that looks right, but nobody thought about it. First, plain code looks for typical traces:

- unfinished work, such as `TODO`
- sentences from a chat, such as "in a real app"
- example text, hidden errors, and tests or checks that were switched off

Then Walter reads the main parts and looks for copied blocks, unused code, wrappers that do nothing, weak structure and risks. Serious findings are repaired and tested again, at most two times. What is left is in the report.

## What you get

| File | For |
|---|---|
| `README.md` | Start it on a clean computer |
| `docs/USER-GUIDE.md` | The people who use it |
| `docs/OPERATIONS.md` | Put it online, back it up, update it, repair it |
| `docs/ARCHITECTURE.md` | The next developer |
| `docs/DECISIONS.md` | Everybody who asks "why is it like this?" Plain code writes it |
| `AGENTS.md` | Other AI tools that work on it later |

Plain code checks that these files exist and are not almost empty. If not, they are written one more time.

## Cost and time

This is much more work than a simple app: more phases, the complete test lab, and up to eight more rounds at the end. The normal limit of $20 can stop a large product before it is finished. Everything is saved, and `proofcrew start --budget 60` continues it.

For a small tool or a first try, choose a smaller level:

```sh
proofcrew build "A page that counts words" --level basic
```

See [Choose how much is done](levels.md).

> **What this cannot promise.** The comparison and the review are opinions of an AI. They find much, but not everything. Thousands of real users at once, a real attack or a legal check cannot be tested on one computer. The result also depends on the model: a small one cannot build a large product.
