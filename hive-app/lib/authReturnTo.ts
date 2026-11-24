import { Platform } from 'react-native';

// Where to send someone after they sign in.
//
// A link texted to the group — /monthly-tuneup?mode=midpoint — has to survive
// the sign-in round trip. Without this, anyone who happened to be signed out
// tapped the link, logged in, and landed on Home with no idea what they were
// invited to.

// Only ever an in-app path. Anything that isn't a plain "/path" is dropped, so
// a crafted ?returnTo= can't bounce someone to another site, and we never send
// them back to login in a loop.
export function sanitizeReturnTo(value: unknown): string | null {
  if (typeof value !== 'string' || !value || value.length > 2048) return null;
  if (!value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(value)) return null;
  const path=value.split(/[?#]/,1)[0];
  if (/%5c/i.test(path) || /^\/%2f/i.test(path)) return null;
  try {
    const parsed=new URL(value,'https://hive.invalid');
    if(parsed.origin!=='https://hive.invalid' || parsed.pathname.startsWith('/(auth)') || parsed.pathname.startsWith('/login') || parsed.pathname.startsWith('/auth/callback')) return null;
  } catch {return null;}
  return value;
}

// Preserve the known annual destinations on native as well as web. The web
// already has the full URL; native router pathname alone omits query values.
export function currentReturnTo(pathname: string | null | undefined, params?:Record<string,string|string[]|undefined>): string | null {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return sanitizeReturnTo(window.location.pathname + window.location.search);
  const path=sanitizeReturnTo(pathname);
  if (!path || !params) return path;
  const allowed:Record<string,string[]>={
    '/board':['communityId','board','postId','replyId'],
    '/vintage-event':['communityId','eventId'],
    '/vintage-meeting-guide':['communityId','eventId'],
    '/meeting-helper':['communityId'],
  };
  const keys=allowed[path];if(!keys)return path;
  const query=new URLSearchParams();
  for(const key of keys){const value=params[key];if(typeof value==='string'&&value.length<=200)query.set(key,value);}
  return sanitizeReturnTo(query.toString()?`${path}?${query.toString()}`:path);
}
