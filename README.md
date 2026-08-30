# Student Assistance Platform

An academic support platform. Students subscribe to a plan, submit coursework
they need help with, exchange files with an assigned helper, and meet over Zoom
to talk the work through. Administration happens entirely in Django Admin.

---

## 1. What this service is

This is a tutoring and academic support service. Helpers explain, review, guide,
proofread, debug and give feedback. **They do not produce graded work for
submission on a student's behalf.**

That framing is enforced in the code, not just in the copy:

- Every request requires an academic integrity acknowledgement. The check lives
  in `apps/requests/services.py`, so it cannot be bypassed by calling the API
  directly — the serializer and the service layer both refuse without it.
- The acknowledgement and its timestamp are persisted on the `Request` row.
- There are no features for concealing authorship, evading similarity detection,
  or circumventing institutional rules, and none should be added.
- Landing and pricing copy describes what helpers do and includes an explicit
  list of what the service will not do.

If the intended business is something other than tutoring, this codebase is the
wrong starting point and the copy is actively misleading. Resolve that before
launch.

---

## 2. Architecture

```
┌────────────────┐     ┌────────────────┐     ┌────────────────┐
│  Next.js 14    │     │  Expo (RN)     │     │  Django Admin  │
│  App Router    │     │  iOS/Android   │     │  (staff only)  │
└───────┬────────┘     └───────┬────────┘     └───────┬────────┘
        │ HttpOnly cookies     │ Bearer + SecureStore │ session
        │ (browser never       │                      │
        │  sees a JWT)         │                      │
        └──────────┬───────────┴──────────────────────┘
                   │
          ┌────────▼─────────┐
          │  Django + DRF    │  JWT (SimpleJWT, rotation + blacklist)
          │  /api/v1/        │  Service layer holds all business rules
          └────────┬─────────┘
                   │
        ┌──────────┼───────────────┬─────────────────┐
        │          │               │                 │
   ┌────▼────┐ ┌───▼────────┐ ┌────▼──────┐  ┌───────▼────────┐
   │Postgres │ │private_media│ │ Zoom S2S  │  │ Payment        │
   │         │ │(not served) │ │ OAuth     │  │ provider       │
   └─────────┘ └─────────────┘ └───────────┘  └────────────────┘
```

**Django apps**

| App | Responsibility |
|---|---|
| `accounts` | Custom email-based `User`, roles, JWT issue/refresh/logout |
| `subscriptions` | Plan catalogue, entitlements, usage counting |
| `requests` | Requests, files, status transitions, reference numbers |
| `payments` | Payment records, provider abstraction, signed webhooks |
| `meetings` | Discussion requests and Zoom meeting creation |
| `common` | Response envelope, pagination, permissions, validators (no models) |

Business rules live in `services.py` modules, never in views or serializers
alone. Views handle HTTP; services handle correctness.

**Deliberate omissions.** No Celery, no Redis, no message broker, no GraphQL, no
microservices, no Elasticsearch, no Redux. Nothing here needs them. Email is
sent synchronously through Django's `send_mail`, wrapped so a mail failure can
never break a request.

---

## 3. Prerequisites

| Tool | Version | Needed for |
|---|---|---|
| Docker + Compose | v2 | The whole stack |
| Python | 3.12 | Running the backend outside Docker |
| Node.js | 20+ | Frontend and mobile |
| PostgreSQL | 16 | Provided by Compose |
| Expo Go app | current | Running the mobile app on a device |

A Zoom account and payment gateway are **not** required for development. Both
have working mock implementations.

---

## 4. Environment variables

Copy `.env.example` to `.env` at the repository root and edit. `.env` is
gitignored and must never be committed.

| Variable | Default | Notes |
|---|---|---|
| `DJANGO_SECRET_KEY` | insecure dev key | **Must change** in production |
| `DJANGO_DEBUG` | `False` | `True` only locally |
| `DJANGO_SETTINGS_MODULE` | `config.settings.development` | Use `config.settings.production` in prod |
| `DJANGO_ALLOWED_HOSTS` | `localhost,127.0.0.1` | Required (no default) in production |
| `POSTGRES_DB` / `_USER` / `_PASSWORD` / `_HOST` / `_PORT` | `student_assist` / `postgres` / `postgres` / `postgres` / `5432` | |
| `USE_SQLITE` | `False` | Run tests without a Postgres container |
| `JWT_ACCESS_LIFETIME` | `15` | Minutes |
| `JWT_REFRESH_LIFETIME` | `7` | Days |
| `JWT_SIGNING_KEY` | falls back to secret key | Set separately to rotate independently |
| `REFRESH_COOKIE_SECURE` | `not DEBUG` | **Must be `True`** in production |
| `REFRESH_COOKIE_SAMESITE` | `Lax` | |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000` | Explicit list, never `*` |
| `CSRF_TRUSTED_ORIGINS` | `http://localhost:3000` | |
| `MIN_DEADLINE_DAYS` | `5` | The deadline rule (see §8) |
| `MAX_UPLOAD_SIZE_MB` | `25` | Per file |
| `MAX_FILES_PER_REQUEST` | `20` | |
| `PRIVATE_MEDIA_ROOT` | `backend/private_media` | Must sit outside any served directory |
| `THROTTLE_LOGIN` | `10/min` | Also `_REGISTER`, `_REFRESH`, `_PAYMENTS`, `_UPLOADS` |
| `ZOOM_ENABLED` | `False` | `False` uses the mock client |
| `ZOOM_ACCOUNT_ID` / `_CLIENT_ID` / `_CLIENT_SECRET` | empty | Server-to-Server OAuth app |
| `PAYMENT_PROVIDER` | `mock` | |
| `PAYMENT_WEBHOOK_SECRET` | `dev-webhook-secret` | **Must change**; webhooks are HMAC-signed |
| `EMAIL_BACKEND` | console | Real SMTP settings in production |
| `API_INTERNAL_URL` | `http://backend:8000` | Server-to-server URL used by Next.js |

---

## 5. Running with Docker

```bash
cp .env.example .env
docker compose up --build
```

- Backend: http://localhost:8000
- Admin: http://localhost:8000/admin/
- Frontend: http://localhost:3000

Migrations run automatically on backend start. Postgres data and uploaded files
live in **named** volumes (`student_assist_pgdata`,
`student_assist_private_media`), so `docker compose down` will not delete them.
`docker compose down -v` will.

---

## 6. Migrations

```bash
docker compose exec backend python manage.py makemigrations
docker compose exec backend python manage.py migrate
```

Outside Docker:

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
export DJANGO_SETTINGS_MODULE=config.settings.development
python manage.py migrate
```

---

## 7. Creating users

**Administrator:**

```bash
docker compose exec backend python manage.py createsuperuser
```

**Students** register themselves. Self-service registration always creates a
student — the role field is not accepted from the client, so nobody can register
themselves as a helper or admin.

**Helpers** are created in Django Admin: add a user, set the role to `HELPER`,
tick *staff status* if they should reach the admin site.

---

## 8. Business rules worth knowing

**Plans**

| Plan | Price | Entitlement |
|---|---|---|
| Yearly | $999/year | 24 assignments **and** 1 project |
| Monthly | $199/month | 5 assignments **or** 1 project |
| Work-based | Quoted | 1 assignment **or** 1 project |

"Or" is enforced: on an exclusive plan, using the project entitlement closes off
assignments for that period and vice versa. Limits are snapshotted onto the
subscription row at activation, so changing the catalogue later never
retroactively alters what someone already paid for.

**The five-day rule.** A request must be submitted at least `MIN_DEADLINE_DAYS`
(default 5) before its deadline. This is enforced in the serializer and service
layer, deliberately **not** in `Model.clean()` — which is what gives
administrators the override the spec requires. An admin creating or editing a
request in Django Admin can set any deadline; the form says so.

**Reference numbers** are `ASS-2026-000123` and `PRJ-2026-000045`, generated
server-side from a row-locked per-prefix, per-year counter. Client-supplied
reference numbers are ignored.

**Entitlement consumption** happens under `select_for_update()` inside the same
transaction as request creation, so two simultaneous submissions on a
one-request-left subscription cannot both succeed.

---

## 9. Running each piece

### Backend

```bash
cd backend
export DJANGO_SETTINGS_MODULE=config.settings.development
python manage.py runserver
```

### Frontend

```bash
cd frontend
npm install
API_INTERNAL_URL=http://localhost:8000 npm run dev
```

The browser never receives a JWT. Next.js route handlers under `/api/auth/*`
exchange credentials with Django and set HttpOnly cookies; a catch-all proxy at
`/api/proxy/[...path]` attaches the bearer token server-side and silently
refreshes once on a 401.

### Mobile

```bash
cd mobile
npm install
npx expo start
```

Set the API URL in `mobile/app.json` under `expo.extra.apiUrl`:

- Android emulator: `http://10.0.2.2:8000`
- iOS simulator: `http://localhost:8000`
- Physical device: `http://<your-machine-lan-ip>:8000`

Tokens are stored in the device keychain via `expo-secure-store`, never in
AsyncStorage. The mobile client sends `X-Client-Type: mobile`, which is what
tells the backend to return the refresh token in the response body instead of a
cookie.

---

## 10. Testing

```bash
cd backend
USE_SQLITE=1 python -m pytest
```

88 tests covering authentication and role isolation, subscription entitlements
and the exclusive-plan rule, payment webhook signature verification and
idempotency, the deadline rule, status transition legality, file upload
validation and download authorisation, the discussion and Zoom flow, and a full
end-to-end journey from registration through to completion.

Against Postgres instead:

```bash
docker compose exec backend python -m pytest
```

### Simulating a payment

The mock provider behaves like a real gateway: a subscription only activates
when a correctly signed webhook arrives. To settle a payment in development:

```bash
# 1. Create a subscription via the API or Django Admin, then find its
#    transaction id in Django Admin > Payments.
TRANSACTION_ID=mock_xxxxxxxxxxxxxxxxxxxx
SECRET=dev-webhook-secret

BODY="{\"transaction_id\":\"$TRANSACTION_ID\",\"status\":\"succeeded\",\"amount\":\"999.00\",\"currency\":\"USD\"}"
SIGNATURE=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$SECRET" | awk '{print $2}')

curl -X POST http://localhost:8000/api/v1/payments/webhook/ \
  -H "Content-Type: application/json" \
  -H "X-Payment-Signature: $SIGNATURE" \
  -d "$BODY"
```

An unsigned or wrongly signed request is rejected with a 400. An amount that
does not match the payment record marks the payment failed and refuses to
activate the subscription. Replaying the same event twice is a no-op.

---

## 11. Production security checklist

Before going live:

- [ ] `DJANGO_DEBUG=False` and a strong random `DJANGO_SECRET_KEY`
- [ ] `DJANGO_SETTINGS_MODULE=config.settings.production`
- [ ] `DJANGO_ALLOWED_HOSTS` set to real hostnames only
- [ ] `PAYMENT_WEBHOOK_SECRET` changed from the default
- [ ] `REFRESH_COOKIE_SECURE=True` and the whole site behind HTTPS
- [ ] `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS` set to real origins, never `*`
- [ ] `PRIVATE_MEDIA_ROOT` on a volume that nginx/CDN does **not** serve
- [ ] Real `EMAIL_BACKEND` and SMTP credentials
- [ ] Postgres credentials rotated off the defaults; database not publicly reachable
- [ ] Automated database and `private_media` backups, with a tested restore
- [ ] Replace the mock payment provider with a real one
- [ ] Review throttle rates for expected traffic
- [ ] `python manage.py check --deploy` clean

Already handled in code: password hashing via Django, JWT rotation with
blacklisting, HttpOnly refresh cookies on web, role checks on every endpoint,
UUID primary keys on all user-facing resources so URLs are not enumerable,
uploads validated by extension *and* magic bytes, private file storage with no
public URL, download authorisation returning 404 rather than 403 so file
existence is not leaked, HMAC-verified webhooks, and scoped rate limits on login,
registration, refresh, payments and uploads. Passwords, tokens and file contents
are never logged.

---

## 12. Known constraints

**Zoom passcode length.** The specification requires the meeting password to be
exactly `{reference_number}_{student_id}` — for example `ASS-2026-000123_42`,
which is 18 characters. Zoom's API caps meeting passcodes at **10 characters**.
This is implemented exactly as specified and works with the mock client, but
against the real Zoom API it will be rejected unless the Zoom account's passcode
requirements are relaxed or the pattern is shortened. **This needs a decision
before enabling `ZOOM_ENABLED`.** The pattern lives in one place,
`apps/meetings/zoom.py`, if it needs to change.

**Work-based plan validity.** The specification prices this plan but does not
state how long it lasts. It defaults to 90 days, set explicitly in
`apps/subscriptions/plans.py`. Change it there if that is wrong.

**Frontend and mobile test coverage.** The 88 automated tests cover the backend.
The Next.js app typechecks under `strict` with `noUncheckedIndexedAccess` and
builds cleanly for production; the Expo app typechecks. Neither has automated
runtime tests — worth adding before this carries real traffic.

**Payment provider.** Only the mock provider is implemented. Adding a real one
means implementing three methods in a new class under
`backend/apps/payments/providers/` and registering it — nothing outside that
package knows which provider is in use.
# student_assignment
