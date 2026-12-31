# Parts of a professional system

Large systems have many parts that nobody thinks of in a first idea: roles, backups, alerts, an admin area. ProofCrew has a list of them, and the plan must answer each point.

- **Complete** answers the points that almost every product needs. They are marked with "Yes" below.
- **Enterprise** answers all of them.

```sh
proofcrew build "a booking system for a chain of salons" --level enterprise --budget 100
```

Plain code checks the plan. A point without an answer sends it back, up to two times. When a part does not fit, the crew must say why, and you read the reason in the plan. A tool for one person, for example, needs no company sign-in.

## All parts

### Accounts and access

| Part | What it is | Built by | In Complete |
|---|---|---|---|
| **Sign-in and recovery** | sign-up, sign-in, sign-out, password reset, checked email, safe sessions. | Ines | Yes |
| **Roles and permissions** | who may do what, always checked on the server. | Ines | Yes |
| **Two-step sign-in** | codes from an app (TOTP) and recovery codes. | Ines | Only Enterprise |
| **Company sign-in** | OpenID Connect with any provider, tested with a local stand-in. | Ines | Only Enterprise |
| **Teams and organizations** | invitations, and data of one customer that no other customer can reach. | Ines | Only Enterprise |
| **Audit log** | who did what and when, only added to, with search and export. | Ines | Only Enterprise |

### Security

| Part | What it is | Built by | In Complete |
|---|---|---|---|
| **Safe input and output** | every input checked with a schema, protection from injection, XSS and CSRF. | Kofi | Yes |
| **Secrets outside the code** | all keys from the environment, checked at the start, with an example file. | Diego | Yes |
| **Limits against abuse** | rate limits, size limits, locked accounts after many wrong tries. | Kofi | Yes |
| **Protected data** | safe headers, hashed passwords, encryption of very private fields, ready for HTTPS. | Kofi | Yes |
| **Checked packages** | a lock file, a package check in CI, a list of all parts (SBOM). | Mateo | Only Enterprise |

### Data

| Part | What it is | Built by | In Complete |
|---|---|---|---|
| **A real database** | transactions, constraints, indexes and versioned migrations that can go back. | Priya | Yes |
| **Backup and restore** | one command for each, and a test that restores into an empty database. | Priya | Yes |
| **Own data** | history, export and deletion of the data of one user. | Priya | Yes |
| **Rules for old data** | how long each kind of data is kept, and a job that removes it. | Priya | Only Enterprise |

### Scale

| Part | What it is | Built by | In Complete |
|---|---|---|---|
| **Large lists** | pages with a cursor, no repeated queries, measured with much data. | Kofi | Yes |
| **Ready for more servers** | no state in the memory of one server, so more of them can be added later. | Diego | Only Enterprise |
| **Background jobs** | slow work in a queue with tries, limits and a place for failed jobs. | Kofi | Only Enterprise |
| **Cache** | only where a number shows the need, with a rule for when it is renewed. | Kofi | Only Enterprise |

### Availability

| Part | What it is | Built by | In Complete |
|---|---|---|---|
| **Health and clean stop** | live and ready routes, and a stop that finishes the running requests. | Samuel | Yes |
| **Timeouts and retries** | for every call to another system, with a growing wait and a circuit breaker. | Kofi | Yes |
| **Update and way back** | steps for a new version without a stop, and one command to go back. | Mateo | Yes |

### Monitoring

| Part | What it is | Built by | In Complete |
|---|---|---|---|
| **Logs that explain** | JSON logs with a request id and without private data. | Nadia | Yes |
| **Metrics** | a Prometheus route for requests, errors, times and the main actions of the business. | Nadia | Only Enterprise |
| **Dashboards** | Grafana dashboards as files, so they start with the system. | Nadia | Only Enterprise |
| **Alerts and goals** | targets for time and errors, alert rules, and what to do for each alert. | Nadia | Only Enterprise |
| **Tracing** | OpenTelemetry through the whole request, switched off when no collector is set. | Nadia | Only Enterprise |
| **Status page** | a public page with the state of the main parts. | Nadia | Only Enterprise |

### Quality and delivery

| Part | What it is | Built by | In Complete |
|---|---|---|---|
| **Automatic checks** | build, tests, types and package check for every change. | Mateo | Yes |
| **Start with one command** | a small container image without root, and a compose file with everything around it. | Mateo | Only Enterprise |
| **End-to-end tests** | the main jobs of a user in a real browser. | Mei | Yes |
| **Load test** | a script such as k6 with target numbers, and honest words about what one computer can show. | Mateo | Only Enterprise |
| **Feature switches** | switch a feature on for some users without a new version. | Mateo | Only Enterprise |
| **Infrastructure as files** | OpenTofu or Terraform for one cheap server, never applied by the crew. | Mateo | Only Enterprise |

### User experience

| Part | What it is | Built by | In Complete |
|---|---|---|---|
| **Complete screens** | phone and computer, empty, loading and error states. | Mei | Yes |
| **For everybody** | keyboard, screen reader and contrast (WCAG 2.2 AA). | Mei | Yes |
| **Search, filter and settings** | find things fast, and keep the choices of the user. | Mei | Yes |
| **Notifications** | in the product and by email, with a choice of what to get. | Ravi | Only Enterprise |
| **Languages and time zones** | texts in files, dates and numbers in the form of the user. | Mei | Only Enterprise |
| **First use and help** | a short guide, example data that is marked, and help at the right place. | Mei | Only Enterprise |

### Business and admin

| Part | What it is | Built by | In Complete |
|---|---|---|---|
| **Admin area** | users, settings and problems, only for administrators and with audit entries. | Hanna | Only Enterprise |
| **Plans and billing** | plans, limits and invoices behind an interface, in the test mode of the payment service only. | Hanna | Only Enterprise |
| **Usage reports** | numbers for the owner, without following single people. | Hanna | Only Enterprise |
| **Public API** | versioned, with keys that can be removed, limits, and an OpenAPI file. | Ravi | Only Enterprise |
| **Webhooks** | signed messages to other systems, with tries and a log. | Ravi | Only Enterprise |
| **Connections to other tools** | import, export and one clean place for each outside system, with a stand-in for tests. | Ravi | Only Enterprise |
| **Support requests** | users can report a problem, and the owner can answer. | Hanna | Only Enterprise |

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

> **The tools themselves are not started.** ProofCrew does not start Prometheus, Grafana or Docker, and the agents do not sign in to your real tools. Start them with the compose file and look at the dashboards yourself.

## What is left out on purpose

- Parts that cost money: several servers, paid services, a paid network for fast pages.
- Legal work and certificates, such as privacy texts, SOC 2 or HIPAA. They need people.
- Proof with thousands of real users. One computer cannot show it.

The design keeps the way open: the product keeps no state in one server, so more servers can be added later.
