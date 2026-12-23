# Bitwise web

See the [repository README](../../README.md) for local setup.

This Next.js app owns authentication, practice and contest pages, and the API.
PostgreSQL stores the application state; Redis streams queue jobs for the Go
executor. The base UI components are installed with the shadcn CLI using the
preset in `components.json`.
