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

// 返回给浏览器的副本禁止缓存：否则浏览器会按 max-age 直接命中本地缓存，
// 屏蔽"每次进入立即刷新"与页面停留期间的定时刷新。真正的缓存由边缘 Cache API 承担。
function toClientResponse(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-store');
  return new Response(response.body, { status: response.status, headers });
}

const SHORT_TTL_SECONDS = 60; // 无法解析限流重置时刻时，建议客户端等待的下限

/**
 * 根据上游响应状态计算缓存 TTL（秒）。只用于成功响应。
 * - 成功：基础 TTL ± 随机抖动
 */
function computeSuccessTTL(baseTTL: number): number {
  const jitter = Math.floor(baseTTL * JITTER_FRACTION * (Math.random() * 2 - 1));
  return Math.max(baseTTL + jitter, SHORT_TTL_SECONDS);
}

/**
 * 失败响应建议的等待时间（秒），也作为返回给浏览器的 Retry-After。
 * 抓取失败不会进入边缘缓存——4xx 状态无法被 Cache API 存储，缓存一份"失败"只会把故障钉死，
 * 所以每次刷新最多消耗 1 次 GitHub 请求（匿名 60 次/小时/出口 IP）。
 * - 限流 403/429：取 X-RateLimit-Reset 与 Retry-After（二级限流只给后者）中较长者
 * - 其他失败（401/5xx/网络）：60 秒
 * 上限为基础 TTL，防止 GitHub 给出的重置时刻过远。
 */
function computeFailureRetryAfter(upstream: Response): number {
  if (upstream.status !== 403 && upstream.status !== 429) return SHORT_TTL_SECONDS;

  const now = Math.floor(Date.now() / 1000);
  const waitCandidates: number[] = [];

  const reset = parseInt(upstream.headers.get('X-RateLimit-Reset') ?? '', 10);
  if (Number.isFinite(reset)) waitCandidates.push(reset - now);

  const retryAfter = upstream.headers.get('Retry-After')?.trim();
  if (retryAfter) {
    const seconds = /^\d+$/.test(retryAfter) ? parseInt(retryAfter, 10) : Math.round((Date.parse(retryAfter) - Date.now()) / 1000);
    if (Number.isFinite(seconds)) waitCandidates.push(seconds);
  }

  const positive = waitCandidates.filter((s) => s > 0);
  if (positive.length === 0) return SHORT_TTL_SECONDS;
  return Math.min(Math.max(...positive), CACHE_TTL_SECONDS);
}

export const onRequest: PagesFunction<Env> = async ({ waitUntil, env }) => {
  const cacheKey = new Request(`https://api.github.com/users/${GH_USER}/repos?per_page=100`);
  const cached = await cache.match(cacheKey);
  if (cached) return toClientResponse(cached);

  // 构建请求头：有 PAT 时加 Authorization，提升限额到 5000 次/小时
  const baseHeaders: Record<string, string> = {
    'User-Agent': 'aswellle-portfolio',
    Accept: 'application/vnd.github+json',
  };
  // 去掉误粘贴的空白/换行，否则 GitHub 会判为无效凭证
  const token = env.GITHUB_TOKEN?.trim();
  let upstream = await fetch(cacheKey, {
    headers: token ? { ...baseHeaders, Authorization: `Bearer ${token}` } : baseHeaders,
  });

  // PAT 失效/被吊销/是占位符时 GitHub 返回 401：回退为匿名请求，避免一个坏 token 让仓库计数整体失效
  if (token && upstream.status === 401) {
    void upstream.body?.cancel();
    upstream = await fetch(cacheKey, { headers: baseHeaders });
  }

  let nonForkRepos: number | null = null;
  if (upstream.ok) {
    const repos = (await upstream.json()) as Array<{ fork: boolean }>;
    // per_page=100 已覆盖当前规模；若未来仓库数接近 100，需按 Link 头处理分页
    nonForkRepos = repos.filter((r) => !r.fork).length;
  }

  const body = JSON.stringify({ nonForkRepos, updatedAt: new Date().toISOString() });

  // 边缘缓存只接受成功响应（缓存写入用固定 200，TTL 由状态单独决定）：
  // 403/401 等状态即使带 Cache-Control 也不会被 Cache API 存储，写 4xx 等于缓存从未生效
  if (upstream.ok) {
    waitUntil(
      cache
        .put(cacheKey, new Response(body, {
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': `public, max-age=${computeSuccessTTL(CACHE_TTL_SECONDS)}`,
            'Access-Control-Allow-Origin': '*',
          },
        }))
        .catch(() => {}),
    );
  }

  // 浏览器拿到的副本禁止 HTTP 缓存，每次刷新都回到边缘命中 Cache API；
  // 非 ok 时保留 GitHub 原始状态码（含限流头），让客户端区分"限流"与"成功但无数据"
  const clientHeaders = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
  });
  forwardRateLimitHeaders(upstream, clientHeaders);
  const retryAfter = upstream.ok ? 0 : computeFailureRetryAfter(upstream);
  if (retryAfter) clientHeaders.set('Retry-After', String(retryAfter));

  return new Response(body, { status: upstream.ok ? 200 : upstream.status, headers: clientHeaders });
};
