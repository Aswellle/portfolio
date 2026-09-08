/// <reference path="../.astro/types.d.ts" />

// Cloudflare Pages Functions environment variable type.
// GITHUB_TOKEN is accessed via `env.GITHUB_TOKEN` in edge function handlers.
interface CloudflareEnv {
  GITHUB_TOKEN?: string;
}
