# Bitwise

Solve problems in C++17, JavaScript, or Python 3, compete in timed contests, and track your progress.

## Architecture

```mermaid
flowchart LR
    Browser <--> Web["Next.js UI and API"]
    Web <--> Redis[("Redis<br/>Jobs and run results")]
    Web <--> DB[("PostgreSQL<br/>Problems and submissions")]
    Redis <--> Worker["Go executor<br/>Docker + isolate"]
    DB <--> Worker
```

The [web app](apps/web) validates each request and queues a job in Redis Streams. The [executor](apps/executor) loads the problem from PostgreSQL and runs the code with time and memory limits. The browser polls the API for the result.

- **Run** checks visible test cases or custom input. Results expire in Redis after 15 minutes by default.
- **Submit** includes hidden tests. The executor saves the verdict, progress, and any contest score in a single PostgreSQL transaction.

## Local setup

Use Node.js 24+, pnpm 11, and Docker on x86-64 Linux with cgroup v2. Start PostgreSQL and Redis locally, or use the optional Compose setup below.

> **Run the executor only in Docker.** It uses `isolate` inside a privileged container. Use a dedicated host or VM for untrusted submissions.

```bash
pnpm i
cp apps/web/.env.example apps/web/.env
cp apps/executor/.env.example apps/executor/.env
```

Set the same `DATABASE_URL` and `REDIS_URL` in both files. In `apps/web/.env`, replace `BETTER_AUTH_SECRET` with the output of `openssl rand -hex 32`.

<details>
<summary>Start PostgreSQL and Redis with Docker Compose</summary>

Run `docker compose up -d --wait postgres redis`. With the default Compose settings, use these values in both files.

```dotenv
DATABASE_URL=postgresql://bitwise:bitwise@127.0.0.1:5432/bitwise
REDIS_URL=redis://127.0.0.1:6379
```

</details>

Apply migrations to your development database and generate the Prisma client. Then start Next.js on the host and the executor in Docker.

```bash
pnpm --filter web migrate  # prisma migrate dev
pnpm --filter web generate
pnpm dev
```

Open [localhost:3000](http://localhost:3000) and sign up. To create problems and contests, promote your account with `pnpm --filter web make-admin you@example.com`.

## Development

- `pnpm --filter web dev` starts only the web app.
- [`/api/health`](http://localhost:3000/api/health) checks the web app's connections to PostgreSQL and Redis. If jobs stay queued, check the executor logs with `docker logs bitwise-executor`.
- `pnpm --filter web seed` **erases existing application data** and loads demo problems and accounts.
- `pnpm lint`, `pnpm check-types`, and `pnpm test` check both apps and require Go 1.26.2+. Set `TEST_DATABASE_URL` to include the PostgreSQL scoring test.
