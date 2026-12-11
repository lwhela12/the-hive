// Expo Router adds this prefix to router calls. Only raw browser URLs need it.
export const STUDIO_BASE = process.env.EXPO_BASE_URL === '/hive/members' ? '/hive/members' : '';
export const memberUrl = (path: string) => STUDIO_BASE + path;
export const memberPath = (pathname: string) =>
  STUDIO_BASE && pathname.startsWith(STUDIO_BASE + '/') ? pathname.slice(STUDIO_BASE.length) : pathname;
