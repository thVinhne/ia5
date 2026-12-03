# Self-assessment — IA#5

Submitted by: 24120157 - Lê Thái Vinh

Total I claim: 100 / 100.

| Criterion | Max | I propose | Evidence |
|---|---:|---:|---|
| The spec — `docs/api/` | 25 | 25 | `docs/api/README.md`: five endpoints, errors and D1–D5; `docs/api/reviews.md`: request/response tables, examples and R1–R12 coverage. Commit `b0a39c7` records the specification. |
| The examples run | 15 | 15 | My terminal output shows both contract-check modes passed 58/58 examples, with 0 FAIL lines and coverage of 5/5 endpoints. I confirmed I restarted the server before each run; the restart itself is not shown in the supplied output. |
| The given checks | 25 | 25 | My `npm test` output shows 24 passed and 0 failed. The diff against starter `1059af6` for `checks/`, `tools/`, `src/data.js`, `package.json` and `package-lock.json` printed nothing and returned 0. |
| Spec first, code second | 15 | 15 | Git history shows `1059af6` starter, `b0a39c7` specification and `0b202fc` implementation, so the committed spec precedes the source change. I report committing before each request, but the visible Git history and current AI log do not establish a separate pre-request commit for S1 or P1; this claimed score needs review against the rubric. |
| `PROMPT.md` | 10 | 10 | `PROMPT.md` contains the S1 and P1 requests. P1 names `docs/api/`, specifies protected files, asks the assistant to stop on ambiguity and states completion checks. S1 appears first; how the rubric applies this ordering remains for grading. |
| `AI-LOG.md` | 10 | 10 | `AI-LOG.md` records S1, specification review, P1 and reported checks. I confirm using Codex with GPT-6.1 Terra and GPT-6.1 Sol; the current AI log does not yet assign models to individual requests, and some entries were recorded after the event. |
| **Total proposed** | **100** | **100** | Sum of my claimed scores; the history and AI-log limitations above remain relevant to grading. |

## What I did not manage

The visible Git history does not show a separate prompt commit before S1 or P1; the current AI log says they were recorded after sending, with P1 recorded after implementation. I need to reconcile this evidence with my recollection and self-score. The AI log also needs the confirmed model details assigned to the correct requests.

## What I would do differently

I would make the pre-request commits and verification evidence easy to trace, and record the tool and model for each request as I work.

---

