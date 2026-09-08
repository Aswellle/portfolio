/// <reference types="@cloudflare/workers-types" />

// 与 stars/[owner]/[repo].ts 相同的同源代理链路（见该文件头部注释），用于"查看全部 N 个仓库"计数。
// 只统计非 fork 仓库：GET /users/{user}/repos 返回每个仓库的 fork 标记，filter 后计数。

const GH_USER = 'Aswellle';
const CACHE_TTL_SECONDS = 6 * 3600; // 仓库数量变化慢，缓存 6 小时
const JITTER_FRACTION = 0.15; // ±15% 随机抖动

// DOM lib 与 workers-types 都声明了全局 CacheStorage（DOM 版无 .default 属性），
// 用结构类型桥接：运行时 caches 是 Workers 的 Cache API，default 即默认缓存命名空间
interface DefaultCache {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
}
const cache: DefaultCache = (caches as unknown as { default: DefaultCache }).default;

// Cloudflare Pages Functions 环境变量类型
interface Env {
  GITHUB_TOKEN?: string;
}

// 需要转发给客户端的 GitHub 限流响应头
const RATE_LIMIT_HEADERS = [
  'X-RateLimit-Limit',
  'X-RateLimit-Remaining',
  'X-RateLimit-Reset',
  'X-RateLimit-Used',
] as const;

function forwardRateLimitHeaders(upstream: Response, headers: Headers): void {
  for (const name of RATE_LIMIT_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
}

/**
 * 根据上游响应状态计算缓存 TTL（秒）。
 * - 成功：基础 TTL ± 随机抖动
 * - 限流（403/429）：缓存到 X-RateLimit-Reset 时刻，避免持续撞击限流墙
 * - 其他失败：短缓存 60 秒
 */
function computeCacheTTL(upstream: Response, baseTTL: number): number {
  if (upstream.ok) {
    const jitter = Math.floor(baseTTL * JITTER_FRACTION * (Math.random() * 2 - 1));
    return Math.max(baseTTL + jitter, 60);
  }

  if (upstream.status === 403 || upstream.status === 429) {
    const reset = upstream.headers.get('X-RateLimit-Reset');
    if (reset) {
      const resetTime = parseInt(reset, 10);
      const now = Math.floor(Date.now() / 1000);
      const waitSeconds = resetTime - now;
      if (waitSeconds > 0) return Math.min(waitSeconds, baseTTL);
    }
    return baseTTL;
  }

  return 60;
}

export const onRequest: PagesFunction<Env> = async ({ waitUntil, env }) => {
  const cacheKey = new Request(`https://api.github.com/users/${GH_USER}/repos?per_page=100`);
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  // 构建请求头：有 PAT 时加 Authorization，提升限额到 5000 次/小时
  const upstreamHeaders: Record<string, string> = {
    'User-Agent': 'aswellle-portfolio',
    Accept: 'application/vnd.github+json',
  };
  if (env.GITHUB_TOKEN) {
    upstreamHeaders.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  }

  const upstream = await fetch(cacheKey, { headers: upstreamHeaders });

  let nonForkRepos: number | null = null;
  if (upstream.ok) {
    const repos = (await upstream.json()) as Array<{ fork: boolean }>;
    // per_page=100 已覆盖当前规模；若未来仓库数接近 100，需按 Link 头处理分页
    nonForkRepos = repos.filter((r) => !r.fork).length;
  }

  const body = JSON.stringify({ nonForkRepos, updatedAt: new Date().toISOString() });

  const cacheTTL = computeCacheTTL(upstream, CACHE_TTL_SECONDS);

  const response = new Response(body, {
    status: upstream.ok ? 200 : upstream.status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${cacheTTL}`,
      'Access-Control-Allow-Origin': '*',
    },
  });

  // 转发 GitHub 限流头，让客户端/开发者可观测剩余配额
  forwardRateLimitHeaders(upstream, response.headers);

  if (upstream.ok) {
    waitUntil(cache.put(cacheKey, response.clone()).catch(() => {}));
  }

  return response;
};
