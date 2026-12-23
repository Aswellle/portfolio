import { useState } from 'react';

type Status = 'idle' | 'loading' | 'success' | 'error';

export default function ContactForm() {
  const [form, setForm] = useState({ name: '', email: '', message: '', company: '' });
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('loading');
    setError('');
    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      message: form.message.trim(),
      company: form.company,
    };
    // 写入 Supabase 与通知邮件统一由同源 /api/contact 完成；
    // 网络中断（请求未到达服务器）时重试一次，避免瞬时抖动导致提交失败。
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          setStatus('success');
          setForm({ name: '', email: '', message: '', company: '' });
          return;
        }
        const data = await res.json().catch(() => null) as { error?: string } | null;
        setStatus('error');
        setError(data?.error || '发送失败，请稍后重试或通过 GitHub 联系我。');
        return;
      } catch {
        if (attempt === 1) {
          setStatus('error');
          setError('网络异常，请稍后重试或通过 GitHub 联系我。');
          return;
        }
        await new Promise<void>((resolve) => setTimeout(resolve, 1000));
      }
    }
  };

  const inputCls = `w-full px-4 py-3 rounded-xl text-sm text-zinc-800 placeholder-zinc-400
    bg-zinc-50 border border-zinc-200 outline-none
    focus:border-blue-400 focus:ring-2 focus:ring-blue-100
    transition-all duration-200`;

  if (status === 'success') {
    return (
      <div className="text-center py-12">
        <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200
                        flex items-center justify-center mx-auto mb-4">
          <svg className="w-7 h-7 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7"/>
          </svg>
        </div>
        <p className="text-zinc-800 font-semibold text-lg">消息已发送！</p>
        <p className="text-zinc-500 text-sm mt-1">我会尽快回复你。</p>
        <button onClick={() => setStatus('idle')}
          className="mt-6 text-sm text-blue-600 hover:text-blue-500 transition-colors">
          再发一条
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="name" className="block text-xs text-zinc-500 mb-1.5 font-medium">称呼</label>
          <input id="name" name="name" type="text" required value={form.name}
            onChange={handleChange} placeholder="你的名字或昵称"
            className={inputCls} autoComplete="name" />
        </div>
        <div>
          <label htmlFor="email" className="block text-xs text-zinc-500 mb-1.5 font-medium">邮箱</label>
          <input id="email" name="email" type="email" required value={form.email}
            onChange={handleChange} placeholder="your@email.com"
            className={inputCls} autoComplete="email" />
        </div>
      </div>
      <div>
        <label htmlFor="message" className="block text-xs text-zinc-500 mb-1.5 font-medium">消息内容</label>
        <textarea id="message" name="message" required rows={5} value={form.message}
          onChange={handleChange} placeholder="想聊什么都可以——项目合作、技术交流、或者只是打个招呼"
          className={`${inputCls} resize-none`} />
      </div>
      {/* 蜜罐字段：真人不可见，机器人填写后服务端静默丢弃 */}
      <input type="text" name="company" value={form.company} onChange={handleChange}
        tabIndex={-1} autoComplete="off" aria-hidden="true"
        className="hidden" />
      {error && <p className="text-sm text-red-500">{error}</p>}
      <button type="submit" disabled={status === 'loading'}
        className="w-full py-3 rounded-xl text-sm font-semibold text-white
                   bg-gradient-to-r from-blue-600 to-violet-600
                   hover:from-blue-500 hover:to-violet-500
                   disabled:opacity-50 disabled:cursor-not-allowed
                   shadow-lg shadow-blue-100 hover:shadow-blue-200
                   hover:-translate-y-0.5 transition-all duration-200">
        {status === 'loading' ? '发送中…' : '发送消息'}
      </button>
    </form>
  );
}
