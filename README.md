# Announcements API — Homework 3

REST API for an announcements board with JWT authentication, PostgreSQL and Prisma. This project extends Homework 2 with Helmet, CORS, rate limiting, structured logging, Cloudinary photo uploads and Vitest tests.

## Requirements

- Node.js 22 (22.12 or newer; `nvm use` with the provided `.nvmrc`)
- npm, Docker and Docker Compose (or a separate PostgreSQL database)
- A Cloudinary account for actual image uploads

## Setup in GitHub Codespaces or locally

Run the commands from the repository root (where `package.json` is located):

```bash
nvm install 22
nvm use 22
npm ci
cp .env.example .env
```

Generate a random JWT secret and replace the placeholder in `.env`:

```bash
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(32).toString('hex'))"
```

Open `.env` and paste the generated value as `JWT_SECRET`. Set the three Cloudinary credentials from your product environment in the Cloudinary Console (do not commit them). The provided PostgreSQL URL is for the local development container only.

If using Codespaces, append the forwarded application origin (no trailing slash) to `ALLOWED_ORIGINS`. Display it with:

```bash
echo "https://${CODESPACE_NAME}-3000.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}"
```

For example, `ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000,https://YOUR-CODESPACE-3000.app.github.dev`. Use your actual forwarded URL from the Ports panel, not the example. Local Swagger works with the localhost origin.

Start PostgreSQL, apply both committed migrations and generate the client:

```bash
docker compose up -d --wait
npm run prisma:deploy
npm run prisma:generate
npm run typecheck
npm test
npm run dev
```

If using an existing PostgreSQL service instead of Docker, skip the Docker command and set its connection string in `DATABASE_URL`. Do not reset an existing database. The new migration only adds a nullable column to `Announcement`.

`npm test` runs the tests once and exits. `npm run test:watch` enables watch mode. The automated HTTP tests mock Prisma and Cloudinary, so they do not modify a real database or upload files to an external account. The server itself uses real PostgreSQL and Cloudinary. `npm start` starts the server without watch mode. `npm run prisma:migrate` is available for developing future migrations; for this submission use `npm run prisma:deploy`.

If no photo is submitted, the API works without Cloudinary credentials. If a photo is submitted without credentials, the API returns 503 and cleans the temporary file.

## API documentation

Open `http://localhost:3000/api-docs/` locally. In Codespaces open port 3000 in the Ports tab and append `/api-docs/` to the forwarded URL. OpenAPI JSON is available at `/openapi.json`.

| Method | Route | Access |
| --- | --- | --- |
| POST | `/auth/register` | Public |
| POST | `/auth/login` | Public |
| POST | `/auth/refresh` | Refresh token |
| POST | `/auth/logout` | Bearer access token |
| GET | `/auth/me` | Bearer access token |
| GET | `/announcements` | Public; search, sort and pagination |
| GET | `/announcements/:id` | Public |
| POST | `/announcements` | Bearer access token |
| PATCH | `/announcements/:id` | Owner only |
| DELETE | `/announcements/:id` | Owner only |

### Manual smoke test

Register a user via Swagger or curl (change the username/email if already registered):

```bash
curl -X POST http://localhost:3000/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"username":"demo_user","email":"demo@example.com","password":"secret123","name":"Demo User"}'
```

Copy the returned `accessToken` into the Swagger **Authorize** dialog (without the `Bearer` prefix), or set a shell variable for curl:

```bash
TOKEN='paste_access_token_here'
curl -X POST http://localhost:3000/announcements \
  -H "Authorization: Bearer $TOKEN" \
  -F 'title=Mountain bicycle' \
  -F 'description=Mountain bicycle in good condition' \
  -F 'price=8500' \
  -F 'category=sale' \
  -F 'image=@/path/to/photo.jpg'
```

Replace `/path/to/photo.jpg` with an actual file path. For a photo-free announcement, omit the last `-F` option (and the preceding backslash). In Swagger select `multipart/form-data`, fill in title, description, price and category, and choose an optional `image` file. Expect status 201 and a Cloudinary `imageUrl` (or `null` without a photo). Update the returned ID with a new photo, or update only other fields:

```bash
curl -X PATCH http://localhost:3000/announcements/1 \
  -H "Authorization: Bearer $TOKEN" \
  -F 'image=@/path/to/new-photo.jpg'
```

Replace `1` with your own announcement ID. Verify `GET /announcements/:id` returns the URL; `ls -la uploads` should show only `.gitkeep` after the upload. JPEG, PNG, WebP and GIF are allowed, with a 5 MB limit. Cloudinary validates and stores the image. JSON without a photo remains supported for compatibility with Homework 2. An image is never accepted as a client-supplied URL. A text-only update retains the previous photo. The assignment requires temporary local file cleanup, not deletion of previously uploaded Cloudinary assets; old cloud assets may remain after replacing/deleting an announcement.

CORS example:

```bash
curl -i -H 'Origin: http://localhost:5173' http://localhost:3000/
curl -i -H 'Origin: https://untrusted.example' http://localhost:3000/
```

The second request returns 403. Helmet applies globally. The auth router shares a limit of 10 requests per IP over 15 minutes (including invalid requests), after which it returns 429. The rate limit uses an in-memory store and the directly connected IP for this single-instance development application. A production deployment behind a reverse proxy needs a correctly configured trusted proxy and, for multiple instances, a shared rate-limit store. Do not blindly trust all forwarded headers.

## Tests

18 test cases cover:

- access and refresh tokens; password hashing; registration and failed login;
- Helmet headers; allowed/disallowed CORS origins; auth-only rate limiting; OpenAPI multipart and Swagger routes;
- creation without a photo, upload and URL persistence, photo-only PATCH, text-only PATCH, ownership, file type filtering and cleanup after success or failure.

The integration tests use Supertest with mocked external dependencies. For actual PostgreSQL and Cloudinary verification follow the manual smoke test above.

## Project structure

```text
app.ts
prisma/
  schema.prisma
  client.ts
  migrations/
src/
  controllers/
  middleware/
    authenticate.ts
    cors.ts
    rateLimiter.ts
    upload.ts
    validate.ts
  services/cloudinary.ts
  validators/
  routes/
  logger.ts
  openapi.ts
tests/
uploads/.gitkeep
vitest.config.ts
```

## Submission

Push the source files (including the lockfile, migrations, tests, and `.env.example`) to your GitHub repository. Never commit `.env`, generated Prisma files, temporary images or `node_modules`. Submit both the GitHub URL and a ZIP of the project as requested by the assignment. A deployed URL is not required by the assignment.
