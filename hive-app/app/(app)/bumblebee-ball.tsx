import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { ballChapters, BallWinSlide } from '../../components/meetings/BallWins';
import { SafeAreaView } from '../../components/ui/SafeArea';
import { AppHeader } from '../../components/navigation';
import { DeckVideo } from '../../components/meetings/DeckVideo';
import { useAuth } from '../../lib/hooks/useAuth';
import {
  BALL_2026_STATS,
  BALL_2027_HIGHLIGHTS,
  BALL_AGENDA,
  BALL_EVENT_META,
  BALL_HIVE_HELP_12_MONTHS,
  BALL_MEMORY_CARDS,
  BALL_OG_AWARDS,
  BALL_RESIN_BEE_STORY,
  BALL_SYAS_GALAXY,
  BALL_TECH_SHOUTOUTS,
  BALL_THANK_YOUS,
  type BallAward,
} from '../../lib/bumblebeeBall2026';

const SPCA_PHOTO = require('../../assets/ball/2026-09-nevada-spca-donation-day.jpg');
const BUZZ_BANNER = require('../../assets/newsletter/masthead.png');
const LEGACY_SEAL = require('../../public/logos/legacy-hive-2027.png');
const TECH_SEAL = require('../../public/logos/tech-hive-2027.png');
const LEGACY_TREASURER_SEAL = require('../../public/logos/legacy-hive-treasurer-2027.png');
const TECH_TREASURER_SEAL = require('../../public/logos/tech-hive-treasurer-2027.png');

type SlideKind =
  | { id: string; group: string; label: string; kind: 'welcome' }
  | { id: string; group: string; label: string; kind: 'agenda' }
  | { id: string; group: string; label: string; kind: 'comedy' }
  | { id: string; group: string; label: string; kind: 'stats' }
  | { id: string; group: string; label: string; kind: 'memories' }
  | { id: string; group: string; label: string; kind: 'wins'; page: number }
  | { id: string; group: string; label: string; kind: 'help' }
  | { id: string; group: string; label: string; kind: 'thanks' }
  | { id: string; group: string; label: string; kind: 'preview2027' }
  | { id: string; group: string; label: string; kind: 'syas' }
  | { id: string; group: string; label: string; kind: 'intermission' }
  | { id: string; group: string; label: string; kind: 'resin' }
  | { id: string; group: string; label: string; kind: 'award'; award: BallAward }
  | { id: string; group: string; label: string; kind: 'tech' }
  | { id: string; group: string; label: string; kind: 'toast' };

type ExtraPhoto = { id: string; url: string; caption: string };
type PreviewTab = null | 'dashboard' | 'boards' | 'calendar' | 'honeypot';

const PREVIEW_ROUTES: Record<Exclude<PreviewTab, null>, { label: string; path: string; note: string }> = {
  dashboard: { label: '🏠 Kanban Dashboard', path: '/hive?embed=1', note: 'Board / List / Calendar views of your 2027 tasks & SYAS links' },
  boards: { label: '📋 2027 Boards (HIVE Approved 🐝)', path: '/board?embed=1', note: 'One clean Boards home: HIVE Help, HIVE Approved (🐝), Discussion' },
  calendar: { label: '📅 Calendar & Away/OOO', path: '/meeting-helper?embed=1', note: 'Mark away dates, birthdays & community events' },
  honeypot: { label: '🍯 Built-In Honey Pot', path: '/honey-pot?embed=1', note: 'Read-only reconciled Honey Pot ledger' },
};

const SLIDES: SlideKind[] = [
  { id: 'welcome', group: 'Opening', label: 'Welcome & Sparkle', kind: 'welcome' },
  { id: 'agenda', group: 'Opening', label: 'Tonight’s Run of Show', kind: 'agenda' },
  { id: 'comedy', group: 'Opening', label: 'Izzy Star Comedy', kind: 'comedy' },
  { id: 'stats', group: '2026 Review', label: '2026 By the Numbers', kind: 'stats' },
  { id: 'memories', group: '2026 Review', label: '2026 Memory Reel', kind: 'memories' },
  ...ballChapters.map<SlideKind>(({ key, label }, page) => ({
    id: key, group: '2026 wins', label, kind: 'wins', page,
  })),
  { id: 'help', group: '2026 Review', label: '12 Months of HIVE Help', kind: 'help' },
  { id: 'thanks', group: '2026 Review', label: 'Huge Thank-Yous', kind: 'thanks' },
  { id: 'preview2027', group: '2027 Preview', label: 'Inside 2027 HIVE', kind: 'preview2027' },
  { id: 'syas', group: '2027 Preview', label: 'The SYAS Galaxy', kind: 'syas' },
  { id: 'intermission', group: 'Intermission', label: 'Refill & Mystery Break ✨', kind: 'intermission' },
  { id: 'resin', group: 'Awards', label: 'The Resin Bee Story', kind: 'resin' },
  ...BALL_OG_AWARDS.map<SlideKind>((award) => ({
    id: `award-${award.id}`,
    group: 'Awards',
    label: `Award ${award.orderLabel} (${award.nickname})`,
    kind: 'award',
    award,
  })),
  { id: 'tech', group: 'Finale', label: 'Tech HIVE Shout-Out', kind: 'tech' },
  { id: 'toast', group: 'Finale', label: 'Final Toast & Photos', kind: 'toast' },
];

const GOLD = '#C99E49';
const GOLD_DEEP = '#7B5418';
const CREAM = '#FAF3E3';
const PAPER = '#FFFDF7';
const HONEY_WASH = '#FBF1D9';
const INK = '#313130';
const MUTED = '#665A46';
const DARK_STAGE = '#241E17';
const BORDER = 'rgba(189, 147, 72, 0.36)';

export default function BumblebeeBallScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const isFocused = useIsFocused();
  const stage = useRef<ScrollView>(null);
  const { communityId } = useAuth();

  const [index, setIndex] = useState(0);
  const [tvMode, setTvMode] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(true);
  const [showVideo, setShowVideo] = useState(false);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [extraPhotos, setExtraPhotos] = useState<ExtraPhoto[]>([]);
  const [previewTab, setPreviewTab] = useState<PreviewTab>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const slide = SLIDES[index] ?? SLIDES[0];
  const isWide = width >= 1020;
  const smallToolbar = width < 780;
  const compactPadding = smallToolbar ? 8 : 12;
  const scale = tvMode ? 1.22 : 1;
  const fs = (base: number) => Math.round(base * scale);

  useEffect(() => {
    stage.current?.scrollTo({ y: 0, animated: false });
  }, [slide.id]);

  // Agenda and outline go to a named section, regardless of slide counts.
  const jumpTo = (id: string) => {
    const position = SLIDES.findIndex(item => item.id === id);
    if (position < 0) return;
    setPreviewTab(null);
    setIndex(position);
  };

  const goPrev = useCallback(() => {
    setPreviewTab(null);
    setIndex((cur) => Math.max(0, cur - 1));
  }, []);

  const goNext = useCallback(() => {
    setPreviewTab(null);
    setIndex((cur) => Math.min(SLIDES.length - 1, cur + 1));
  }, []);

  const revealCurrentAward = useCallback(() => {
    if (slide.kind !== 'award') return;
    setRevealed((prev) => ({ ...prev, [slide.award.id]: true }));
  }, [slide]);

  useEffect(() => {
    if (!isFocused || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.defaultPrevented || target?.closest('input,textarea,select,[contenteditable="true"]')) return;
      if ((event.key === ' ' || event.key === 'Enter') && target?.closest('button,a,[role="button"]')) return;
      if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        event.preventDefault();
        goNext();
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        goPrev();
      } else if (event.key === ' ' || event.key === 'Enter') {
        if (slide.kind === 'award' && !revealed[slide.award.id]) {
          event.preventDefault();
          revealCurrentAward();
        } else if (event.key === ' ') {
          event.preventDefault();
          goNext();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFocused, goNext, goPrev, revealCurrentAward, revealed, slide]);

  const handleOpenPrintableAwards = useCallback(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open('/bumblebee-ball-2026-awards.html', '_blank', 'noopener,noreferrer');
      return;
    }
    void Linking.openURL('/bumblebee-ball-2026-awards.html');
  }, []);

  const handleExtraPhotoUpload = useCallback((files: FileList | null) => {
    if (!files || !files.length || typeof URL === 'undefined') return;
    const added: ExtraPhoto[] = [];
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      if (!file || !file.type.startsWith('image/')) continue;
      const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      added.push({
        id: `${Date.now()}-${i}-${file.name}`,
        url: URL.createObjectURL(file),
        caption: cleanName || '2026 HIVE Swag & Memory',
      });
    }
    if (added.length) setExtraPhotos((prev) => [...prev, ...added]);
  }, []);

  const renderSlideBody = () => {
    switch (slide.kind) {
      case 'welcome':
        return (
          <View style={{ gap: 20 }}>
            <View
              style={{
                backgroundColor: DARK_STAGE,
                borderRadius: 24,
                padding: tvMode ? 38 : 28,
                alignItems: 'center',
                gap: 14,
                borderWidth: 2,
                borderColor: GOLD,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
                <Image source={LEGACY_SEAL} style={{ width: tvMode ? 108 : 84, height: tvMode ? 108 : 84 }} resizeMode="contain" />
                <Image source={TECH_SEAL} style={{ width: tvMode ? 108 : 84, height: tvMode ? 108 : 84 }} resizeMode="contain" />
              </View>
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(13), letterSpacing: 2.2, color: '#E8C984', textTransform: 'uppercase' }}>
                2026 OG HIVE & TECH HIVE · YEAR ONE CELEBRATION
              </Text>
              <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(36), color: '#FFFDF7', textAlign: 'center', lineHeight: fs(46) }}>
                ✨ {BALL_EVENT_META.title} ✨
              </Text>
              <Text style={{ fontFamily: 'Lato_400Regular', fontSize: fs(17.5), color: '#E5DCC8', textAlign: 'center', maxWidth: 640 }}>
                {BALL_EVENT_META.dateLabel} · {BALL_EVENT_META.location} · {BALL_EVENT_META.refreshments}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 4 }}>
                <View style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(189,147,72,0.22)', borderWidth: 1, borderColor: GOLD }}>
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(13), color: '#F6E2B3' }}>🐝 Celebrating 2026 OG HIVE</Text>
                </View>
                <View style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(255,253,247,0.1)', borderWidth: 1, borderColor: 'rgba(255,253,247,0.25)' }}>
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(13), color: '#FFFDF7' }}>🚀 Live Preview of 2027 Legacy & Tech HIVE</Text>
                </View>
              </View>
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              <View style={{ flex: 1, minWidth: 240, backgroundColor: PAPER, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: BORDER, gap: 6 }}>
                <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(16), color: GOLD_DEEP }}>🥂 While You Arrive</Text>
                <Text style={{ fontFamily: 'Lato_400Regular', fontSize: fs(14), color: INK, lineHeight: fs(21) }}>
                  • Grab prosecco or sparkling drinks & light bites{'\n'}
                  • Show off your sparkly look & snap early photos{'\n'}
                  • Settle in before we kick off at 5:30pm
                </Text>
              </View>
              <View style={{ flex: 1, minWidth: 240, backgroundColor: HONEY_WASH, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: BORDER, gap: 6 }}>
                <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(16), color: GOLD_DEEP }}>📹 Joining Remotely (Legacy & Tech HIVE!)</Text>
                <Text style={{ fontFamily: 'Lato_400Regular', fontSize: fs(14), color: INK, lineHeight: fs(21) }}>
                  • Same shared Ball deck on BOTH Legacy HIVE & Tech HIVE{'\n'}
                  • Tap “Remote Video” above so Nic & any remote Tech HIVE guests sit right beside the slides
                </Text>
              </View>
            </View>
          </View>
        );

      case 'agenda':
        return (
          <View style={{ gap: 16 }}>
            <View style={{ gap: 4 }}>
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(12), letterSpacing: 1.6, color: GOLD_DEEP, textTransform: 'uppercase' }}>
                TONIGHT’S FLOW · 5-8PM PT
              </Text>
              <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(28), color: INK }}>
                Tonight’s Run of Show
              </Text>
            </View>
            <View style={{ gap: 10 }}>
              {BALL_AGENDA.map((item, idx) => (
                <Pressable
                  key={item.time}
                  accessibilityRole="button"
                  onPress={() => jumpTo(item.slideId)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 14,
                    padding: 15,
                    borderRadius: 14,
                    backgroundColor: idx % 2 === 0 ? PAPER : HONEY_WASH,
                    borderWidth: 1,
                    borderColor: BORDER,
                  }}
                >
                  <View style={{ minWidth: 112, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: GOLD, alignItems: 'center' }}>
                    <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(12), color: '#FFFFFF' }}>{item.time}</Text>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(16), color: INK }}>{item.title}</Text>
                    <Text style={{ fontFamily: 'Lato_400Regular', fontSize: fs(13.5), color: MUTED }}>{item.detail}</Text>
                  </View>
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(13), color: GOLD_DEEP }}>Jump →</Text>
                </Pressable>
              ))}
            </View>
          </View>
        );

      case 'comedy':
        return (
          <View
            style={{
              backgroundColor: DARK_STAGE,
              borderRadius: 24,
              padding: tvMode ? 48 : 36,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 16,
              minHeight: 380,
              borderWidth: 2,
              borderColor: GOLD,
            }}
          >
            <Text style={{ fontSize: fs(56) }}>🎤✨</Text>
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(13), letterSpacing: 2.2, color: '#E8C984', textTransform: 'uppercase' }}>
              OPENING ACT · LIVE STAND-UP
            </Text>
            <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(38), color: '#FFFDF7', textAlign: 'center' }}>
              Isabelle Star
            </Text>
            <Text style={{ fontFamily: 'Lato_400Regular', fontSize: fs(18), color: '#E5DCC8', textAlign: 'center', maxWidth: 560, lineHeight: fs(27) }}>
              Top off your glass, settle in, and make some noise for our very own Izzy kicking off the 2026 Bumblebee Ball!
            </Text>
          </View>
        );

      case 'stats':
        return (
          <View style={{ gap: 18 }}>
            <View style={{ gap: 4 }}>
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(12), letterSpacing: 1.6, color: GOLD_DEEP, textTransform: 'uppercase' }}>
                YEAR ONE RECEIPTS · OG HIVE & TECH HIVE
              </Text>
              <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(28), color: INK }}>
                2026 By the Numbers
              </Text>
              <Text style={{ fontFamily: 'Lato_400Regular', fontSize: fs(15), color: MUTED }}>
                Pretty wild for a gloriously text-averse group that just wanted to show up for each other in real life.
              </Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              {BALL_2026_STATS.map((stat, idx) => (
                <View
                  key={stat.label}
                  style={{
                    flexGrow: 1,
                    flexBasis: '22%',
                    minWidth: 185,
                    backgroundColor: idx % 2 === 0 ? PAPER : HONEY_WASH,
                    borderRadius: 16,
                    padding: 18,
                    borderWidth: 1,
                    borderColor: BORDER,
                    gap: 4,
                  }}
                >
                  <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(30), color: GOLD_DEEP }}>{stat.value}</Text>
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(15), color: INK }}>{stat.label}</Text>
                  {!!stat.sublabel && (
                    <Text style={{ fontFamily: 'Lato_400Regular', fontSize: fs(12.5), color: MUTED }}>{stat.sublabel}</Text>
                  )}
                </View>
              ))}
            </View>
          </View>
        );

      case 'memories':
        return (
          <View style={{ gap: 18 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <View style={{ gap: 4, flex: 1, minWidth: 240 }}>
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(12), letterSpacing: 1.6, color: GOLD_DEEP, textTransform: 'uppercase' }}>
                  FROM OUR 12 MONTHLY NEWSLETTERS
                </Text>
                <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(28), color: INK }}>
                  2026 Memory Reel
                </Text>
              </View>
              {Platform.OS === 'web' && (
                <View>
                  <input
                    ref={(node) => {
                      fileInputRef.current = node;
                    }}
                    type="file"
                    accept="image/*"
                    multiple
                    style={{ display: 'none' }}
                    onChange={(e) => handleExtraPhotoUpload(e.target.files)}
                  />
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => fileInputRef.current?.click()}
                    style={{
                      minHeight: 42,
                      paddingHorizontal: 16,
                      justifyContent: 'center',
                      borderRadius: 999,
                      backgroundColor: GOLD,
                    }}
                  >
                    <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13.5, color: '#FFFFFF' }}>
                      + Add HIVE swag & 2026 photos
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
              {BALL_MEMORY_CARDS.map((card) => (
                <View
                  key={card.id}
                  style={{
                    flexGrow: 1,
                    flexBasis: '46%',
                    minWidth: width < 440 ? '100%' : 260,
                    backgroundColor: PAPER,
                    borderRadius: 18,
                    overflow: 'hidden',
                    borderWidth: 1,
                    borderColor: BORDER,
                  }}
                >
                  {card.kind === 'spca' && (
                    <Image source={SPCA_PHOTO} style={{ width: '100%', height: tvMode ? 250 : 196 }} resizeMode="cover" />
                  )}
                  {card.kind === 'swagDrop' && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => fileInputRef.current?.click()}
                      style={{
                        backgroundColor: HONEY_WASH,
                        height: tvMode ? 250 : 196,
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 20,
                        gap: 8,
                        borderBottomWidth: 1,
                        borderColor: BORDER,
                      }}
                    >
                      <Text style={{ fontSize: fs(38) }}>{card.emoji}</Text>
                      <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(16), color: GOLD_DEEP, textAlign: 'center' }}>
                        Drop Your Member HIVE Swag Pics Here
                      </Text>
                      <Text style={{ fontFamily: 'Lato_400Regular', fontSize: fs(12.5), color: MUTED, textAlign: 'center' }}>
                        Hoodies · Mugs · Notebooks · Tees
                      </Text>
                    </Pressable>
                  )}
                  {card.kind === 'buzz' && (
                    <View style={{ backgroundColor: '#FFFFFF', height: tvMode ? 250 : 196, alignItems: 'center', justifyContent: 'center', padding: 14, borderBottomWidth: 1, borderColor: BORDER }}>
                      <Image source={BUZZ_BANNER} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
                    </View>
                  )}
                  {card.kind === 'milestone' && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Open Bumblebee Ball 2026 wins"
                      onPress={() => jumpTo(ballChapters[0].key)}
                      style={{ backgroundColor: DARK_STAGE, minHeight: tvMode ? 250 : 196, alignItems: 'center', justifyContent: 'center', padding: 20, gap: 8 }}
                    >
                      <Text style={{ fontSize: fs(42) }}>{card.emoji}</Text>
                      <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(18), color: '#FFFDF7', textAlign: 'center' }}>
                        See our 2026 wins →
                      </Text>
                    </Pressable>
                  )}
                  <View style={{ padding: 16, gap: 4 }}>
                    <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(11.5), color: GOLD_DEEP, textTransform: 'uppercase', letterSpacing: 1 }}>
                      {card.month}
                    </Text>
                    <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(16.5), color: INK }}>{card.title}</Text>
                    <Text style={{ fontFamily: 'Lato_400Regular', fontSize: fs(13.5), color: MUTED, lineHeight: fs(20) }}>{card.caption}</Text>
                  </View>
                </View>
              ))}

              {extraPhotos.map((photo) => (
                <View
                  key={photo.id}
                  style={{
                    flexGrow: 1,
                    flexBasis: '46%',
                    minWidth: width < 440 ? '100%' : 260,
                    backgroundColor: PAPER,
                    borderRadius: 18,
                    overflow: 'hidden',
                    borderWidth: 1,
                    borderColor: BORDER,
                  }}
                >
                  <Image source={{ uri: photo.url }} style={{ width: '100%', height: tvMode ? 250 : 196 }} resizeMode="cover" />
                  <View style={{ padding: 14 }}>
                    <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(14), color: INK }}>{photo.caption}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        );

      case 'wins':
        return <BallWinSlide page={slide.page} scale={scale} compact={!tvMode && (width < 560 || height < 700)} />;
      case 'help':
        return (
          <View style={{ gap: 16 }}>
            <View style={{ gap: 4 }}>
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(12), letterSpacing: 1.6, color: GOLD_DEEP, textTransform: 'uppercase' }}>
                COMMUNITY IMPACT · ALL 12 MONTHS
              </Text>
              <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(28), color: INK }}>
                12 Months of HIVE Help in 2026
              </Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {BALL_HIVE_HELP_12_MONTHS.map((item, idx) => (
                <View
                  key={item.month}
                  style={{
                    flexGrow: 1,
                    flexBasis: '47%',
                    minWidth: width < 440 ? '100%' : 260,
                    flexDirection: 'row',
                    gap: 10,
                    padding: 14,
                    borderRadius: 14,
                    backgroundColor: idx % 2 === 0 ? PAPER : HONEY_WASH,
                    borderWidth: 1,
                    borderColor: BORDER,
                    alignItems: 'flex-start',
                  }}
                >
                  <View style={{ minWidth: 52, paddingVertical: 5, paddingHorizontal: 8, borderRadius: 8, backgroundColor: DARK_STAGE, alignItems: 'center' }}>
                    <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(11.5), color: '#F6E2B3' }}>{item.month}</Text>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(14.5), color: INK }}>{item.title}</Text>
                    <Text style={{ fontFamily: 'Lato_400Regular', fontSize: fs(13), color: MUTED, lineHeight: fs(18.5) }}>{item.detail}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        );

      case 'thanks':
        return (
          <View style={{ gap: 16 }}>
            <View style={{ backgroundColor: DARK_STAGE, borderRadius: 20, padding: 24, gap: 6, borderWidth: 1.5, borderColor: GOLD }}>
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(12), letterSpacing: 1.8, color: '#E8C984', textTransform: 'uppercase' }}>
                A NOTE FROM NAT
              </Text>
              <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(28), color: '#FFFDF7' }}>
                Huge Thank-Yous 💛
              </Text>
            </View>
            <View style={{ gap: 10 }}>
              {BALL_THANK_YOUS.map((line, idx) => (
                <View
                  key={idx}
                  style={{
                    padding: 18,
                    borderRadius: 16,
                    backgroundColor: idx % 2 === 0 ? PAPER : HONEY_WASH,
                    borderWidth: 1,
                    borderColor: BORDER,
                    flexDirection: 'row',
                    gap: 10,
                  }}
                >
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(16), color: GOLD_DEEP }}>•</Text>
                  <Text style={{ flex: 1, fontFamily: 'Lato_400Regular', fontSize: fs(15.5), color: INK, lineHeight: fs(24) }}>
                    {line}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        );

      case 'preview2027':
        return (
          <View style={{ gap: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 16, backgroundColor: HONEY_WASH, borderRadius: 20, padding: 18, borderWidth: 1.5, borderColor: GOLD }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Image source={LEGACY_SEAL} style={{ width: 68, height: 68 }} resizeMode="contain" />
                <Image source={TECH_SEAL} style={{ width: 68, height: 68 }} resizeMode="contain" />
              </View>
              <View style={{ flex: 1, minWidth: 220, gap: 3 }}>
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(12), letterSpacing: 1.6, color: GOLD_DEEP, textTransform: 'uppercase' }}>
                  2027 TWIN CRESTS · BURNISHED HONEY &amp; SPACE-SLATE
                </Text>
                <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(25), color: INK }}>
                  Welcome to 2027 Legacy &amp; Tech HIVE
                </Text>
                <Text style={{ fontFamily: 'Lato_400Regular', fontSize: fs(13.5), color: MUTED }}>
                  Legacy Kickoff: {BALL_EVENT_META.legacyKickoff} · Cutoff Dec 31 (midnight PT) · Tech Relaunch: {BALL_EVENT_META.techRelaunch}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: PAPER, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: BORDER }}>
                <Image source={LEGACY_TREASURER_SEAL} style={{ width: 48, height: 48 }} resizeMode="contain" />
                <Image source={TECH_TREASURER_SEAL} style={{ width: 48, height: 48 }} resizeMode="contain" />
                <View style={{ gap: 1 }}>
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 10.5, letterSpacing: 1, color: GOLD_DEEP, textTransform: 'uppercase' }}>NEW FOR 2027</Text>
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12.5, color: INK }}>Treasurer Crests</Text>
                </View>
              </View>
            </View>

            {/* In-Slide Live App Preview Tabs — stays INSIDE Meeting Helper so remote guests see everything & you never lose your slide! */}
            <View style={{ backgroundColor: PAPER, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: BORDER, gap: 10 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(12.5), color: GOLD_DEEP, textTransform: 'uppercase', letterSpacing: 1 }}>
                  Live 2027 App Preview (Right Inside Meeting Helper!)
                </Text>
                {previewTab && (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {Platform.OS === 'web' && (
                      <Pressable
                        accessibilityRole="link"
                        onPress={() => window.open(PREVIEW_ROUTES[previewTab].path.replace('?embed=1', ''), '_blank', 'noopener,noreferrer')}
                        style={{ minHeight: 34, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 999, backgroundColor: HONEY_WASH }}
                      >
                        <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12, color: GOLD_DEEP }}>Open full tab ↗</Text>
                      </Pressable>
                    )}
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setPreviewTab(null)}
                      style={{ minHeight: 34, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 999, backgroundColor: DARK_STAGE }}
                    >
                      <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12, color: '#FFFDF7' }}>← Back to Overview Cards</Text>
                    </Pressable>
                  </View>
                )}
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {(Object.keys(PREVIEW_ROUTES) as Exclude<PreviewTab, null>[]).map((key) => {
                  const active = previewTab === key;
                  return (
                    <Pressable
                      key={key}
                      accessibilityRole="button"
                      onPress={() => setPreviewTab((cur) => (cur === key ? null : key))}
                      style={{
                        minHeight: 40,
                        paddingHorizontal: 15,
                        justifyContent: 'center',
                        borderRadius: 999,
                        backgroundColor: active ? GOLD : DARK_STAGE,
                      }}
                    >
                      <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(13), color: '#FFFDF7' }}>
                        {PREVIEW_ROUTES[key].label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {previewTab && Platform.OS === 'web' ? (
              <View style={{ backgroundColor: PAPER, borderRadius: 18, overflow: 'hidden', borderWidth: 1.5, borderColor: GOLD }}>
                <View style={{ backgroundColor: HONEY_WASH, paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 1, borderColor: BORDER }}>
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13, color: GOLD_DEEP }}>
                    Live Preview: {PREVIEW_ROUTES[previewTab].label} — {PREVIEW_ROUTES[previewTab].note}
                  </Text>
                </View>
                <iframe
                  title={PREVIEW_ROUTES[previewTab].label}
                  src={PREVIEW_ROUTES[previewTab].path}
                  style={{ width: '100%', height: tvMode ? 560 : 480, border: 'none', backgroundColor: CREAM }}
                />
              </View>
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                {BALL_2027_HIGHLIGHTS.map((item) => (
                  <View
                    key={item.title}
                    style={{
                      flexGrow: 1,
                      flexBasis: '46%',
                      minWidth: 250,
                      backgroundColor: PAPER,
                      borderRadius: 16,
                      padding: 18,
                      borderWidth: 1,
                      borderColor: BORDER,
                      gap: 8,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={{ fontSize: fs(22) }}>{item.emoji}</Text>
                      <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(16), color: INK, flex: 1 }}>{item.title}</Text>
                    </View>
                    <View style={{ gap: 5 }}>
                      {item.bullets.map((b, i) => (
                        <Text key={i} style={{ fontFamily: 'Lato_400Regular', fontSize: fs(13.5), color: MUTED, lineHeight: fs(19.5) }}>
                          • {b}
                        </Text>
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        );

      case 'syas':
        return (
          <View style={{ gap: 18 }}>
            <View style={{ gap: 4 }}>
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(12), letterSpacing: 1.6, color: GOLD_DEEP, textTransform: 'uppercase' }}>
                HOW EVERYTHING CONNECTS IN 2027
              </Text>
              <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(28), color: INK }}>
                The Saved You a Seat Studios World
              </Text>
              <Text style={{ fontFamily: 'Lato_400Regular', fontSize: fs(14.5), color: MUTED }}>
                Whether you want a deep 10-person HIVE, a monthly tech lab, a creative cocktail hang, or a cozy monthly read — there’s a seat for you.
              </Text>
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
              {BALL_SYAS_GALAXY.map((planet) => (
                <View
                  key={planet.title}
                  style={{
                    flexGrow: 1,
                    flexBasis: '46%',
                    minWidth: width < 440 ? '100%' : 260,
                    backgroundColor: PAPER,
                    borderRadius: 18,
                    padding: 20,
                    borderWidth: 1.5,
                    borderColor: BORDER,
                    gap: 8,
                  }}
                >
                  <View style={{ alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, backgroundColor: planet.tone }}>
                    <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(12), color: '#FFFFFF' }}>{planet.badge}</Text>
                  </View>
                  <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(18), color: INK }}>{planet.title}</Text>
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(13), color: GOLD_DEEP }}>{planet.tagline}</Text>
                  <View style={{ gap: 4 }}>
                    {planet.bullets.map((b, i) => (
                      <Text key={i} style={{ fontFamily: 'Lato_400Regular', fontSize: fs(13.5), color: MUTED, lineHeight: fs(20) }}>
                        • {b}
                      </Text>
                    ))}
                  </View>
                </View>
              ))}
            </View>
          </View>
        );

      case 'intermission':
        return (
          <View
            style={{
              backgroundColor: DARK_STAGE,
              borderRadius: 24,
              padding: tvMode ? 48 : 36,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 18,
              minHeight: 380,
              borderWidth: 2,
              borderColor: GOLD,
            }}
          >
            <Text style={{ fontSize: fs(54) }}>🥂✨</Text>
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(13), letterSpacing: 2.2, color: '#E8C984', textTransform: 'uppercase' }}>
              INTERMISSION
            </Text>
            <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(36), color: '#FFFDF7', textAlign: 'center', lineHeight: fs(46) }}>
              Refill Your Glasses &amp; Clear the Floor!
            </Text>
            <View style={{ gap: 8, maxWidth: 540 }}>
              <Text style={{ fontFamily: 'Lato_400Regular', fontSize: fs(17.5), color: '#E5DCC8', textAlign: 'center' }}>
                • Top off your prosecco or sparkling drink
              </Text>
              <Text style={{ fontFamily: 'Lato_400Regular', fontSize: fs(17.5), color: '#E5DCC8', textAlign: 'center' }}>
                • Grab a seat around the edges — leave the center clear
              </Text>
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(17.5), color: '#F6E2B3', textAlign: 'center' }}>
                • Wait for the lights to dim… ✨
              </Text>
            </View>
          </View>
        );

      case 'resin':
        return (
          <View style={{ gap: 16 }}>
            <View style={{ backgroundColor: DARK_STAGE, borderRadius: 22, padding: 26, gap: 6, borderWidth: 1.5, borderColor: GOLD }}>
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(12), letterSpacing: 2, color: '#E8C984', textTransform: 'uppercase' }}>
                BEFORE WE OPEN THE WAX-SEALED ENVELOPES
              </Text>
              <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(28), color: '#FFFDF7' }}>
                🐝 {BALL_RESIN_BEE_STORY.headline}
              </Text>
            </View>
            <View style={{ gap: 10 }}>
              {BALL_RESIN_BEE_STORY.bullets.map((bullet, idx) => (
                <View
                  key={idx}
                  style={{
                    padding: 18,
                    borderRadius: 16,
                    backgroundColor: idx % 2 === 0 ? PAPER : HONEY_WASH,
                    borderWidth: 1,
                    borderColor: BORDER,
                    flexDirection: 'row',
                    gap: 10,
                  }}
                >
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(16), color: GOLD_DEEP }}>•</Text>
                  <Text style={{ flex: 1, fontFamily: 'Lato_400Regular', fontSize: fs(15.5), color: INK, lineHeight: fs(24) }}>
                    {bullet}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        );

      case 'award': {
        const { award } = slide;
        const isOpen = !!revealed[award.id];
        return (
          <View style={{ gap: 16 }}>
            <View
              style={{
                backgroundColor: DARK_STAGE,
                borderRadius: 24,
                padding: tvMode ? 34 : 26,
                gap: 14,
                borderWidth: 2,
                borderColor: GOLD,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(12.5), letterSpacing: 2, color: '#E8C984', textTransform: 'uppercase' }}>
                  2026 OG HIVE AWARD · {award.orderLabel}
                </Text>
                {!!award.badge && (
                  <View style={{ paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, backgroundColor: 'rgba(189,147,72,0.28)', borderWidth: 1, borderColor: GOLD }}>
                    <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(12), color: '#F6E2B3' }}>{award.badge}</Text>
                  </View>
                )}
              </View>

              <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(26), color: '#FFFDF7', lineHeight: fs(35) }}>
                🏆 {award.awardTitle}
              </Text>

              <View style={{ padding: 18, borderRadius: 14, backgroundColor: 'rgba(255,253,247,0.08)', borderWidth: 1, borderColor: 'rgba(232,201,132,0.35)', gap: 8 }}>
                {award.teaserBullets.map((line, i) => (
                  <Text key={i} style={{ fontFamily: 'Lato_400Regular', fontSize: fs(15.5), color: '#F5ECDA', lineHeight: fs(23) }}>
                    • {line}
                  </Text>
                ))}
              </View>

              {!isOpen ? (
                <View style={{ alignItems: 'center', paddingTop: 10 }}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={revealCurrentAward}
                    style={{
                      minHeight: 54,
                      paddingHorizontal: 30,
                      borderRadius: 999,
                      backgroundColor: GOLD,
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(17), color: '#FFFFFF' }}>
                      Reveal Winner ✨
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View style={{ alignItems: 'center', paddingTop: 8, gap: 8 }}>
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(12), letterSpacing: 2, color: '#E8C984', textTransform: 'uppercase' }}>
                    AND THE 2026 AWARD GOES TO…
                  </Text>
                  <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(42), color: '#FBE5B0', textAlign: 'center' }}>
                    ✨ {award.memberName} ✨
                  </Text>
                  <View style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(189,147,72,0.26)', borderWidth: 1, borderColor: GOLD }}>
                    <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(13.5), color: '#FFFDF7', textAlign: 'center' }}>
                      {award.statLine}
                    </Text>
                  </View>
                </View>
              )}
            </View>

            {isOpen && (
              <View style={{ gap: 12 }}>
                <View style={{ backgroundColor: PAPER, borderRadius: 18, padding: 20, borderWidth: 1, borderColor: BORDER, gap: 10 }}>
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(12), letterSpacing: 1.4, color: GOLD_DEEP, textTransform: 'uppercase' }}>
                    WHY WE LOVE YOU IN 2026
                  </Text>
                  {award.highlights.map((item, idx) => (
                    <Text key={idx} style={{ fontFamily: 'Lato_400Regular', fontSize: fs(15), color: INK, lineHeight: fs(23) }}>
                      • {item}
                    </Text>
                  ))}
                </View>
                <View style={{ backgroundColor: HONEY_WASH, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: BORDER, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(14), color: GOLD_DEEP }}>
                    🐝 {award.keepsakeNote} · ({award.presenter})
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setRevealed((prev) => ({ ...prev, [award.id]: false }))}
                    style={{ minHeight: 36, paddingHorizontal: 12, justifyContent: 'center' }}
                  >
                    <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12.5, color: MUTED }}>Reset reveal</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        );
      }

      case 'tech':
        return (
          <View style={{ gap: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 16, backgroundColor: '#EDF1F5', borderRadius: 20, padding: 20, borderWidth: 1.5, borderColor: '#586C82' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Image source={TECH_SEAL} style={{ width: 70, height: 70 }} resizeMode="contain" />
                <Image source={TECH_TREASURER_SEAL} style={{ width: 58, height: 58 }} resizeMode="contain" />
              </View>
              <View style={{ flex: 1, minWidth: 220, gap: 4 }}>
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(12), letterSpacing: 1.6, color: '#3E4A5A', textTransform: 'uppercase' }}>
                  ACROSS THE GALAXY · INVITED REMOTELY TONIGHT!
                </Text>
                <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(26), color: '#223042' }}>
                  Tech HIVE 2026 Shout-Out 🤖
                </Text>
                <Text style={{ fontFamily: 'Lato_400Regular', fontSize: fs(14), color: '#3E4A5A' }}>
                  Relaunching {BALL_EVENT_META.techRelaunch} — remote-friendly, Space-Slate &amp; Gold Twin Crest branding &amp; built-in Honey Pot!
                </Text>
              </View>
            </View>
            <View style={{ gap: 10 }}>
              {BALL_TECH_SHOUTOUTS.map((item, idx) => (
                <View
                  key={item.name}
                  style={{
                    padding: 16,
                    borderRadius: 14,
                    backgroundColor: idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC',
                    borderWidth: 1,
                    borderColor: 'rgba(88,108,130,0.30)',
                    gap: 3,
                  }}
                >
                  <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(16.5), color: '#223042' }}>• {item.name}</Text>
                  <Text style={{ fontFamily: 'Lato_400Regular', fontSize: fs(14.5), color: '#3E4A5A', paddingLeft: 12 }}>{item.note}</Text>
                </View>
              ))}
            </View>
          </View>
        );

      case 'toast':
        return (
          <View
            style={{
              backgroundColor: DARK_STAGE,
              borderRadius: 24,
              padding: tvMode ? 48 : 34,
              alignItems: 'center',
              gap: 18,
              borderWidth: 2,
              borderColor: GOLD,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
              <Image source={LEGACY_SEAL} style={{ width: tvMode ? 96 : 76, height: tvMode ? 96 : 76 }} resizeMode="contain" />
              <Text style={{ fontSize: fs(42) }}>🥂</Text>
              <Image source={TECH_SEAL} style={{ width: tvMode ? 96 : 76, height: tvMode ? 96 : 76 }} resizeMode="contain" />
            </View>
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(13), letterSpacing: 2.2, color: '#E8C984', textTransform: 'uppercase' }}>
              CHEERS TO YEAR ONE
            </Text>
            <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: fs(36), color: '#FFFDF7', textAlign: 'center', lineHeight: fs(46) }}>
              Thank You, 2026 OG HIVE — Welcome, 2027 Legacy &amp; Tech HIVE!
            </Text>
            <View style={{ gap: 6, maxWidth: 600 }}>
              <Text style={{ fontFamily: 'Lato_400Regular', fontSize: fs(16.5), color: '#E5DCC8', textAlign: 'center' }}>
                • Raise your glass & gather in for our Bumblebee Ball sparkle photo (hold remote friends up on screen!)
              </Text>
              <Text style={{ fontFamily: 'Lato_400Regular', fontSize: fs(16.5), color: '#E5DCC8', textAlign: 'center' }}>
                • Save anything you want off the 2026 app before {BALL_EVENT_META.legacyCutoff}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 6 }}>
              <View style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(189,147,72,0.25)', borderWidth: 1, borderColor: GOLD }}>
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(13), color: '#F6E2B3' }}>Legacy HIVE 2027 Cutoff: {BALL_EVENT_META.legacyCutoff}</Text>
              </View>
              <View style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(255,253,247,0.1)', borderWidth: 1, borderColor: 'rgba(255,253,247,0.28)' }}>
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: fs(13), color: '#FFFDF7' }}>Issue #1 SYAS Substack: {BALL_EVENT_META.substackIssue1}</Text>
              </View>
            </View>
          </View>
        );
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: CREAM }} edges={['top']}>
      <AppHeader title="Bumblebee Ball" />

      {/* Top Presenter Toolbar */}
      <View
        style={{
          backgroundColor: PAPER,
          borderBottomWidth: 1,
          borderColor: BORDER,
          paddingHorizontal: smallToolbar ? 10 : 16,
          paddingVertical: smallToolbar ? 6 : 10,
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: smallToolbar ? 6 : 10,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%', flexWrap: 'wrap' }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            style={{ minHeight: smallToolbar ? 42 : 38, paddingHorizontal: compactPadding, justifyContent: 'center', borderRadius: 999, backgroundColor: HONEY_WASH }}
          >
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13, color: GOLD_DEEP }}>← Meetings</Text>
          </Pressable>
          {isWide && !tvMode && (
            <Pressable
              accessibilityRole="button"
              onPress={() => setOutlineOpen((v) => !v)}
              style={{ minHeight: smallToolbar ? 42 : 38, paddingHorizontal: compactPadding, justifyContent: 'center', borderRadius: 999, backgroundColor: outlineOpen ? DARK_STAGE : HONEY_WASH }}
            >
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12.5, color: outlineOpen ? '#FFFDF7' : GOLD_DEEP }}>
                ☰ {outlineOpen ? 'Hide Outline' : 'Show Outline'}
              </Text>
            </Pressable>
          )}
          <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13.5, color: INK }}>
            Slide {index + 1} of {SLIDES.length}{width >= 460 && ` · ${slide.group}`}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%', flexWrap: 'wrap' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={showVideo ? 'Hide Remote Video' : 'Remote Video'}
            onPress={() => setShowVideo((v) => !v)}
            style={{
              minHeight: smallToolbar ? 42 : 38,
              paddingHorizontal: compactPadding,
              justifyContent: 'center',
              borderRadius: 999,
              backgroundColor: showVideo ? GOLD : HONEY_WASH,
            }}
          >
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12.5, color: showVideo ? DARK_STAGE : GOLD_DEEP }}>
              {smallToolbar ? (showVideo ? 'Hide video' : 'Video') : (showVideo ? '📹 Hide Remote Video' : '📹 Remote Video')}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setTvMode((v) => !v)}
            style={{
              minHeight: smallToolbar ? 42 : 38,
              paddingHorizontal: compactPadding,
              justifyContent: 'center',
              borderRadius: 999,
              backgroundColor: tvMode ? DARK_STAGE : HONEY_WASH,
            }}
          >
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12.5, color: tvMode ? '#FFFDF7' : GOLD_DEEP }}>
              {smallToolbar ? (tvMode ? 'TV off' : 'TV size') : (tvMode ? '📺 TV Size: ON' : '📺 TV Size')}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Print Awards & Envelopes"
            onPress={handleOpenPrintableAwards}
            style={{
              minHeight: smallToolbar ? 42 : 38,
              paddingHorizontal: compactPadding,
              justifyContent: 'center',
              borderRadius: 999,
              backgroundColor: '#FFFFFF',
              borderWidth: 1,
              borderColor: BORDER,
            }}
          >
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12.5, color: GOLD_DEEP }}>{smallToolbar ? 'Print awards' : '🖨️ Print Awards & Envelopes'}</Text>
          </Pressable>
        </View>
      </View>

      {/* Main Split Body: Collapsible Outline Rail + Slide Stage + Optional Remote Video Pane */}
      <View style={{ flex: 1, flexDirection: isWide ? 'row' : 'column' }}>
        {isWide && !tvMode && outlineOpen && (
          <View style={{ width: 244, backgroundColor: '#EFEBD9', borderRightWidth: 1, borderColor: BORDER }}>
            <ScrollView contentContainerStyle={{ padding: 12, gap: 4 }}>
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 11, letterSpacing: 1.4, color: GOLD_DEEP, textTransform: 'uppercase', paddingHorizontal: 8, paddingVertical: 6 }}>
                Run of Show Outline
              </Text>
              {SLIDES.map((item, idx) => {
                const active = idx === index;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => jumpTo(item.id)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 8,
                      borderRadius: 10,
                      backgroundColor: active ? GOLD : 'transparent',
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: active ? 'Lato_700Bold' : 'Lato_400Regular',
                        fontSize: 12.5,
                        color: active ? DARK_STAGE : INK,
                      }}
                    >
                      {idx + 1} · {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Active Slide Stage */}
        <View style={{ flex: 1 }}>
          <ScrollView ref={stage} contentContainerStyle={{
            padding: width < 560 ? 14 : tvMode ? 28 : 22, maxWidth: 1040, width: '100%',
            alignSelf: 'center', gap: 18, paddingBottom: 40, flexGrow: 1,
          }}>
            {renderSlideBody()}

            {/* Slide Prev / Next Bar */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingTop: 6 }}>
              <Pressable
                accessibilityRole="button"
                disabled={index === 0}
                onPress={goPrev}
                style={{
                  minHeight: 46,
                  paddingHorizontal: width < 440 ? 12 : 20,
                  justifyContent: 'center',
                  borderRadius: 999,
                  backgroundColor: index === 0 ? '#E8E3D2' : PAPER,
                  borderWidth: 1,
                  borderColor: BORDER,
                  opacity: index === 0 ? 0.55 : 1,
                }}
              >
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 14.5, color: INK }}>← Previous</Text>
              </Pressable>

              {width >= 640 && <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 13, color: MUTED }}>
                {Platform.OS === 'web' ? 'Use ← and → to change slides' : `${index + 1} / ${SLIDES.length}`}
              </Text>}

              <Pressable
                accessibilityRole="button"
                disabled={index === SLIDES.length - 1}
                onPress={goNext}
                style={{
                  minHeight: 46,
                  paddingHorizontal: width < 440 ? 12 : 22,
                  justifyContent: 'center',
                  borderRadius: 999,
                  backgroundColor: index === SLIDES.length - 1 ? '#E8E3D2' : GOLD,
                  opacity: index === SLIDES.length - 1 ? 0.55 : 1,
                }}
              >
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 14.5, color: index === SLIDES.length - 1 ? MUTED : DARK_STAGE }}>
                  Next Slide →
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>

        {/* Optional In-App Remote Video Pane (open to Legacy & Tech HIVE remote guests!) */}
        {showVideo && (
          <View
            style={{
              width: isWide ? 360 : '100%',
              minHeight: isWide ? undefined : 300,
              backgroundColor: PAPER,
              borderLeftWidth: isWide ? 1 : 0,
              borderTopWidth: isWide ? 0 : 1,
              borderColor: BORDER,
              padding: 14,
              gap: 10,
            }}
          >
            <View style={{ gap: 3 }}>
              <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 15, color: GOLD_DEEP }}>
                📹 Remote Guests (Legacy &amp; Tech HIVE)
              </Text>
              <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 12.5, color: MUTED }}>
                Open to Nic and any remote Tech HIVE members joining the Ball!
              </Text>
            </View>
            {communityId ? (
              <View style={{ flex: 1, minHeight: 240 }}>
                <DeckVideo
                  communityId={communityId}
                  accent={GOLD}
                  accentDeep={GOLD_DEEP}
                  cardColor={PAPER}
                  softBorder={BORDER}
                  fontSize={14}
                  compact={!isWide}
                />
              </View>
            ) : (
              <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 13.5, color: MUTED }}>
                Sign in to launch the live in-app video room so remote guests join right next to the slides.
              </Text>
            )}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}
