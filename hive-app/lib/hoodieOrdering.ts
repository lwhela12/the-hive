/** The one member-facing destination for choosing HIVE clothing. */
export const HIVE_CLOTHING_ORDER_URL = 'https://savedyouaseatstudios.com/hive/members/hoodie-studio';

/** Carry the caller's exact room and query into the standalone studio. */
export function hiveClothingOrderUrl(returnTo: string | null): string {
  if (!returnTo || !returnTo.startsWith('/') || returnTo.startsWith('//') || /[\\\u0000-\u0020]/.test(returnTo)) return HIVE_CLOTHING_ORDER_URL;
  const url = new URL(HIVE_CLOTHING_ORDER_URL);
  url.searchParams.set('returnTo', returnTo);
  return url.toString();
}

export async function openHiveClothing(url: string = HIVE_CLOTHING_ORDER_URL) {
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    window.location.assign(url);
    return;
  }
  const { Linking } = await import('react-native');
  await Linking.openURL(url);
}
