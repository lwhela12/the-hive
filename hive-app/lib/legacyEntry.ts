import { Platform } from 'react-native';
import { STUDIO_BASE } from './studioMount';
import { supabase } from './supabase';

const studio = 'https://savedyouaseatstudios.com/hive';
const members = studio + '/members';
const transferred = 'hive:opened-in-studio';

// Only on a cold browser visit to the former portal. Existing standalone
// installations keep their original scope, icons, login and worker. Auth links
// must finish at their issuing origin before any navigation takes place.
export function legacyEntry() {
  if (STUDIO_BASE || Platform.OS !== 'web' || typeof window === 'undefined') return null;
  if (window.location.origin !== 'https://app.the-hive.app' ||
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone) return null;
  const url = new URL(window.location.href);
  if (url.hash || ['code', 'error', 'access_token', 'refresh_token', 'token_hash', 'bee'].some(key => url.searchParams.has(key))) return null;
  if (/^\/(?:api|auth|callback|sso|studio-zone|hoodie-studio)(?:\/|$)/.test(url.pathname) ||
      !/^\/[a-zA-Z0-9_/-]*$/.test(url.pathname) || url.pathname.includes('//')) return null;
  url.searchParams.delete('hive_refresh');
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const home = ['/', '/login', '/hive', '/branches', '/index'].includes(path) && !url.search;
  return {
    url: home ? studio : members + path + url.search,
    returnTo: home ? '/branches' : url.search ? null : path,
  };
}

// Never reuse an old browser session to silently sign somebody back in after
// they sign out in Studio. No access or refresh token crosses the two origins.
export async function continueInStudio(entry: NonNullable<ReturnType<typeof legacyEntry>>) {
  let next = entry.url;
  try {
    if (entry.returnTo && !localStorage.getItem(transferred) && localStorage.getItem('the-hive-auth')) {
      const { data } = await supabase.auth.getSession();
      if (data.session?.access_token) {
        const result = await fetch('/api/sso/continue', {
          method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(6000),
          headers: { Authorization: 'Bearer ' + data.session.access_token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ returnTo: entry.returnTo }),
        });
        if (result.ok) {
          const { token } = await result.json();
          if (typeof token === 'string' && token.length) {
            localStorage.setItem(transferred, '1');
            next = members + '/sso#t=' + encodeURIComponent(token);
          }
        }
      }
    }
  } catch {
    // If storage or the old session isn't usable, keep the exact destination.
    console.warn('[HIVE] Continuing with Studio sign-in');
  }
  window.location.replace(next);
}
