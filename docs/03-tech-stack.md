# Tech Stack — Choices and Rationale

> Every dependency we use. Updated when something is added.

## Core principle

**Boring beats clever.** We're building a PoC in 3 months. Every dependency is a future maintenance burden. Default to widely-used, well-documented, stable tools.

## Web app (`apps/web/`)

### Framework: Next.js 15 (App Router)

- **Why**: Industry standard, agents know it well, fast iteration, full-stack in one repo
- **Version**: 15.x (App Router, Server Components default)
- **Avoid**: Pages Router patterns, `getServerSideProps`, `getStaticProps`

### Language: TypeScript

- **Mode**: strict
- **Settings**:
  ```json
  {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true
  }
  ```
- **Forbidden**: `any`, `@ts-ignore`, `@ts-nocheck`, `as Type` (except after Zod parse)

### Database ORM: Drizzle ORM

- **Why**: Type-safe, lightweight, SQL-like, no magic
- **vs Prisma**: Drizzle is lighter, faster, less black-box
- **Pattern**: schema in TypeScript, migrations generated, raw SQL when needed

### Database: PostgreSQL 16

- **Why**: Rock-solid, supports JSON, ready for vectors (pgvector if needed later)
- **Hosted**: Docker locally, Hetzner Postgres container in prod (or Hetzner DBaaS post-PoC)
- **Encoding**: UTF-8, timezone UTC

### Auth: Better Auth

- **Why**: TypeScript-first, OAuth providers built-in, sessions in our Postgres
- **vs Clerk/Auth0**: free, no vendor lock-in, self-hosted
- **vs NextAuth/Auth.js**: better DX, modern API
- **OAuth providers**: Google (for signin + Gmail), Microsoft (for signin + Outlook)

### Styling: Tailwind CSS

- **Version**: 4.x
- **Why**: Productive, no naming gymnastics, agents handle it well
- **Convention**: utility-first, custom components when patterns repeat 3+ times
- **Config**: CSS-based — `@import "tailwindcss"` + `@theme { ... }` block in `apps/web/app/globals.css`. Tailwind v4 does **NOT** use `tailwind.config.ts` for typical use. Only create a JS/TS config if you need plugins or non-trivial content-path overrides.

### UI components: shadcn/ui

- **Why**: Composable, owned in our codebase (not a dependency), accessible
- **Pattern**: install via CLI, customize freely
- **Foundation**: Radix UI primitives, Tailwind styling

### Toast notifications: sonner

- **Why**: Tiny bundle, beautiful defaults, used as the shadcn/ui community standard for toasts
- **Added in**: TASK-023 (automation lifecycle actions feedback)
- **Usage**: `import { toast } from "sonner"` in client components; `<Toaster>` in root layout
- **Docs**: https://sonner.emilkowal.ski/

### Forms: react-hook-form + Zod

- **Why**: Industry standard, performant, type-safe with Zod resolver
- **Pattern**:
  ```typescript
  const schema = z.object({ /* ... */ });
  type FormInput = z.infer<typeof schema>;
  const form = useForm<FormInput>({ resolver: zodResolver(schema) });
  ```

### AI SDK: Vercel AI SDK

- **Why**: Streaming primitives, multi-provider support, React hooks
- **Package**: `ai` + `@ai-sdk/anthropic`
- **Streaming**: for conversational interfaces only

### State management

- **Default**: React state (`useState`, `useReducer`)
- **Server state**: React Server Components, no client cache needed for most cases
- **Avoid**: Redux, Zustand, MobX (overkill for PoC)
- **Add later if needed**: TanStack Query for client-side cache

### Date/time

- **Library**: `date-fns` (or native if simple)
- **Avoid**: Moment.js (deprecated), Luxon (overkill)
- **Standard**: store UTC, display in user TZ

## Workflow engine

### n8n self-hosted

- **Why**: 400+ integrations, mature, EU-friendly licensing for self-host
- **Version**: pin to specific (e.g. `n8nio/n8n:1.79.0`), upgrade deliberately
- **License check**: see `docs/research/n8n-licensing.md` ⚠️ critical pre-launch
- **Communication**: REST API only (no UI exposed)

## AI / LLMs

### Primary: Anthropic Claude

- **Provider**: Amazon Bedrock (Frankfurt region) for EU data residency
- **Models**:
  - **Reasoning / generation**: Claude Sonnet 4.5 (`anthropic.claude-sonnet-4-5-20251022-v1:0`)
  - **Classification / fast**: Claude Haiku 4.5 (`anthropic.claude-haiku-4-5-20251001-v1:0`)
- **Access**: via Vercel AI SDK Anthropic adapter
- **Why not direct Anthropic API**: Bedrock for guaranteed EU data residency in PoC

### Fallback: Azure OpenAI

- **Region**: West Europe
- **Use case**: emergency fallback only
- **Setup**: configured but not active in PoC

### Embeddings (post-PoC)

- **For**: semantic search of FAQ entries, template matching
- **Provider**: Cohere Embed v3 multilingual (via API)
- **Storage**: pgvector in Postgres

## Infrastructure

### Hosting: Hetzner Cloud

- **Region**: Falkenstein (DE) — EU, cheap, performant
- **PoC instance**: CX32 (4 vCPU, 16GB RAM, €13/mo)
- **OS**: Ubuntu 24.04 LTS
- **Why**: Cost (10x cheaper than AWS), EU sovereignty, simple billing

### Container runtime: Docker + Docker Compose

- **Why**: simpler than k8s for PoC, well-understood
- **Compose version**: 2.x
- **Pattern**: one VPS, one `docker-compose.yml`

### Reverse proxy: Caddy 2

- **Why**: Auto-HTTPS, simple config, less footgun than Nginx
- **TLS**: Let's Encrypt automatic
- **Config**: `infrastructure/docker/Caddyfile`

### Cache / queue: Redis 7

- **Why**: For BullMQ jobs + session optimization
- **Persistence**: AOF enabled, snapshots optional
- **Note**: minimal use in PoC; could be skipped if not needed

### Job queue: BullMQ

- **Why**: Redis-backed, robust, TypeScript-native
- **Use**: for async tasks not handled by n8n (e.g., periodic cleanups)

### Email: Postmark

- **Why**: Transactional-focused, high deliverability, good DX
- **Use**: notifications to users (run failures, summaries, etc.)
- **Alternative**: Resend (newer, also good)

### DNS: Cloudflare

- **Mode**: DNS-only (no proxy in PoC — keeps things simple)
- **Why**: free, fast, good DX

## Dev tools

### Package manager: pnpm

- **Why**: Fast, efficient disk usage, modern
- **vs npm**: faster, smaller node_modules
- **vs yarn**: simpler, better workspaces

### Monorepo: pnpm workspaces

- **Structure**: `apps/web`, `apps/workers`, `packages/shared`
- **Why**: simple monorepo without Turbo/Nx overhead

### Linting: ESLint 9 (flat config)

- **Config**: `eslint.config.js` (flat, not legacy `.eslintrc`)
- **Plugins**: `@typescript-eslint`, `eslint-plugin-react`, `eslint-plugin-react-hooks`

### Formatting: Prettier

- **Config**: minimal, mostly defaults
- **Integration**: ESLint + Prettier compatible config

### Testing: Vitest

- **Why**: Fast, ESM-native, Jest-compatible API
- **E2E**: Playwright
- **Component testing**: `@testing-library/react` + `@testing-library/user-event` + `jsdom` (added TASK-022)
  - Per-file environment override via `@vitest-environment jsdom` comment
  - DOM matchers extended via `@testing-library/jest-dom` in `tests/setup.ts`
  - Global setup file: `apps/web/tests/setup.ts`

### Type-check separate from build

- `npm run typecheck` — runs `tsc --noEmit`
- `npm run lint` — runs ESLint
- `npm test` — runs Vitest
- `npm run test:e2e` — runs Playwright
- All four must pass in CI

## CI / CD

### Version control: Git + GitHub

- **Repo**: private during PoC
- **Branch protection**: main protected, requires CI + 1 review (review-agent counts)

### CI: GitHub Actions

- **Workflows**: `.github/workflows/ci.yml` + `.github/workflows/deploy.yml`
- **Runners**: GitHub-hosted (free for private repos < usage limits)
- **Steps**: install → typecheck → lint → test → build

### CD (PoC): manual deploy via SSH

- **Trigger**: merge to `main` → manual deploy command
- **Future**: auto-deploy via GitHub Actions to Hetzner
- **Rollback**: `docker compose up` with previous image tag

### Container registry: GitHub Container Registry (GHCR)

- **Why**: integrates with GitHub Actions, free for our scale
- **Naming**: `ghcr.io/[org]/repeat-web:[git-sha]`

## Monitoring (PoC)

### Uptime: Uptime Kuma

- **Hosted**: same VPS as app (separate port)
- **Checks**: app health endpoint, n8n health, Postgres connection
- **Alerts**: email + Slack webhook

### Logs: Docker JSON logs

- **Access**: `docker compose logs [service]`
- **Retention**: 7 days default (configurable)
- **Future**: Loki + Grafana for centralized logs

### Errors (post-PoC): Sentry

- **Use**: track runtime errors in production
- **Setup**: env-controlled, off in dev

## Specific library versions (review quarterly)

| Package | Version | Why pinned |
|---|---|---|
| next | ^15.x | Major version pinned (App Router stability) |
| react | ^19.x | Required by Next 15 |
| typescript | ^5.7.x | Stable major |
| drizzle-orm | latest | Active development |
| better-auth | latest | Active development, follow closely |
| ai | latest | AI SDK evolving |
| @ai-sdk/anthropic | latest | Track AI SDK |
| tailwindcss | ^4.x | Major version pinned |
| n8n (Docker) | 1.79.3 | Pinned exact — update deliberately, test before upgrading |
| caddy (Docker) | 2.9.1-alpine | Pinned in docker-compose.production.yml |
| postgres (Docker) | 16.6-alpine | alpine variant for smaller image |
| redis (Docker) | 7.4.2-alpine | alpine variant; AOF persistence enabled |

Re-evaluate quarterly. Don't upgrade for upgrade's sake.

## Things we are NOT using (deliberately)

- ❌ Kubernetes (overkill for PoC)
- ❌ Microservices (one app is fine)
- ❌ GraphQL (REST + Server Actions sufficient)
- ❌ Storybook (no time for component docs in PoC)
- ❌ Module Federation (no need)
- ❌ Bun, Deno runtime (Node is fine)
- ❌ Edge runtime for most routes (full Node features needed)
- ❌ Server-sent events / WebSockets (poll/refresh is fine for PoC)
- ❌ Internationalization framework (Dutch only, simple `i18n.ts` file)
- ❌ Headless CMS (markdown files in repo for content)
- ❌ Custom design system (shadcn/ui is sufficient)

## Adding new dependencies

Before adding any new package:

1. **Does the current stack already do this?**
2. **Is the package actively maintained?** (last release < 6 months, multiple maintainers)
3. **Is it widely used?** (>10k weekly downloads on npm)
4. **Is it documented well?**
5. **Will Claude Code agents handle it?** (if obscure: probably not)

If all yes: add it, AND update this doc.

## Migration paths (when scaling)

| When | Migrate from | To |
|---|---|---|
| 50+ active users | Single Postgres | Separate Postgres for n8n vs app |
| 100+ users | Hetzner self-managed Postgres | Hetzner Managed DB |
| 500+ users | Docker Compose single VPS | k3s on multiple VPS (or k8s managed) |
| 1000+ users | Single region | Multi-region |
| 5000+ users | Postmark | Larger transactional provider (or self-host) |
| Multi-language users | Simple `i18n.ts` | Real i18n framework (next-intl, etc.) |

Don't migrate before threshold. Don't pre-build for these.
