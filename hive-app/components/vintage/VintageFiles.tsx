import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../lib/hooks/useAuth';
import { pickMultipleFiles } from '../../lib/filePicker';
import {claimFileAttempt,clearFileAttempt} from '../../lib/vintageFileStorage';
import { listVintageFiles, registerVintageFile, signVintageFile, uploadVintageFile, prepareVintageFile, type VintageBoardContext, type VintageFile } from '../../lib/vintageBoards';

type Pending = Omit<VintageFile, 'id' | 'created_at'>;
export function VintageFiles({ context, postId, onBusyChange }: { context: VintageBoardContext; postId: string; onBusyChange: (busy: boolean) => void }) {
  const { session } = useAuth();
  const recoveryKey = `hive-vintage-file:${session?.user.id ?? 'none'}:${context.vintage}:${context.area}:${postId}`;
  const [files, setFiles] = useState<VintageFile[]>([]);
  const [recovering, setRecovering] = useState(true);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true; setFiles([]); setError('');
    listVintageFiles(context, postId).then(rows => { if (active) setFiles(rows.filter(row => row.reply_id === null)); }).catch(() => { if (active) setError('Could not load files.'); });
    return () => { active = false; };
  }, [context.area, context.key, context.vintage, postId, retry]);
  useEffect(() => {
    let active = true;
    setPending(null); setRecovering(true);
    if (!session?.user.id) { setRecovering(false); return; }
    AsyncStorage.getItem(recoveryKey).then(raw => {
      if (!active || !raw) return;
      try {
        const value = JSON.parse(raw) as Pending;
        if (value.post_id === postId && value.uploader_id === session.user.id &&
            typeof value.object_key === 'string' && value.object_key.startsWith(`${postId}/${session.user.id}/`) &&
            typeof value.filename === 'string') {
          setPending(value); setError('An uploaded file is waiting to be added.');
        }
      } catch { /* A corrupt recovery entry cannot authorize a write. */ }
    }).catch(() => { if (active) setError('Could not check for a pending file.'); }).finally(() => { if (active) setRecovering(false); });
    return () => { active = false; };
  }, [recoveryKey, postId, session?.user.id]);
  async function save(record: Pending) {
    const saved = await registerVintageFile(record);
    setFiles(old => old.some(item => item.id === saved.id) ? old : [...old, saved]);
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
          if (previous) { const value = JSON.parse(previous) as Pending; setPending(value); }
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
    {files.map(file => <Pressable key={file.id} accessibilityRole="button" disabled={busy} onPress={() => void open(file)} style={{ minHeight: 44, justifyContent: 'center' }}><Text>{file.filename}</Text></Pressable>)}
    {!!error && <><Text accessibilityRole="alert">{error}</Text>{!pending && <Pressable accessibilityRole="button" onPress={() => setRetry(n => n + 1)} style={{ minHeight: 44, justifyContent: 'center' }}><Text>Reload files</Text></Pressable>}</>}
    {!!pending && !!error && <Pressable accessibilityRole="button" disabled={busy} onPress={() => { void clearFileAttempt(recoveryKey, pending.object_key).then(cleared => { if (!cleared) throw Error('Another file is pending.'); setPending(null); setError(''); setNotice('Choose the file again to start over.'); }).catch(() => setError('Could not clear the unfinished file on this device. Refresh to check it.')); }} style={{minHeight:44,justifyContent:'center'}}><Text>Start over with a file</Text></Pressable>}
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
