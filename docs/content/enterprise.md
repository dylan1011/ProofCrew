---
title: Parts of a professional system
description: What the crew adds to a serious product, who builds each part, and which tools it prepares.
---
Large systems have many parts that nobody thinks of in a first idea: roles, backups, alerts, an admin area. ProofCrew has a list of them, and the plan must answer each point.

- **Complete** answers the points that almost every product needs. They are marked with "Yes" below.
- **Enterprise** answers all of them.

```sh
proofcrew build "a booking system for a chain of salons" --level enterprise --budget 100
```

Plain code checks the plan. A point without an answer sends it back, up to two times. When a part does not fit, the crew must say why, and you read the reason in the plan. A tool for one person, for example, needs no company sign-in.

## All parts

{{capabilities}}

## Work with the tools that you use

Name your tools, and the crew fits the product to them:

```sh
proofcrew build "..." --level enterprise --tools "Grafana,PostgreSQL,Jira"
```

Without your wish, the crew takes free and open ones: Prometheus and Grafana for numbers, OpenTelemetry for tracing, Docker Compose to start everything, GitHub Actions for checks, k6 for load.

The crew writes the files for these tools into your project. Then plain code reads them:

- Are the files there, and can they be read?
- Does each dashboard and each alert ask only for numbers that the code really makes?
- Does the container run without root?

::: warning The tools themselves are not started
ProofCrew does not start Prometheus, Grafana or Docker, and the agents do not sign in to your real tools. Start them with the compose file and look at the dashboards yourself.
:::

## What is left out on purpose

- Parts that cost money: several servers, paid services, a paid network for fast pages.
- Legal work and certificates, such as privacy texts, SOC 2 or HIPAA. They need people.
- Proof with thousands of real users. One computer cannot show it.

The design keeps the way open: the product keeps no state in one server, so more servers can be added later.
