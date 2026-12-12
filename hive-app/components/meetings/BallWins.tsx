import { Pressable, Text, View } from 'react-native';
import stories from '../../lib/ballWins2026.json';

// Public, anonymous memories only. Every seat uses the same stable room keys.
export const ballChapters = stories.map(({ title, prompt, wins }, i) => ({
  key: `ball-2026-${i + 1}` as const, label: title, prompt, wins,
}));

const navy = '#223042';
const gold = '#C99E49';
const ink = '#2A221C';
const honey = '#7B5418';
const serif = 'LibreBaskerville_700Bold';
const body = 'Lato_400Regular';
const bold = 'Lato_700Bold';

export function BallWinsButton({ onPress, onDark = false }: { onPress: () => void; onDark?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open Bumblebee Ball 2026 wins"
      onPress={onPress}
      style={({ pressed }) => ({
        marginTop: 12, minHeight: 48, paddingVertical: 10, paddingHorizontal: 12,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        borderWidth: 1, borderColor: gold, borderRadius: 10,
        backgroundColor: onDark ? (pressed ? '#F5D789' : '#FFF5DF') : (pressed ? honey : navy),
      })}
    >
      <Text style={{ fontFamily: bold, fontSize: 15, color: onDark ? navy : '#FFF5DF', textAlign: 'center', flexShrink: 1 }}>
        Bumblebee Ball · 2026{'\u00a0'}wins
      </Text>
      <Text style={{ color: onDark ? honey : '#F5D789', fontSize: 18 }}>→</Text>
    </Pressable>
  );
}

export function BallWinSlide({ page, scale = 1, compact = false }: { page: number; scale?: number; compact?: boolean }) {
  const chapter = ballChapters[page];
  const size = (base: number) => Math.round(base * scale);
  return (
    <View style={{ width: '100%', maxWidth: size(790), alignSelf: 'center', flexGrow: 1,
      justifyContent: 'center', gap: compact ? 7 : size(12) }}>
      <View style={{ alignItems: 'center', gap: size(6) }}>
        <Text style={{ fontFamily: bold, fontSize: size(12), letterSpacing: 1.5, color: honey, textAlign: 'center' }}>
          BUMBLEBEE BALL  ◆  2026
        </Text>
        <Text accessibilityRole="header" accessibilityLiveRegion="polite"
          style={{ fontFamily: serif, fontSize: compact ? 21 : size(24), lineHeight: compact ? 26 : size(32), color: ink, textAlign: 'center' }}>
          {chapter.label}
        </Text>
      </View>
      <View>
        {chapter.wins.map((win, i) => (
          <View key={win.title} style={{ flexDirection: 'row', alignItems: 'baseline', gap: compact ? 7 : size(11),
            borderTopWidth: 1, borderTopColor: '#DBC393', paddingVertical: compact ? 6 : size(10) }}>
            <Text style={{ fontFamily: serif, fontSize: size(15), color: honey }}>
              {String(1 + i + page * chapter.wins.length).padStart(2, '0')}
            </Text>
            <View style={{ flex: 1, gap: size(3) }}>
              <Text style={{ fontFamily: serif, fontSize: size(16), lineHeight: size(21), color: honey }}>{win.title}</Text>
              <Text style={{ fontFamily: body, fontSize: size(16), lineHeight: size(22), color: ink }}>{win.body}</Text>
            </View>
          </View>
        ))}
      </View>
      <View style={{ backgroundColor: navy, padding: compact ? 10 : size(14), borderTopWidth: 2, borderTopColor: gold, borderRadius: 8 }}>
        <Text style={{ fontFamily: serif, fontSize: size(16), lineHeight: size(23), textAlign: 'center', color: '#FFF5DF' }}>
          {chapter.prompt}
        </Text>
      </View>
    </View>
  );
}
