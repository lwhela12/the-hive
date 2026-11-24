import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../lib/hooks/useAuth';
import { pickMultipleFiles } from '../../lib/filePicker';
import {claimFileAttempt,clearFileAttempt,setAsideFileAttempt,restoreFileAttempt} from '../../lib/vintageFileStorage';
import { listVintageFiles, registerVintageFile, signVintageFile, uploadVintageFile, prepareVintageFile, type VintageBoardContext, type VintageFile } from '../../lib/vintageBoards';

type Pending = Omit<VintageFile, 'id' | 'created_at'>;
function validPending(value: unknown, postId:string, userId:string): value is Pending {
 if (!value || typeof value !== 'object') return false;
 const v=value as Record<string,unknown>, prefix=`${postId}/${userId}/`;
 return v.post_id===postId && v.uploader_id===userId && v.reply_id===null &&
  typeof v.object_key==='string' && v.object_key.startsWith(prefix) &&
  v.object_key.slice(prefix.length).length>0 && !v.object_key.slice(prefix.length).includes('/') &&
  typeof v.filename==='string' && !!v.filename.trim() && v.filename.length<=255;
}
export function VintageFiles({ context, postId, onBusyChange }: { context: VintageBoardContext; postId: string; onBusyChange: (busy: boolean) => void }) {
  const { session } = useAuth();
  const recoveryKey = `hive-vintage-file:${session?.user.id ?? 'none'}:${context.vintage}:${context.area}:${postId}`;
  const [files, setFiles] = useState<VintageFile[]>([]);
  const [filesScope, setFilesScope] = useState<string | null>(null);
  const fileScope = `${recoveryKey}:${context.key}`;
  const [recovering, setRecovering] = useState(true);
  const [pending, setPending] = useState<Pending | null>(null);
  const [setAside, setSetAside] = useState<Pending[]>([]);
  const [setAsideScope, setSetAsideScope] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true; setFiles([]); setFilesScope(null); setError('');
    const owner = session?.user.id;
    if (!owner) return () => { active = false; };
    listVintageFiles(context, postId).then(rows => { if (active) { setFiles(rows.filter(row => row.reply_id === null)); setFilesScope(fileScope); } }).catch(() => { if (active) setError('Could not load files.'); });
    return () => { active = false; };
  }, [context.area, context.key, context.vintage, postId, retry, session?.user.id, fileScope]);
  useEffect(() => {
    let active = true;
    setPending(null); setRecovering(true);
    if (!session?.user.id) { setRecovering(false); return; }
    AsyncStorage.getItem(recoveryKey).then(raw => {
      if (!active || !raw) return;
      try {
        const value = JSON.parse(raw) as Pending;
        if (!validPending(value,postId,session.user.id)) throw Error('Invalid recovery record');
        setPending(value); setError('A file is waiting to be confirmed.');
      } catch { setError('Could not read the pending file on this device. Reopen the thread to try again.'); }
    }).catch(() => { if (active) setError('Could not check for a pending file.'); }).finally(() => { if (active) setRecovering(false); });
    return () => { active = false; };
  }, [recoveryKey, postId, session?.user.id]);
  useEffect(() => {
    let active = true; setSetAside([]); setSetAsideScope(null);
    const owner = session?.user.id; if (!owner) return () => { active = false; };
    AsyncStorage.getItem(`${recoveryKey}:set-aside`).then(raw => {
      const values: unknown = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(values) || values.some(value => !validPending(value, postId, owner))) throw Error('Invalid saved files');
      if (active) { setSetAside(values); setSetAsideScope(fileScope); }
    }).catch(() => { if (active) setError('Could not check earlier files on this device.'); });
    return () => { active = false; };
  }, [recoveryKey, postId, session?.user.id, fileScope, retry]);
  async function restore(record: Pending) {
    if (busy || recovering || pending || !session?.user.id || !validPending(record,postId,session.user.id)) return;
    setBusy(true); onBusyChange(true); setError(''); setNotice('');
    try {
      if (!await restoreFileAttempt(recoveryKey,record.object_key)) throw Error('Another file is pending');
      setPending(record); setSetAside(old => old.filter(item => item.object_key !== record.object_key));
      setError('A file is waiting to be confirmed.');
    } catch { setError('Could not check this file. Refresh and try again.'); }
    finally { setBusy(false); onBusyChange(false); }
  }
  async function save(record: Pending) {
    if (!session?.user.id || !validPending(record,postId,session.user.id)) throw Error('Invalid recovery record');
    const saved = await registerVintageFile(record);
    setFiles(old => old.some(item => item.id === saved.id) ? old : [...old, saved]);
    setFilesScope(fileScope);
    if (!await clearFileAttempt(recoveryKey, record.object_key)) throw Error('Another file is pending.');
    setPending(null); setNotice('File added.');
  }
  async function add() {
    if (busy || recovering) return;
    setBusy(true); onBusyChange(true); setError(''); setNotice('');
    let uploaded = pending;
    try {
      if (pending) await save(pending);
      else {
        const [file] = await pickMultipleFiles(1);
        if (!file) return;
        const record = await prepareVintageFile(context, postId, file);
        // Persist the identity before uploading, including when its response is lost.
        if (!await claimFileAttempt(recoveryKey, record)) {
          const previous = await AsyncStorage.getItem(recoveryKey);
          if (previous) { const value:unknown = JSON.parse(previous); if (!session?.user.id || !validPending(value,postId,session.user.id)) throw Error('Invalid recovery record'); setPending(value); }
          setError('Another file is waiting to be added. Retry it first.');
          return;
        }
        uploaded = record; setPending(record);
        await uploadVintageFile(context, postId, file, record);
        await save(record);
      }
    } catch { setError(uploaded ? 'The file could not be confirmed. Retry adding it; if it never uploaded, start over.' : 'Could not upload this file. Please try again.'); }
    finally { setBusy(false); onBusyChange(false); }
  }
  async function open(file: VintageFile) {
    if (busy) return;
    setBusy(true); onBusyChange(true); setError('');
    try { await Linking.openURL(await signVintageFile(context, postId, file)); }
    catch { setError('Could not open this file.'); }
    finally { setBusy(false); onBusyChange(false); }
  }
  return <View style={{ gap: 8 }}>
    <Text accessibilityRole="header" style={{ fontSize: 17, fontWeight: '600' }}>Files</Text>
    {filesScope === fileScope && !!session?.user.id && files.map(file => <Pressable key={file.id} accessibilityRole="button" disabled={busy} onPress={() => void open(file)} style={{ minHeight: 44, justifyContent: 'center' }}><Text>{file.filename}</Text></Pressable>)}
    {!!error && <><Text accessibilityRole="alert">{error}</Text>{!pending && <Pressable accessibilityRole="button" onPress={() => setRetry(n => n + 1)} style={{ minHeight: 44, justifyContent: 'center' }}><Text>Reload files</Text></Pressable>}</>}
    {!!pending && !!error && <Pressable accessibilityRole="button" disabled={busy} onPress={() => { void setAsideFileAttempt(recoveryKey, pending.object_key).then(cleared => { if (!cleared) throw Error('Another file is pending.'); setPending(null); setError(''); setNotice('Choose the file again to start over.'); setRetry(n => n + 1); }).catch(() => setError('Could not clear the unfinished file on this device. Refresh to check it.')); }} style={{minHeight:44,justifyContent:'center'}}><Text>Start over with a file</Text></Pressable>}
    {setAsideScope === fileScope && !!session?.user.id && setAside.map(record => <Pressable key={record.object_key} accessibilityRole="button" disabled={busy || recovering || !!pending} onPress={() => void restore(record)} style={{minHeight:44,justifyContent:'center'}}><Text>Check earlier file: {record.filename}</Text></Pressable>)}
    {!!notice && <Text accessibilityLiveRegion="polite">{notice}</Text>}
    <Pressable accessibilityRole="button" disabled={busy || recovering} accessibilityState={{ disabled: busy || recovering }} onPress={() => void add()} style={{ minHeight: 44, justifyContent: 'center' }}><Text>{busy ? 'Working…' : recovering ? 'Checking files…' : pending ? 'Retry adding file' : 'Add file'}</Text></Pressable>
    {busy && <ActivityIndicator accessibilityLabel="Working" />}
  </View>;
}

/** Reply files share the thread's one permission-scoped file request. */
export function VintageReplyFiles({ context, postId, files }: { context: VintageBoardContext; postId: string; files: VintageFile[] }) {
  const [error, setError] = useState('');
  async function open(file: VintageFile) {
    try { setError(''); await Linking.openURL(await signVintageFile(context, postId, file)); }
    catch { setError('Could not open this file.'); }
  }
  return <View>{files.map(file => <Pressable key={file.id} accessibilityRole="button" onPress={() => void open(file)} style={{ minHeight: 44, justifyContent: 'center' }}><Text>{file.filename}</Text></Pressable>)}{!!error && <Text accessibilityRole="alert">{error}</Text>}</View>;
}
