import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { api, clearApiCache } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    try {
      const data = await api.get('/api/profile');
      setProfile(data);
    } catch {
      // Fallback to direct Supabase query if backend is asleep
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess?.session?.user?.id;
      if (uid) {
        const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
        if (data) setProfile(data);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const current = data?.session || null;
      setSession(current);
      setUser(current?.user || null);
      setLoading(false);
      if (current?.user) {
        refreshProfile();
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!active) return;
      setSession(newSession);
      setUser(newSession?.user || null);
      if (event === 'PASSWORD_RECOVERY') {
        if (window.location.pathname !== '/reset-password') {
          window.location.href = `/reset-password${window.location.search}${window.location.hash}`;
        }
        return;
      }
      if (event === 'SIGNED_OUT') {
        setProfile(null);
        const path = window.location.pathname;
        if (path !== '/login' && path !== '/reset-password') {
          window.location.href = '/login';
        }
      } else if (newSession?.user && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')) {
        // If user arrived with a recovery hash on "/" or "/login", send them to dedicated reset page
        if (
          window.location.hash.includes('type=recovery') &&
          window.location.pathname !== '/reset-password'
        ) {
          window.location.href = `/reset-password${window.location.search}${window.location.hash}`;
          return;
        }
        refreshProfile();
      }
    });

    return () => {
      active = false;
      listener?.subscription?.unsubscribe();
    };
  }, [refreshProfile]);

  const signOut = useCallback(async () => {
    clearApiCache();
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider value={{ session, user, profile, loading, signOut, refreshProfile, setProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
