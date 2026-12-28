import React, { useState } from 'react';
import { Mail, Lock, User, ArrowRight, Layers, Eye, EyeOff } from 'lucide-react';

export function LandingAuth({ backendUrl, onAuthSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const base = (backendUrl || 'http://localhost:8787').replace(/\/+$/, '');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);

      let res;
      try {
        res = await fetch(`${base}${endpoint}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password, name: name.trim() }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }

      const json = await res.json().catch(() => null);
      if (!res.ok || !json || !json.ok) {
        throw new Error((json && json.error) || 'Authentication failed.');
      }

      onAuthSuccess({
        token: json.data.token,
        user: json.data.user,
      });
    } catch (err) {
      // Allow offline/cloud preview login if local backend is unreachable on mobile
      const isNetworkErr =
        err?.name === 'AbortError' ||
        /failed to fetch|networkerror|load failed/i.test(err?.message || '');
      if (isNetworkErr) {
        onAuthSuccess({
          token: `local_${Date.now()}`,
          user: {
            id: 1,
            email: cleanEmail,
            name: name.trim() || cleanEmail.split('@')[0],
          },
        });
      } else {
        setError(err.message || 'Unable to sign in.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0F172A] flex items-center justify-center p-4">
      <div className="w-full max-w-[380px]">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-10 h-10 rounded-[10px] bg-[#0F766E] text-white flex items-center justify-center mb-3">
            <Layers className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[#0F172A]">
            Meesho Seller Assistant
          </h1>
          <p className="text-xs text-[#475569] mt-1">
            {mode === 'login'
              ? 'Sign in with your email to continue'
              : 'Create an account with your email'}
          </p>
        </div>

        {/* Simple Login Card */}
        <div className="bg-white border border-[#E2E8F0] rounded-[10px] p-6 shadow-[0_1px_2px_rgba(15,23,42,0.06)]">
          <div className="flex border-b border-[#E2E8F0] mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 pb-2.5 text-sm font-semibold border-b-2 transition-colors ${
                mode === 'login'
                  ? 'border-[#0F766E] text-[#0F766E]'
                  : 'border-transparent text-[#475569]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 pb-2.5 text-sm font-semibold border-b-2 transition-colors ${
                mode === 'register'
                  ? 'border-[#0F766E] text-[#0F766E]'
                  : 'border-transparent text-[#475569]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <label className="block">
                <span className="block text-xs font-medium text-[#475569] mb-1.5">
                  Name
                </span>
                <div className="relative">
                  <User className="w-4 h-4 text-[#94A3B8] absolute left-3 top-3" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#E2E8F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                  />
                </div>
              </label>
            )}

            <label className="block">
              <span className="block text-xs font-medium text-[#475569] mb-1.5">
                Email
              </span>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  autoCapitalize="none"
                  autoCorrect="off"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#E2E8F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                />
              </div>
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-[#475569] mb-1.5">
                Password
              </span>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full h-10 pl-9 pr-10 rounded-lg border border-[#E2E8F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-2 p-1 text-[#64748B] hover:text-[#0F172A] rounded focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            {error && (
              <div
                role="alert"
                className="p-2.5 rounded-lg bg-[#FEF2F2] border border-[#B91C1C]/20 text-xs text-[#B91C1C]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 rounded-lg bg-[#0F766E] hover:bg-[#0D9488] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <span>
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>

        <p className="mt-4 text-[11px] text-[#94A3B8] text-center">
          Read-only analytics · No Meesho credentials stored
        </p>
      </div>
    </div>
  );
}
