# Repository Guidelines

## Project Overview

Aswellle Portfolio — a bilingual (Chinese/English) personal portfolio site built as a static Astro 4 site with selectively hydrated React islands. Deployed to Cloudflare Pages with edge-cached GitHub API proxies. Features a public-facing static site and an isolated admin SPA for managing contact form submissions via Supabase.

- **Live domain**: `https://aswellle.dev` (configured via `site` in `astro.config.mjs`)
- **Cloudflare project**: `aswellle-portfolio`
- **Supabase project ref**: `inqyqdnnpnmhblozfldy`

---

## Architecture & Data Flow

### Dual-App Architecture

```
┌─────────────────────────────────────────────────────────┐
│                  Cloudflare Pages                        │
│  ┌──────────────────┐    ┌────────────────────────────┐ │
│  │  Public Site      │    │  Admin SPA (/admin)        │ │
│  │  (static, zh-CN)  │    │  (React, auth-gated)       │ │
│  │                    │    │                            │ │
│  │  - Nav             │    │  - LoginForm               │ │
│  │  - Hero            │    │  - Dashboard               │ │
│  │  - ProjectsSection │    │  - MessagesPanel           │ │
│  │  - About           │    │                            │ │
│  │  - Contact         │    └──────────┬─────────────────┘ │
│  │  - Footer          │               │                   │
│  └────────┬───────────┘               │                   │
│           │                           │                   │
│  ┌────────▼───────────────────────────▼─────────────────┐ │
│  │  Cloudflare Pages Functions (Edge)                    │ │
│  │  - /api/stars/:owner/:repo  → GitHub stars proxy     │ │
│  │  - /api/profile             → GitHub repo count      │ │
│  └──────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────┘
                          │
                          ▼
              ┌───────────────────────┐
              │  Supabase (Postgres)  │
              │  - contacts table     │
              │  - auth (admin)       │
              │  - realtime           │
              └───────────────────────┘
```

### Data Flow

1. **Public site**: Static Astro components → GitHub API proxies (edge-cached) for live star counts
2. **Contact form**: `ContactForm.tsx` → Supabase anon insert (with `persistSession: false` to avoid auth collision)
3. **Admin**: `AdminApp.tsx` → Supabase auth → `MessagesPanel.tsx` subscribes to Realtime `postgres_changes` (channel `admin-contacts`) for live contact management

### Key Architectural Decisions

- **No Cloudflare adapter** in `astro.config.mjs` — the site is a pure static build (`output: 'static'`) deployed directly via `wrangler pages deploy dist --project-name aswellle-portfolio`. Pages Functions in `functions/` are bundled automatically.
- **No routing** — both apps are single-file entry points (`index.astro`, `admin/index.astro`) composed from components.
- **Isolated Supabase clients** — admin uses a shared module-level client; contact form creates an isolated client per submission.

---

## Key Directories

| Path | Purpose |
|------|---------|
| `src/components/` | Public-facing Astro components + React islands |
| `src/components/admin/` | Admin SPA React components (AdminApp, Dashboard, LoginForm, MessagesPanel) |
| `src/data/projects.ts` | Single source of truth for project data (`Project` interface + `projects` array) |
| `src/pages/` | Astro page routes (`/` and `/admin/`) |
| `src/layouts/` | Layout templates (Layout.astro) |
| `src/styles/` | Global CSS with theme tokens and animations |
| `functions/api/` | Cloudflare Pages Functions (GitHub API proxies) |
| `supabase/migrations/` | Database schema migrations |
| `design-system/` | Documentation-only design system (gitignored, local tooling — **aspirational, not shipped**) |
| `public/` | Static assets (currently only `favicon.svg`) |

---

## Development Commands

```bash
# Install dependencies
npm install

# Start dev server (http://localhost:4321)
npm run dev

# Build for production → dist/
npm run build

# Preview production build locally
npm run preview

# Deploy to Cloudflare Pages
npx wrangler pages deploy dist --project-name aswellle-portfolio

# Preview Pages Functions locally
npx wrangler pages dev dist
```

> **Note**: No test, lint, or typecheck scripts are defined. `npm run build` is the primary validation command. TypeScript uses Astro strict config (`astro/tsconfigs/strict`).

---

## Code Conventions & Common Patterns

### Component Patterns

- **Astro components** (`.astro`): Default-exported, use `Astro.props` with destructuring. Props defined via `export interface Props`.
- **React islands** (`.tsx`): Default-exported, receive `supabase: SupabaseClient` prop for admin components.
- **Client directives**: Use `client:load` for React islands that need immediate hydration. Only two islands exist: `ContactForm` (public) and `AdminApp` (admin).

```typescript
// Astro component props pattern
export interface Props {
  project: Project;
  index?: number;
}

const { project, index = 0 } = Astro.props;
```

```tsx
// React island props pattern (admin)
export default function MessagesPanel({ supabase }: { supabase: SupabaseClient }) { ... }
```

### Component Inventory

| File | Type | Hydrated | Purpose |
|------|------|----------|---------|
| `Nav.astro` | Astro | No | Fixed header with mobile drawer (vanilla `<script>` with focus trap, Escape close) |
| `Hero.astro` | Astro | No | Landing hero with animated gradient blobs, stats |
| `ProjectsSection.astro` | Astro | No | Project grid + inline `<script>` for live GitHub star/repo-count fetching |
| `ProjectCard.astro` | Astro | No | Individual project card with badge, star count, tags |
| `About.astro` | Astro | No | Bento grid with tech stack, values |
| `Contact.astro` | Astro | No | Section wrapper — mounts `ContactForm` with `client:load` |
| `ContactForm.tsx` | React | Yes (`client:load`) | Contact form with isolated Supabase client, 2-attempt retry |
| `Footer.astro` | Astro | No | Site footer with safe-area inset |
| `ScrollToTop.astro` | Astro | No | Floating scroll-to-top button with progress ring |
| `AdminApp.tsx` | React | Yes (`client:load`) | Admin root — auth state machine, session gating, password reset |
| `LoginForm.tsx` | React | No | Multi-mode auth form (login/reset/verify/newpassword/sent) |
| `Dashboard.tsx` | React | No | Admin chrome (header, sidebar) — passes client to MessagesPanel |
| `MessagesPanel.tsx` | React | No | Contact list/filter/CRUD + realtime subscription |

### Naming Conventions

- **Components**: PascalCase files (`ProjectCard.astro`, `ContactForm.tsx`)
- **Data files**: camelCase (`projects.ts`)
- **Types**: PascalCase interfaces (`Project`, `Badge`, `Contact`)
- **CSS classes**: Tailwind utilities + custom `.bento-card`, `.gradient-text`, `.reveal`, `.tech-tag`

### Data Shapes

```typescript
// src/data/projects.ts
export type Badge = 'Live' | 'Flagship' | 'New';

export interface Project {
  id: string;
  name: string;
  nameZh?: string;
  description: string;
  longDesc: string;
  tags: string[];
  lang: string;
  langColor: string;
  stars: number;        // static fallback; refreshed client-side via /api/stars
  githubUrl: string;
  liveUrl?: string;
  featured?: boolean;
  badges?: Badge[];
}
```

```typescript
// MessagesPanel.tsx — Contact interface
interface Contact {
  id: string; name: string; email: string; message: string;
  created_at: string; read_at: string | null; is_starred: boolean;
}
```

### State Management

- **Admin auth**: Module-level Supabase client exported from `AdminApp.tsx` (`export const supabase = createClient(...)`), auth state machine: `'checking' | 'out' | 'in' | 'recovery'`
- **LoginForm modes**: `'login' | 'reset' | 'verify' | 'newpassword' | 'sent'` — uses `signInWithPassword`, `signInWithOtp`, `verifyOtp`
- **Contact form**: Local `useState`, isolated Supabase client with `persistSession: false`, status machine: `'idle' | 'loading' | 'success' | 'error'`
- **Realtime**: `MessagesPanel` subscribes to channel `admin-contacts` with `postgres_changes` event `*` on `public.contacts`
- **GitHub stars**: Client-side `localStorage` cache (`portfolio-github-stars-cache`) merged with server `updatedAt`, 30s retry (max 3), 10min refresh interval

### Error Handling

- **API proxies**: Cache API with TTL (1h stars, 6h profile), `waitUntil(cache.put(...))` only on `upstream.ok`, 60s fallback TTL on failure
- **Contact form**: 2-attempt retry on insert failure (supabase-js only auto-retries idempotent methods)
- **Admin auth**: Loading/error states in `LoginForm`, toast notifications in `MessagesPanel`

### Styling

- **Source of truth**: `tailwind.config.mjs` defines the shipped **light theme** (NOT the design-system docs)
- **CSS variables**: Defined in `src/styles/global.css` (`--accent: #2563EB`)
- **Tailwind tokens**: Custom colors (`bg`, `accent`, `border`, `text`), fonts (`Noto Sans SC`, `JetBrains Mono`), shadows (`card`, `card-hover`, `accent-glow`), animations (`fade-up`, `scale-in`, `float`, `gradient-x`), custom screens (`xs: 400px`)
- **Custom classes**: `.gradient-text`, `.gradient-bg`, `.bento-card`, `.reveal`/`.stagger-1-5`, `.tech-tag`
- **Mobile a11y**: Safe-area insets (`env(safe-area-inset-*)`), 16px input font-size (prevents iOS zoom), `touch-action: manipulation`, `-webkit-tap-highlight-color`, `prefers-reduced-motion` override, `.min-h-dvh`
- **Admin styling**: Independent — uses inline Tailwind `zinc/blue/violet` utilities, NOT the public site's design tokens. Separation is intentional.

---

## Important Files

| File | Purpose |
|------|---------|
| `src/pages/index.astro` | Home route — composes all public sections inside `Layout.astro` |
| `src/pages/admin/index.astro` | Admin route — standalone HTML doc with `noindex,nofollow`, inline `<style is:global>`, mounts `AdminApp` |
| `src/components/admin/AdminApp.tsx` | Admin root — shared Supabase client, auth state machine, session gating, `PasswordReset` component |
| `src/components/admin/LoginForm.tsx` | Multi-mode auth: password login, OTP email, password reset |
| `src/components/admin/MessagesPanel.tsx` | Contact CRUD + realtime subscription (channel `admin-contacts`) |
| `src/components/admin/Dashboard.tsx` | Admin chrome — header, sidebar, logout, passes client to MessagesPanel |
| `src/components/ContactForm.tsx` | Isolated Supabase client (`persistSession: false`), 2-attempt insert retry |
| `src/components/ProjectsSection.astro` | Project grid + GitHub star/repo-count fetch logic (inline script with `localStorage` cache) |
| `src/data/projects.ts` | Project data single source of truth |
| `src/layouts/Layout.astro` | Base layout — metadata, OG tags, `IntersectionObserver` for `.reveal` → `.visible` scroll animation |
| `src/styles/global.css` | Theme tokens, custom classes, mobile a11y rules |
| `astro.config.mjs` | Astro config — static output, React + Tailwind integrations, site URL, `_assets` build dir |
| `tailwind.config.mjs` | Design tokens — colors, fonts, shadows, animations, custom screens |
| `tsconfig.json` | TypeScript strict config with `@/*` → `src/*` alias, `react-jsx` |
| `functions/api/stars/[owner]/[repo].ts` | GitHub stars proxy — 1h cache, validates segments, `DefaultCache` bridge |
| `functions/api/profile.ts` | GitHub non-fork repo count proxy — 6h cache, `per_page=100` |
| `supabase/migrations/001_contacts.sql` | Contacts table schema + RLS + anon insert policy |
| `supabase/migrations/002_admin_setup.sql` | Admin columns (`read_at`, `is_starred`) + authenticated update/delete policies |
| `supabase/config.toml` | Supabase local dev config (SMTP, auth settings) |
| `.env` / `.env.example` | Supabase public env vars |
| `.mcp.json` | Supabase MCP server (`https://mcp.supabase.com/mcp?project_ref=inqyqdnnpnmhblozfldy`) |
| `design-system/aswellle-portfolio/MASTER.md` | Aspirational dark-theme tokens (does NOT match shipped light theme) |

---

## Runtime/Tooling Preferences

| Aspect | Choice |
|--------|--------|
| **Runtime** | Node.js (Astro build) + Cloudflare Pages Functions (edge) |
| **Package manager** | npm (`package-lock.json`) |
| **Framework** | Astro 4 (`^4.16.0`) with React integration (`^3.6.0`) |
| **Styling** | Tailwind CSS v3 (`^3.4.14`) — **NOT v4** |
| **Backend** | Supabase (`@supabase/supabase-js ^2.45.0`) — Postgres + Auth + Realtime |
| **Deployment** | Cloudflare Pages via `wrangler pages deploy` |
| **Path alias** | `@/*` → `src/*` (configured in `tsconfig.json`) |
| **TypeScript** | Strict mode (extends `astro/tsconfigs/strict`) |
| **MCP** | Supabase MCP server via HTTP transport |

### Dependencies

**Runtime**: `@astrojs/react`, `@astrojs/tailwind`, `@supabase/supabase-js`, `astro`, `react`, `react-dom`, `tailwindcss`

**Dev**: `@cloudflare/workers-types` (types for Pages Functions only), `@types/react`, `@types/react-dom`

### Environment Variables

| Variable | Purpose |
|----------|---------|
| `PUBLIC_SUPABASE_URL` | Supabase project URL (client-safe, Astro-exposed) |
| `PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key (client-safe, Astro-exposed) |

> Both are `PUBLIC_` prefixed — Astro exposes them to client-side code. These are public client configuration values; **never use service-role credentials in frontend code**.

---

## Testing & QA

- **No test framework configured** — `npm run build` is the primary validation
- **No linting or formatting tools** — no ESLint, Prettier, Husky, or lint-staged config
- **No CI pipeline** — no `.github/workflows` or similar
- **Manual QA checklist**:
  - Public site renders in zh-CN
  - GitHub star counts load via `/api/stars` proxy (with localStorage cache + retry)
  - Contact form submits successfully (with `persistSession: false`)
  - Admin login/logout flow works (password + OTP modes)
  - `MessagesPanel` receives realtime updates (channel `admin-contacts`)
  - Mobile responsive (safe-area, touch targets, iOS zoom fix)
  - `prefers-reduced-motion` respected
  - Admin layout flex chain works (global `<style is:global>`)

---

## Architecture Decisions & Gotchas

### Load-Bearing Patterns

1. **`persistSession: false`** in `ContactForm.tsx` is critical — without it, `createClient()` derives its localStorage key from the Supabase project URL alone, so it would pick up any `/admin` login session and send it as the request identity. The anon-only insert policy then rejects it with 403. Do not "simplify" by reusing `AdminApp`'s client or dropping the flag.

2. **Admin layout requires inline `<style is:global>`** in `admin/index.astro` — Astro scopes `<style>` blocks by rewriting selectors to `[data-astro-cid-*]`, but that attribute is only applied to elements Astro renders server-side, never to DOM nodes created inside the `client:load` React island. So scoped styles silently never match. The mount point is `astro-island`, which defaults to `display: inline` and breaks the height chain unless overridden with `display: block; height: 100%`. When changing the admin layout, edit the global style block — not per-component Tailwind classes.

3. **No `wrangler.toml`** — deployment uses `--project-name` flag. Functions in `functions/api/` are bundled automatically by the deploy command.

4. **Realtime publication** for `contacts` table must be set up manually in Supabase Dashboard > Database > Replication (the `ALTER PUBLICATION` SQL in `002_admin_setup.sql` requires superuser and is commented out).

5. **DefaultCache bridge** in edge functions — DOM lib and `workers-types` both declare global `CacheStorage` (DOM version lacks `.default`), so a structural-type `DefaultCache` interface bridges the mismatch. Do not "fix" by switching to one type — it breaks the other.

### Design System Mismatch

`design-system/aswellle-portfolio/MASTER.md` documents an **aspirational dark theme** (bg `#020617`, accent `#A16207` gold, Inter font, glassmorphism). This does **NOT** match the shipped light theme in `tailwind.config.mjs` (bg `#F5F5F7`, accent `#2563EB` blue, Noto Sans SC font, subtle card shadows). **Treat `tailwind.config.mjs` and `global.css` as the source of truth.** The design-system directory is gitignored (local tooling only) and won't exist in fresh clones.

### Config Inconsistencies

Two Supabase config files exist with **inconsistent** values:

| Setting | `config.toml` (root) | `supabase/config.toml` |
|---------|---------------------|------------------------|
| `site_url` | `https://aswellle.dev` | `https://aswellle-portfolio.pages.dev` |
| `enable_confirmations` | `false` | `true` |
| Rate limits | `otp=30, email_sent=30` | `all=100` |
| SMTP | Not configured | 163.com SMTP present |

The root `config.toml` appears intended for production auth behavior; `supabase/config.toml` is the local dev config. Unclear which is authoritative for `supabase cli` commands — verify before running CLI auth changes.

### Admin Auth State Machine

`AdminApp.tsx` has **4 auth states**: `'checking' | 'out' | 'in' | 'recovery'`. The `'recovery'` state handles password reset via the URL hash (Supabase recovery links). `isResettingPassword` is a separate boolean flag that toggles `LoginForm` display during the reset flow. `PasswordReset` is a standalone component within the same file that updates the user's password via `supabase.auth.updateUser()`.

---

 ## Security Notes
 
 - **21 PowerShell scripts** (`*.ps1`) at repo root contain **hardcoded secrets**: Supabase PAT (`sbp_*`), anon key, SMTP credentials (`wellerlee820@163.com`), and target email (`2762577385@qq.com`). None are gitignored. These are one-off dev tooling, not part of the build — but they pose an exposure risk if the repo is ever made public or shared. Consider gitignoring or removing them.
 - `.env` is gitignored (contains real anon key) — never commit it.
 - The contact form allows unrestricted anonymous inserts (policy `WITH CHECK true`). If spam becomes an issue, add Cloudflare Turnstile or IP-based rate limiting (noted in `001_contacts.sql`).
 - **`supabase/config.toml`** contains SMTP credentials in plaintext and is tracked by git. Consider moving to environment variables or gitignore.
 - **`GITHUB_TOKEN`** (new) must be set in Cloudflare Pages environment variables only — never commit it to git.
