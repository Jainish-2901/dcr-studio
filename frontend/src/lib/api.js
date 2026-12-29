import toast from 'react-hot-toast';
import { supabase } from './supabase';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '');

async function getAuthHeader() {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function apiRequest(path, options = {}) {
  const headers = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(await getAuthHeader()),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 429) {
    const msg = 'Too many requests. Please wait a moment and try again.';
    toast.error(msg, { id: 'rate-limit-toast' });
    throw new Error(msg);
  }

  if (response.status === 401) {
    await supabase.auth.signOut();
    if (window.location.pathname !== '/login') {
      window.location.href = '/login';
    }
    throw new Error('Session expired. Please sign in again.');
  }

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const errData = await response.json();
      detail = errData.detail || detail;
    } catch {
      // ignore parse errors
    }
    throw new Error(detail);
  }

  if (response.status === 204) return null;
  return response.json();
}

export const api = {
  get: (path) => apiRequest(path, { method: 'GET' }),
  post: (path, body) =>
    apiRequest(path, {
      method: 'POST',
      body: body instanceof FormData ? body : JSON.stringify(body ?? {}),
    }),
  put: (path, body) =>
    apiRequest(path, {
      method: 'PUT',
      body: body instanceof FormData ? body : JSON.stringify(body ?? {}),
    }),
  delete: (path, body) =>
    apiRequest(path, {
      method: 'DELETE',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
};

export async function uploadImageToCloudinary(file, folder = 'guests') {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  const allowedExts = ['.jpg', '.jpeg', '.png', '.webp'];
  const lowerName = (file.name || '').toLowerCase();
  const hasAllowedExt = allowedExts.some((ext) => lowerName.endsWith(ext));

  if (!allowedTypes.includes(file.type) && !hasAllowedExt) {
    throw new Error('Only JPEG, PNG, and WebP images are allowed.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image must be 5 MB or smaller.');
  }
  const formData = new FormData();
  formData.append('file', file);
  return api.post(`/api/uploads/image?folder=${encodeURIComponent(folder)}`, formData);
}

export async function checkAuthRateLimit() {
  try {
    await fetch(`${API_BASE}/api/auth/rate-limit-check`, { method: 'POST' }).then((res) => {
      if (res.status === 429) {
        const msg = 'Too many auth attempts. Please wait 15 minutes and try again.';
        toast.error(msg);
        throw new Error(msg);
      }
    });
  } catch (err) {
    if (err.message?.includes('Too many')) throw err;
    // Do not block login if backend cold-starts/unreachable
  }
}
