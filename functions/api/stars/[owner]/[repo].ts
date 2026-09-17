/// <reference types="@cloudflare/workers-types" />

// 星标数据实时获取的国内访问链路设计：
// 浏览器 → 同源 /api/*（Cloudflare Pages 边缘节点，与站点同一 CDN，国内延迟与页面加载一致）
//        → Cloudflare 边缘直连 api.github.com（边缘到 GitHub 毫秒级，且不受国内网络直连 GitHub 的不稳定影响）
// 若浏览器直连 api.github.com：国内直连延迟高、偶发丢包，故经同源 Pages Function 代理。
// 构建期 projects.ts 中的 stars 值保留为静态降级兜底（见 ProjectsSection.astro 中的客户端脚本）。

const CACHE_TTL_SECONDS = 3600; // 星标缓存 1 小时：兼顾"实时更新"与 GitHub 匿名 API 限流（60 次/小时/IP）
const UPSTREAM_BASE = 'https://api.github.com/repos';
const SEGMENT_RE = /^[A-Za-z0-9_.-]{1,100}$/;
const JITTER_FRACTION = 0.15; // ±15% 随机抖动，避免多仓库缓存同时过期引发惊群

// DOM lib 与 workers-types 都声明了全局 CacheStorage（DOM 版无 .default 属性），
// 用结构类型桥接：运行时 caches 是 Workers 的 Cache API，default 即默认缓存命名空间
interface DefaultCache {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
}
const cache: DefaultCache = (caches as unknown as { default: DefaultCache }).default;

// Cloudflare Pages Functions 环境变量类型
// GITHUB_TOKEN 为可选：未设置时退化为匿名请求（60 次/小时/IP），设置后使用 PAT 认证（5000 次/小时/账户）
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
    // 抖动：±15% 范围内随机，让 6 个仓库的缓存错开过期
    const jitter = Math.floor(baseTTL * JITTER_FRACTION * (Math.random() * 2 - 1));
    return Math.max(baseTTL + jitter, 60);
  }

  if (upstream.status === 403 || upstream.status === 429) {
    // 被限流：缓存到重置时刻，期间所有请求直接命中缓存不再打 GitHub
    const reset = upstream.headers.get('X-RateLimit-Reset');
    if (reset) {
      const resetTime = parseInt(reset, 10);
      const now = Math.floor(Date.now() / 1000);
      const waitSeconds = resetTime - now;
      if (waitSeconds > 0) return Math.min(waitSeconds, baseTTL);
    }
    return baseTTL; // 无法解析 reset 头时回退到基础 TTL
  }

  return 60; // 其他错误：短缓存
}

export const onRequest: PagesFunction<Env, 'owner' | 'repo'> = async ({ params, waitUntil, env }) => {
  // 动态路径段在运行时总是单个字符串，但 workers-types 把它们声明为 string | string[]
  const { owner, repo } = params as Record<'owner' | 'repo', string>;
  if (!SEGMENT_RE.test(owner) || !SEGMENT_RE.test(repo)) {
    return new Response(JSON.stringify({ stars: null, error: 'invalid repo path' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  // 显式 Cache API 缓存：以 GitHub 上游 URL 为 key，命中则直接返回（不消耗上游配额）
  const cacheKey = new Request(`${UPSTREAM_BASE}/${owner}/${repo}`);
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  // 构建请求头：有 PAT 时加 Authorization，提升限额到 5000 次/小时
  const upstreamHeaders: Record<string, string> = {
    'User-Agent': 'aswellle-portfolio', // GitHub API 要求 User-Agent
    Accept: 'application/vnd.github+json',
  };
  if (env.GITHUB_TOKEN) {
    upstreamHeaders.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  }

  const upstream = await fetch(cacheKey, { headers: upstreamHeaders });

  let stars: number | null = null;
  if (upstream.ok) {
    const data = (await upstream.json()) as { stargazers_count?: number };
    stars = typeof data.stargazers_count === 'number' ? data.stargazers_count : null;
  }

  const body = JSON.stringify({ stars, updatedAt: new Date().toISOString() });

  const cacheTTL = computeCacheTTL(upstream, CACHE_TTL_SECONDS);

  const response = new Response(body, {
    // 非 ok 时保留原始状态码，让客户端能区分"限流"与"成功但无数据"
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
    // 只有成功获取才写长缓存；失败（限流/网络）只保留短缓存，避免长期展示错误数据
    waitUntil(cache.put(cacheKey, response.clone()).catch(() => {}));
  }

  return response;
};
