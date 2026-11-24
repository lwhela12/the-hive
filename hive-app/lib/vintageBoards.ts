import { supabase } from './supabase';
import { Platform } from 'react-native';
import { orderVintagePosts } from './vintageBoardOrdering';
import { readVintagePages, vintageCursorFilter } from './vintageBoardPagination';
import * as Crypto from 'expo-crypto';
import type { SelectedFile } from './filePicker';

import type { VintageArea, VintageBoardKey, VintageAudience, VintageBoard, VintagePost, VintageReply, VintageBoardContext, VintageFile } from './vintageBoardTypes';
export type { VintageArea, VintageBoardKey, VintageAudience, VintageBoard, VintagePost, VintageReply, VintageBoardContext, VintageFile } from './vintageBoardTypes';

/** Resolve through the authenticated server, including the selected area. */
export async function resolveVintageBoard(context: VintageBoardContext): Promise<VintageBoard | null> {
  const { data, error } = await supabase.rpc('hive_vintage_resolve_board', { p_vintage: context.vintage, p_area: context.area, p_board_key: context.key });
  if (error) throw error;
  return ((data as VintageBoard[] | null) ?? [])[0] ?? null;
}
async function requireBoard(context: VintageBoardContext): Promise<VintageBoard> {
  const board = await resolveVintageBoard(context);
  if (!board) throw new Error('This board is not available in the selected HIVE.');
  return board;
}
async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error('Please sign in to participate.');
  return data.user.id;
}
/** Database policies remain authoritative; the area filter narrows a dual member's view. */
export async function listVintagePosts(context: VintageBoardContext): Promise<VintagePost[]> {
  const board = await requireBoard(context);
  const rows = await readVintagePages<VintagePost>(async (cursor, limit) => {
    let query = supabase.from('hive_vintage_board_posts').select('*').eq('board_id', board.id)
      .is('archived_at', null).in('audience', [context.area, 'both']);
    if (cursor) query = query.or(vintageCursorFilter(cursor, true));
    const { data, error } = await query.order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limit);
    if (error || !Array.isArray(data)) throw error ?? new Error('Posts unavailable');
    return data as VintagePost[];
  });
  return orderVintagePosts(context.key, rows);
}
export async function requirePost(context: VintageBoardContext, postId: string): Promise<VintagePost> {
  const board = await requireBoard(context);
  const { data, error } = await supabase.from('hive_vintage_board_posts').select('*')
    .eq('board_id', board.id).eq('id', postId).is('archived_at', null).in('audience', [context.area, 'both']).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('This post is not available in the selected HIVE.');
  return data as VintagePost;
}
export async function listVintageReplies(context: VintageBoardContext, postId: string): Promise<VintageReply[]> {
  const post = await requirePost(context, postId);
  return readVintagePages<VintageReply>(async (cursor, limit) => {
    let query = supabase.from('hive_vintage_board_replies').select('*').eq('post_id', post.id);
    if (cursor) query = query.or(vintageCursorFilter(cursor, false));
    const { data, error } = await query.order('created_at', { ascending: true }).order('id', { ascending: true }).limit(limit);
    if (error || !Array.isArray(data)) throw error ?? new Error('Replies unavailable');
    return data as VintageReply[];
  });
}
export async function createVintagePost(context: VintageBoardContext, input: { title: string; content: string; audience: VintageAudience }, operationId: string): Promise<VintagePost> {
  if (input.audience !== 'both' && input.audience !== context.area) throw new Error('Choose the selected HIVE or both HIVEs.');
  const title = input.title.trim(), content=input.content.trim();
  if (!title || title.length > 200) throw new Error('Enter a title of up to 200 characters.');
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(operationId)) throw new Error('Invalid operation.');
  const [board, author_id] = await Promise.all([requireBoard(context), currentUserId()]);
  const expected={id:operationId,board_id:board.id,author_id,title,content,audience:input.audience};
  const inserted=await supabase.from('hive_vintage_board_posts').insert(expected).select('*').maybeSingle();
  if (!inserted.error && inserted.data) return inserted.data as VintagePost;
  const existing=await supabase.from('hive_vintage_board_posts').select('*').eq('id',operationId).eq('board_id',board.id).is('archived_at',null).in('audience',[context.area,'both']).maybeSingle();
  if (!existing.error && existing.data && Object.entries(expected).every(([key,value])=>(existing.data as unknown as Record<string,unknown>)[key]===value)) return existing.data as VintagePost;
  throw new Error('Post not confirmed. Retry the earlier post.');
}
export async function createVintageReply(context: VintageBoardContext, postId: string, content: string, parentReplyId: string | null, operationId: string): Promise<VintageReply> {
  const text = content.trim();
  if (!text) throw new Error('Write a reply first.');
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(operationId)) throw new Error('Invalid operation.');
  const [post, author_id] = await Promise.all([requirePost(context, postId), currentUserId()]);
  const expected={id:operationId,post_id:post.id,author_id,content:text,parent_reply_id:parentReplyId};
  const inserted=await supabase.from('hive_vintage_board_replies').insert(expected).select('*').maybeSingle();
  if (!inserted.error && inserted.data) return inserted.data as VintageReply;
  const existing=await supabase.from('hive_vintage_board_replies').select('*').eq('id',operationId).eq('post_id',post.id).maybeSingle();
  if (!existing.error && existing.data && Object.entries(expected).every(([key,value])=>(existing.data as unknown as Record<string,unknown>)[key]===value)) return existing.data as VintageReply;
  throw new Error('Reply not confirmed. Retry the earlier reply.');
}

export async function editVintagePost(context: VintageBoardContext, expected: VintagePost, title: string, content: string): Promise<VintagePost> {
  const trimmed = title.trim();
  if (!trimmed || trimmed.length > 200) throw new Error('Enter a title of up to 200 characters.');
  const post = await requirePost(context, expected.id);
  const { data, error } = await supabase.from('hive_vintage_board_posts').update({ title: trimmed, content: content.trim() }).eq('id', post.id).eq('title', expected.title).eq('content', expected.content).select('*').maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('This post changed or is no longer available. Your draft is still here; copy it before reopening the post.');
  return data as VintagePost;
}
export async function editVintageReply(context: VintageBoardContext, postId: string, expected: VintageReply, content: string): Promise<VintageReply> {
  const trimmed = content.trim();
  if (!trimmed) throw new Error('Write a reply first.');
  const post = await requirePost(context, postId);
  const { data, error } = await supabase.from('hive_vintage_board_replies').update({ content: trimmed }).eq('id', expected.id).eq('post_id', post.id).eq('content', expected.content).select('*').maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('This reply changed or is no longer available. Your draft is still here; copy it before reopening the discussion.');
  return data as VintageReply;
}

export async function getVintagePostAuthor(context: VintageBoardContext, postId: string): Promise<{ display_name: string; show_bee: boolean; avatar_url: string | null } | null> {
  const post = await requirePost(context, postId);
  const { data, error } = await supabase.rpc('hive_vintage_post_author', { p_post: post.id, p_area: context.area });
  if (error) throw error;
  return data?.[0] ?? null;
}

export async function getVintageReplyAuthor(context: VintageBoardContext, replyId: string): Promise<{ display_name: string; show_bee: boolean; avatar_url: string | null } | null> {
  const { data, error } = await supabase.rpc('hive_vintage_reply_author', { p_reply: replyId, p_area: context.area });
  if (error) throw error;
  return data?.[0] ?? null;
}

const VINTAGE_BUCKET = 'hive-vintage-attachments';
export async function listVintageFiles(context: VintageBoardContext, postId: string): Promise<VintageFile[]> {
  const post = await requirePost(context, postId);
  const { data, error } = await supabase.from('hive_vintage_files').select('*').eq('post_id', post.id).order('created_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}
export async function prepareVintageFile(context: VintageBoardContext, postId: string, file: SelectedFile): Promise<Omit<VintageFile, 'id' | 'created_at'>> {
  const [post, uploader_id] = await Promise.all([requirePost(context, postId), currentUserId()]);
  return {post_id:post.id, reply_id:null, uploader_id, object_key:`${post.id}/${uploader_id}/${Crypto.randomUUID()}`, filename:file.name.slice(0,255)||'File'};
}
export async function uploadVintageFile(context: VintageBoardContext, postId: string, file: SelectedFile, record: Omit<VintageFile, 'id' | 'created_at'>): Promise<Omit<VintageFile, 'id' | 'created_at'>> {
  const [post, uploader_id] = await Promise.all([requirePost(context, postId), currentUserId()]);
  if(record.post_id!==post.id || record.uploader_id!==uploader_id || record.reply_id!==null || !record.object_key.startsWith(`${post.id}/${uploader_id}/`)) throw new Error('File request does not match this thread.');
  const object_key = record.object_key;
  let body: Blob | FormData;
  if (Platform.OS === 'web') {
    if (file.file) body = file.file;
    else { const response = await fetch(file.uri); if (!response.ok) throw new Error('Could not read this file.'); body = await response.blob(); }
  } else {
    const form = new FormData();
    form.append('file', { uri: file.uri, name: file.name, type: file.mimeType || 'application/octet-stream' } as unknown as Blob);
    body = form;
  }
  const { error } = await supabase.storage.from(VINTAGE_BUCKET).upload(object_key, body, { upsert: false, contentType: file.mimeType || 'application/octet-stream' });
  if (error) throw error;
  return record;
}
export async function registerVintageFile(record: Omit<VintageFile, 'id' | 'created_at'>): Promise<VintageFile> {
  const existing = await supabase.from('hive_vintage_files').select('*').eq('object_key', record.object_key).maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data) return existing.data;
  const { data, error } = await supabase.from('hive_vintage_files').insert(record).select('*').single();
  if (error) throw error;
  return data;
}
export async function signVintageFile(context: VintageBoardContext, postId: string, file: VintageFile): Promise<string> {
  const post = await requirePost(context, postId);
  if (file.post_id !== post.id) throw new Error('This file is not in the selected thread.');
  const { data, error } = await supabase.storage.from(VINTAGE_BUCKET).createSignedUrl(file.object_key, 60);
  if (error) throw error;
  if (!data?.signedUrl) throw new Error('Could not open this file.');
  return data.signedUrl;
}
