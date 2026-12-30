import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Eye, EyeOff, Lock, Sparkles, User } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { checkAuthRateLimit, warmUpBackend } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '');

export default function Login() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);

  // Start waking up backend silently while user types credentials
  useEffect(() => {
    warmUpBackend();
  }, []);

  if (!loading && user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanId = identifier.trim();
    if (!cleanId || !password) {
      toast.error('Please enter your username or email and password.');
      return;
    }
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (cleanId.includes('@')) {
        // Fire-and-forget warm-up; never block email login on backend cold start!
        checkAuthRateLimit();
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanId,
          password,
        });
        if (error) throw error;
      } else {
        // Username login resolved securely through backend API
        const res = await fetch(`${API_BASE}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier: cleanId, password }),
        });
        if (res.status === 429) {
          throw new Error('Too many login attempts. Please wait 15 minutes and try again.');
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.detail || 'Invalid username/email or password.');
        }
        const { error } = await supabase.auth.setSession({
          access_token: data.access_token,
          refresh_token: data.refresh_token,
        });
        if (error) throw error;
      }
      toast.success('Welcome back to DCR Studio!');
      navigate('/');
    } catch (err) {
      toast.error(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      toast.error('Please enter a valid registered email address.');
      return;
    }
    setForgotBusy(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) {
        throw new Error(data.detail || 'Too many reset requests. Please wait a few minutes.');
      }
      if (!res.ok) {
        throw new Error(data.detail || 'Could not send reset email.');
      }
      toast.success('Password reset link sent to your registered email! Check inbox & spam.');
      setForgotOpen(false);
      setForgotEmail('');
    } catch (err) {
      toast.error(err.message || 'Could not send reset email.');
    } finally {
      setForgotBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="glass-card w-full max-w-md p-7 md:p-8">
        <div className="flex flex-col items-center text-center mb-7">
          <img
            src="/assets/dcr-logo.png"
            alt="DCR Studio"
            className="w-24 h-24 rounded-full object-contain drop-shadow-[0_0_22px_rgba(245,196,81,0.45)] mb-3"
          />
          <h1 className="font-display text-2xl font-extrabold text-gold-200 tracking-tight">
            DCR Studio
          </h1>
          <p className="text-sm text-amber-100/75 mt-1">
            ડબગરવાડ ચા રાજા • ગણેશોત્સવ, અમદાવાદ
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label-text">Username or Email</label>
            <div className="relative">
              <User className="w-4 h-4 text-gold-300/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin or admin@dabgarwadcharaja.in"
                className="input-field pl-10"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="label-text mb-0">Password</label>
              <button
                type="button"
                onClick={() => {
                  setForgotEmail(identifier.includes('@') ? identifier : '');
                  setForgotOpen(true);
                }}
                className="text-xs text-gold-300 hover:underline"
              >
                Forgot Password?
              </button>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-gold-300/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-field pl-10 pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-gold-300/70 hover:text-gold-200 hover:bg-white/10 transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn-gold w-full py-3 mt-2">
            <Sparkles className="w-4 h-4" />
            {submitting ? 'Signing in...' : 'Sign In to Studio'}
          </button>
        </form>
        <p className="text-center text-[11px] text-amber-100/50 mt-5">
          Private admin portal • Invite-only access
        </p>
        <p className="text-center text-[11px] text-amber-100/65 mt-2">
          Built with <span className="text-rose-400">♥</span> by{' '}
          <a
            href="https://jainishdabgar.vercel.app/"
            target="_blank"
            rel="noreferrer"
            className="text-gold-300 font-semibold hover:underline"
          >
            Jainish Dabgar
          </a>
        </p>
      </div>

      <Modal open={forgotOpen} title="Reset Your Password" onClose={() => setForgotOpen(false)}>
        <form onSubmit={handleForgotPassword} className="space-y-4">
          <p className="text-sm text-amber-100/80">
            Enter your email address and we&apos;ll send you a secure password recovery link.
          </p>
          <div>
            <label className="label-text">Account Email</label>
            <input
              type="email"
              required
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              placeholder="you@example.com"
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setForgotOpen(false)} className="btn-outline">
              Cancel
            </button>
            <button type="submit" disabled={forgotBusy} className="btn-gold">
              {forgotBusy ? 'Sending...' : 'Send Reset Link'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
