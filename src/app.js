import express from 'express';
import { PRODUCTS, SEED_REVIEWS } from './data.js';

export const app = express();
app.set('case sensitive routing', true);
app.set('strict routing', true);

const productIds = new Set(PRODUCTS.map(product => product.id));
// Keep insertion order explicitly, including when creation timestamps tie.
const reviews = SEED_REVIEWS.map(review => ({ ...review })).reverse();
let nextReviewId = 4n;

const fieldMessages = {
  author: 'Must be a string with 1 to 60 characters after trimming.',
  rating: 'Must be a whole number from 1 to 5.',
  text: 'Must be a string with at most 500 characters.',
  limit: 'Must be a single integer from 1 to 50.',
  page: 'Must be a single positive safe integer.',
};

function sendError(res, status, code, message, fields) {
  const error = { code, message };
  if (fields !== undefined) error.fields = fields;
  return res.status(status).json({ error });
}

function notFound(res, resource) {
  return sendError(res, 404, 'NOT_FOUND', `The ${resource} was not found.`);
}

function requireProduct(req, res, next) {
  if (!productIds.has(req.params.id)) return notFound(res, 'product');
  next();
}

function paginationParameter(query, name, fallback, maximum, fields) {
  const values = query.getAll(name);
  if (values.length === 0) return fallback;
  const value = Number(values[0]);
  if (values.length !== 1 || values[0] === '' ||
      /[^0-9]/.test(values[0]) || !Number.isSafeInteger(value) ||
      value < 1 || value > maximum) {
    fields[name] = fieldMessages[name];
    return undefined;
  }
  return value;
}

// Accept JSON scalars so field validation, rather than JSON syntax, rejects them.
// The contract defines field lengths, with no additional transport body-size cap.
app.use(express.json({ strict: false, limit: Infinity }));

// Express otherwise treats HEAD as GET; only documented methods are supported.
app.use((req, res, next) => {
  if (!['GET', 'POST', 'DELETE'].includes(req.method)) {
    return notFound(res, 'API endpoint');
  }
  next();
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.get('/api/products/:id/reviews', requireProduct, (req, res) => {
  const query = new URL(req.originalUrl, 'http://localhost').searchParams;
  const fields = {};
  const limit = paginationParameter(query, 'limit', 10, 50, fields);
  const page = paginationParameter(query, 'page', 1, Number.MAX_SAFE_INTEGER, fields);
  if (Object.keys(fields).length) {
    return sendError(res, 400, 'VALIDATION', 'The pagination parameters are invalid.', fields);
  }

  const productReviews = reviews.filter(review => review.productId === req.params.id);
  const total = productReviews.length;
  // Check the page count before multiplication to avoid unsafe large offsets.
  const selected = page > Math.ceil(total / limit)
    ? []
    : productReviews.slice((page - 1) * limit, page * limit);
  res.json({ reviews: selected, page, limit, total });
});

app.post('/api/products/:id/reviews', requireProduct, (req, res) => {
  const body = req.body !== null && typeof req.body === 'object' &&
    !Array.isArray(req.body) ? req.body : {};
  const author = typeof body.author === 'string' ? body.author.trim() : undefined;
  const fields = {};
  if (author === undefined || author.length < 1 || author.length > 60) {
    fields.author = fieldMessages.author;
  }
  if (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5) {
    fields.rating = fieldMessages.rating;
  }
  if (typeof body.text !== 'string' || body.text.length > 500) {
    fields.text = fieldMessages.text;
  }
  if (Object.keys(fields).length) {
    return sendError(res, 400, 'VALIDATION', 'The review has invalid fields.', fields);
  }

  const duplicate = reviews.some(review => review.productId === req.params.id &&
    review.author.trim().toLowerCase() === author.toLowerCase());
  if (duplicate) {
    return sendError(res, 409, 'CONFLICT', 'This author has already reviewed this product.');
  }

  const review = {
    id: `r${nextReviewId}`,
    productId: req.params.id,
    author,
    rating: body.rating,
    text: body.text,
    createdAt: new Date().toISOString(),
  };
  // Never decrement the counter when deleting: issued IDs cannot be reused.
  nextReviewId += 1n;
  reviews.unshift(review);
  res.status(201).json(review);
});

app.get('/api/products/:id/rating', requireProduct, (req, res) => {
  const productReviews = reviews.filter(review => review.productId === req.params.id);
  const count = productReviews.length;
  const sum = productReviews.reduce((total, review) => total + review.rating, 0);
  const average = count === 0 ? null : Math.round((sum / count) * 100) / 100;
  res.json({ productId: req.params.id, count, average });
});

app.delete('/api/reviews/:id', (req, res) => {
  const index = reviews.findIndex(review => review.id === req.params.id);
  if (index === -1) return notFound(res, 'review');
  reviews.splice(index, 1);
  res.status(204).end();
});

app.use((req, res) => {
  notFound(res, 'API endpoint');
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') {
    return sendError(res, 400, 'INVALID_JSON', 'The request body is not valid JSON.');
  }
  sendError(res, 500, 'INTERNAL', 'An unexpected server error occurred.');
});

export default app;
