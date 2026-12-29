import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Bell, Camera, Eye, EyeOff, Lock, Mail, Save, UserCircle } from 'lucide-react';
import { api } from '../lib/api';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { getCurrentPushSubscription, subscribeToWebPush, unsubscribeFromWebPush } from '../lib/push';

export default function Profile() {
  const { user, profile, refreshProfile, setProfile } = useAuth();
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    role_title: 'Committee Member',
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [showEmailPw, setShowEmailPw] = useState(false);
  const [updatingEmail, setUpdatingEmail] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [changingPw, setChangingPw] = useState(false);

  const [pushActive, setPushActive] = useState(false);

  useEffect(() => {
    if (profile) {
      setForm({
        full_name: profile.full_name || '',
        phone: profile.phone || '',
        role_title: profile.role_title || 'Committee Member',
      });
    }
  }, [profile]);

  useEffect(() => {
    getCurrentPushSubscription()
      .then((sub) => setPushActive(Boolean(sub)))
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api.put('/api/profile', form);
      setProfile(updated);
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(err.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/api/profile/avatar', fd);
      if (res.profile) setProfile(res.profile);
      else await refreshProfile();
      toast.success('Avatar updated!');
    } catch (err) {
      toast.error(err.message || 'Avatar upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleUpdateEmail = async (e) => {
    e.preventDefault();
    const cleaned = newEmail.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) {
      toast.error('Please enter a valid email address.');
      return;
    }
    if (!emailPassword) {
      toast.error('Please enter your current password to confirm.');
      return;
    }
    setUpdatingEmail(true);
    try {
      const res = await api.put('/api/profile/email', {
        new_email: cleaned,
        current_password: emailPassword,
      });
      await supabase.auth.refreshSession();
      setNewEmail('');
      setEmailPassword('');
      toast.success(`Email updated to ${res.email}!`);
    } catch (err) {
      toast.error(err.message || 'Could not update email.');
    } finally {
      setUpdatingEmail(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!currentPassword) {
      toast.error('Please enter your current password.');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setChangingPw(true);
    try {
      // Verify current password first before allowing password change
      const { error: verifyErr } = await supabase.auth.signInWithPassword({
        email: user?.email,
        password: currentPassword,
      });
      if (verifyErr) {
        throw new Error('Current password is incorrect.');
      }

      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password changed successfully!');
    } catch (err) {
      toast.error(err.message || 'Password update failed.');
    } finally {
      setChangingPw(false);
    }
  };

  const togglePush = async () => {
    try {
      if (pushActive) {
        await unsubscribeFromWebPush();
        setPushActive(false);
        toast.success('Web Push alerts disabled.');
      } else {
        await subscribeToWebPush();
        setPushActive(true);
        toast.success('Web Push alerts enabled!');
      }
    } catch (err) {
      toast.error(err.message || 'Could not update Web Push alerts.');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-gold-200 flex items-center gap-2">
          <UserCircle className="w-6 h-6" /> Profile & Settings
        </h1>
        <p className="text-sm text-amber-100/70 mt-1">{user?.email}</p>
      </div>

      {/* Avatar + Details */}
      <div className="glass-card p-6 space-y-5">
        <div className="flex items-center gap-5">
          <div className="relative">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt="Avatar"
                className="w-20 h-20 rounded-2xl object-cover border-2 border-gold-400/50"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-gold-400/15 border-2 border-gold-400/35 flex items-center justify-center text-gold-300 text-2xl font-bold">
                {(form.full_name || user?.email || 'A')[0].toUpperCase()}
              </div>
            )}
            <label className="absolute -bottom-2 -right-2 p-2 rounded-xl bg-gold-400 text-maroon-950 cursor-pointer hover:brightness-110 shadow-lg">
              <Camera className="w-4 h-4" />
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleAvatarUpload}
                disabled={uploading}
              />
            </label>
          </div>
          <div>
            <p className="font-bold text-amber-50">{form.full_name || 'Committee Member'}</p>
            <p className="text-xs text-gold-300/80">{form.role_title}</p>
            <p className="text-[11px] text-amber-100/55 mt-1">
              {uploading ? 'Uploading avatar...' : 'JPEG, PNG, or WebP (max 5 MB)'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label-text">Full Name</label>
            <input
              type="text"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="input-field"
              placeholder="Your full name"
            />
          </div>
          <div>
            <label className="label-text">Phone Number</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="input-field"
              placeholder="+91 ..."
            />
          </div>
          <div className="md:col-span-2">
            <label className="label-text">Role / Designation</label>
            <input
              type="text"
              value={form.role_title}
              onChange={(e) => setForm({ ...form, role_title: e.target.value })}
              className="input-field"
              placeholder="e.g. Social Media Head"
            />
          </div>
          <div className="md:col-span-2 flex justify-end">
            <button type="submit" disabled={saving} className="btn-gold">
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>

      {/* Web Push Alerts */}
      <div className="glass-card p-6 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-gold-200 flex items-center gap-2">
            <Bell className="w-4 h-4" /> Daily Birthday Push Notifications
          </h2>
          <p className="text-xs text-amber-100/70 mt-1">
            Receive a 9:00 AM IST browser alert when a guest has a birthday today or tomorrow.
          </p>
        </div>
        <button onClick={togglePush} className={pushActive ? 'btn-outline' : 'btn-gold'}>
          {pushActive ? 'Enabled' : 'Enable'}
        </button>
      </div>

      {/* Update Login Email */}
      <div className="glass-card p-6">
        <h2 className="font-display font-bold text-gold-200 flex items-center gap-2">
          <Mail className="w-4 h-4" /> Login Email Address
        </h2>
        <p className="text-xs text-amber-100/70 mt-1 mb-4">
          Current Email: <span className="font-semibold text-gold-200">{user?.email || '—'}</span>
        </p>
        <form onSubmit={handleUpdateEmail} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label-text">New Email Address</label>
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="input-field"
              placeholder="name@gmail.com"
            />
          </div>
          <div>
            <label className="label-text">Current Password (to confirm)</label>
            <div className="relative">
              <input
                type={showEmailPw ? 'text' : 'password'}
                required
                value={emailPassword}
                onChange={(e) => setEmailPassword(e.target.value)}
                className="input-field pr-11"
                placeholder="Enter current password"
              />
              <button
                type="button"
                onClick={() => setShowEmailPw((prev) => !prev)}
                aria-label={showEmailPw ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-gold-300/70 hover:text-gold-200 hover:bg-white/10 transition-colors"
              >
                {showEmailPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div className="md:col-span-2 flex justify-end">
            <button type="submit" disabled={updatingEmail} className="btn-outline">
              <Mail className="w-4 h-4" />
              {updatingEmail ? 'Updating Email...' : 'Update Email'}
            </button>
          </div>
        </form>
      </div>

      {/* Change Password */}
      <div className="glass-card p-6">
        <h2 className="font-display font-bold text-gold-200 flex items-center gap-2 mb-4">
          <Lock className="w-4 h-4" /> Change Password
        </h2>
        <form onSubmit={handleChangePassword} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="label-text">Current Password</label>
            <div className="relative">
              <input
                type={showCurrentPw ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="input-field pr-11"
                placeholder="Enter current password"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPw((prev) => !prev)}
                aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-gold-300/70 hover:text-gold-200 hover:bg-white/10 transition-colors"
              >
                {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="label-text">New Password</label>
            <div className="relative">
              <input
                type={showNewPw ? 'text' : 'password'}
                minLength={6}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="input-field pr-11"
                placeholder="Min 6 characters"
              />
              <button
                type="button"
                onClick={() => setShowNewPw((prev) => !prev)}
                aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-gold-300/70 hover:text-gold-200 hover:bg-white/10 transition-colors"
              >
                {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="label-text">Confirm Password</label>
            <div className="relative">
              <input
                type={showConfirmPw ? 'text' : 'password'}
                minLength={6}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="input-field pr-11"
                placeholder="Repeat password"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPw((prev) => !prev)}
                aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-gold-300/70 hover:text-gold-200 hover:bg-white/10 transition-colors"
              >
                {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div className="md:col-span-3 flex justify-end">
            <button type="submit" disabled={changingPw} className="btn-outline">
              {changingPw ? 'Verifying & Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
