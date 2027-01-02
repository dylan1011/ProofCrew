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

## A model for each step

With Claude Code, you do not have to write a model. ProofCrew spreads the steps over a strong, a middle and a small model:

| Choice | What it does |
|---|---|
| `fast` | Middle and small models. Quick and light on your limits |
| `balanced` | Strong models plan, design and judge. Middle ones build, repair and test. This is the usual choice |
| `best` | The strong model for almost every step |
| `own` | One model: what you chose for the group |

```sh
proofcrew build "your goal" --mode fast
proofcrew build "your goal" --step-ai exam=claude:opus --step-ai small=ollama:qwen3.8:27b
```

`--step-ai` changes one step and wins over everything else. The steps are `plan`, `design`, `hard`, `code`, `repair`, `test`, `judge`, `review`, `exam` and `small`. Marcus marks a task as hard only when it has a difficult algorithm, money or rights in it.

If your account does not have one of these models, ProofCrew says so and uses the normal model of Claude Code. In the office, the choice is in the form for a new project and in **Settings**.

## Rules that work well

1. **Use different models for the developers and the test lab.** Two models rarely miss the same mistake. ProofCrew warns you when both are the same.
2. **Give planning and judging to a strong model.** A wrong plan makes every later step expensive. Normal code needs only a good middle model.
3. **The UI judge must be able to see pictures.** Not every open model can do that.

## How they share what they know

Models do not talk to each other directly. Every job begins with the same package: goal, plan, design, rules, decisions, notes from the colleague before, and the real code. After the job, the agent gives a report in a fixed form, and ProofCrew checks the form.

No model can only claim that something works. ProofCrew runs the tests itself. See [How it works](how-it-works.md).

## See which model was worth it

Open **Cost and control** in the office. For each model you see the jobs, the failed jobs, the bugs that it proved, and its cost. The same list is in `proofcrew report`.
