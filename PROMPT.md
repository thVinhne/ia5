# PROMPT.md

## S1 — Specification draft

Draft the complete API specification for this IA5 starter in English. Do not implement or modify source code.

Read README.md, brief-ia5.md, src/data.js, checks/reviews.test.js, and tools/contract-check.mjs. The brief defines R1-R12; the checks do not decide my D1-D5 choices.

Create only docs/api/README.md and docs/api/reviews.md. README.md must contain exactly the five endpoint rows with method/path in separate cells, the common error shape, each error code/status, and explicit D1-D5 decisions referring to named runnable examples. In reviews.md document every endpoint with request tables (name, type, required, limits, default), response tables (status, code, when), review field types and who sets them, and paired fenced http request/response examples. End both files with an initially empty ## Changes section.

Use these decisions, which I have reviewed: D1 defaults apply only when parameters are absent; supplied limit must be an integer from 1 to 50 and page a positive safe integer, otherwise return 400 VALIDATION with every invalid query field. Reject empty, repeated and non-digit query values; page=100 is valid, limit=100 is invalid. D2 text is required, may be empty, is not trimmed, and is at most 500 characters. D3 compare authors case-insensitively after trimming, while storing trimmed original spelling. D4 average is null when count is zero. D5 unknown product is checked before field validation and gives 404 for valid JSON with invalid fields. Malformed JSON gives 400 INVALID_JSON; specify this separately.

Explicitly cover all invalid fields at once, no mutation on failure, ignored extra body fields, duplicate authors per product, newest-created-first order including tied timestamps, pagination, numeric rounded averages, deletion, no reused IDs, unknown products, malformed JSON, and the JSON /api fallback. Do not coerce "5" into a rating.

Arrange runnable examples as one ordered scenario starting with r1/r2 on cap and r3 on tote. The checker reads README.md first, then reviews.md, without resetting state. Put seed reads before mutations; use concrete seed IDs for DELETE, not generated IDs from a previous example. Cover every reproducible success/error status and each D1-D5 choice, including POST 400/404/409, a list error, rating 404, DELETE 404, and malformed JSON. Preserve exact response field names and meaningful values. Use placeholders only for genuinely dynamic values. Show GET /api/nope in a text fence, not http, because it is not in the endpoint table. Document INTERNAL 500 without adding a public endpoint to trigger it.

If a necessary choice is unclear or contradicts the brief, stop and ask. Do not edit checks/, tools/, src/, package files, PROMPT.md or AI-LOG.md. Do not add dependencies, implement routes or make Git commits. Report created files, a mapping of R1-R12/D1-D5 to spec sections/examples, and unresolved ambiguity. Runtime verification is deferred; do not claim the examples passed.

## P1 — API implementation

Implement the reviews API defined by the committed docs/api/README.md and docs/api/reviews.md. These are the specification to implement and win wherever code or any other description disagrees. Read both completely before editing.

Use only the existing Express 5 dependency and Node built-in modules. Modify src/app.js and, only if needed, focused modules under src/. Keep the health endpoint, in-memory seed initialization, and src/server.js support for process.env.PORT with default port 3001. Implement exactly the five documented endpoints and the specified middleware/error behavior. Do not add persistence, authentication, frontend or extra endpoints.

Do not modify checks/, tools/, src/data.js, docs/api/, package.json, package-lock.json, PROMPT.md, AI-LOG.md or SELF_ASSESSMENT_REPORT.md. Do not add dependencies or weaken checks. If the spec is unclear, internally inconsistent, or conflicts with a fixed brief requirement, stop and ask rather than guessing or rewriting it.

Pay attention to strict rating types, all invalid fields in one VALIDATION response, no mutation on errors, server-owned fields, D3 author comparison, newest-created-first order even with tied timestamps, D1 pagination, numeric rounded averages and D4, no ID reuse, and DELETE 204 without a body. Follow D5 and the separate malformed-JSON rule exactly.

Done means npm test passes all 24 checks, and node tools/contract-check.mjs passes with zero FAIL lines and every endpoint covered on a freshly restarted server. Also run contract-check with --strict-values after another fresh restart; investigate totals, averages, ordering and other meaningful value differences. If you cannot run a command, state the limitation and do not claim it passed.

Do not make Git commits. Report changed files, commands actually run and their outcomes, specification sections implemented and unresolved issues. I will independently inspect the diff, verify, update the AI log and commit.
