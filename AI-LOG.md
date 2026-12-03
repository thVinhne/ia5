# AI-LOG.md

## 2026-12-03 — S1 specification draft
Tool: Codex; model not specified by the student.
Asked for: Draft the reviews API specification from the brief, using the D1–D5 choices recorded in PROMPT.md, without implementing code.
Kept: The current draft consists of docs/api/README.md and docs/api/reviews.md; the student must decide what to accept after reading it.
Changed: Not established from the available record; student should record any actual edits and the reason.
Rejected: Not established from the available record; student should record any rejected output and the reason.
Verification: Codex compared the endpoint tables, D1–D5, error shape, review fields, and named examples with the provided prompt and brief; identified 58 paired HTTP examples and checked the initial seed data against src/data.js. The tracked src, checks, tools, package.json, and package-lock.json were compared against the starter and had no differences; runtime examples were not verified.
Timing: This entry and the prompt were recorded after the drafting request; there was no pre-request prompt commit visible in the main branch history. The student confirmed that PROMPT.md reproduces the S1 request verbatim.

## 2026-12-03 — specification and documentation review
Tool: Codex, model identifier not established in the record.
Asked for: Review the draft specification against the checklist and prepare PROMPT.md and AI-LOG.md.
Kept: Pending student review of this record.
Changed: No specification changes made in this review.
Rejected: No specification content rejected in this review; static checks listed above were performed, but runtime examples remain unverified; tracked source and protected files matched the starter.


## 2026-12-03 — P1 reviews API implementation
Tool: Assistant used for implementation; tool and model not confirmed in the available record.
Asked for: Implement the reviews API according to the committed docs/api/ specification, without modifying protected files or making commits.
Kept: The generated implementation in src/app.js, subject to the student's final review.
Changed: No implementation edits by the student were reported after the assistant's response.
Rejected: No generated implementation changes were reported as rejected; the student reviewed the diff and ran the checks below.
Verification: The student reported npm test: 24 passed, 0 failed; contract-check: 58/58, 0 FAIL, endpoint coverage 5/5; contract-check --strict-values: 58/58, 0 FAIL, endpoint coverage 5/5. The student also reported that the additional checks passed; a POST of [] to /api/products/cap/reviews visibly returned 400 VALIDATION with author, rating and text field errors. The student reviewed the git diff; the displayed protected-file diff contained no output, although its exit code was not provided.
Record: Results above are based on output and reports supplied by the student. Whether each contract-check run followed a fresh restart is not shown in the supplied output. The student supplied the verbatim P1 request; it was added to PROMPT.md after the request was sent and after implementation.
