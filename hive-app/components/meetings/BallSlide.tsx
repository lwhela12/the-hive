import { useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useAuth } from '../../lib/hooks/useAuth';
import { memberUrl } from '../../lib/studioMount';
import { ballProgramme } from '../../lib/ballProgramme';
import { BallWinSlide } from './BallWins';

const serif = 'LibreBaskerville_700Bold';
const ink = '#342114';
const honey = '#744710';
const bee = require('../../assets/HIVE Bee.png');
const legacy = require('../../public/logos/legacy-hive-2027.png');
const tech = require('../../public/logos/tech-hive-2027.png');

type Tribute = { name: string; title: string; lines: string[] };
type Props = {
  page: number; scale: number; compact: boolean;
  next: () => void; jump: (index: number) => void;
  monthly: () => void; liveKey?: string;
};

export function BallSlide({ page, compact, scale, next, jump, monthly, liveKey }: Props) {
  const { session, community } = useAuth();
  const slide = ballProgramme[page];
  const token = session?.access_token;
  const slug = community?.slug;
  const [attempt, setAttempt] = useState(0);
  const [opened, setOpened] = useState<Tribute | 'sealed' | 'error' | null>(null);
  const active = liveKey === slide.key;
  useEffect(() => {
    if (!slide.reveal || !token || !slug) return;
    const controller = new AbortController();
    let disposed = false;
    const timer = setTimeout(() => controller.abort(), 9000);
    setOpened(null);
    const path = Platform.OS === 'web' ? memberUrl('/api/ball')
      : 'https://savedyouaseatstudios.com/hive/members/api/ball';
    void fetch(path, {
      signal: controller.signal, cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token, 'X-Hive-Branch': slug, 'X-Hive-Slide': slide.key },
    }).then(async response => {
      if (!response.ok) throw Error('unavailable');
      const result = await response.json();
      if (!result.sealed && !(result.name && result.title && Array.isArray(result.lines))) throw Error('invalid');
      if (!disposed) setOpened(result.sealed ? 'sealed' : result);
    }).catch(() => { if (!disposed) setOpened('error'); }).finally(() => clearTimeout(timer));
    return () => { disposed = true; controller.abort(); clearTimeout(timer); };
  }, [token, slug, slide, attempt, active]);

  if (slide.win !== undefined) return <BallWinSlide page={slide.win} compact={compact} scale={scale} />;
  const size = (base: number) => Math.round(base * scale);
  const tribute = typeof opened === 'object' && opened ? opened : null;
  const small = compact || scale < 1.1;
  const cover = slide.key === 'ball-2026-welcome';
  const mark = cover || slide.sealed || tribute ? bee :
    slide.key === 'ball-2026-legacy' ? legacy : slide.key === 'ball-2026-tech' ? tech : null;
  const error = slide.reveal && (opened === 'error' || !token || !slug);
  const lines = tribute?.lines ?? (slide.reveal ? [error ? 'We couldn’t open the envelope. Check your connection and try again.'
    : opened === 'sealed' ? 'This envelope opens when the host shares it with the room.' : 'Opening the envelope…'] : slide.lines);
  const action = (label: string, press: () => void, quiet = false) =>
    <Pressable accessibilityRole="button" onPress={press} style={({ pressed }) => ({
      alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8,
      backgroundColor: quiet ? 'transparent' : pressed ? '#543103' : '#764408', borderRadius: 24,
    })}><Text style={{ textDecorationLine: quiet ? 'underline' : 'none', color: quiet ? honey : '#FFF7E8',
      fontSize: size(15), fontFamily: 'Lato_700Bold', textAlign: 'center' }}>{label}</Text></Pressable>;
  return (
    <View style={{ width: '100%', maxWidth: size(720), alignSelf: 'center', flexGrow: 1, justifyContent: 'center',
      paddingVertical: compact ? 12 : 4, gap: small ? 12 : size(16) }}>
      {mark && <Image source={mark} contentFit="contain" accessible={false} style={{
        width: size(cover ? 96 : 62), height: size(cover ? 96 : 62), alignSelf: 'center',
      }} />}
      <Text style={{ fontFamily: 'Lato_700Bold', color: honey, letterSpacing: 1.4,
        fontSize: size(13), textAlign: 'center', textTransform: 'uppercase' }}>{tribute?.title ?? slide.part}</Text>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={{ fontFamily: serif, color: ink,
        fontSize: small ? (compact ? 23 : 28) : size(cover ? 36 : 29),
        lineHeight: small ? (compact ? 31 : 37) : size(cover ? 46 : 40), textAlign: 'center' }}>
        {tribute?.name ?? slide.title}
      </Text>
      {lines.map((line, i) => <View key={i} style={{ borderTopWidth: lines.length > 1 ? 1 : 0,
        borderTopColor: '#D2B479', paddingTop: lines.length > 1 ? (small ? 8 : size(10)) : 0 }}>
        <Text style={{ color: ink, fontFamily: 'Lato_400Regular', fontSize: compact ? 17 : size(20),
          lineHeight: compact ? 24 : size(28), textAlign: lines.length > 1 && compact ? 'left' : 'center' }}>{line}</Text>
      </View>)}
      {slide.footer && <View style={{ paddingHorizontal: 14, paddingVertical: size(13), backgroundColor: '#442C19',
        borderTopWidth: 2, borderTopColor: '#C58F37', borderRadius: 8 }}>
        <Text style={{ fontFamily: serif, fontSize: size(16), textAlign: 'center', lineHeight: size(23), color: '#FFF3DA' }}>
          {slide.footer}
        </Text>
      </View>}
      {slide.sealed && action('Open the envelope', next)}
      {error && action('Try again', () => setAttempt(n => n + 1))}
      {cover && action('Monthly agenda', monthly, true)}
      {slide.key === 'ball-2026-programme' &&
        <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' }}>
          {['numbers', 'legacy', 'resin', 'right'].map((key, index) =>
            <View key={key}>{action(['Year in review', '2027', 'Awards', 'Gifts'][index],
              () => jump(ballProgramme.findIndex(s => s.key === 'ball-2026-' + key)), true)}</View>)}
        </View>}
    </View>
  );
}
