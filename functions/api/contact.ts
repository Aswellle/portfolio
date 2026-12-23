/// <reference types="@cloudflare/workers-types" />

// 联系表单服务端入口：
// 1. 校验并写入 Supabase `contacts` 表（沿用 anon insert 策略，RPC 走 Supabase REST）
// 2. 写入成功后立即通过 Cloudflare Email Service REST API 向站主发送通知邮件
//
// 需要的 Cloudflare Pages 环境变量（Production + Preview）：
//   PUBLIC_SUPABASE_URL / PUBLIC_SUPABASE_ANON_KEY（已用于前端，函数侧复用；也可用 SUPABASE_URL / SUPABASE_ANON_KEY）
//   CLOUDFLARE_ACCOUNT_ID        账户 ID
//   CLOUDFLARE_EMAIL_API_TOKEN   API Token，权限：Account > Email Sending > Edit
//   CONTACT_FROM_EMAIL           发件地址，必须属于已在 Email Service 中 Onboard 的域名
//   CONTACT_TO_EMAIL             收件地址（默认 wellerlee0820@gmail.com）
//
// 若 Cloudflare Email Service 尚未配置（账户下没有接入 Cloudflare DNS 的域名时无法使用），
// 可改用 Resend 作为兜底：只需设置 RESEND_API_KEY（免费版每天 100 封，未验证域名时
// 发件人用 onboarding@resend.dev，仅能投递到注册 Resend 的邮箱，即默认收件地址）。
//   RESEND_API_KEY                Resend API Key（可选兜底）
//   RESEND_FROM_EMAIL             可选，默认 Portfolio Contact <onboarding@resend.dev>

interface Env {
  PUBLIC_SUPABASE_URL?: string;
  PUBLIC_SUPABASE_ANON_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_EMAIL_API_TOKEN?: string;
  CONTACT_FROM_EMAIL?: string;
  CONTACT_TO_EMAIL?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
}

const DEFAULT_NOTIFY_TO = 'wellerlee0820@gmail.com';
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      default: return '&#39;';
    }
  });
}

function formatBeijingTime(date: Date): string {
  const parts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}/${get('month')}/${get('day')} ${get('hour')}:${get('minute')}（北京时间）`;
}

function messageExcerpt(message: string, max: number): string {
  const flat = message.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}

function buildEmailHtml(data: { name: string; email: string; message: string; time: string }): string {
  const name = escapeHtml(data.name);
  const email = escapeHtml(data.email);
  const message = escapeHtml(data.message).replace(/\n/g, '<br />');
  const preheader = escapeHtml(messageExcerpt(data.message, 90));
  const replyHref = `mailto:${email}?subject=${encodeURIComponent('Re: 你的作品集留言')}`;
  return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <title>作品集联系 · 新消息</title>
  </head>
  <body style="margin:0;padding:16px;background:#F5F5F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif;color:#1D1D1F;-webkit-text-size-adjust:100%;">
    <!-- 收件箱预览文本 -->
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}</div>
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E4E4E7;border-radius:12px;padding:24px;box-sizing:border-box;">
      <p style="margin:0 0 6px;font-size:12px;line-height:1.5;color:#6E6E73;">Aswellle · 作品集</p>
      <h1 style="margin:0 0 18px;font-size:20px;line-height:1.4;font-weight:600;color:#1D1D1F;">收到一条新消息</h1>

      <table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px;line-height:1.6;">
        <tr>
          <td style="padding:4px 0;color:#6E6E73;width:56px;vertical-align:top;">称呼</td>
          <td style="padding:4px 0;color:#1D1D1F;word-break:break-word;">${name}</td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#6E6E73;vertical-align:top;">邮箱</td>
          <td style="padding:4px 0;word-break:break-all;"><a href="mailto:${email}" style="color:#2563EB;text-decoration:none;">${email}</a></td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#6E6E73;vertical-align:top;">时间</td>
          <td style="padding:4px 0;color:#1D1D1F;">${escapeHtml(data.time)}</td>
        </tr>
      </table>

      <div style="margin:16px 0 0;padding:16px;background:#FAFAFA;border:1px solid #E4E4E7;border-radius:8px;">
        <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#6E6E73;">消息内容</p>
        <div style="font-size:15px;line-height:1.75;color:#1D1D1F;word-break:break-word;">${message}</div>
      </div>

      <div style="margin:20px 0 0;">
        <a href="${replyHref}" style="display:inline-block;padding:10px 18px;background:#2563EB;color:#FFFFFF;font-size:14px;font-weight:500;line-height:1.4;text-decoration:none;border-radius:8px;">回复 ${name}</a>
      </div>

      <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #E4E4E7;font-size:12px;line-height:1.6;color:#6E6E73;">也可以直接回复此邮件联系对方。消息已同步保存到管理后台。</p>
    </div>
  </body>
</html>`;
}

function buildEmailText(data: { name: string; email: string; message: string; time: string }): string {
  return [
    'Aswellle · 作品集',
    '',
    '收到一条新消息',
    `称呼：${data.name}`,
    `邮箱：${data.email}`,
    `时间：${data.time}`,
    '',
    '消息内容：',
    data.message,
    '',
    '直接回复此邮件即可联系对方。消息已同步保存到管理后台。',
  ].join('\n');
}

async function sendNotificationEmail(
  env: Env,
  data: { name: string; email: string; message: string }
): Promise<boolean> {
  const to = env.CONTACT_TO_EMAIL?.trim() || DEFAULT_NOTIFY_TO;
  const time = formatBeijingTime(new Date());
  const subject = `[作品集联系] ${data.name}：${messageExcerpt(data.message, 32)}`
    .replace(/[\r\n]+/g, ' ')
    .slice(0, 180);
  const text = buildEmailText({ ...data, time });
  const html = buildEmailHtml({ ...data, time });

  const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = env.CLOUDFLARE_EMAIL_API_TOKEN?.trim();
  const cfFrom = env.CONTACT_FROM_EMAIL?.trim();

  // 主通道：Cloudflare Email Service（需要已 Onboard 的 Cloudflare DNS 域名）
  if (accountId && apiToken && cfFrom) {
    try {
      const res = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/email/sending/send`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ to, from: cfFrom, reply_to: data.email, subject, text, html }),
        }
      );
      const result = await res.json().catch(() => null) as { success?: boolean; errors?: unknown } | null;
      if (!res.ok || result?.success === false) {
        console.error('[contact] Cloudflare email notification failed', res.status, JSON.stringify(result?.errors ?? null));
        return false;
      }
      return true;
    } catch (err) {
      console.error('[contact] Cloudflare email notification error', err);
      return false;
    }
  }

  // 兜底通道：Resend（无需域名；免费版 onboarding@resend.dev 仅能发往注册邮箱）
  const resendKey = env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const resendFrom = env.RESEND_FROM_EMAIL?.trim() || 'Aswellle 作品集 <onboarding@resend.dev>';
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from: resendFrom, to, reply_to: data.email, subject, html, text }),
      });
      if (!res.ok) {
        console.error('[contact] Resend notification failed', res.status, await res.text().catch(() => ''));
        return false;
      }
      return true;
    } catch (err) {
      console.error('[contact] Resend notification error', err);
      return false;
    }
  }

  console.warn('[contact] email notification skipped: configure Cloudflare Email Service (CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_EMAIL_API_TOKEN / CONTACT_FROM_EMAIL) or RESEND_API_KEY');
  return false;
}

export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: 'Method Not Allowed' }), {
      status: 405,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        Allow: 'POST',
        'Cache-Control': 'no-store',
      },
    });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: '请求格式不正确' }, 400);
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const honeypot = typeof body.company === 'string' ? body.company.trim() : '';

  // 隐藏蜜罐字段被填写：机器人提交，静默返回成功，不写库也不发邮件
  if (honeypot) return json({ ok: true, notified: false });

  if (name.length < 1 || name.length > 100) {
    return json({ ok: false, error: '称呼需为 1–100 个字符' }, 400);
  }
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return json({ ok: false, error: '请输入有效的邮箱地址' }, 400);
  }
  if (message.length < 1 || message.length > 2000) {
    return json({ ok: false, error: '消息内容需为 1–2000 个字符' }, 400);
  }

  const supabaseUrl = (env.SUPABASE_URL ?? env.PUBLIC_SUPABASE_URL)?.trim().replace(/\/$/, '');
  const supabaseKey = (env.SUPABASE_ANON_KEY ?? env.PUBLIC_SUPABASE_ANON_KEY)?.trim();
  if (!supabaseUrl || !supabaseKey) {
    console.error('[contact] Supabase env not configured');
    return json({ ok: false, error: '联系表单暂未配置，请直接通过 GitHub 联系我。' }, 500);
  }

  // 写入 Supabase（匿名 key + anon insert 策略，与之前浏览器直连行为一致）
  let insertRes: Response;
  try {
    insertRes = await fetch(`${supabaseUrl}/rest/v1/contacts`, {
      method: 'POST',
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ name, email, message }),
    });
  } catch (err) {
    console.error('[contact] supabase insert error', err);
    return json({ ok: false, error: '发送失败，请稍后重试或通过 GitHub 联系我。' }, 502);
  }

  if (!insertRes.ok) {
    console.error('[contact] supabase insert failed', insertRes.status, await insertRes.text().catch(() => ''));
    return json({ ok: false, error: '发送失败，请稍后重试或通过 GitHub 联系我。' }, 502);
  }

  // 消息已入库；通知邮件失败不影响访客侧成功（后台仍能看到消息）
  const notified = await sendNotificationEmail(env, { name, email, message });
  return json({ ok: true, notified });
};
