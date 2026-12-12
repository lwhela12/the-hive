import { STUDIO_BASE, memberPath } from './studioMount';
import { sanitizeReturnTo } from './authReturnTo';

// Only the Studio export can become the content pane. Native, standalone,
// and independent browser auth flows keep their own navigation.
function inWorkspace() {
  if (!STUDIO_BASE || typeof window === 'undefined' || window.self === window.top) return false;
  try {
    return window.parent === window.top && window.name === 'syas-hive-workspace'
      && window.parent.location.origin === window.location.origin
      && window.parent.location.pathname === '/hive';
  } catch {
    return false;
  }
}
export const insideStudio = inWorkspace();
export const studioDocument = Boolean(STUDIO_BASE && typeof document !== 'undefined'
  && window.self === window.top && document.querySelector('meta[name="syas-workspace"]'));

export function tellStudio(type: string, data: Record<string, unknown> = {}) {
  if (insideStudio) window.parent.postMessage({ channel: 'syas-hive-v1', type, ...data }, window.location.origin);
}

// A Google callback must finish on the issuing page before returning to the
// workspace. Keep the member destination in this tab, never in a Studio URL.
export function returnToWorkspace() {
  if (!studioDocument) return;
  const here = new URL(window.location.href);
  for (const field of ['code', 'error', 'access_token', 'refresh_token', 'token_hash', 'bee']) here.searchParams.delete(field);
  try {
    const requested = sanitizeReturnTo(sessionStorage.getItem('hive:after-google'));
    sessionStorage.removeItem('hive:after-google');
    const path = requested || memberPath(here.pathname) + here.search;
    if (path && !['/', '/branches', '/hive'].includes(path)) sessionStorage.setItem('hive:workspace-entry', path);
  } catch {
    console.warn('[HIVE] Unable to restore the last member view');
  }
  window.location.replace('/hive');
}
