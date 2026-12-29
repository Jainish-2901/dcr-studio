import { useEffect, useState } from 'react';

/**
 * State hook synced with localStorage so unsaved form drafts, filters,
 * and active tabs persist across page changes and refreshes.
 */
export function usePersistedState(key, initialValue) {
  const [state, setState] = useState(() => {
    if (typeof window === 'undefined') return initialValue;
    try {
      const saved = window.localStorage.getItem(key);
      if (saved === null) return initialValue;
      return JSON.parse(saved);
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [key, state]);

  return [state, setState];
}
