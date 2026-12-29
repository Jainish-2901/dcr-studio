import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Check, Eye, EyeOff, KeyRound, ShieldCheck, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

function evaluatePasswordStrength(pw) {
  const checks = [
    { label: 'At least 8 characters', ok: pw.length >= 8 },
    { label: 'Uppercase letter (A–Z)', ok: /[A-Z]/.test(pw) },
    { label: 'Lowercase letter (a–z)', ok: /[a-z]/.test(pw) },
    { label: 'Number (0–9)', ok: /[0-9]/.test(pw) },
    { label: 'Special symbol (!@#$...)', ok: /[^A-Za-z0-9]/.test(pw) },
  ];
  const score = checks.filter((c) => c.ok).length;
  if (!pw) {
    return { score: 0, label: '', color: 'bg-white/15', text: 'text-amber-100/50', checks };
  }
  if (score <= 2) {
    return { score: 1, label: 'Weak', color: 'bg-rose-500', text: 'text-rose-300', checks };
  }
  if (score === 3) {
    return { score: 2, label: 'Fair', color: 'bg-amber-400', text: 'text-amber-300', checks };
  }
  if (score === 4) {
    return { score: 3, label: 'Good', color: 'bg-lime-400', text: 'text-lime-300', checks };
  }
  return { score: 4, label: 'Strong', color: 'bg-emerald-400', text: 'text-emerald-300', checks };
}

export default function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);
  const passwordsMatch = confirm.length > 0 && password === confirm;
  const passwordsMismatch = confirm.length > 0 && password !== confirm;

  useEffect(() => {
    let active = true;

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) {
        setReady(true);
        setChecking(false);
      }
    });

    const initRecovery = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');
        const tokenHash = params.get('token_hash');
        const type = params.get('type');

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (!error && active) {
            setReady(true);
            setChecking(false);
            return;
          }
        }

        if (tokenHash && type === 'recovery') {
          const { error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: 'recovery',
          });
          if (!error && active) {
            setReady(true);
            setChecking(false);
            return;
          }
        }

        if (window.location.hash.includes('type=recovery')) {
          if (active) setReady(true);
        }

        const { data } = await supabase.auth.getSession();
        if (data?.session && active) {
          setReady(true);
        }
      } catch {
        // Leave ready=false so user sees clear instruction
      } finally {
        if (active) setChecking(false);
      }
    };

    initRecovery();
    return () => {
      active = false;
      sub?.subscription?.unsubscribe();
    };
  }, []);

  const handleReset = async (e) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      toast.error('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success('Password updated successfully! Redirecting to dashboard...');
      setTimeout(() => navigate('/'), 1000);
    } catch (err) {
      toast.error(err.message || 'Could not update password. Try requesting a new reset link.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="glass-card w-full max-w-md p-7 md:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gold-400/15 border border-gold-400/35 flex items-center justify-center text-gold-300 mb-3">
            <KeyRound className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-gold-200">Set New Password</h1>
          <p className="text-sm text-amber-100/75 mt-1">
            {checking
              ? 'Verifying your password recovery link...'
              : ready
              ? 'Create a strong new password for your DCR Studio account.'
              : 'Open this page from the reset link sent to your registered email.'}
          </p>
        </div>

        <form onSubmit={handleReset} className="space-y-4">
          <div>
            <label className="label-text">New Password</label>
            <div className="relative">
              <input
                type={showPw ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="input-field pr-11"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPw((prev) => !prev)}
                aria-label={showPw ? 'Hide new password' : 'Show new password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-gold-300/70 hover:text-gold-200 hover:bg-white/10 transition-colors"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {/* Password Strength Meter */}
            {password.length > 0 && (
              <div className="mt-2.5 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-amber-100/70 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-gold-300/80" /> Password Strength
                  </span>
                  <span className={`font-bold ${strength.text}`}>{strength.label}</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 h-1.5">
                  {[1, 2, 3, 4].map((seg) => (
                    <div
                      key={seg}
                      className={`rounded-full transition-colors duration-200 ${
                        strength.score >= seg ? strength.color : 'bg-white/15'
                      }`}
                    />
                  ))}
                </div>
                <ul className="grid grid-cols-1 gap-1 pt-1">
                  {strength.checks.map((c) => (
                    <li
                      key={c.label}
                      className={`flex items-center gap-1.5 text-[11px] ${
                        c.ok ? 'text-emerald-300' : 'text-amber-100/50'
                      }`}
                    >
                      {c.ok ? <Check className="w-3 h-3 shrink-0" /> : <X className="w-3 h-3 shrink-0 opacity-60" />}
                      {c.label}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div>
            <label className="label-text">Confirm New Password</label>
            <div className="relative">
              <input
                type={showConfirm ? 'text' : 'password'}
                required
                minLength={6}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Repeat new password"
                className="input-field pr-11"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-gold-300/70 hover:text-gold-200 hover:bg-white/10 transition-colors"
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {passwordsMatch && (
              <p className="text-[11px] text-emerald-300 mt-1 flex items-center gap-1">
                <Check className="w-3 h-3" /> Passwords match
              </p>
            )}
            {passwordsMismatch && (
              <p className="text-[11px] text-rose-300 mt-1 flex items-center gap-1">
                <X className="w-3 h-3" /> Passwords do not match
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={busy || !ready || passwordsMismatch}
            className="btn-gold w-full py-3 disabled:opacity-50"
          >
            {busy ? 'Updating...' : 'Update Password'}
          </button>
        </form>

        <p className="text-center text-xs text-amber-100/60 mt-5">
          <Link to="/login" className="text-gold-300 hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
