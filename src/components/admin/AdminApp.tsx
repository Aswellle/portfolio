import { useState, useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import LoginForm from './LoginForm';
import Dashboard from './Dashboard';

export const supabase = createClient(
  import.meta.env.PUBLIC_SUPABASE_URL ?? '',
  import.meta.env.PUBLIC_SUPABASE_ANON_KEY ?? '',
);

// A password-recovery link lands on /admin with the session in the URL hash.
// Read it at module scope: supabase-js clears the hash while it parses it, and a
// component-level read would race that. The hash is still intact here because
// supabase-js resolves the session over the network before clearing it.
const IS_RECOVERY_LINK =
  typeof window !== 'undefined' && window.location.hash.includes('type=recovery');

type AuthState = 'checking' | 'out' | 'in' | 'recovery';

function PasswordReset({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) { setError('密码至少需要 6 位'); return; }
    if (password !== confirm) { setError('两次输入的密码不一致'); return; }
    setLoading(true); setError('');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) { setError('设置失败，请重试'); setLoading(false); }
    else { setSuccess(true); setLoading(false); }
  };

  const cls = `w-full px-4 py-3 rounded-xl text-sm border border-zinc-200 bg-white outline-none
    focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all duration-200`;

  if (success) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center px-4">
        <div className="w-full max-w-sm bg-white rounded-2xl border border-zinc-200 shadow-sm p-6 space-y-4 text-center">
          <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center mx-auto">
            <svg className="w-6 h-6 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <p className="text-sm text-zinc-600">密码设置成功！请使用新密码登录。</p>
          <button onClick={onDone}
            className="w-full py-3 rounded-xl text-sm font-semibold text-white
                       bg-gradient-to-r from-blue-600 to-violet-600
                       hover:from-blue-500 hover:to-violet-500
                       shadow-md transition-all duration-200">
            前往登录
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600
                          flex items-center justify-center text-white text-2xl font-bold
                          mx-auto mb-4 shadow-lg shadow-blue-200">A</div>
          <h1 className="text-xl font-bold text-zinc-800">设置新密码</h1>
          <p className="text-sm text-zinc-400 mt-1">请输入你的新密码</p>
        </div>
        <form onSubmit={handleUpdate}
              className="bg-white rounded-2xl border border-zinc-200 shadow-sm p-6 space-y-4">
          <div>
            <label className="block text-xs text-zinc-500 mb-1.5 font-medium">新密码</label>
            <input type="password" required value={password} onChange={e => setPassword(e.target.value)}
              className={cls} placeholder="至少 6 位" autoComplete="new-password" />
          </div>
          <div>
            <label className="block text-xs text-zinc-500 mb-1.5 font-medium">确认新密码</label>
            <input type="password" required value={confirm} onChange={e => setConfirm(e.target.value)}
              className={cls} placeholder="再次输入新密码" autoComplete="new-password" />
          </div>
          {error && <p className="text-xs text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full py-3 rounded-xl text-sm font-semibold text-white
                       bg-gradient-to-r from-blue-600 to-violet-600
                       hover:from-blue-500 hover:to-violet-500
                       disabled:opacity-50 shadow-md transition-all duration-200">
            {loading ? '设置中…' : '设置新密码'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function AdminApp() {
  const [state, setState] = useState<AuthState>(IS_RECOVERY_LINK ? 'recovery' : 'checking');
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  // Latched once a recovery session is seen and cleared when the new password is
  // saved. supabase-js emits INITIAL_SESSION (and SIGNED_IN) for the recovery
  // session before the deferred PASSWORD_RECOVERY event, so without this latch
  // the reset link would be treated as a normal login and land on the dashboard.
  const inRecovery = useRef(IS_RECOVERY_LINK);

  useEffect(() => {
    if (!inRecovery.current) {
      supabase.auth.getSession()
        .then(({ data: { session } }) => {
          if (!inRecovery.current) setState(session ? 'in' : 'out');
        })
        .catch(() => {
          if (!inRecovery.current) setState('out');
        });
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        inRecovery.current = true;
        setState('recovery');
      } else if (!inRecovery.current) {
        setState(session ? 'in' : 'out');
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  // updateUser() leaves the recovery session signed in; deliberately hand the
  // user back to the login form so they re-enter the password they just set.
  const finishRecovery = () => {
    inRecovery.current = false;
    setState('out');
  };

  if (state === 'checking') {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (state === 'recovery') {
    return <PasswordReset onDone={finishRecovery} />;
  }

  if (isResettingPassword) {
    return <LoginForm supabase={supabase} onPasswordResetStart={() => setIsResettingPassword(true)} onPasswordResetEnd={() => setIsResettingPassword(false)} />;
  }

  return state === 'out'
    ? <LoginForm supabase={supabase} onPasswordResetStart={() => setIsResettingPassword(true)} onPasswordResetEnd={() => setIsResettingPassword(false)} />
    : <Dashboard supabase={supabase} />;
}
