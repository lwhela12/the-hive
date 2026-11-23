import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native';
import { pickMultipleFiles } from '../../lib/filePicker';
import { listVintageFiles, registerVintageFile, signVintageFile, uploadVintageFile, type VintageBoardContext, type VintageFile } from '../../lib/vintageBoards';

type Pending = Omit<VintageFile, 'id' | 'created_at'>;
export function VintageFiles({ context, postId, onBusyChange }: { context: VintageBoardContext; postId: string; onBusyChange: (busy: boolean) => void }) {
  const [files, setFiles] = useState<VintageFile[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true; setFiles([]); setError('');
    listVintageFiles(context, postId).then(rows => { if (active) setFiles(rows); }).catch(() => { if (active) setError('Could not load files.'); });
    return () => { active = false; };
  }, [context.area, context.key, context.vintage, postId, retry]);
  async function save(record: Pending) {
    const saved = await registerVintageFile(record);
    setFiles(old => old.some(item => item.id === saved.id) ? old : [...old, saved]);
    setPending(null); setNotice('File added.');
  }
  async function add() {
    if (busy) return;
    setBusy(true); onBusyChange(true); setError(''); setNotice('');
    let uploaded = pending;
    try {
      if (pending) await save(pending);
      else {
        const [file] = await pickMultipleFiles(1);
        if (!file) return;
        const record = await uploadVintageFile(context, postId, file);
        uploaded = record; setPending(record);
        await save(record);
      }
    } catch { setError(uploaded ? 'File uploaded, but could not be added to the thread. Retry to finish.' : 'Could not upload this file. Please try again.'); }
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
    {!!notice && <Text accessibilityLiveRegion="polite">{notice}</Text>}
    <Pressable accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: busy }} onPress={() => void add()} style={{ minHeight: 44, justifyContent: 'center' }}><Text>{busy ? 'Working…' : pending ? 'Retry adding file' : 'Add file'}</Text></Pressable>
    {busy && <ActivityIndicator accessibilityLabel="Working" />}
  </View>;
}
