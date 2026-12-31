import { Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HIVE_GOLD } from '../lib/hiveBrand';
import { buildSyasWorldMapUrl, resolveSyasOrigin } from '../lib/syasSso';

/**
 * Subtle studio return bar for Saved You a Seat Studios web multi-zone mode.
 *
 * Strictly `Platform.OS === 'web'` and strictly opt-in via
 * `EXPO_PUBLIC_SYAS_ORIGIN`, so standalone `app.the-hive.app` and native
 * iOS/Android builds render nothing until enabled for the Dec 20 cutover.
 */
export function SyasWorldBar() {
  const insets = useSafeAreaInsets();

  if (Platform.OS !== 'web') return null;

  const syasOrigin = resolveSyasOrigin(process.env.EXPO_PUBLIC_SYAS_ORIGIN);
  if (!syasOrigin) return null;

  const worldMapUrl = buildSyasWorldMapUrl(syasOrigin);
  const topInset = `max(${insets.top}px, env(safe-area-inset-top))` as unknown as number;
  const leftInset = `max(${insets.left}px, env(safe-area-inset-left))` as unknown as number;
  const rightInset = `max(${insets.right}px, env(safe-area-inset-right))` as unknown as number;

  const handleReturnToWorldMap = () => {
    if (typeof window !== 'undefined') {
      window.location.assign(worldMapUrl);
    }
  };

  return (
    <View
      testID="syas-world-bar"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#18151d',
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(189,147,72,0.32)',
        paddingTop: topInset,
        paddingLeft: leftInset,
        paddingRight: rightInset,
        zIndex: 105,
      }}
    >
      <View
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 14,
          paddingVertical: 6,
          minHeight: 38,
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            fontFamily: 'Lato_700Bold',
            fontSize: 12,
            letterSpacing: 0.4,
            color: '#f6f4e5',
          }}
        >
          Saved You a Seat Studios · HIVE
        </Text>
        <Pressable
          onPress={handleReturnToWorldMap}
          accessibilityRole="link"
          accessibilityLabel="Return to Saved You a Seat Studios World Map"
          style={({ pressed }) => ({
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: HIVE_GOLD,
            opacity: pressed ? 0.78 : 1,
          })}
        >
          <Text
            style={{
              fontFamily: 'Lato_700Bold',
              fontSize: 12,
              color: '#18151d',
            }}
          >
            World Map
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
