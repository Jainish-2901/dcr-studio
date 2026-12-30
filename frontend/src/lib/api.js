import toast from 'react-hot-toast';
import { supabase } from './supabase';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '');

// Two-tier cache (in-memory + localStorage SWR) for instant 0ms PWA/tab boot
const SOFT_TTL_MS = 30_000;      // Background refresh after 30s
const HARD_TTL_MS = 10 * 60_000; // Serve persisted cache instantly up to 10 min
const LS_PREFIX = 'dcr_swr_v1:';
const getCache = new Map();
const inflightGets = new Map();

function readPersistedCache(path) {
  try {
    const raw = localStorage.getItem(LS_PREFIX + path);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.ts !== 'number') return null;
    if (Date.now() - parsed.ts > HARD_TTL_MS) {
      localStorage.removeItem(LS_PREFIX + path);
      return null;
    }
    getCache.set(path, parsed);
    return parsed;
  } catch {
    return null;
  }
}

function writePersistedCache(path, data, ts) {
  // Persist lightweight list/metadata endpoints for instant PWA reload
  if (path.length > 80) return;
  try {
    const serialized = JSON.stringify({ data, ts });
    if (serialized.length < 400_000) {
      localStorage.setItem(LS_PREFIX + path, serialized);
    }
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function getCacheEntry(path) {
  return getCache.get(path) || readPersistedCache(path);
}

function invalidateCacheForPath(path) {
  const base = path.split('?')[0];
  const resource = base.split('/').slice(0, 3).join('/'); // e.g. /api/guests
  for (const key of getCache.keys()) {
    if (key.startsWith(resource) || key === '/api/birthdays' || key === '/api/visits') {
      getCache.delete(key);
    }
  }
  try {
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LS_PREFIX)) {
        const p = k.slice(LS_PREFIX.length);
        if (p.startsWith(resource) || p === '/api/birthdays' || p === '/api/visits') {
          toRemove.push(k);
        }
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

export function clearApiCache() {
  getCache.clear();
  inflightGets.clear();
  try {
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LS_PREFIX)) toRemove.push(k);
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

export function getCachedData(path) {
  const entry = getCacheEntry(path);
  return entry ? entry.data : null;
}

async function getAuthHeader() {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function fetchJson(path, options, method) {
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
    writePersistedCache(path, data, ts);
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

export async function apiRequest(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();

  if (method === 'GET' && !options.skipCache) {
    const cached = getCacheEntry(path);
    if (cached) {
      const age = Date.now() - cached.ts;
      // If slightly stale, silently revalidate in background without blocking UI!
      if (age >= SOFT_TTL_MS && !inflightGets.has(path)) {
        const bg = fetchJson(path, options, 'GET')
          .catch(() => {})
          .finally(() => inflightGets.delete(path));
        inflightGets.set(path, bg);
      }
      return cached.data;
    }

    // Deduplicate concurrent identical GET requests
    if (inflightGets.has(path)) {
      return inflightGets.get(path);
    }
    const reqPromise = fetchJson(path, options, 'GET').finally(() => {
      inflightGets.delete(path);
    });
    inflightGets.set(path, reqPromise);
    return reqPromise;
  }

  return fetchJson(path, options, method);
}

export const api = {
  get: (path, options = {}) => apiRequest(path, { method: 'GET', ...options }),
  getCached: (path) => getCachedData(path),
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

export function warmUpBackend() {
  // Fire-and-forget warm-up ping so backend wakes up while user types credentials
  fetch(`${API_BASE}/api/health`, { method: 'GET' }).catch(() => {});
}

export function checkAuthRateLimit() {
  // Non-blocking warm-up ping (never awaits or delays login!)
  fetch(`${API_BASE}/api/auth/rate-limit-check`, { method: 'POST' }).catch(() => {});
}
