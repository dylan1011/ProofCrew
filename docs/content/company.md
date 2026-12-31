---
title: Use it in a company
description: What is ready, what is missing, and a safe way to try it with a small team.
---
::: danger Not ready for production use in a company
This is a test version. Use it for a trial with code that is not private. The table shows what is missing.
:::

## What a security team will ask

| Topic | Today |
|---|---|
| Where it runs | Only on the computer of the user. No server |
| Usage data | None is sent to the makers of ProofCrew |
| Own dependencies | None. Only Node.js is needed |
| Sandbox | On by default, tested on Linux. Not tested on macOS |
| Logs | JSON events with run ID and request ID |
| Secrets | In one file that only the user can read. Not in the keychain |
| Central sign-in (SSO) and roles | **Missing.** The AI tools have their own |
| Settings that an admin can force | **Missing.** Each user can change them |
| Signed releases and automatic updates | **Missing** |
| Certificates such as SOC 2 | **None** |
| Outside security review | **Not done** |

## A safe trial

1. **Choose one small internal tool.** No customer data and no secrets.
2. **Use a virtual machine** for each person, not the normal work computer.
3. **Choose the AI** that your company already has a contract with. Do not use free models.
4. **Set a maximum.** One key for each person, with a credit limit.
5. **Allow only the addresses** on the [network page](network.md).
6. **Collect the events**, see [Logs and monitoring](monitoring.md).
7. **A person reads every change** before the merge, like the work of a new colleague.

## Decide with numbers

After two weeks, look at the reports: how many projects were ready, how many bugs a person still found, the cost of each project, and the time that people needed to read the code. Continue only if the time saved is larger than the time for checking.
