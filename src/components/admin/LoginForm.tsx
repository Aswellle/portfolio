import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

type Mode = 'login' | 'reset' | 'verify' | 'newpassword' | 'sent';

export default function LoginForm({ supabase, onPasswordResetStart, onPasswordResetEnd }: { supabase: SupabaseClient; onPasswordResetStart: () => void; onPasswordResetEnd: () => void; }) {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { setError('邮箱或密码错误，请重试'); setLoading(false); }
  };

  // 发送验证码
  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError('');
    const { error } = await supabase.auth.signInWithOtp({ email });
    if (error) {
      console.error('signInWithOtp error:', error);
      setError(`发送失败：${error.message || JSON.stringify(error)}`);
      setLoading(false);
    }
    else { setMode('verify'); setLoading(false); }
  };

  // 验证验证码
  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError('');
    const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
    if (error) { setError('验证码错误或已过期，请重试'); setLoading(false); }
    else {
      onPasswordResetStart();
      setMode('newpassword');
      setLoading(false);
    }
  };

  // 设置新密码
  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) { setError('密码至少需要 6 位'); return; }
    if (password !== confirmPassword) { setError('两次输入的密码不一致'); return; }
    setLoading(true); setError('');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) { setError('设置失败，请重试'); setLoading(false); }
    else {
      onPasswordResetEnd();
      setMode('sent');
      setLoading(false);
    }
  };

  const cls = `w-full px-4 py-3 rounded-xl text-sm border border-zinc-200 bg-white outline-none
    focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all duration-200`;

  return (
    <div className="min-h-screen bg-zinc-50 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600
                          flex items-center justify-center text-white text-2xl font-bold
                          mx-auto mb-4 shadow-lg shadow-blue-200">A</div>
          <h1 className="text-xl font-bold text-zinc-800">
            {mode === 'verify' ? '输入验证码'
             : mode === 'newpassword' ? '设置新密码'
             : mode === 'sent' ? '设置成功'
             : '管理后台'}
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            {mode === 'reset' ? '输入邮箱接收验证码'
             : mode === 'verify' ? `验证码已发送至 ${email}`
             : mode === 'newpassword' ? '请输入你的新密码'
             : mode === 'sent' ? '密码已成功更新'
             : 'Aswellle Portfolio Admin'}
          </p>
        </div>

        {/* 设置成功提示 */}
        {mode === 'sent' ? (
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm p-6 space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center mx-auto">
              <svg className="w-6 h-6 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="text-sm text-zinc-600 text-center">密码设置成功！请使用新密码登录。</p>
            <button onClick={() => { setMode('login'); setEmail(''); setPassword(''); setCode(''); setConfirmPassword(''); }}
              className="w-full py-2.5 rounded-xl text-sm font-medium text-zinc-600
                         border border-zinc-200 hover:bg-zinc-50 transition-all duration-200">
              返回登录
            </button>
          </div>
        ) : (
          <form onSubmit={
            mode === 'reset' ? handleSendCode
            : mode === 'verify' ? handleVerifyCode
            : mode === 'newpassword' ? handleSetPassword
            : handleLogin
          } className="bg-white rounded-2xl border border-zinc-200 shadow-sm p-6 space-y-4">

            {/* 登录 / 重置邮箱输入 */}
            {(mode === 'login' || mode === 'reset') && (
              <div>
                <label className="block text-xs text-zinc-500 mb-1.5 font-medium">邮箱</label>
                <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
                  className={cls} placeholder="admin@example.com" autoComplete="email" />
              </div>
            )}

            {/* 登录密码输入 */}
            {mode === 'login' && (
              <div>
                <label className="block text-xs text-zinc-500 mb-1.5 font-medium">密码</label>
                <input type="password" required value={password} onChange={e => setPassword(e.target.value)}
                  className={cls} placeholder="••••••••" autoComplete="current-password" />
              </div>
            )}

            {/* 验证码输入 */}
            {mode === 'verify' && (
              <div>
                <label className="block text-xs text-zinc-500 mb-1.5 font-medium">6 位验证码</label>
                <input type="text" required inputMode="numeric" pattern="[0-9]{6}"
                  maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
                  className={`${cls} text-center text-2xl tracking-[0.5em] font-mono`}
                  placeholder="••••••" autoComplete="one-time-code" />
              </div>
            )}

            {/* 新密码输入 */}
            {mode === 'newpassword' && (
              <>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1.5 font-medium">新密码</label>
                  <input type="password" required value={password} onChange={e => setPassword(e.target.value)}
                    className={cls} placeholder="至少 6 位" autoComplete="new-password" />
                </div>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1.5 font-medium">确认新密码</label>
                  <input type="password" required value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
                    className={cls} placeholder="再次输入新密码" autoComplete="new-password" />
                </div>
              </>
            )}

            {error && <p className="text-xs text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}

            <button type="submit" disabled={loading}
              className="w-full py-3 rounded-xl text-sm font-semibold text-white
                         bg-gradient-to-r from-blue-600 to-violet-600
                         hover:from-blue-500 hover:to-violet-500
                         disabled:opacity-50 shadow-md transition-all duration-200">
              {loading
                ? '处理中…'
                : mode === 'reset' ? '发送验证码'
                : mode === 'verify' ? '验证'
                : mode === 'newpassword' ? '设置新密码'
                : '登录'}
            </button>
          </form>
        )}

        {/* 模式切换 */}
        {mode !== 'sent' && (
          <div className="mt-4 text-center">
            {mode === 'login' ? (
              <button onClick={() => { setMode('reset'); setError(''); setPassword(''); setConfirmPassword(''); }}
                className="text-sm text-blue-600 hover:text-blue-500 hover:underline transition-colors font-medium">
                忘记密码？
              </button>
            ) : (
              <button onClick={() => { setMode('login'); setError(''); setCode(''); setPassword(''); setConfirmPassword(''); }}
                className="text-sm text-blue-600 hover:text-blue-500 hover:underline transition-colors font-medium">
                ← 返回登录
              </button>
            )}
          </div>
        )}

        <p className="text-center text-xs text-zinc-400 mt-4">仅限管理员访问</p>
      </div>
    </div>
  );
}
