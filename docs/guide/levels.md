# Choose how much is done

Not every idea needs the complete crew. You choose a level, and you can switch every stage on or off. Each stage costs AI jobs, so fewer stages cost less money, time and power.

## The four levels

| Level | Option | What you get | AI jobs, about |
|---|---|---|---|
| **Basic** | `--level basic` | Your wish and a few features that people expect, in 1 or 2 phases. For small tools and first ideas. | 6 |
| **Standard** | `--level standard` | A complete small product: more features, a security plan, a design, testers, a code review and an exam. | 20 |
| **Complete** | `--level complete` | A finished product with everything people expect from a professional one. | 91 |
| **Enterprise** | `--level enterprise` | Complete, plus company sign-in, teams, audit log, admin area, API, dashboards, alerts and more. | 149 |

The numbers are for a project of a usual size and without repairs. A real project can need more. They are jobs, not dollars, because each AI has its own price.

```sh
proofcrew build "a page that counts words" --level basic
```

Without `--level`, ProofCrew uses **Complete**, or the defaults that you saved in the office.

## Features that you did not ask for

People expect more than the one sentence says. **Basic** adds 3 to 5 small features, such as edit, search and undo. **Standard** adds 8 to 12, such as filters, an overview, import and export. The plan lists them under "Added for you", and you can take out what you do not want before the build. For only your own words, add `--no-extras`.

## The stages

Planning, building and the tests of the project itself are always on. Everything else is your choice:

| Stage | Name for the options | What it does | Without it | In the levels |
|---|---|---|---|---|
| **Research** | `research` | Looks at other products and technology before the plan. | The plan is made only from your words. | Complete, Enterprise |
| **Product brief** | `product` | Writes what "finished" means, as a numbered list that is checked at the end. | Nobody checks each wish one by one. | Complete, Enterprise |
| **Architecture** | `architecture` | Decides the structure, the data and the limits, each with a reason. | Marcus decides it beside the plan. | Complete, Enterprise |
| **Security plan** | `threats` | Lists the dangers and the rules for personal data before the first line of code. | Nobody writes down the dangers and the rules for personal data before the work begins. | Standard, Complete, Enterprise |
| **Design** | `design` | Decides colors, screens and messages before the build. | The developers choose a simple look. | Standard, Complete, Enterprise |
| **Test lab** | `attack` | Attacks the product and proves bugs. | Only the tests of the project itself are run. | Standard, Complete, Enterprise |
| **User lab** | `panel` | Uses the product like real people and improves it. | Nobody tries the screens. | Complete, Enterprise |
| **Comparison** | `compare` | Compares with professional products and builds the important gaps. | No comparison. | Complete, Enterprise |
| **UI judge** | `screens` | Looks at pictures of the real screens, next to a finished example. Serious problems keep the release closed. | Nobody judges how the screens look. | Basic, Standard, Complete, Enterprise |
| **Code review** | `code` | Reads the code and removes careless work. | Nobody reads the code. | Standard, Complete, Enterprise |
| **Safety check** | `safety` | Looks for keys in the code and packages with known holes. Costs nothing when it finds nothing. | Keys and dangerous packages are not looked for. | Basic, Standard, Complete, Enterprise |
| **Tool files** | `kit` | Checks the files for other tools, such as Prometheus, Grafana, Docker and CI. Costs nothing when they are right. | The files for other tools are not checked. | Complete, Enterprise |
| **Instructions** | `guides` | Writes the user guide and four more documents. | No guides are written. | Complete, Enterprise |
| **Final exam** | `exam` | A secret exam from your goal, taken at the end. | Nobody grades the finished product. | Standard, Complete, Enterprise |

Start from a level and change single stages:

```sh
proofcrew build "a booking page" --level basic --with exam,attack
proofcrew build "a booking app" --skip panel,compare
```

In the office, open **Projects**. The form shows how many AI jobs your choice needs. The plan then shows the numbers for your real project, before anything is built when you use `--ask`.

## Change it later

Open **Settings**, then **Stages**. You can switch a stage on or off while the crew works. Research, Product brief, Architecture, Security plan, Design and the size of the plan count only while the plan is made.

For the next start in the terminal:

```sh
proofcrew start --skip panel
```

## What you give up

The report always lists the stages that were not done, so nobody believes that something was checked. With **Basic**, no tester attacks the product. Do not give such a product to real users before you added `attack` and `exam`.
