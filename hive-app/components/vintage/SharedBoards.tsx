import {VintageHelpCurrentFocus} from './VintageHelpCurrentFocus';
import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { createVintagePost, createVintageReply, getVintagePostAuthor, getVintageReplyAuthor, editVintagePost, editVintageReply, requirePost, listVintagePosts, listVintageReplies, listVintageFiles, type VintageFile, type VintageArea, type VintageAudience, type VintageBoardContext, type VintageBoardKey, type VintagePost, type VintageReply } from '../../lib/vintageBoards';

import { useAuth } from '../../lib/hooks/useAuth';
import { EditButton } from '../ui/EditButton';
import { Avatar } from '../ui/Avatar';
import { VintageFiles, VintageReplyFiles } from './VintageFiles';
import { orderVintageReplies } from '../../lib/vintageReplyOrder';
import {claimBoardWrite,clearBoardWrite} from '../../lib/vintageBoardWriteStorage';
import { VintageLoveWeek } from './VintageLoveWeek';

type PendingWrite={id:string;kind:'post'|'reply';postId:string|null;parentId:string|null;title:string;content:string;audience:VintageAudience};

const names: Record<VintageBoardKey, string> = { help: 'HIVE Help', approved: 'HIVE Approved', discussion: 'Discussion' };
const audiences: Record<VintageAudience, string> = { legacy: 'Legacy', tech: 'Tech', both: 'Both HIVEs' };
const button = { minHeight: 44, justifyContent: 'center' as const, paddingHorizontal: 14, borderRadius: 8, backgroundColor: '#6C521A' };
const input = { borderWidth: 1, borderColor: '#9A8A6A', borderRadius: 8, padding: 12, marginTop: 8, minHeight: 44, color: '#29241D' };

function BoardAuthor({author}: {author:{display_name:string;show_bee:boolean;avatar_url:string|null}}) {
  return <View style={{flexDirection:'row',alignItems:'center',gap:8}}>{author.show_bee ? <View accessibilityLabel="HIVE member avatar" style={{width:36,height:36,borderRadius:18,backgroundColor:'#F3E6C4',alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:21}}>🐝</Text></View> : <Avatar name={author.display_name} url={author.avatar_url} size={36}/>}<Text>{author.display_name}</Text></View>;
}

function ReplyAuthor({ context, replyId }: { context: VintageBoardContext; replyId: string }) {
  const [author, setAuthor] = useState<{ display_name: string; show_bee: boolean; avatar_url: string | null } | null>(null);
  useEffect(() => {
    let active = true; setAuthor(null);
    getVintageReplyAuthor(context, replyId).then(value => { if (active) setAuthor(value); }).catch(() => { if (active) setAuthor(null); });
    return () => { active = false; };
  }, [context.area, context.vintage, context.key, replyId]);
  return author ? <BoardAuthor author={author}/> : null;
}

/** Mounted only by the 2027 navigation once the selected vintage and area are authoritative. */
export function SharedBoards({ vintage, area, initialBoard, initialPostId, initialReplyId }: { vintage: number; area: VintageArea; initialBoard?: VintageBoardKey; initialPostId?: string; initialReplyId?: string }) {
  const { session, communityId } = useAuth();
  const scroll = useRef<ScrollView>(null);
  const scrolledReply = useRef(false);
  const [linkedReply,setLinkedReply] = useState(initialPostId && initialReplyId ? initialReplyId : null);
  const [repliesLoaded,setRepliesLoaded] = useState(false);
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
  const draftSnapshot=useRef({compose,title,content,audience,replyTo,postId:post?.id??null});
  draftSnapshot.current={compose,title,content,audience,replyTo,postId:post?.id??null};
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [fileBusy, setFileBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [pendingWrite,setPendingWrite]=useState<PendingWrite|null>(null);
  const [writeStorageReady,setWriteStorageReady]=useState(false);
  const writeKey=`hive-board-write:${session?.user.id??'none'}:${vintage}:${area}:${key??'none'}`;
  useEffect(()=>{let active=true;setPendingWrite(null);setWriteStorageReady(false);if(!key||!session?.user.id)return()=>{active=false};void AsyncStorage.getItem(writeKey).then(raw=>{if(!active)return;if(raw){const pending=JSON.parse(raw) as PendingWrite;if(!pending.id||!['post','reply'].includes(pending.kind)||typeof pending.content!=='string')throw Error('Invalid pending operation');setPendingWrite(pending)}setWriteStorageReady(true)}).catch(()=>{if(active)setError('Could not check for an earlier post. Please reopen the board when connected.')});return()=>{active=false}},[writeKey,key,session?.user.id]);
  const context = useCallback((board: VintageBoardKey): VintageBoardContext => ({ vintage, area, key: board }), [vintage, area]);
  useEffect(() => {
    if (!key || post || compose) return;
    let active = true;
    setBusy(true); setError(''); setLoadFailed(false);
    if (pendingPostId) {
      requirePost(context(key), pendingPostId).then(match => { if (active) { setPost(match); setPendingPostId(null); } }).catch(() => { if (active) { setError('Could not open this post. It may be unavailable in this HIVE, or the connection may have failed.'); setLoadFailed(true); } }).finally(() => { if (active) setBusy(false); });
    } else {
      listVintagePosts(context(key)).then(rows => { if (active) setPosts(rows); }).catch(() => { if (active) { setError('Could not load posts.'); setLoadFailed(true); } }).finally(() => { if (active) setBusy(false); });
    }
    return () => { active = false; setBusy(false); };
  }, [key, post, compose, context, retry, pendingPostId]);
  useEffect(() => {
    if (!key || !post) return;
    let active = true;
    setBusy(true); setError(''); setLoadFailed(false); setRepliesLoaded(false);
    listVintageReplies(context(key), post.id).then(rows => { if (active) {setReplies(rows); setRepliesLoaded(true);} }).catch(() => { if (active) { setError('Could not load replies.'); setLoadFailed(true); } }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; setBusy(false); };
  }, [key, post, context, retry]);
  useEffect(() => {
    setReplyFiles([]); setReplyFilesError(false);
    if (!key || !post) return;
    let active = true;
    listVintageFiles(context(key), post.id).then(rows => { if (active) setReplyFiles(rows.filter(row => row.reply_id !== null)); }).catch(() => { if (active) setReplyFilesError(true); });
    return () => { active = false; };
  }, [key, post?.id, context, retry]);
  useEffect(() => {
    setAuthor(null);
    if (!key || !post) return;
    let active = true;
    getVintagePostAuthor(context(key), post.id).then(value => { if (active) setAuthor(value); }).catch(() => { if (active) setAuthor(null); });
    return () => { active = false; };
  }, [key, post?.id, context]);
  async function submit(retry?:PendingWrite) {
    if (!key || busy || !writeStorageReady) return;
    if (!retry && pendingWrite) {setError('Retry the earlier post or reply first.');return;}
    if (!retry && post && !content.trim()) {setError('Write a reply first.');return;}
    if (!retry && !post && (!title.trim() || title.trim().length>200)) {setError('Enter a title of up to 200 characters.');return;}
    const operation:PendingWrite=retry ?? {id:Crypto.randomUUID(),kind:post?'reply':'post',postId:post?.id??null,parentId:replyTo,title:title.trim(),content:content.trim(),audience};
    setBusy(true); setSaving(true); setError(''); setLoadFailed(false); setNotice('');
    try {
      const claim=await claimBoardWrite(writeKey,operation);setPendingWrite(claim.previous);if(!claim.claimed){setError('Retry the earlier post or reply first.');return}
      if(operation.kind==='reply') {
        if(!operation.postId)throw Error('Reply not confirmed.');
        const reply=await createVintageReply(context(key),operation.postId,operation.content,operation.parentId,operation.id);
        if(!await clearBoardWrite(writeKey,operation))throw Error('Pending write changed');setPendingWrite(null);
        if(post?.id===operation.postId)setReplies(old=>old.some(item=>item.id===reply.id)?old:[...old,reply]);
        if(draftSnapshot.current.postId===operation.postId&&draftSnapshot.current.replyTo===operation.parentId&&draftSnapshot.current.content.trim()===operation.content){setReplyTo(null);setContent('')}setNotice('Reply posted.');
      } else {
        await createVintagePost(context(key),{title:operation.title,content:operation.content,audience:operation.audience},operation.id);
        if(!await clearBoardWrite(writeKey,operation))throw Error('Pending write changed');setPendingWrite(null);if(draftSnapshot.current.compose&&draftSnapshot.current.title.trim()===operation.title&&draftSnapshot.current.content.trim()===operation.content&&draftSnapshot.current.audience===operation.audience){setTitle('');setContent('');setCompose(false)}setRetry(value=>value+1);setNotice('Post shared.');
      }
    } catch {setError('Could not confirm the post or reply. Retry the earlier item to avoid duplicates.');}
    finally {setBusy(false);setSaving(false);}
  }
  async function saveEdit() {
    if (!key || !post || !editing || busy) return;
    setBusy(true); setSaving(true); setError(''); setNotice('');
    try {
      if (editing === 'post') setPost(await editVintagePost(context(key), post, editTitle, editContent));
      else { const original=replies.find(reply=>reply.id===editing); if(!original)throw new Error('This reply is no longer available. Your draft is still here.'); const updated = await editVintageReply(context(key), post.id, original, editContent); setReplies(old => old.map(reply => reply.id === updated.id ? updated : reply)); }
      setEditing(null); setNotice('Changes saved.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save. Please try again.'); }
    finally { setBusy(false); setSaving(false); }
  }
  function back() { if (saving || fileBusy) return; if (editing) { setEditing(null); setError(''); return; } setPendingPostId(null); setError(''); setLoadFailed(false); setNotice(''); if (post) { setPost(null); setLinkedReply(null); setContent(''); setReplyTo(null); } else if (compose) { setCompose(false); } else { setKey(null); } }
  return <ScrollView ref={scroll} contentContainerStyle={{ padding: 20, gap: 14, maxWidth: 900, width: '100%', alignSelf: 'center' }}>
    {key && <Pressable accessibilityRole="button" onPress={back} style={{ minHeight: 44, justifyContent: 'center' }}><Text>Back</Text></Pressable>}
    <Text accessibilityRole="header" style={{ fontSize: 25, color: '#29241D', fontWeight: '700' }}>{post ? post.title : compose ? 'New post' : key ? names[key] : 'Boards'}</Text>
    <Text style={{color:'#6c5a3b'}}>{area === 'legacy' ? 'Legacy HIVE' : 'Tech HIVE'} · {vintage} · Shared boards</Text>
    {!post && !compose && <Text style={{color:'#6c5a3b'}}>Both HIVEs use these boards. Each post shows whether it is for Legacy, Tech, or both.</Text>}
    {key && pendingWrite && <View style={{padding:12,backgroundColor:'#fff3d3',gap:6}}><Text>An earlier {pendingWrite.kind} needs confirmation.</Text><Pressable accessibilityRole="button" disabled={busy || !writeStorageReady} onPress={()=>void submit(pendingWrite)} style={{minHeight:44,justifyContent:'center'}}><Text>Retry earlier {pendingWrite.kind}</Text></Pressable></View>}
    {!!error && <Text accessibilityRole="alert" style={{ color: '#A22828' }}>{error}</Text>}{loadFailed && <Pressable accessibilityRole="button" onPress={() => setRetry(n => n + 1)} style={{ minHeight: 44, justifyContent: 'center' }}><Text>Try again</Text></Pressable>}{!!notice && <Text accessibilityLiveRegion="polite">{notice}</Text>}
    {!key && (Object.keys(names) as VintageBoardKey[]).map(k => <Pressable key={k} accessibilityRole="button" onPress={() => { setPosts([]); setKey(k); }} style={{ ...button, backgroundColor: '#FFF7E7', borderWidth: 1, borderColor: '#CDBA91' }}><Text style={{ fontSize: 18 }}>{names[k]}</Text><Text style={{color:'#6c5a3b'}}>Legacy & Tech · {vintage}</Text></Pressable>)}
    {key && !post && !compose && <><Pressable accessibilityRole="button" onPress={() => { setAudience('both'); setCompose(true); }} style={button}><Text style={{ color: 'white' }}>New post</Text></Pressable>{!busy && posts.length === 0 && !error && <Text>No posts yet. Start a conversation.</Text>}{posts.map(item => <Pressable key={item.id} accessibilityRole="button" onPress={() => { setReplies([]); setPost(item); }} style={{ padding: 14, borderWidth: 1, borderColor: '#D3C5A9', borderRadius: 8 }}><Text style={{ fontSize: 17, fontWeight: '600' }}>{item.title}</Text><Text>{audiences[item.audience]}</Text></Pressable>)}</>}
    {post && <><Text>{audiences[post.audience]}</Text>{key==='help' && post.help_month && vintage===2027 && communityId && session?.user.id && <VintageHelpCurrentFocus key={`focus:${communityId}:${session.user.id}:${post.help_month}`} communityId={communityId} userId={session.user.id} month={post.help_month}/>}{key==='help' && post.help_month===2 && vintage===2027 && area==='legacy' && communityId && session?.user.id && <VintageLoveWeek key={`${communityId}:${session.user.id}`} communityId={communityId} userId={session.user.id}/>}{author && <BoardAuthor author={author}/>}<Text selectable>{post.content}</Text>{replyFilesError && <View><Text accessibilityRole="alert">Could not load reply files.</Text><Pressable accessibilityRole="button" onPress={() => setRetry(n => n + 1)} style={{ minHeight: 44, justifyContent: 'center' }}><Text>Try again</Text></Pressable></View>}{key && <VintageFiles context={context(key)} postId={post.id} onBusyChange={setFileBusy} />}{session?.user.id === post.author_id && !editing && <EditButton accessibilityLabel="Edit post" onPress={() => { setEditing('post'); setEditTitle(post.title); setEditContent(post.content); }} />}{linkedReply && repliesLoaded && !replies.some(reply=>reply.id===linkedReply) && <Text accessibilityRole="alert">The linked reply is not available in this discussion.</Text>}{orderVintageReplies(replies).map(({reply,depth}) => <View key={reply.id} onLayout={event=>{if(reply.id===linkedReply&&!scrolledReply.current){scrolledReply.current=true;const y=event.nativeEvent.layout.y;requestAnimationFrame(()=>scroll.current?.scrollTo({y:Math.max(0,y-20),animated:true}));}}} style={{ padding: 12, marginLeft: Math.min(depth, 2) * 16, backgroundColor: '#F7F2E7', borderRadius: 8, borderWidth:reply.id===linkedReply?2:0, borderColor:'#795817' }}>{reply.id===linkedReply && <Text accessibilityRole="header" style={{fontWeight:'700',color:'#795817'}}>Linked reply</Text>}{depth > 0 && <Text>Reply</Text>}{key && <ReplyAuthor context={context(key)} replyId={reply.id} />}<Text selectable>{reply.content}</Text>{key && <VintageReplyFiles context={context(key)} postId={post.id} files={replyFiles.filter(file => file.reply_id === reply.id)} />}{!editing && <Pressable accessibilityRole="button" accessibilityLabel="Reply to comment" onPress={() => setReplyTo(reply.id)} style={{ minHeight: 44, justifyContent: 'center' }}><Text>Reply</Text></Pressable>}{session?.user.id === reply.author_id && !editing && <EditButton accessibilityLabel="Edit reply" onPress={() => { setEditing(reply.id); setEditContent(reply.content); }} />}</View>)}</>}
    {editing && <>{editing === 'post' && <TextInput accessibilityLabel="Edit title" value={editTitle} onChangeText={setEditTitle} style={input} maxLength={200} />}<TextInput accessibilityLabel={editing === 'post' ? 'Edit post' : 'Edit reply'} value={editContent} onChangeText={setEditContent} multiline style={{ ...input, minHeight: 100, textAlignVertical: 'top' }} /><Pressable accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: busy }} onPress={saveEdit} style={button}><Text style={{ color: 'white' }}>{saving ? 'Saving…' : 'Save changes'}</Text></Pressable></>}
    {!editing && (compose || post) && <>{compose && <><Text>Audience</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{([area, 'both'] as VintageAudience[]).map(value => <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: audience === value }} onPress={() => setAudience(value)} style={{ ...button, backgroundColor: audience === value ? '#6C521A' : '#DDD3BE' }}><Text style={{ color: audience === value ? 'white' : '#29241D' }}>{audiences[value]}</Text></Pressable>)}</View><TextInput accessibilityLabel="Title" placeholder="Title" value={title} onChangeText={setTitle} style={input} maxLength={200} /></>}
      {post && replyTo && <View><Text>Replying to a comment</Text><Pressable accessibilityRole="button" onPress={() => setReplyTo(null)} style={{ minHeight:44, justifyContent:'center' }}><Text>Cancel reply</Text></Pressable></View>}<TextInput accessibilityLabel={post ? 'Reply' : 'Post'} placeholder={post ? 'Write a reply' : 'Write your post'} value={content} onChangeText={setContent} multiline style={{ ...input, minHeight: 100, textAlignVertical: 'top' }} /><Pressable accessibilityRole="button" accessibilityState={{ disabled: busy || !writeStorageReady || !!pendingWrite }} disabled={busy || !writeStorageReady || !!pendingWrite} onPress={()=>void submit()} style={button}><Text style={{ color: 'white' }}>{busy ? 'Saving…' : post ? 'Post reply' : 'Share post'}</Text></Pressable></>}
    {busy && <ActivityIndicator accessibilityLabel="Loading" />}
  </ScrollView>;
}
