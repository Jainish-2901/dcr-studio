import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { KeyRound } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') {
        setReady(true);
      }
    });

    // Also handle hash recovery tokens directly
    if (window.location.hash.includes('type=recovery') || window.location.search.includes('code=')) {
      setReady(true);
    } else {
      supabase.auth.getSession().then(({ data }) => {
        if (data?.session) setReady(true);
      });
    }

    return () => sub?.subscription?.unsubscribe();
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
            {ready
              ? 'Choose a strong password for your DCR Studio account.'
              : 'Waiting for recovery token from your email link...'}
          </p>
        </div>

        <form onSubmit={handleReset} className="space-y-4">
          <div>
            <label className="label-text">New Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Confirm New Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Repeat new password"
              className="input-field"
            />
          </div>
          <button type="submit" disabled={busy} className="btn-gold w-full py-3">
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
