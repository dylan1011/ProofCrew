# Mix models

The crew has four groups. Each one can use another tool and another model, built in or [connected by you](connect.md).

| Group | Its job | Option | Default |
|---|---|---|---|
| Managers | Plan, design, meetings | `--plan-ai` | `z-ai/glm-5.3:free` |
| Developers | Code, fixes, operations | `--build-ai` | `z-ai/glm-5.3:free` |
| Test lab | Attack the product and prove bugs | `--test-ai` | `prime-intellect/intellect-4:free` |
| User lab and Edith | Use the product and grade it | `--review-ai` | `google/gemma-4-31b-it:free` |

## Give each group its own AI

This example builds with Cursor and tests with a model on your computer:

```sh
proofcrew build "your goal" --build-ai cursor --test-ai ollama:qwen3.8:27b
```

- `--ai` changes everybody. The other four options change one group and win over `--ai`.
- In a running project, change it in **Settings**. The crew uses it from the next job.

## Rules that work well

1. **Use different models for the developers and the test lab.** Two models rarely miss the same mistake. ProofCrew warns you when both are the same.
2. **Put the strongest model in the build group.** It does most of the work.
3. **Use a free model for the User lab.** It mostly reads and tries things.

## How they share what they know

Models do not talk to each other directly. Every job begins with the same package: goal, plan, design, rules, decisions, notes from the colleague before, and the real code. After the job, the agent gives a report in a fixed form, and ProofCrew checks the form.

No model can only claim that something works. ProofCrew runs the tests itself. See [How it works](how-it-works.md).

## See which model was worth it

Open **Cost and control** in the office. For each model you see the jobs, the failed jobs, the bugs that it proved, and its cost. The same list is in `proofcrew report`.
