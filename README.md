# RINDEV Bakong Background Worker

Node.js + BullMQ worker for processing RINDEV Bakong transaction-check jobs.

## Features
- BullMQ queue consumer (no public HTTP port).
- Configurable Bakong endpoint, bearer token, timeout, and retry-aware HTTP errors.
- Shared BullMQ queue rate limiter for workers consuming the same Redis queue.
- Optional PostgreSQL persistence.
- Graceful SIGTERM/SIGINT shutdown.
- Environment-based configuration; no credentials committed.

## Job contract
The Master API enqueues jobs to `rindev-transactions` (or `QUEUE_NAME`). Example payload:
```json
{ "md5": "transaction-md5", "type": "verify_khqr" }
```
Allowed types: `verify_khqr`, `check_status`. Both currently call `BAKONG_VERIFY_PATH`; implement/configure a separate official status-check endpoint before using a distinct Bakong status API.

Use a deterministic BullMQ `jobId` from the Master API for idempotent enqueueing. Results are persisted using the BullMQ job ID.

## Local run
1. Use Node.js 20 or newer.
2. Copy `.env.example` to `.env` and fill in valid Redis, PostgreSQL, and Bakong credentials.
3. Run `npm install` then `npm start`.

## Render deployment
Create two Background Worker services from this same repository and branch:
- `rindev-worker-1` with `WORKER_ID=worker-1`
- `rindev-worker-2` with `WORKER_ID=worker-2`

Both must use the same `REDIS_URL`, `QUEUE_NAME`, `BAKONG_RATE_LIMIT_MAX`, and `BAKONG_RATE_LIMIT_DURATION_MS`. Configure the Key Value broker with `noeviction`.

Build command: `npm ci`
Start command: `npm start`

Required environment variables: `REDIS_URL`, `BAKONG_API_URL`, `BAKONG_API_TOKEN`. See `.env.example` for optional settings.

## Production notes
- Confirm the exact Bakong endpoint, request payload, authentication method, and permitted request quota for your integration before production use.
- The default limiter is configurable and conservative; set it to the quota Bakong confirms for your account.
- This worker is not the public API. A separate Master API must authenticate customers, validate requests, enqueue jobs, and expose results/webhooks.
- Configure PostgreSQL for durable transaction records in production.