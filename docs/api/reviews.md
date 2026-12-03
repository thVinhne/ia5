# Reviews API details

This file implements the contract described in [README.md](README.md). Requirements R1-R12 and decisions D1-D5 apply throughout.

## Review representation (R3)

A stored review, each list item, and a successful POST response have exactly these six fields.

| Name | Type | Set by | Rules |
|---|---|---|---|
| id | string | Server | Nonempty, unique review identifier; never reuse an issued ID during one server lifetime, including deleted IDs and the seed IDs. |
| productId | string | Server | The existing product ID from the request path; never taken from the body. |
| author | string | Client, normalized by server | Trim leading and trailing whitespace, then require 1-60 characters; store the trimmed spelling. |
| rating | number | Client, validated by server | A JSON number that is an integer from 1 to 5; no type coercion. |
| text | string | Client, validated by server | Required; 0-500 characters; preserve all supplied whitespace (D2). |
| createdAt | string | Server | Actual creation time as an ISO 8601 UTC timestamp ending in Z, for example 2026-11-17T08:00:00.000Z. |

Generated IDs must not collide with r1, r2, r3, other live reviews, or any ID already removed during this process. Restarting the server restores the fixed seeds and begins a new in-memory lifetime. Neither IDs nor timestamps may be accepted from client fields.

## Common request processing and failures (R2, R10-R12)

For a supplied JSON body, reject malformed JSON with 400 INVALID_JSON before product lookup, field validation, duplicate checks, or state changes. Parse syntactically valid JSON scalars and arrays as JSON; they are not malformed JSON.

On a product endpoint, look up the path product ID before validating that endpoint's query or review fields; an unknown product returns 404 NOT_FOUND. On a known product's POST, validate every review field first, return all field errors together when necessary, then test for a duplicate author, then create exactly one review. An invalid body on an unknown product follows D5. A missing POST body, null, an array, or another JSON value that is not an object supplies none of the three required fields and returns VALIDATION for author, rating, and text on a known product.

An error never mutates reviews. Unexpected server errors return 500 INTERNAL with the common shape and no implementation details. The common malformed-JSON and INTERNAL responses are included in each endpoint's response table. A 500 cannot be reproduced intentionally through a public test endpoint.

Any other path under /api returns 404 NOT_FOUND in the common shape, including /api/nope and /api/products/cap/reviews/extra; an unsupported method on an API path also falls through to that JSON 404. The common malformed-JSON check precedes this fallback for supplied JSON bodies.

### Message catalog

Use these sentence messages so examples and implementation agree.

| Code / context | message |
|---|---|
| VALIDATION, review fields | The review has invalid fields. |
| VALIDATION, pagination | The pagination parameters are invalid. |
| INVALID_JSON | The request body is not valid JSON. |
| NOT_FOUND, product | The product was not found. |
| NOT_FOUND, review | The review was not found. |
| NOT_FOUND, unmatched API route | The API endpoint was not found. |
| CONFLICT | This author has already reviewed this product. |
| INTERNAL | An unexpected server error occurred. |

| Invalid field | fields value |
|---|---|
| author | Must be a string with 1 to 60 characters after trimming. |
| rating | Must be a whole number from 1 to 5. |
| text | Must be a string with at most 500 characters. |
| limit | Must be a single integer from 1 to 50. |
| page | Must be a single positive safe integer. |

The fields object includes all and only the invalid fields. Missing, null, boolean, or wrongly typed review values fail their corresponding field rules; rating "5", 4.5, 0, -1, 6, and null are invalid. Empty or whitespace-only author values fail after trimming; a 60-character trimmed author is valid and a 61-character one is invalid. Text of length 500 is valid; length 501 is invalid. No field is silently coerced.

## GET /api/health

Request:

| Name | Type | Required | Limits | Default |
|---|---|---|---|---|
| Path parameters | none | No | None. | Not applicable. |
| Query parameters | none | No | No parameters are required. | Not applicable. |
| Body | none | No | No body is needed. | Absent. |

Responses:

| Status | Code | When |
|---|---|---|
| 200 | none | Server is available; the entire body is {"ok":true}. |
| 400 | INVALID_JSON | A JSON body is supplied directly and is malformed (common rule). |
| 500 | INTERNAL | Unexpected server failure. |

Example: [Health](#health). This endpoint does not read or mutate reviews.

## GET /api/products/:id/reviews (R4, D1)

Request:

| Name | Type | Required | Limits | Default |
|---|---|---|---|---|
| id, path | string | Yes | One exact product ID from src/data.js. | None. |
| limit, query | decimal digit string interpreted as integer | No | Exactly one value, ASCII digits only, integer 1-50. | 10, only when absent. |
| page, query | decimal digit string interpreted as integer | No | Exactly one value, ASCII digits only, integer 1-9007199254740991. | 1, only when absent. |
| Body | none | No | No body is needed. | Absent. |

Present but empty, repeated, signed, whitespace-containing, fractional, partially numeric, or non-digit query values are invalid. Leading zeroes are allowed when the represented integer is in range, for example page=01 represents 1. Validate the full string without truncation or parseInt-style partial parsing. Page has no maximum of 50; page=100 is valid, while limit=100 is invalid. Report both query fields if both fail. Additional query keys do not participate in pagination.

The successful body has exactly these fields:

| Name | Type | Meaning |
|---|---|---|
| reviews | array of review objects | Only this product's reviews in newest-created-first order, limited to the selected page. |
| page | number | The selected integer page. |
| limit | number | The selected integer page size. |
| total | number | All current reviews for this product, before pagination. |

Order by creation order from newest to oldest; when createdAt values tie, the review created later still comes first, so do not rely on timestamp sorting alone or on lexicographic IDs. Seed cap order is r2 then r1. For page p and limit n, skip (p-1)*n reviews and return at most n; handle very large valid pages without unsafe arithmetic or wraparound. A page beyond the end returns 200 with an empty reviews array, its requested page/limit, and the unchanged total. An existing product with no reviews also returns 200 with total 0.

Responses:

| Status | Code | When |
|---|---|---|
| 200 | none | Product exists and pagination is valid, including an empty product or a page beyond the end. |
| 400 | VALIDATION | One or both supplied pagination fields are invalid. |
| 400 | INVALID_JSON | A JSON body is supplied directly and is malformed (common rule). |
| 404 | NOT_FOUND | Product does not exist, before pagination validation. |
| 500 | INTERNAL | Unexpected server failure. |

Examples: [Seed-cap-defaults](#seed-cap-defaults), [Seed-cap-page-one](#seed-cap-page-one), [Seed-cap-page-two](#seed-cap-page-two), [D1-page-100](#d1-page-100), the D1 invalid examples, [Unknown-product-list](#unknown-product-list), and post-mutation list examples in the ordered scenario.

## POST /api/products/:id/reviews (R5-R7, D2, D3, D5)

Send Content-Type: application/json and a JSON object. The path and body rules are:

| Name | Type | Required | Limits | Default |
|---|---|---|---|---|
| id, path | string | Yes | One exact product ID from src/data.js. | None. |
| Query parameters | none | No | Not used to create a review. | Not applicable. |
| author, body | string | Yes | Trim, then require 1-60 characters; retain trimmed original spelling. | None. |
| rating, body | JSON number | Yes | Integer 1-5; strings, booleans, fractions, null, and out-of-range numbers fail. | None. |
| text, body | string | Yes | 0-500 characters; do not trim; empty is valid. | None. |
| Other body fields | any JSON value | No | Ignore them entirely; never store them or echo them as additional fields. | Not stored. |

Validation reports every invalid author, rating, and text field at once and stores nothing. For otherwise valid fields, compare the trimmed author's lowercase value to the lowercase trimmed value of every existing author on this product, including seed authors; a match returns 409 CONFLICT. Store the trimmed original case, without changing its spelling to the comparison key. The same comparison key is allowed on another product. Deleting a review frees that author's slot on that product.

On success, create exactly one review, set id and createdAt on the server, take productId only from the path, and return that review directly as the entire 201 body. There is no review wrapper, success flag, or extra field. Client id, productId, createdAt, average, verified, and all other extra fields are ignored. A supplied id may not overwrite a seed or another review.

Responses:

| Status | Code | When |
|---|---|---|
| 201 | none | Product exists, all required fields are valid, and author has no current review for this product. |
| 400 | INVALID_JSON | Supplied JSON body is malformed; this check precedes product lookup. |
| 400 | VALIDATION | Product exists but any required field is missing or invalid. |
| 404 | NOT_FOUND | Product does not exist; for valid JSON this precedes field validation (D5). |
| 409 | CONFLICT | An otherwise valid request repeats an author on this product (D3). |
| 500 | INTERNAL | Unexpected server failure. |

Examples: [D2-preserved-text-and-server-fields](#d2-preserved-text-and-server-fields), [All-invalid-fields](#all-invalid-fields), [Rating-string-rejected](#rating-string-rejected), [D2-missing-text](#d2-missing-text), [D2-empty-text-other-product](#d2-empty-text-other-product), [D3-case-insensitive-conflict](#d3-case-insensitive-conflict), [D5-unknown-invalid-fields](#d5-unknown-invalid-fields), and [Malformed-unknown-product](#malformed-unknown-product).

## GET /api/products/:id/rating (R8, D4)

Request:

| Name | Type | Required | Limits | Default |
|---|---|---|---|---|
| id, path | string | Yes | One exact product ID from src/data.js. | None. |
| Query parameters | none | No | Not used to compute a rating. | Not applicable. |
| Body | none | No | No body is needed. | Absent. |

The successful body has exactly productId (the path product ID, string), count (the number of current reviews for this product, nonnegative integer), and average (a JSON number, or null only when count is zero). Compute count and average from the server's current reviews after all successful additions and deletions. Round the arithmetic mean to two decimal places as a number: 3, 5, 5 gives 4.33; 5, 4 gives 4.5, not the string "4.50". When count is zero, average is null (D4). Never trust a client-supplied count or average.

Responses:

| Status | Code | When |
|---|---|---|
| 200 | none | Product exists, including when it has no reviews. |
| 400 | INVALID_JSON | A JSON body is supplied directly and is malformed (common rule). |
| 404 | NOT_FOUND | Product does not exist. |
| 500 | INTERNAL | Unexpected server failure. |

Examples: [Seed-cap-rating](#seed-cap-rating), [D4-empty-rating](#d4-empty-rating), [Unknown-product-rating](#unknown-product-rating), [Rounded-average](#rounded-average), and the rating examples after deletions.

## DELETE /api/reviews/:id (R9)

Request:

| Name | Type | Required | Limits | Default |
|---|---|---|---|---|
| id, path | string | Yes | An exact ID of a currently stored review. | None. |
| Query parameters | none | No | Not used to choose a review. | Not applicable. |
| Body | none | No | No body is needed; a supplied JSON body follows the common parser rule. | Absent. |

A successful deletion removes the review from both future lists and future rating calculations, frees its author to review that product again, and returns 204 with no body at all. It does not make the removed ID available for reuse. Deleting the same ID again, or an ID that never existed, returns the same 404 NOT_FOUND shape.

Responses:

| Status | Code | When |
|---|---|---|
| 204 | none | Review existed and was removed; zero body bytes. |
| 400 | INVALID_JSON | A supplied JSON body is malformed, before deletion. |
| 404 | NOT_FOUND | Review ID does not exist or was already deleted. |
| 500 | INTERNAL | Unexpected server failure. |

Examples: [Delete-seed-r1](#delete-seed-r1), [Delete-twice](#delete-twice), [Delete-unknown](#delete-unknown), [Author-after-delete](#author-after-delete), and [Malformed-delete-body](#malformed-delete-body).

## Ordered runnable scenario

Start a fresh server with exactly the three seed reviews and execute the following examples from top to bottom without restarting between them. Restart again before a second complete run. No request contains a dynamic ID or a placeholder. The two truncated JSON requests and the malformed DELETE request are intentionally invalid JSON.

In responses, "…" is a value placeholder only for a newly generated id or createdAt; it is not literal stored data. Repeated placeholders do not imply equal IDs or equal timestamps. All other expected values and all object field names are fixed. Check generated IDs against earlier IDs directly to establish non-reuse; the checker cannot compare separate dynamic placeholders.

The examples demonstrate the state after every mutation. The final state is two cap reviews (Lan rating 3, An rating 5), two tote reviews (Bea rating 5, an rating 5), and no reviews on the other six products.

### Health

The server is available; no review state changes.

```http
GET /api/health
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"ok":true}
```

### Seed-cap-defaults

Absent page and limit use 1 and 10; the seed order is r2, r1.

```http
GET /api/products/cap/reviews
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"reviews":[{"id":"r2","productId":"cap","author":"Lan","rating":4,"text":"Good colour, a little small.","createdAt":"2026-11-05T10:40:00.000Z"},{"id":"r1","productId":"cap","author":"Minh","rating":5,"text":"Fits well, the strap is easy to adjust.","createdAt":"2026-11-02T03:15:00.000Z"}],"page":1,"limit":10,"total":2}
```

### Seed-cap-page-one

The first page contains the newest seed review.

```http
GET /api/products/cap/reviews?limit=1&page=1
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"reviews":[{"id":"r2","productId":"cap","author":"Lan","rating":4,"text":"Good colour, a little small.","createdAt":"2026-11-05T10:40:00.000Z"}],"page":1,"limit":1,"total":2}
```

### Seed-cap-page-two

The second page contains the older review; total remains 2.

```http
GET /api/products/cap/reviews?limit=1&page=2
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"reviews":[{"id":"r1","productId":"cap","author":"Minh","rating":5,"text":"Fits well, the strap is easy to adjust.","createdAt":"2026-11-02T03:15:00.000Z"}],"page":2,"limit":1,"total":2}
```

### D1-page-100

Page 100 is valid and past the end; it is not subject to the limit maximum.

```http
GET /api/products/cap/reviews?page=100
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"reviews":[],"page":100,"limit":10,"total":2}
```

### Seed-empty-list

An existing product without reviews still has a successful list response.

```http
GET /api/products/jacket/reviews
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"reviews":[],"page":1,"limit":10,"total":0}
```

### Seed-cap-rating

The ratings 5 and 4 give a numeric average of 4.5.

```http
GET /api/products/cap/rating
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"productId":"cap","count":2,"average":4.5}
```

### Seed-tote-list

Read r3 before any tote mutation.

```http
GET /api/products/tote/reviews
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"reviews":[{"id":"r3","productId":"tote","author":"Huy","rating":3,"text":"Strong canvas, but the handles are short.","createdAt":"2026-11-08T07:05:00.000Z"}],"page":1,"limit":10,"total":1}
```

### Seed-tote-rating

The initial tote rating comes from r3 alone.

```http
GET /api/products/tote/rating
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"productId":"tote","count":1,"average":3}
```

### D4-empty-rating

An existing product with no reviews has average null.

```http
GET /api/products/somi/rating
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"productId":"somi","count":0,"average":null}
```

### D1-limit-50

The maximum accepted limit is 50.

```http
GET /api/products/cap/reviews?limit=50
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"reviews":[{"id":"r2","productId":"cap","author":"Lan","rating":4,"text":"Good colour, a little small.","createdAt":"2026-11-05T10:40:00.000Z"},{"id":"r1","productId":"cap","author":"Minh","rating":5,"text":"Fits well, the strap is easy to adjust.","createdAt":"2026-11-02T03:15:00.000Z"}],"page":1,"limit":50,"total":2}
```

### D1-invalid-zero

Zero is invalid for both parameters; both fields are reported.

```http
GET /api/products/cap/reviews?limit=0&page=0
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION","message":"The pagination parameters are invalid.","fields":{"limit":"Must be a single integer from 1 to 50.","page":"Must be a single positive safe integer."}}}
```

### D1-invalid-negative

Negative inputs are rejected; no default is substituted.

```http
GET /api/products/cap/reviews?limit=-1&page=-1
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION","message":"The pagination parameters are invalid.","fields":{"limit":"Must be a single integer from 1 to 50.","page":"Must be a single positive safe integer."}}}
```

### D1-invalid-letters

Alphabetic strings are rejected.

```http
GET /api/products/cap/reviews?limit=abc&page=abc
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION","message":"The pagination parameters are invalid.","fields":{"limit":"Must be a single integer from 1 to 50.","page":"Must be a single positive safe integer."}}}
```

### D1-invalid-fraction

Fractional values are rejected.

```http
GET /api/products/cap/reviews?limit=2.5&page=2.5
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION","message":"The pagination parameters are invalid.","fields":{"limit":"Must be a single integer from 1 to 50.","page":"Must be a single positive safe integer."}}}
```

### D1-limit-100

Limit 100 is invalid; the absent page is valid and omitted from fields.

```http
GET /api/products/cap/reviews?limit=100
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION","message":"The pagination parameters are invalid.","fields":{"limit":"Must be a single integer from 1 to 50."}}}
```

### D1-empty

Present but empty parameters do not receive defaults.

```http
GET /api/products/cap/reviews?limit=&page=
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION","message":"The pagination parameters are invalid.","fields":{"limit":"Must be a single integer from 1 to 50.","page":"Must be a single positive safe integer."}}}
```

### D1-repeated

Repeated keys are rejected even when their individual values are in range.

```http
GET /api/products/cap/reviews?limit=1&limit=2&page=1&page=2
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION","message":"The pagination parameters are invalid.","fields":{"limit":"Must be a single integer from 1 to 50.","page":"Must be a single positive safe integer."}}}
```

### D1-non-digit

Partial numeric strings are rejected rather than parsed as 2.

```http
GET /api/products/cap/reviews?limit=2abc&page=2abc
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION","message":"The pagination parameters are invalid.","fields":{"limit":"Must be a single integer from 1 to 50.","page":"Must be a single positive safe integer."}}}
```

### D1-unsafe-page

A page above Number.MAX_SAFE_INTEGER is rejected.

```http
GET /api/products/cap/reviews?page=9007199254740992
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION","message":"The pagination parameters are invalid.","fields":{"page":"Must be a single positive safe integer."}}}
```

### Unknown-product-list

The list endpoint rejects an unknown product.

```http
GET /api/products/kimono/reviews
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":{"code":"NOT_FOUND","message":"The product was not found."}}
```

### Unknown-product-rating

The rating endpoint also rejects an unknown product.

```http
GET /api/products/kimono/rating
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":{"code":"NOT_FOUND","message":"The product was not found."}}
```

### Unknown-product-valid-body

A valid review cannot be added to an unknown product.

```http
POST /api/products/kimono/reviews
Content-Type: application/json

{"author":"An","rating":5,"text":"Nice."}
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":{"code":"NOT_FOUND","message":"The product was not found."}}
```

### D5-unknown-invalid-fields

Valid JSON with invalid review fields returns 404 because product existence is checked first.

```http
POST /api/products/kimono/reviews
Content-Type: application/json

{"author":" ","rating":"5","text":7}
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":{"code":"NOT_FOUND","message":"The product was not found."}}
```

### Malformed-known-product

The intentionally truncated JSON returns INVALID_JSON and creates nothing.

```http
POST /api/products/cap/reviews
Content-Type: application/json

{"author":"An","rating":5,
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"INVALID_JSON","message":"The request body is not valid JSON."}}
```

### Malformed-unknown-product

Malformed JSON is rejected before product lookup; this is separate from D5 field validation.

```http
POST /api/products/kimono/reviews
Content-Type: application/json

{"author":"An","rating":5,
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"INVALID_JSON","message":"The request body is not valid JSON."}}
```

### All-invalid-fields

All three invalid fields are reported in one response; nothing is stored.

```http
POST /api/products/cap/reviews
Content-Type: application/json

{"author":" ","rating":"5","text":7}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION","message":"The review has invalid fields.","fields":{"author":"Must be a string with 1 to 60 characters after trimming.","rating":"Must be a whole number from 1 to 5.","text":"Must be a string with at most 500 characters."}}}
```

### Rating-string-rejected

The valid author and text have no field errors; the string rating is not coerced.

```http
POST /api/products/cap/reviews
Content-Type: application/json

{"author":"An","rating":"5","text":"Nice."}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION","message":"The review has invalid fields.","fields":{"rating":"Must be a whole number from 1 to 5."}}}
```

### Rating-fraction-rejected

A JSON number must also be a whole number in range.

```http
POST /api/products/cap/reviews
Content-Type: application/json

{"author":"An","rating":4.5,"text":"Nice."}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION","message":"The review has invalid fields.","fields":{"rating":"Must be a whole number from 1 to 5."}}}
```

### D2-missing-text

Missing text is invalid although an empty string will be accepted later.

```http
POST /api/products/cap/reviews
Content-Type: application/json

{"author":"An","rating":5}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION","message":"The review has invalid fields.","fields":{"text":"Must be a string with at most 500 characters."}}}
```

### Author-missing

A missing author has its own error.

```http
POST /api/products/cap/reviews
Content-Type: application/json

{"rating":5,"text":"Nice."}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION","message":"The review has invalid fields.","fields":{"author":"Must be a string with 1 to 60 characters after trimming."}}}
```

### Author-too-long

This author is 61 characters long.

```http
POST /api/products/cap/reviews
Content-Type: application/json

{"author":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","rating":5,"text":"Nice."}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION","message":"The review has invalid fields.","fields":{"author":"Must be a string with 1 to 60 characters after trimming."}}}
```

### Text-too-long

This text is 501 characters long.

```http
POST /api/products/cap/reviews
Content-Type: application/json

{"author":"An","rating":5,"text":"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION","message":"The review has invalid fields.","fields":{"text":"Must be a string with at most 500 characters."}}}
```

### Missing-body

A missing body supplies none of the three required fields.

```http
POST /api/products/cap/reviews
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION","message":"The review has invalid fields.","fields":{"author":"Must be a string with 1 to 60 characters after trimming.","rating":"Must be a whole number from 1 to 5.","text":"Must be a string with at most 500 characters."}}}
```

### Non-object-body

A syntactically valid JSON array supplies none of the required object fields.

```http
POST /api/products/cap/reviews
Content-Type: application/json

[]
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION","message":"The review has invalid fields.","fields":{"author":"Must be a string with 1 to 60 characters after trimming.","rating":"Must be a whole number from 1 to 5.","text":"Must be a string with at most 500 characters."}}}
```

### Failures-preserve-seed

Every preceding rejected request left the cap reviews unchanged.

```http
GET /api/products/cap/reviews
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"reviews":[{"id":"r2","productId":"cap","author":"Lan","rating":4,"text":"Good colour, a little small.","createdAt":"2026-11-05T10:40:00.000Z"},{"id":"r1","productId":"cap","author":"Minh","rating":5,"text":"Fits well, the strap is easy to adjust.","createdAt":"2026-11-02T03:15:00.000Z"}],"page":1,"limit":10,"total":2}
```

### D2-preserved-text-and-server-fields

Trim the author, preserve text spaces, and ignore all extra input fields; the response has exactly the six review fields.

```http
POST /api/products/cap/reviews
Content-Type: application/json

{"author":"  An  ","rating":5,"text":"  Nice.  ","id":"r1","productId":"tote","createdAt":"2000-01-01T00:00:00.000Z","average":1,"verified":true}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"id":"…","productId":"cap","author":"An","rating":5,"text":"  Nice.  ","createdAt":"…"}
```

### D3-case-insensitive-conflict

After trimming and case comparison, an is the existing An on cap.

```http
POST /api/products/cap/reviews
Content-Type: application/json

{"author":" an ","rating":1,"text":"Again."}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error":{"code":"CONFLICT","message":"This author has already reviewed this product."}}
```

### Newest-after-create

The new cap review is first and contains no client-supplied extra fields; the rejected duplicate did not increase total.

```http
GET /api/products/cap/reviews
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"reviews":[{"id":"…","productId":"cap","author":"An","rating":5,"text":"  Nice.  ","createdAt":"…"},{"id":"r2","productId":"cap","author":"Lan","rating":4,"text":"Good colour, a little small.","createdAt":"2026-11-05T10:40:00.000Z"},{"id":"r1","productId":"cap","author":"Minh","rating":5,"text":"Fits well, the strap is easy to adjust.","createdAt":"2026-11-02T03:15:00.000Z"}],"page":1,"limit":10,"total":3}
```

### Cap-rating-after-create

The current cap ratings are 5, 4, and 5: 14/3 rounds to 4.67.

```http
GET /api/products/cap/rating
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"productId":"cap","count":3,"average":4.67}
```

### D2-empty-text-other-product

Empty text is valid; the same normalized author may review a different product.

```http
POST /api/products/tote/reviews
Content-Type: application/json

{"author":" an ","rating":5,"text":""}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"id":"…","productId":"tote","author":"an","rating":5,"text":"","createdAt":"…"}
```

### D3-tote-conflict

AN matches an on tote and creates nothing.

```http
POST /api/products/tote/reviews
Content-Type: application/json

{"author":"AN","rating":4,"text":"Duplicate."}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error":{"code":"CONFLICT","message":"This author has already reviewed this product."}}
```

### Tote-second-create

A different author may add a second new review to tote.

```http
POST /api/products/tote/reviews
Content-Type: application/json

{"author":"Bea","rating":5,"text":"Strong bag."}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"id":"…","productId":"tote","author":"Bea","rating":5,"text":"Strong bag.","createdAt":"…"}
```

### Tote-newest-order

Bea was created last, then an, then r3; this order also applies when new timestamps tie.

```http
GET /api/products/tote/reviews
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"reviews":[{"id":"…","productId":"tote","author":"Bea","rating":5,"text":"Strong bag.","createdAt":"…"},{"id":"…","productId":"tote","author":"an","rating":5,"text":"","createdAt":"…"},{"id":"r3","productId":"tote","author":"Huy","rating":3,"text":"Strong canvas, but the handles are short.","createdAt":"2026-11-08T07:05:00.000Z"}],"page":1,"limit":10,"total":3}
```

### Rounded-average

The tote ratings 3, 5, 5 produce the JSON number 4.33.

```http
GET /api/products/tote/rating
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"productId":"tote","count":3,"average":4.33}
```

### Delete-seed-r1

Delete a known seed ID; the response body is empty.

```http
DELETE /api/reviews/r1
```

```http
HTTP/1.1 204 No Content
```

### Cap-list-after-delete

Only An and r2 remain on cap.

```http
GET /api/products/cap/reviews
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"reviews":[{"id":"…","productId":"cap","author":"An","rating":5,"text":"  Nice.  ","createdAt":"…"},{"id":"r2","productId":"cap","author":"Lan","rating":4,"text":"Good colour, a little small.","createdAt":"2026-11-05T10:40:00.000Z"}],"page":1,"limit":10,"total":2}
```

### Cap-rating-after-delete

The remaining cap ratings 5 and 4 give 4.5.

```http
GET /api/products/cap/rating
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"productId":"cap","count":2,"average":4.5}
```

### Delete-twice

Deleting r1 again returns 404 without fields.

```http
DELETE /api/reviews/r1
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":{"code":"NOT_FOUND","message":"The review was not found."}}
```

### Delete-unknown

An ID that never existed also returns 404.

```http
DELETE /api/reviews/no-such-review
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":{"code":"NOT_FOUND","message":"The review was not found."}}
```

### Delete-seed-r2

Delete Lan's cap review to free that author's product slot.

```http
DELETE /api/reviews/r2
```

```http
HTTP/1.1 204 No Content
```

### Author-after-delete

Lan may review cap again; the generated ID must differ from r1, r2, r3 and all previously issued IDs.

```http
POST /api/products/cap/reviews
Content-Type: application/json

{"author":" Lan ","rating":3,"text":"Updated review."}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"id":"…","productId":"cap","author":"Lan","rating":3,"text":"Updated review.","createdAt":"…"}
```

### Cap-final-list

Lan is the newest cap review; the removed seed reviews do not reappear.

```http
GET /api/products/cap/reviews
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"reviews":[{"id":"…","productId":"cap","author":"Lan","rating":3,"text":"Updated review.","createdAt":"…"},{"id":"…","productId":"cap","author":"An","rating":5,"text":"  Nice.  ","createdAt":"…"}],"page":1,"limit":10,"total":2}
```

### Cap-final-rating

The current cap ratings 3 and 5 give 4.

```http
GET /api/products/cap/rating
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"productId":"cap","count":2,"average":4}
```

### Delete-seed-r3

Remove the tote seed by its fixed ID.

```http
DELETE /api/reviews/r3
```

```http
HTTP/1.1 204 No Content
```

### Tote-final-list

Both generated tote reviews remain and r3 is gone.

```http
GET /api/products/tote/reviews
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"reviews":[{"id":"…","productId":"tote","author":"Bea","rating":5,"text":"Strong bag.","createdAt":"…"},{"id":"…","productId":"tote","author":"an","rating":5,"text":"","createdAt":"…"}],"page":1,"limit":10,"total":2}
```

### Tote-final-rating

After deleting rating 3, the two remaining ratings are both 5.

```http
GET /api/products/tote/rating
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"productId":"tote","count":2,"average":5}
```

### Malformed-delete-body

A malformed JSON body is rejected before deletion; no state changes.

```http
DELETE /api/reviews/no-such-review
Content-Type: application/json

{"broken":
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"INVALID_JSON","message":"The request body is not valid JSON."}}
```

## Unknown API path (R12, manual example)

The following is deliberately a text block, so contract-check does not send this request or treat it as a sixth endpoint. Check it directly after implementation; it does not mutate state. The same JSON fallback applies to /api/products/cap/reviews/extra.

```text
GET /api/nope

HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":{"code":"NOT_FOUND","message":"The API endpoint was not found."}}
```

## Internal failure contract (R2)

Any unexpected server failure answers 500 with Content-Type: application/json and exactly this body; do not expose a stack trace and do not create a special public endpoint for triggering it.

```json
{"error":{"code":"INTERNAL","message":"An unexpected server error occurred."}}
```

## Requirement coverage

| Requirement | Specification sections | Named examples or verification limits |
|---|---|---|
| R1 | README Runtime and data; ordered scenario initial state | Seed-cap-defaults, Seed-tote-list; restart resets all state. |
| R2 | README Response and error contract; Common request processing and failures; Message catalog | All-invalid-fields, Malformed-known-product, Delete-twice; inspect JSON content type and INTERNAL handling directly. |
| R3 | Review representation | Seed-cap-defaults, D2-preserved-text-and-server-fields, Newest-after-create. |
| R4 | GET product reviews | Seed-cap-defaults, Seed-cap-page-one, Seed-cap-page-two, D1-page-100, Seed-empty-list, Tote-newest-order. |
| R5 | POST product reviews; Message catalog | All-invalid-fields, Rating-string-rejected, Rating-fraction-rejected, Author-missing, Author-too-long, Text-too-long, Failures-preserve-seed. |
| R6 | Review representation; POST product reviews | D2-preserved-text-and-server-fields, Newest-after-create; inspect actual generated IDs/times. |
| R7 | POST product reviews; DELETE review | D3-case-insensitive-conflict, D2-empty-text-other-product, Author-after-delete. |
| R8 | GET product rating | Seed-cap-rating, Rounded-average, Cap-rating-after-delete, Tote-final-rating. |
| R9 | DELETE review; Review representation | Delete-seed-r1, Delete-twice, Delete-unknown, Author-after-delete; compare generated IDs directly for non-reuse and inspect zero body bytes. |
| R10 | Common request processing; product endpoint response tables | Unknown-product-list, Unknown-product-rating, Unknown-product-valid-body, D5-unknown-invalid-fields. |
| R11 | Common request processing; all endpoint response tables | Malformed-known-product, Malformed-unknown-product, Malformed-delete-body; GET body parsing requires a direct request because the checker omits GET bodies. |
| R12 | Common request processing; Unknown API path | Manual text example GET /api/nope; given check C24 after implementation. |
| D1 | README Decisions; GET product reviews | Seed-cap-defaults, D1-page-100, D1-limit-50, D1-invalid-zero, D1-invalid-negative, D1-invalid-letters, D1-invalid-fraction, D1-limit-100, D1-empty, D1-repeated, D1-non-digit, D1-unsafe-page. |
| D2 | README Decisions; POST product reviews | D2-missing-text, D2-empty-text-other-product, D2-preserved-text-and-server-fields. |
| D3 | README Decisions; POST product reviews | D3-case-insensitive-conflict, D3-tote-conflict. |
| D4 | README Decisions; GET product rating | D4-empty-rating. |
| D5 | README Decisions; Common request processing; POST product reviews | D5-unknown-invalid-fields, Malformed-unknown-product. |

This is a specification draft. Runtime checks and contract-check have not been run as part of this drafting request.

## Changes
