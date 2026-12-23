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

interface Env {
  PUBLIC_SUPABASE_URL?: string;
  PUBLIC_SUPABASE_ANON_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_EMAIL_API_TOKEN?: string;
  CONTACT_FROM_EMAIL?: string;
  CONTACT_TO_EMAIL?: string;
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

function buildEmailHtml(data: { name: string; email: string; message: string; time: string }): string {
  const name = escapeHtml(data.name);
  const email = escapeHtml(data.email);
  const message = escapeHtml(data.message).replace(/\n/g, '<br />');
  return `<!doctype html>
<html lang="zh-CN">
  <body style="margin:0;padding:24px;background:#F7F4EE;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans SC',sans-serif;color:#1F1B16;">
    <div style="max-width:560px;margin:0 auto;background:#FDFBF7;border:1px solid #DED5C6;border-radius:12px;padding:24px;">
      <p style="margin:0 0 4px;font-size:12px;color:#6E655A;letter-spacing:.02em;">Aswellle · 作品集联系表单</p>
      <h1 style="margin:0 0 16px;font-size:18px;line-height:1.4;color:#1F1B16;">收到一条新消息</h1>
      <table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px;line-height:1.6;">
        <tr>
          <td style="padding:4px 0;color:#6E655A;width:64px;">称呼</td>
          <td style="padding:4px 0;color:#1F1B16;">${name}</td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#6E655A;">邮箱</td>
          <td style="padding:4px 0;"><a href="mailto:${email}" style="color:#B45309;text-decoration:none;">${email}</a></td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#6E655A;">时间</td>
          <td style="padding:4px 0;color:#1F1B16;">${escapeHtml(data.time)}</td>
        </tr>
      </table>
      <div style="margin:16px 0 0;padding-top:16px;border-top:1px solid #DED5C6;font-size:14px;line-height:1.7;color:#1F1B16;">
        ${message}
      </div>
      <p style="margin:20px 0 0;font-size:12px;color:#6E655A;">直接回复此邮件即可联系对方。消息已同步保存到管理后台。</p>
    </div>
  </body>
</html>`;
}

function buildEmailText(data: { name: string; email: string; message: string; time: string }): string {
  return [
    'Aswellle · 作品集联系表单',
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
  const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = env.CLOUDFLARE_EMAIL_API_TOKEN?.trim();
  const from = env.CONTACT_FROM_EMAIL?.trim();
  const to = env.CONTACT_TO_EMAIL?.trim() || DEFAULT_NOTIFY_TO;

  if (!accountId || !apiToken || !from) {
    console.warn('[contact] email notification skipped: CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_EMAIL_API_TOKEN / CONTACT_FROM_EMAIL not configured');
    return false;
  }

  const time = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false });
  const payload = {
    to,
    from,
    reply_to: data.email,
    subject: `[作品集联系] ${data.name}`.replace(/[\r\n]+/g, ' ').slice(0, 180),
    text: buildEmailText({ ...data, time }),
    html: buildEmailHtml({ ...data, time }),
  };

  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/email/sending/send`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      }
    );
    const result = await res.json().catch(() => null) as { success?: boolean; errors?: unknown } | null;
    if (!res.ok || result?.success === false) {
      console.error('[contact] email notification failed', res.status, JSON.stringify(result?.errors ?? null));
      return false;
    }
    return true;
  } catch (err) {
    console.error('[contact] email notification error', err);
    return false;
  }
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
