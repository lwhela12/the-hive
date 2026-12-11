import { VintageHelpCurrentFocus } from './VintageHelpCurrentFocus';
import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import {
  createVintagePost,
  createVintageReply,
  getVintagePostAuthor,
  getVintageReplyAuthor,
  editVintagePost,
  editVintageReply,
  requirePost,
  listVintagePosts,
  listVintageReplies,
  listVintageFiles,
  type VintageFile,
  type VintageArea,
  type VintageAudience,
  type VintageBoardContext,
  type VintageBoardKey,
  type VintagePost,
  type VintageReply,
} from '../../lib/vintageBoards';
import { useAuth } from '../../lib/hooks/useAuth';
import { hiveAccent } from '../../lib/hiveBrand';
import { hiveHelpThemeFor } from '../../lib/hiveHelp2027';
import { EditButton } from '../ui/EditButton';
import { Avatar } from '../ui/Avatar';
import { VintageFiles, VintageReplyFiles } from './VintageFiles';
import { orderVintageReplies } from '../../lib/vintageReplyOrder';
import { claimBoardWrite, clearBoardWrite } from '../../lib/vintageBoardWriteStorage';
import { VintageLoveWeek } from './VintageLoveWeek';

type PendingWrite = {
  id: string;
  kind: 'post' | 'reply';
  postId: string | null;
  parentId: string | null;
  title: string;
  content: string;
  audience: VintageAudience;
};

const BOARD_META: Record<VintageBoardKey, { name: string; emoji: string; blurb: string; tag: string }> = {
  help: {
    name: 'HIVE Help',
    emoji: '🤝',
    blurb: 'Our 12-month giving plan — monthly themes, sign-ups, discussion, and photos.',
    tag: 'Both HIVEs',
  },
  approved: {
    name: 'HIVE Approved',
    emoji: '🏆',
    blurb: 'Trusted local gems, service providers, and community-vetted picks.',
    tag: 'Both HIVEs',
  },
  discussion: {
    name: 'Discussion',
    emoji: '💬',
    blurb: 'Share wins, member updates, and general recommendations here.',
    tag: 'Legacy & Tech',
  },
};

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const names: Record<VintageBoardKey, string> = { help: 'HIVE Help', approved: 'HIVE Approved', discussion: 'Discussion' };
const audiences: Record<VintageAudience, string> = { legacy: 'Legacy HIVE', tech: 'Tech HIVE', both: 'Both HIVEs' };

function BoardAuthor({ author }: { author: { display_name: string; show_bee: boolean; avatar_url: string | null } }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {author.show_bee ? (
        <View
          accessibilityLabel="HIVE member avatar"
          style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#F3E6C4', alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ fontSize: 19 }}>🐝</Text>
        </View>
      ) : (
        <Avatar name={author.display_name} url={author.avatar_url} size={34} />
      )}
      <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13.5, color: '#2b2419' }}>{author.display_name}</Text>
    </View>
  );
}

function ReplyAuthor({ context, replyId }: { context: VintageBoardContext; replyId: string }) {
  const [author, setAuthor] = useState<{ display_name: string; show_bee: boolean; avatar_url: string | null } | null>(null);
  useEffect(() => {
    let active = true;
    setAuthor(null);
    getVintageReplyAuthor(context, replyId)
      .then((value) => { if (active) setAuthor(value); })
      .catch(() => { if (active) setAuthor(null); });
    return () => { active = false; };
  }, [context.area, context.vintage, context.key, replyId]);
  return author ? <BoardAuthor author={author} /> : null;
}

/** Mounted only by the 2027 navigation once the selected vintage and area are authoritative. */
export function SharedBoards({
  vintage,
  area,
  initialBoard,
  initialPostId,
  initialReplyId,
}: {
  vintage: number;
  area: VintageArea;
  initialBoard?: VintageBoardKey;
  initialPostId?: string;
  initialReplyId?: string;
}) {
  const { session, communityId, community } = useAuth();
  const accent = hiveAccent(community);
  const scroll = useRef<ScrollView>(null);
  const scrolledReply = useRef(false);
  const [linkedReply, setLinkedReply] = useState(initialPostId && initialReplyId ? initialReplyId : null);
  const [repliesLoaded, setRepliesLoaded] = useState(false);
  const [editing, setEditing] = useState<'post' | string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [key, setKey] = useState<VintageBoardKey | null>(initialBoard ?? null);
  const [pendingPostId, setPendingPostId] = useState<string | null>(initialBoard && initialPostId ? initialPostId : null);
  const [posts, setPosts] = useState<VintagePost[]>([]);
  const [author, setAuthor] = useState<{ display_name: string; show_bee: boolean; avatar_url: string | null } | null>(null);
  const [post, setPost] = useState<VintagePost | null>(null);
  const [replies, setReplies] = useState<VintageReply[]>([]);
  const [replyFiles, setReplyFiles] = useState<VintageFile[]>([]);
  const [replyFilesError, setReplyFilesError] = useState(false);
  const [compose, setCompose] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [audience, setAudience] = useState<VintageAudience>('both');
  const draftSnapshot = useRef({ compose, title, content, audience, replyTo, postId: post?.id ?? null });
  draftSnapshot.current = { compose, title, content, audience, replyTo, postId: post?.id ?? null };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [fileBusy, setFileBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingWrite, setPendingWrite] = useState<PendingWrite | null>(null);
  const [writeStorageReady, setWriteStorageReady] = useState(false);
  const writeKey = `hive-board-write:${session?.user.id ?? 'none'}:${vintage}:${area}:${key ?? 'none'}`;

  useEffect(() => {
    let active = true;
    setPendingWrite(null);
    setWriteStorageReady(false);
    if (!key || !session?.user.id) return () => { active = false; };
    void AsyncStorage.getItem(writeKey)
      .then((raw) => {
        if (!active) return;
        if (raw) {
          const pending = JSON.parse(raw) as PendingWrite;
          if (!pending.id || !['post', 'reply'].includes(pending.kind) || typeof pending.content !== 'string') {
            throw Error('Invalid pending operation');
          }
          setPendingWrite(pending);
        }
        setWriteStorageReady(true);
      })
      .catch(() => {
        if (active) setError('Could not check for an earlier post. Please reopen the board when connected.');
      });
    return () => { active = false; };
  }, [writeKey, key, session?.user.id]);

  const context = useCallback((board: VintageBoardKey): VintageBoardContext => ({ vintage, area, key: board }), [vintage, area]);

  useEffect(() => {
    if (!key || post || compose) return;
    let active = true;
    setBusy(true);
    setError('');
    setLoadFailed(false);
    if (pendingPostId) {
      requirePost(context(key), pendingPostId)
        .then((match) => { if (active) { setPost(match); setPendingPostId(null); } })
        .catch(() => { if (active) { setError('Could not open this post.'); setLoadFailed(true); } })
        .finally(() => { if (active) setBusy(false); });
    } else {
      listVintagePosts(context(key))
        .then((rows) => { if (active) setPosts(rows); })
        .catch(() => { if (active) { setError('Could not load posts.'); setLoadFailed(true); } })
        .finally(() => { if (active) setBusy(false); });
    }
    return () => { active = false; setBusy(false); };
  }, [key, post, compose, context, retry, pendingPostId]);

  useEffect(() => {
    if (!key || !post) return;
    let active = true;
    setBusy(true);
    setError('');
    setLoadFailed(false);
    setRepliesLoaded(false);
    listVintageReplies(context(key), post.id)
      .then((rows) => { if (active) { setReplies(rows); setRepliesLoaded(true); } })
      .catch(() => { if (active) { setError('Could not load replies.'); setLoadFailed(true); } })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; setBusy(false); };
  }, [key, post, context, retry]);

  useEffect(() => {
    setReplyFiles([]);
    setReplyFilesError(false);
    if (!key || !post) return;
    let active = true;
    listVintageFiles(context(key), post.id)
      .then((rows) => { if (active) setReplyFiles(rows.filter((row) => row.reply_id !== null)); })
      .catch(() => { if (active) setReplyFilesError(true); });
    return () => { active = false; };
  }, [key, post?.id, context, retry]);

  useEffect(() => {
    setAuthor(null);
    if (!key || !post) return;
    let active = true;
    getVintagePostAuthor(context(key), post.id)
      .then((value) => { if (active) setAuthor(value); })
      .catch(() => { if (active) setAuthor(null); });
    return () => { active = false; };
  }, [key, post?.id, context]);

  async function submit(retryWrite?: PendingWrite) {
    if (!key || busy || !writeStorageReady) return;
    if (!retryWrite && pendingWrite) { setError('Retry the earlier post or reply first.'); return; }
    if (!retryWrite && post && !content.trim()) { setError('Write a reply first.'); return; }
    if (!retryWrite && !post && (!title.trim() || title.trim().length > 200)) {
      setError('Enter a title of up to 200 characters.');
      return;
    }
    const operation: PendingWrite = retryWrite ?? {
      id: Crypto.randomUUID(),
      kind: post ? 'reply' : 'post',
      postId: post?.id ?? null,
      parentId: replyTo,
      title: title.trim(),
      content: content.trim(),
      audience,
    };
    setBusy(true);
    setSaving(true);
    setError('');
    setLoadFailed(false);
    setNotice('');
    try {
      const claim = await claimBoardWrite(writeKey, operation);
      setPendingWrite(claim.previous);
      if (!claim.claimed) { setError('Retry the earlier post or reply first.'); return; }
      if (operation.kind === 'reply') {
        if (!operation.postId) throw Error('Reply not confirmed.');
        const reply = await createVintageReply(context(key), operation.postId, operation.content, operation.parentId, operation.id);
        if (!(await clearBoardWrite(writeKey, operation))) throw Error('Pending write changed');
        setPendingWrite(null);
        if (post?.id === operation.postId) setReplies((old) => (old.some((item) => item.id === reply.id) ? old : [...old, reply]));
        if (
          draftSnapshot.current.postId === operation.postId
          && draftSnapshot.current.replyTo === operation.parentId
          && draftSnapshot.current.content.trim() === operation.content
        ) {
          setReplyTo(null);
          setContent('');
        }
        setNotice('Reply posted.');
      } else {
        await createVintagePost(context(key), { title: operation.title, content: operation.content, audience: operation.audience }, operation.id);
        if (!(await clearBoardWrite(writeKey, operation))) throw Error('Pending write changed');
        setPendingWrite(null);
        if (
          draftSnapshot.current.compose
          && draftSnapshot.current.title.trim() === operation.title
          && draftSnapshot.current.content.trim() === operation.content
          && draftSnapshot.current.audience === operation.audience
        ) {
          setTitle('');
          setContent('');
          setCompose(false);
        }
        setRetry((value) => value + 1);
        setNotice('Post shared.');
      }
    } catch {
      setError('Could not confirm the post or reply. Retry the earlier item to avoid duplicates.');
    } finally {
      setBusy(false);
      setSaving(false);
    }
  }

  async function saveEdit() {
    if (!key || !post || !editing || busy) return;
    setBusy(true);
    setSaving(true);
    setError('');
    setNotice('');
    try {
      if (editing === 'post') setPost(await editVintagePost(context(key), post, editTitle, editContent));
      else {
        const original = replies.find((reply) => reply.id === editing);
        if (!original) throw new Error('This reply is no longer available.');
        const updated = await editVintageReply(context(key), post.id, original, editContent);
        setReplies((old) => old.map((reply) => (reply.id === updated.id ? updated : reply)));
      }
      setEditing(null);
      setNotice('Changes saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Please try again.');
    } finally {
      setBusy(false);
      setSaving(false);
    }
  }

  function back() {
    if (saving || fileBusy) return;
    if (editing) { setEditing(null); setError(''); return; }
    setPendingPostId(null);
    setError('');
    setLoadFailed(false);
    setNotice('');
    if (post) { setPost(null); setLinkedReply(null); setContent(''); setReplyTo(null); }
    else if (compose) { setCompose(false); }
    else { setSearchQuery(''); setKey(null); }
  }

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredPosts = normalizedSearch
    ? posts.filter((item) =>
        item.title.toLowerCase().includes(normalizedSearch)
        || item.content.toLowerCase().includes(normalizedSearch)
        || audiences[item.audience].toLowerCase().includes(normalizedSearch),
      )
    : posts;

  const sortedPosts = key === 'help'
    ? [...filteredPosts].sort((a, b) => (a.help_month ?? 99) - (b.help_month ?? 99))
    : filteredPosts;

  const helpTheme = key === 'help' && post?.help_month ? hiveHelpThemeFor(vintage, post.help_month) : null;
  const participantCount = post ? new Set([post.author_id, ...replies.map((r) => r.author_id)]).size : 0;

  const primaryBtn = {
    minHeight: 42,
    justifyContent: 'center' as const,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: accent,
  };
  const inputStyle = {
    borderWidth: 1,
    borderColor: '#dfd1b5',
    borderRadius: 12,
    padding: 12,
    minHeight: 44,
    backgroundColor: '#ffffff',
    color: '#24201a',
  };

  return (
    <ScrollView
      ref={scroll}
      contentContainerStyle={{ padding: 20, gap: 16, maxWidth: 960, width: '100%', alignSelf: 'center', paddingBottom: 48 }}
    >
      {key && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <Pressable
            accessibilityRole="button"
            onPress={back}
            style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#f3ebda' }}
          >
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13.5, color: '#4c3e27' }}>← Back</Text>
          </Pressable>
          {!post && !compose && (
            <Pressable accessibilityRole="button" onPress={() => { setAudience('both'); setCompose(true); }} style={primaryBtn}>
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13.5, color: '#ffffff' }}>+ New post</Text>
            </Pressable>
          )}
        </View>
      )}

      {key && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text style={{ fontSize: 26 }}>{BOARD_META[key].emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 22, color: '#24201a' }}>
              {post ? post.title : compose ? `New post · ${names[key]}` : names[key]}
            </Text>
          </View>
        </View>
      )}

      {key && pendingWrite && (
        <View style={{ padding: 12, borderRadius: 12, backgroundColor: '#fff3d3', gap: 6 }}>
          <Text>An earlier {pendingWrite.kind} needs confirmation.</Text>
          <Pressable accessibilityRole="button" disabled={busy || !writeStorageReady} onPress={() => void submit(pendingWrite)} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ fontWeight: '700', color: accent }}>Retry earlier {pendingWrite.kind}</Text>
          </Pressable>
        </View>
      )}
      {!!error && <Text accessibilityRole="alert" style={{ color: '#A22828', fontWeight: '600' }}>{error}</Text>}
      {loadFailed && (
        <Pressable accessibilityRole="button" onPress={() => setRetry((n) => n + 1)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: accent, fontWeight: '700' }}>Try again</Text>
        </Pressable>
      )}
      {!!notice && <Text accessibilityLiveRegion="polite" style={{ color: '#1f5e24', fontWeight: '700' }}>{notice}</Text>}

      {/* Board Landing — Warm 2026-style Tile Grid (3 boards only) */}
      {!key && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
          {(Object.keys(BOARD_META) as VintageBoardKey[]).map((k) => {
            const meta = BOARD_META[k];
            return (
              <Pressable
                key={k}
                accessibilityRole="button"
                onPress={() => { setPosts([]); setSearchQuery(''); setKey(k); }}
                style={{
                  flex: 1,
                  minWidth: 250,
                  padding: 20,
                  borderRadius: 18,
                  backgroundColor: '#fffdf8',
                  borderWidth: 1,
                  borderColor: 'rgba(189,147,72,0.34)',
                  gap: 10,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 30 }}>{meta.emoji}</Text>
                  <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: '#f6efe0', borderWidth: 1, borderColor: '#e5d8bd' }}>
                    <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 11, color: '#6c5a3b' }}>
                      {meta.tag} · {vintage}
                    </Text>
                  </View>
                </View>
                <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 18, color: '#24201a' }}>
                  {meta.name}
                </Text>
                <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 13.5, lineHeight: 19, color: '#6c5a3b' }}>
                  {meta.blurb}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Board Post List */}
      {key && !post && !compose && (
        <>
          <TextInput
            accessibilityLabel={`Search ${names[key]}`}
            placeholder={`Search ${names[key]}…`}
            placeholderTextColor="#9c8d74"
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={{
              minHeight: 44,
              paddingHorizontal: 16,
              borderRadius: 999,
              backgroundColor: '#ffffff',
              borderWidth: 1,
              borderColor: '#e2d5bc',
              fontSize: 14.5,
              color: '#24201a',
            }}
          />
          {!busy && sortedPosts.length === 0 && !error && (
            <Text style={{ color: '#7a6b52', textAlign: 'center', paddingVertical: 20 }}>
              {normalizedSearch ? 'No matching posts in this board.' : 'No posts yet. Start a conversation.'}
            </Text>
          )}
          <View style={key === 'help' ? { flexDirection: 'row', flexWrap: 'wrap', gap: 12 } : { gap: 10 }}>
            {sortedPosts.map((item) => {
              const monthTheme = key === 'help' && item.help_month ? hiveHelpThemeFor(vintage, item.help_month) : null;
              const monthTag = item.help_month ? MONTH_SHORT[item.help_month - 1] : null;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  onPress={() => { setReplies([]); setPost(item); }}
                  style={{
                    ...(key === 'help' ? { flex: 1, minWidth: 250 } : {}),
                    padding: 16,
                    backgroundColor: '#fffdf8',
                    borderWidth: 1,
                    borderColor: 'rgba(189,147,72,0.3)',
                    borderRadius: 14,
                    gap: 6,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    {monthTag ? (
                      <View style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: accent }}>
                        <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 11, color: '#ffffff' }}>{monthTag} {vintage}</Text>
                      </View>
                    ) : (
                      <View style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: '#f4ecdb' }}>
                        <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 11, color: '#6c5a3b' }}>
                          {audiences[item.audience]} · {vintage}
                        </Text>
                      </View>
                    )}
                    {monthTheme?.status === 'proposed' && (
                      <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: '#fdf3dc' }}>
                        <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 10.5, color: '#8e6f35' }}>Proposed</Text>
                      </View>
                    )}
                  </View>
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 15.5, color: '#24201a' }}>
                    {item.title}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}

      {/* Thread Detail */}
      {post && (
        <View style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            {author && <BoardAuthor author={author} />}
            <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: '#f4ecdb' }}>
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 11.5, color: '#6c5a3b' }}>
                {audiences[post.audience]} · {vintage}
              </Text>
            </View>
          </View>

          {helpTheme && (
            <View style={{ padding: 14, backgroundColor: '#fffdf8', borderWidth: 1, borderColor: '#dfd1b5', borderRadius: 14, gap: 6 }}>
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 14.5, color: '#24201a' }}>
                Monthly plan · {helpTheme.focus}{helpTheme.status === 'proposed' ? ' (Proposed)' : ''}
              </Text>
              <Text style={{ fontSize: 13, color: '#6c5a3b' }}>
                {participantCount} {participantCount === 1 ? 'voice' : 'voices'} in this thread
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => { setReplyTo(null); setContent((old) => (old.trim() ? old : 'Count me in to help this month!')); }}
                style={{ alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: '#f4ecdb' }}
              >
                <Text style={{ color: '#6c521a', fontWeight: '700', fontSize: 13 }}>+ Add my participation note</Text>
              </Pressable>
            </View>
          )}

          {key === 'help' && post.help_month && vintage === 2027 && communityId && session?.user.id && (
            <VintageHelpCurrentFocus key={`focus:${communityId}:${session.user.id}:${post.help_month}`} communityId={communityId} userId={session.user.id} month={post.help_month} />
          )}
          {key === 'help' && post.help_month === 2 && vintage === 2027 && area === 'legacy' && communityId && session?.user.id && (
            <VintageLoveWeek key={`${communityId}:${session.user.id}`} communityId={communityId} userId={session.user.id} />
          )}

          <View style={{ padding: 16, borderRadius: 14, backgroundColor: '#fffdf8', borderWidth: 1, borderColor: '#e5d8bd', gap: 10 }}>
            <Text selectable style={{ fontSize: 15, lineHeight: 22, color: '#24201a' }}>{post.content}</Text>
            {key && <VintageFiles context={context(key)} postId={post.id} onBusyChange={setFileBusy} />}
            {session?.user.id === post.author_id && !editing && (
              <EditButton accessibilityLabel="Edit post" onPress={() => { setEditing('post'); setEditTitle(post.title); setEditContent(post.content); }} />
            )}
          </View>

          {replyFilesError && (
            <View>
              <Text accessibilityRole="alert">Could not load reply files.</Text>
              <Pressable accessibilityRole="button" onPress={() => setRetry((n) => n + 1)} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={{ color: accent, fontWeight: '700' }}>Try again</Text>
              </Pressable>
            </View>
          )}

          {linkedReply && repliesLoaded && !replies.some((reply) => reply.id === linkedReply) && (
            <Text accessibilityRole="alert">The linked reply is not available in this discussion.</Text>
          )}

          {orderVintageReplies(replies).map(({ reply, depth }) => (
            <View
              key={reply.id}
              onLayout={(event) => {
                if (reply.id === linkedReply && !scrolledReply.current) {
                  scrolledReply.current = true;
                  const y = event.nativeEvent.layout.y;
                  requestAnimationFrame(() => scroll.current?.scrollTo({ y: Math.max(0, y - 20), animated: true }));
                }
              }}
              style={{
                padding: 14,
                marginLeft: Math.min(depth, 2) * 18,
                backgroundColor: '#fffdf8',
                borderRadius: 12,
                borderWidth: reply.id === linkedReply ? 2 : 1,
                borderColor: reply.id === linkedReply ? accent : '#e8dec9',
                gap: 6,
              }}
            >
              {reply.id === linkedReply && <Text accessibilityRole="header" style={{ fontWeight: '700', color: accent }}>Linked reply</Text>}
              {key && <ReplyAuthor context={context(key)} replyId={reply.id} />}
              <Text selectable style={{ fontSize: 14.5, lineHeight: 21, color: '#24201a' }}>{reply.content}</Text>
              {key && <VintageReplyFiles context={context(key)} postId={post.id} files={replyFiles.filter((file) => file.reply_id === reply.id)} />}
              <View style={{ flexDirection: 'row', gap: 14 }}>
                {!editing && (
                  <Pressable accessibilityRole="button" accessibilityLabel="Reply to comment" onPress={() => setReplyTo(reply.id)} style={{ minHeight: 36, justifyContent: 'center' }}>
                    <Text style={{ fontWeight: '700', fontSize: 13, color: accent }}>Reply</Text>
                  </Pressable>
                )}
                {session?.user.id === reply.author_id && !editing && (
                  <EditButton accessibilityLabel="Edit reply" onPress={() => { setEditing(reply.id); setEditContent(reply.content); }} />
                )}
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Edit Form */}
      {editing && (
        <View style={{ gap: 10 }}>
          {editing === 'post' && <TextInput accessibilityLabel="Edit title" value={editTitle} onChangeText={setEditTitle} style={inputStyle} maxLength={200} />}
          <TextInput accessibilityLabel={editing === 'post' ? 'Edit post' : 'Edit reply'} value={editContent} onChangeText={setEditContent} multiline style={{ ...inputStyle, minHeight: 100, textAlignVertical: 'top' }} />
          <Pressable accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: busy }} onPress={saveEdit} style={{ ...primaryBtn, alignSelf: 'flex-start' }}>
            <Text style={{ color: '#ffffff', fontWeight: '700' }}>{saving ? 'Saving…' : 'Save changes'}</Text>
          </Pressable>
        </View>
      )}

      {/* Composer */}
      {!editing && (compose || post) && (
        <View style={{ padding: 16, borderRadius: 14, backgroundColor: '#fffdf8', borderWidth: 1, borderColor: '#e5d8bd', gap: 10 }}>
          {compose && (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {([area, 'both'] as VintageAudience[]).map((value) => (
                  <Pressable
                    key={value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: audience === value }}
                    onPress={() => setAudience(value)}
                    style={{
                      minHeight: 40,
                      paddingHorizontal: 14,
                      justifyContent: 'center',
                      borderRadius: 999,
                      backgroundColor: audience === value ? accent : '#f3ebda',
                    }}
                  >
                    <Text style={{ fontWeight: '700', fontSize: 13, color: audience === value ? '#ffffff' : '#30291d' }}>
                      {audiences[value]}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <TextInput accessibilityLabel="Title" placeholder="Title" placeholderTextColor="#9c8d74" value={title} onChangeText={setTitle} style={inputStyle} maxLength={200} />
            </>
          )}
          {post && replyTo && (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 13, color: '#6c5a3b' }}>Replying to a comment</Text>
              <Pressable accessibilityRole="button" onPress={() => setReplyTo(null)}>
                <Text style={{ fontWeight: '700', fontSize: 13, color: accent }}>Cancel</Text>
              </Pressable>
            </View>
          )}
          <TextInput
            accessibilityLabel={post ? 'Reply' : 'Post'}
            placeholder={post ? 'Write a reply…' : 'Write your post…'}
            placeholderTextColor="#9c8d74"
            value={content}
            onChangeText={setContent}
            multiline
            style={{ ...inputStyle, minHeight: 96, textAlignVertical: 'top' }}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: busy || !writeStorageReady || !!pendingWrite }}
            disabled={busy || !writeStorageReady || !!pendingWrite}
            onPress={() => void submit()}
            style={{ ...primaryBtn, alignSelf: 'flex-start' }}
          >
            <Text style={{ color: '#ffffff', fontWeight: '700' }}>{busy ? 'Saving…' : post ? 'Post reply' : 'Share post'}</Text>
          </Pressable>
        </View>
      )}

      {busy && <ActivityIndicator accessibilityLabel="Loading" />}
    </ScrollView>
  );
}
