import toast from 'react-hot-toast';
import { supabase } from './supabase';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '');

// Lightweight in-memory GET cache (TTL: 60s) for instant tab/page switching
const GET_CACHE_TTL_MS = 60_000;
const getCache = new Map();

function invalidateCacheForPath(path) {
  const base = path.split('?')[0];
  const resource = base.split('/').slice(0, 3).join('/'); // e.g. /api/guests
  for (const key of getCache.keys()) {
    if (key.startsWith(resource) || key === '/api/birthdays' || key === '/api/visits') {
      getCache.delete(key);
    }
  }
}

export function clearApiCache() {
  getCache.clear();
}

async function getAuthHeader() {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function apiRequest(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();

  // Serve cached GET immediately when fresh
  if (method === 'GET' && !options.skipCache) {
    const cached = getCache.get(path);
    if (cached && Date.now() - cached.ts < GET_CACHE_TTL_MS) {
      return cached.data;
    }
  }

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
    clearApiCache();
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
  const data = await response.json();

  if (method === 'GET') {
    const ts = Date.now();
    getCache.set(path, { data, ts });
    // Pre-populate per-item cache when lists load so Editors open instantaneously (0ms!)
    if (path === '/api/visits' && Array.isArray(data)) {
      data.forEach((v) => {
        if (v?.id) getCache.set(`/api/visits/${v.id}`, { data: v, ts });
      });
    }
  } else {
    invalidateCacheForPath(path);
  }

  return data;
}

export const api = {
  get: (path, options = {}) => apiRequest(path, { method: 'GET', ...options }),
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

export async function uploadImageToCloudinary(file, folder = 'guests', publicId = null) {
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
  const idParam = publicId ? `&public_id=${encodeURIComponent(publicId)}` : '';
  return api.post(`/api/uploads/image?folder=${encodeURIComponent(folder)}${idParam}`, formData);
}

export async function checkAuthRateLimit() {
  // Non-blocking warm-up ping so email login never stalls when Render is waking up
  fetch(`${API_BASE}/api/auth/rate-limit-check`, { method: 'POST' }).catch(() => {});
}
