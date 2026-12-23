import { useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.PUBLIC_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;

type Status = 'idle' | 'loading' | 'success' | 'error';

export default function ContactForm() {
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabaseUrl || !supabaseAnonKey) {
      setStatus('error');
      setError('联系表单暂未配置，请直接通过 GitHub 联系我。');
      return;
    }
    setStatus('loading');
    setError('');
    // Without this, createClient() derives its localStorage key from the
    // Supabase project URL alone, so it's identical to the admin app's key.
    // Anyone who has ever logged into /admin in this browser would have that
    // session picked up here and sent as the request's identity instead of
    // the anon key — and the anon-only insert policy then rejects it (403).
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false },
    });
    const payload = [{
      name: form.name.trim(),
      email: form.email.trim(),
      message: form.message.trim(),
    }];
    // supabase-js only auto-retries idempotent methods (GET/HEAD/OPTIONS), so a
    // transient network drop on this insert (status 0, request never reached
    // the server) always surfaces as a failure even though nothing was wrong
    // with the submission itself. Retry once before giving up.
    for (let attempt = 0; attempt < 2; attempt++) {
      const { error: dbError, status } = await supabase.from('contacts').insert(payload);
      if (!dbError) {
        setStatus('success');
        setForm({ name: '', email: '', message: '' });
        return;
      }
      if (status !== 0 || attempt === 1) {
        setStatus('error');
        setError('发送失败，请稍后重试或通过 GitHub 联系我。');
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  };

  const inputCls = `w-full px-4 py-3 rounded-lg text-sm text-text placeholder-text-dim
    bg-bg-surface border border-border outline-none
    focus:border-accent focus:ring-2 focus:ring-accent/15
    transition-colors duration-150`;

  if (status === 'success') {
    return (
      <div className="text-center py-12">
        <div className="w-12 h-12 rounded-full bg-bg-elevated border border-border
                        flex items-center justify-center mx-auto mb-4">
          <svg className="w-5 h-5 text-positive" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 13l4 4L19 7"/>
          </svg>
        </div>
        <p className="text-text font-medium text-base">消息已发送</p>
        <p className="text-text-muted text-sm mt-1">我会尽快回复你</p>
        <button onClick={() => setStatus('idle')}
          className="mt-6 text-sm text-text-secondary hover:text-text transition-colors duration-150">
          再发一条
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="name" className="block text-xs text-text-muted mb-1.5">称呼</label>
          <input id="name" name="name" type="text" required value={form.name}
            onChange={handleChange} placeholder="你的名字或昵称"
            className={inputCls} autoComplete="name" />
        </div>
        <div>
          <label htmlFor="email" className="block text-xs text-text-muted mb-1.5">邮箱</label>
          <input id="email" name="email" type="email" required value={form.email}
            onChange={handleChange} placeholder="your@email.com"
            className={inputCls} autoComplete="email" />
        </div>
      </div>
      <div>
        <label htmlFor="message" className="block text-xs text-text-muted mb-1.5">消息内容</label>
        <textarea id="message" name="message" required rows={5} value={form.message}
          onChange={handleChange} placeholder="项目合作、技术交流，或者打个招呼"
          className={`${inputCls} resize-none`} />
      </div>
      {error && <p className="text-sm text-negative">{error}</p>}
      <button type="submit" disabled={status === 'loading'}
        className="w-full min-h-[44px] py-3 rounded-lg text-sm font-medium text-bg
                   bg-text hover:bg-text-secondary active:scale-[0.98]
                   disabled:opacity-50 disabled:cursor-not-allowed
                   transition-colors duration-150">
        {status === 'loading' ? '发送中…' : '发送消息'}
      </button>
    </form>
  );
}
