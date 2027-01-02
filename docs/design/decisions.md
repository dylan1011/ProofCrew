# Decisions

Each entry has the choice, the reason, what was not chosen, and the price of it.

## 1. A tool on the computer of the user, not a web service

- **Reason:** the code and the keys stay with the user, and there is no server to pay for.
- **Not chosen:** a cloud service, as many similar tools do it.
- **Price:** the computer must stay on, and setup is harder.

## 2. No runtime packages

- **Reason:** a tool that starts agents with rights on a computer should have few parts that somebody else can change. Installing is also quick.
- **Not chosen:** a web framework, a command line library and a process manager.
- **Price:** more own code, for example for the check of reports and requests.

## 3. Files instead of a database

- **Reason:** one writer, small data, and a person can read it. A new file replaces the old one, so a crash does not break it.
- **Not chosen:** SQLite.
- **Price:** the complete state is written each time, and questions over many projects are slow.

## 4. A separate process for each agent

- **Reason:** agents do not share memory, so a tester does not know the excuses of the developer. A process can also be locked, limited and stopped.
- **Not chosen:** one long conversation with many roles.
- **Price:** each job reads the project again, which costs money.

## 5. Plain code decides, agents only suggest

- **Reason:** a model can say that something works when it does not. An exit code cannot.
- **Not chosen:** an agent as the final judge.
- **Price:** only things that a program can check are safe. Taste and good design stay an opinion, and they are marked as one.

## 6. A bug needs a test that fails two times

- **Reason:** agents invent bugs, and each invented bug costs a repair.
- **Not chosen:** trust in the description of a bug.
- **Price:** a real bug that is hard to show in a test can be missed.

## 7. A secret exam before the plan

- **Reason:** whoever writes the test after the work writes it for the work. The exam knows only the wish of the user.
- **Not chosen:** a review at the end without a list made before.
- **Price:** one more agent, and the exam can miss a point too.

## 8. Existing agent tools instead of an own agent

- **Reason:** tools such as Claude Code already read, edit and run code well. ProofCrew adds the organization and the checks.
- **Not chosen:** own code for editing files and for using a model.
- **Price:** each tool is started in another way and can change without a warning.

## 9. A gateway for other AI services

- **Reason:** most services speak one of two languages. A translation gives access to many models, and the key never reaches the agent.
- **Not chosen:** one adapter for each service.
- **Price:** the translation must follow changes of both languages.

## 10. Different models for building and testing

- **Reason:** two models rarely miss the same mistake.
- **Not chosen:** one model for everybody as the default.
- **Price:** more setup, and results are harder to compare.

## 11. The office is one page without a framework

- **Reason:** it can be sent with a very strict policy, needs no build step and loads nothing from outside.
- **Not chosen:** React, which the website uses.
- **Price:** the file is large and hard to read.

## 12. Numbers in test names link wishes to tests

- **Reason:** a program can look for `REQ-3`, also after a restart or a change by a person.
- **Not chosen:** a report in which the agent says which wish it has tested.
- **Price:** a number in a name does not make a test good.

## 13. The user chooses the stages

- **Reason:** a small tool does not need an exam and five reviewers, and each stage costs money.
- **Not chosen:** the complete way for each project.
- **Price:** more combinations to test. The report must always say what was left out.

## 14. Finished design parts instead of a new design for each product

- **Reason:** an AI that invents colors and buttons each time makes average screens and uses many tokens for it.
- **Not chosen:** more AI jobs for design and review in every phase.
- **Price:** products share a family look. Four styles and free layouts make that smaller.

## 15. Plain code checks first, AI only repairs

- **Reason:** a program gives the same answer each time and costs no tokens. AI is used only for what a program cannot see, such as the look of a screen.
- **Not chosen:** harder AI reviews after every phase.
- **Price:** the program reads text, not meaning. It can miss a problem or warn about correct code, so a developer can keep a place with a reason.

## 16. Learned rules have fixed words

- **Reason:** text of an agent that becomes a rule for all projects would be a way to attack them.
- **Not chosen:** agents that write their own memory.
- **Price:** only known kinds of mistakes can be learned.

