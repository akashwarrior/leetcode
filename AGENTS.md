<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

## UI conventions (apps/web)

- Add or update UI primitives only with the shadcn CLI (`pnpm exec shadcn add <name> --overwrite` from `apps/web`); never hand-write or edit files in `components/ui/`.
- Theme lives in `app/globals.css` as shadcn tokens (`--primary` is the brand orange, `--foreground` the ink). The only extra tokens are `--success` and `--warning`; use `destructive` for errors.
- Style with Tailwind utilities and shadcn components (Button, Field, Item, Empty, Alert, Tabs, Table, Card…). Do not add component CSS files, private CSS variables, or hard-coded colours.
- Dark ink surfaces use `bg-foreground text-background dark:bg-card dark:text-foreground`.
