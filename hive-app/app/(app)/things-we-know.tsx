import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { useAuth } from '../../lib/hooks/useAuth';
import { hiveAccent } from '../../lib/hiveBrand';
import { supabase } from '../../lib/supabase';
import { parseCreed } from '../../lib/creed';
import { claimBoardWrite, clearBoardWrite } from '../../lib/vintageBoardWriteStorage';
import { SafeAreaView } from '../../components/ui/SafeArea';
import { AppHeader } from '../../components/navigation';

type Reference = { id: string; title: string; url: string };
type Payload = { action: 'add'; title: string; url: string } | { action: 'archive'; id: string };
type Pending = { id: string; payload: Payload };

function referenceCategory(url: string): 'drive' | 'reference' {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host === 'drive.google.com' || host === 'docs.google.com') return 'drive';
  } catch {}
  return 'reference';
}

/**
 * Things We Know — Build Standard clean layout:
 * - Zero duplicate "Things We Know" titles or explanatory paragraphs.
 * - No HIVE Approved duplication (lives on Boards).
 * - Admin-only Drive folders & Add Reference are scoped strictly to Admins.
 */
export default function ThingsWeKnow() {
  const { community, communityId, session } = useAuth();
  const accent = hiveAccent(community);
  const userId = session?.user.id;
  const scope = `${userId ?? ''}:${communityId ?? ''}`;
  const key = `hive-references:2027:${scope}`;

  const [rows, setRows] = useState<Reference[]>([]);
  const [admin, setAdmin] = useState(false);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const [creedOpen, setCreedOpen] = useState(false);
  const [creedText, setCreedText] = useState<string | null>(null);
  const [creedBusy, setCreedBusy] = useState(false);
  const [creedError, setCreedError] = useState('');

  const currentDraft = useRef({ title, url });
  currentDraft.current = { title, url };

  useEffect(() => {
    let active = true;
    setRows([]);
    setPending(null);
    setReady(false);
    setError('');
    setCreedOpen(false);
    if (!communityId || !userId) {
      setError('Choose a HIVE to see its guides.');
      return () => { active = false; };
    }
    void (async () => {
      try {
        const [access, refs, stored] = await Promise.all([
          (supabase as any).rpc('hive_vintage_is_admin', { p_community: communityId, p_vintage: 2027 }),
          (supabase as any)
            .from('hive_vintage_references')
            .select('id,title,url')
            .eq('community_id', communityId)
            .eq('vintage', 2027)
            .is('archived_at', null)
            .order('created_at', { ascending: false }),
          AsyncStorage.getItem(key),
        ]);
        if (access.error || typeof access.data !== 'boolean' || refs.error || !Array.isArray(refs.data)) {
          throw Error('unavailable');
        }
        const earlier = stored ? (JSON.parse(stored) as Pending) : null;
        if (earlier && (!earlier.id || !earlier.payload || !['add', 'archive'].includes(earlier.payload.action))) {
          throw Error('invalid pending');
        }
        if (active) {
          setAdmin(access.data);
          setRows(refs.data);
          setPending(earlier);
          setReady(true);
        }
      } catch {
        if (active) setError('Could not load guides.');
      }
    })();
    return () => { active = false; };
  }, [communityId, userId, key, attempt]);

  async function toggleCreed() {
    if (creedOpen) { setCreedOpen(false); return; }
    setCreedOpen(true);
    if (creedText !== null || creedBusy) return;
    setCreedBusy(true);
    setCreedError('');
    try {
      const result = await (supabase as any).rpc('hive_creed');
      if (result.error || typeof result.data !== 'string' || !result.data.trim()) throw Error('unavailable');
      setCreedText(result.data);
    } catch {
      setCreedError('Could not load the HIVE Ethos right now.');
    } finally {
      setCreedBusy(false);
    }
  }

  async function save(payload: Payload, retryItem?: Pending) {
    if (!ready || busy || !admin || !communityId) return;
    if (!retryItem && pending) { setError('Retry the earlier change first.'); return; }
    const operation = retryItem ?? { id: Crypto.randomUUID(), payload };
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const claim = await claimBoardWrite(key, operation);
      setPending(claim.previous as Pending);
      if (!claim.claimed) { setError('Retry the earlier change first.'); return; }
      const result = await (supabase as any).rpc('hive_save_annual_reference', {
        p_community: communityId,
        p_vintage: 2027,
        p_operation: operation.id,
        p_payload: operation.payload,
      });
      const expected = operation.payload.action === 'add' ? operation.id : operation.payload.id;
      if (result.error || result.data !== expected) throw Error('unconfirmed');
      if (!(await clearBoardWrite(key, operation))) throw Error('pending changed');
      setPending(null);
      if (
        operation.payload.action === 'add'
        && currentDraft.current.title.trim() === operation.payload.title
        && currentDraft.current.url.trim() === operation.payload.url
      ) {
        setTitle('');
        setUrl('');
        setAddOpen(false);
      }
      setConfirm(null);
      setNotice(operation.payload.action === 'add' ? 'Guide added.' : 'Guide removed.');
      setAttempt((n) => n + 1);
    } catch {
      setError('Could not confirm the change. Retry the earlier change.');
    } finally {
      setBusy(false);
    }
  }

  function add() {
    const name = title.trim();
    const value = url.trim();
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== 'https:' || !parsed.hostname) throw Error();
    } catch {
      setError('Enter a complete https link.');
      return;
    }
    if (!name || name.length > 200 || value.length > 2000) {
      setError('Add a title and a link of up to 2,000 characters.');
      return;
    }
    void save({ action: 'add', title: name, url: value });
  }

  const driveRows = rows.filter((r) => referenceCategory(r.url) === 'drive');
  const guideRows = rows.filter((r) => referenceCategory(r.url) !== 'drive');

  const renderRefCard = (row: Reference) => (
    <View
      key={row.id}
      style={{
        padding: 14,
        backgroundColor: '#fffdf8',
        borderWidth: 1,
        borderColor: 'rgba(189,147,72,0.32)',
        borderRadius: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
      }}
    >
      <Pressable
        accessibilityRole="link"
        onPress={() => void Linking.openURL(row.url).catch(() => setError('Could not open this link.'))}
        style={{ flex: 1, minHeight: 40, justifyContent: 'center' }}
      >
        <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 15, color: '#24201a' }}>{row.title}</Text>
        <Text style={{ fontSize: 12, color: '#7a6b52', marginTop: 2 }}>Opens in a new tab ↗</Text>
      </Pressable>
      {admin && (
        <Pressable
          accessibilityRole="button"
          disabled={busy || !!pending}
          onPress={() => { if (confirm === row.id) void save({ action: 'archive', id: row.id }); else setConfirm(row.id); }}
          style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, backgroundColor: '#f6efe0' }}
        >
          <Text style={{ fontSize: 12, fontWeight: '700', color: confirm === row.id ? '#a22828' : '#6c5a3b' }}>
            {confirm === row.id ? 'Confirm remove' : 'Remove'}
          </Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fdfbf2' }} edges={['top']}>
      <AppHeader title="Things We Know" />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16, maxWidth: 820, width: '100%', alignSelf: 'center', paddingBottom: 48 }}>
        {/* The HIVE Ethos */}
        <View style={{ padding: 18, backgroundColor: '#fffdf8', borderWidth: 1, borderColor: 'rgba(189,147,72,0.34)', borderRadius: 16, gap: 10 }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => void toggleCreed()}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ fontSize: 22 }}>📜</Text>
              <Text accessibilityRole="header" style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 17, color: '#24201a' }}>
                The HIVE Ethos
              </Text>
            </View>
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13, color: accent }}>
              {creedOpen ? 'Hide ▴' : 'Read ▾'}
            </Text>
          </Pressable>
          {creedOpen && (
            <View style={{ padding: 14, backgroundColor: '#f8f3e8', borderRadius: 12, gap: 8 }}>
              {creedBusy ? (
                <ActivityIndicator accessibilityLabel="Loading HIVE Ethos" />
              ) : creedError ? (
                <Text accessibilityRole="alert">{creedError}</Text>
              ) : creedText ? (
                parseCreed(creedText).map((line, index) => (
                  <Text key={index} style={{ color: '#24201a', lineHeight: 21, fontWeight: line.kind === 'promise' ? '700' : '400' }}>
                    {line.kind === 'promise' ? `• ${line.title}${line.detail ? `\n  ${line.detail}` : ''}` : line.text}
                  </Text>
                ))
              ) : null}
            </View>
          )}
        </View>

        {!ready && !error ? <ActivityIndicator accessibilityLabel="Loading guides" /> : null}
        {!!error && (
          <View style={{ gap: 8 }}>
            <Text accessibilityRole="alert" style={{ color: '#a22828', fontWeight: '600' }}>{error}</Text>
            {!ready && communityId && (
              <Pressable accessibilityRole="button" onPress={() => setAttempt((n) => n + 1)} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={{ color: accent, fontWeight: '700' }}>Try again</Text>
              </Pressable>
            )}
          </View>
        )}

        {/* Member Guides */}
        {ready && (
          <View style={{ gap: 10 }}>
            <Text accessibilityRole="header" style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 16, color: '#24201a' }}>
              Member guides
            </Text>
            {guideRows.length === 0 ? (
              <Text style={{ color: '#7a6b52', fontSize: 13.5 }}>No member guides posted yet.</Text>
            ) : (
              guideRows.map(renderRefCard)
            )}
          </View>
        )}

        {/* Admin-Only Drive Folders & Add Link */}
        {ready && admin && (
          <View style={{ gap: 10, paddingTop: 8, borderTopWidth: 1, borderColor: '#e8dec9' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text accessibilityRole="header" style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 16, color: '#24201a' }}>
                🔒 Admin Drive &amp; links
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setAddOpen((v) => !v)}
                style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: addOpen ? '#eee6d4' : accent }}
              >
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12.5, color: addOpen ? '#30291d' : '#ffffff' }}>
                  {addOpen ? 'Cancel' : '+ Add link'}
                </Text>
              </Pressable>
            </View>

            {driveRows.length === 0 ? (
              <Text style={{ color: '#7a6b52', fontSize: 13.5 }}>No Drive folders linked yet.</Text>
            ) : (
              driveRows.map(renderRefCard)
            )}

            {!!pending && (
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => void save(pending.payload, pending)} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={{ color: accent, fontWeight: '700' }}>Retry earlier change</Text>
              </Pressable>
            )}

            {addOpen && (
              <View style={{ gap: 10, padding: 16, backgroundColor: '#fffdf8', borderWidth: 1, borderColor: '#dfd1b5', borderRadius: 14 }}>
                <TextInput
                  accessibilityLabel="Reference title"
                  value={title}
                  onChangeText={setTitle}
                  maxLength={200}
                  placeholder="Guide or folder title"
                  placeholderTextColor="#9c8d74"
                  style={{ borderWidth: 1, borderColor: '#d7c8ab', borderRadius: 10, padding: 12, minHeight: 44, backgroundColor: '#ffffff' }}
                />
                <TextInput
                  accessibilityLabel="Reference link"
                  value={url}
                  onChangeText={setUrl}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="https://…"
                  placeholderTextColor="#9c8d74"
                  style={{ borderWidth: 1, borderColor: '#d7c8ab', borderRadius: 10, padding: 12, minHeight: 44, backgroundColor: '#ffffff' }}
                />
                <Pressable
                  accessibilityRole="button"
                  disabled={busy || !!pending}
                  onPress={add}
                  style={{ minHeight: 44, paddingHorizontal: 18, justifyContent: 'center', alignSelf: 'flex-start', borderRadius: 999, backgroundColor: accent }}
                >
                  <Text style={{ color: '#ffffff', fontWeight: '700' }}>Save link</Text>
                </Pressable>
              </View>
            )}
            {!!notice && <Text accessibilityLiveRegion="polite" style={{ color: '#1f5e24', fontWeight: '700' }}>{notice}</Text>}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
