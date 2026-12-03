# Reviews API specification

This directory is the contract for the IA5 reviews API. Implement these rules and examples together with the fixed requirements R1-R12 of `brief-ia5.md`; implementation must follow this specification. The decisions D1-D5 below are the student's selected behavior. A deliberate specification correction after implementation begins must be dated and explained in the affected file's Changes section before code follows it.

## Runtime and data (R1)

Use the existing Express 5 dependency and Node built-in modules only. Do not add dependencies or persistence. `npm start` serves port 3001 by default; `src/server.js` must continue to honor `process.env.PORT`.

The products are exactly `tshirt`, `hoodie`, `somi`, `cap`, `tote`, `socks`, `jacket`, and `scarf`, as supplied by `src/data.js`. Reviews are held in memory. Every server start resets reviews to the unchanged `SEED_REVIEWS`: r1 (Minh, 5) and r2 (Lan, 4) on cap, and r3 (Huy, 3) on tote. Nothing is saved to a database or a file.

## Endpoints

Exactly these five endpoints are provided; `:id` denotes a product ID on the three product endpoints and a review ID on DELETE.

| Method | Path | What it does |
|---|---|---|
| `GET` | `/api/health` | Reports server availability. |
| `GET` | `/api/products/:id/reviews` | Lists one product's reviews, newest first, with pagination. |
| `POST` | `/api/products/:id/reviews` | Creates a review for one existing product. |
| `GET` | `/api/products/:id/rating` | Reports the current review count and rounded average. |
| `DELETE` | `/api/reviews/:id` | Removes one review. |

## Response and error contract (R2)

Every response has a JSON body and `Content-Type: application/json` (a charset parameter is allowed), except a successful DELETE: 204 has zero body bytes and does not require a JSON content type. JSON objects have exactly their documented fields. Object key order is immaterial; array order is significant.

Every error has exactly one top-level field, `error`. Its `code` is a string from the table below and `message` is a nonempty, human-readable sentence. Only VALIDATION includes `fields`: an object with one nonempty message for every invalid request field and no entry for valid fields. A rejected request creates, changes, or removes no review.

```json
{"error":{"code":"VALIDATION","message":"The review has invalid fields.","fields":{"rating":"Must be a whole number from 1 to 5."}}}
```

| Status | Code | When |
|---|---|---|
| 400 | `VALIDATION` | A supplied pagination parameter is invalid, or a required review field is missing or invalid. |
| 400 | `INVALID_JSON` | A supplied JSON request body is syntactically malformed. |
| 404 | `NOT_FOUND` | A product does not exist, a review does not exist or was deleted, or no endpoint matches a path under /api. |
| 409 | `CONFLICT` | An otherwise valid review duplicates an existing author on the same product after author comparison. |
| 500 | `INTERNAL` | An unexpected server failure; return the common error shape, never HTML or a stack trace. |

The exact messages and validation field messages are specified in [reviews.md](reviews.md#message-catalog). No extra error codes are introduced.

## Decisions

- **D1:** Defaults apply only to absent query keys; a supplied `limit` must occur once, contain only ASCII digits, and represent an integer from 1 to 50, while a supplied `page` must occur once, contain only ASCII digits, and represent a positive safe integer, otherwise return 400 VALIDATION for every invalid query field, as shown in [Seed-cap-defaults](reviews.md#seed-cap-defaults), [D1-page-100](reviews.md#d1-page-100), [D1-limit-50](reviews.md#d1-limit-50), [D1-invalid-zero](reviews.md#d1-invalid-zero), [D1-invalid-negative](reviews.md#d1-invalid-negative), [D1-invalid-letters](reviews.md#d1-invalid-letters), [D1-invalid-fraction](reviews.md#d1-invalid-fraction), [D1-limit-100](reviews.md#d1-limit-100), [D1-empty](reviews.md#d1-empty), [D1-repeated](reviews.md#d1-repeated), [D1-non-digit](reviews.md#d1-non-digit), and [D1-unsafe-page](reviews.md#d1-unsafe-page).
- **D2:** `text` is required and must be a string of at most 500 characters, may be empty, and is stored without trimming, as shown in [D2-missing-text](reviews.md#d2-missing-text), [D2-empty-text-other-product](reviews.md#d2-empty-text-other-product), and [D2-preserved-text-and-server-fields](reviews.md#d2-preserved-text-and-server-fields).
- **D3:** Compare authors case-insensitively after trimming while storing their trimmed original spelling, so `An` and `an` identify the same author on one product, as shown in [D3-case-insensitive-conflict](reviews.md#d3-case-insensitive-conflict) and [D3-tote-conflict](reviews.md#d3-tote-conflict).
- **D4:** A product with no reviews has `count: 0` and `average: null`, as shown in [D4-empty-rating](reviews.md#d4-empty-rating).
- **D5:** For a POST with syntactically valid JSON, an unknown product returns 404 NOT_FOUND before review-field validation even when its fields are invalid, as shown in [D5-unknown-invalid-fields](reviews.md#d5-unknown-invalid-fields); malformed JSON instead returns 400 INVALID_JSON before product lookup, as shown separately in [Malformed-unknown-product](reviews.md#malformed-unknown-product).

## Example execution and verification

[reviews.md](reviews.md) defines the schemas, endpoint tables, and a single ordered scenario of 58 paired `http` examples. There are no runnable request examples in this README. Run the complete scenario from a freshly started server; the checker reads this file first and then reviews.md without resetting state.

Only generated IDs and generated timestamps use the value placeholder `"…"`. Seed IDs, seed timestamps, authors, text, pagination, counts, totals, and averages are concrete. Generated IDs in responses cannot be substituted into later requests by this checker, so DELETE examples use r1, r2, and r3. Uniqueness, non-reuse of generated IDs, timestamp validity, JSON content types, and the empty 204 body must also be checked directly; placeholders and the checker do not establish all those invariants.

After implementation, independently run `npm test`, then `node tools/contract-check.mjs` on a fresh server, then `node tools/contract-check.mjs --strict-values` after another restart. Review meaningful value differences. GET request bodies are not sent by this checker, so its examples cannot exercise malformed JSON on GET; the common parser rule still applies to a JSON body if supplied directly.

R12 is shown in a `text` block in reviews.md because /api/nope is outside the endpoint table. Do not add that path as a sixth endpoint. No public endpoint is added to force a 500.

**Draft status:** these examples have been authored from the seed data; runtime verification is deferred and no passing runtime result is claimed.

## Changes
