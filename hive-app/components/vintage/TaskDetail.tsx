import { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import type { HiveTask } from '../../lib/hiveTaskView';
import { formatDateMedium } from '../../lib/dateUtils';
import { useAuth } from '../../lib/hooks/useAuth';
import { hiveAccent } from '../../lib/hiveBrand';
import { claimTaskAttempt, clearTaskAttempt } from '../../lib/vintageTaskStorage';

type Status = HiveTask['status'];
type Command = { kind: 'status'; value: Status; revision: string; operationId: string };
type ChangeResult = { kind: 'confirmed' } | { kind: 'conflict' } | { kind: 'unconfirmed' };
const labels: Record<Status, string> = {
  planned: 'Planned',
  open: 'To do',
  in_progress: 'In progress',
  waiting: 'Waiting',
  blocked: 'Blocked',
  done: 'Done',
};
const control = { minHeight: 44, justifyContent: 'center' as const, paddingHorizontal: 14, borderRadius: 10 };

/** A confirmed write is followed by a fresh canonical read in the parent. */
export function TaskDetail({
  task,
  ownerName,
  storageScope,
  changeStatus,
  onBack,
  onRefresh,
}: {
  task: HiveTask;
  ownerName?: string;
  storageScope: string;
  changeStatus: (taskId: string, command: Command) => Promise<ChangeResult>;
  onBack: () => void;
  onRefresh: () => void;
}) {
  const { community } = useAuth();
  const isTech = community?.slug?.toLowerCase() === 'tech';
  const activeBg = isTech ? '#223042' : hiveAccent(community);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const pending = useRef<Command | null>(null);
  const [recovering, setRecovering] = useState(true);
  const [storageFailed, setStorageFailed] = useState(false);
  const storageKey = `hive-task-pending:${storageScope}:${task.taskId}`;

  useEffect(() => {
    let active = true;
    setRecovering(true);
    setStorageFailed(false);
    pending.current = null;
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (!active || !raw) return;
        const saved = JSON.parse(raw) as Command;
        if (
          saved.kind !== 'status'
          || !['planned', 'open', 'in_progress', 'waiting', 'blocked', 'done'].includes(saved.value)
          || !/^[a-f0-9]{64}$/.test(saved.revision)
          || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(saved.operationId)
        ) {
          throw new Error('Invalid pending update');
        }
        pending.current = saved;
        setMessage('A previous update needs confirmation. Retry to check it.');
      })
      .catch(() => {
        if (active) {
          setStorageFailed(true);
          setMessage('Could not check for a previous update.');
        }
      })
      .finally(() => {
        if (active) setRecovering(false);
      });
    return () => {
      active = false;
    };
  }, [storageKey]);

  async function change(value: Status) {
    if (busy || recovering || storageFailed || (value === task.status && !pending.current)) return;
    if (pending.current && pending.current.value !== value) {
      setMessage('Retry the previous change first.');
      return;
    }
    const command = pending.current ?? {
      kind: 'status' as const,
      value,
      revision: task.revision,
      operationId: Crypto.randomUUID(),
    };
    setBusy(true);
    setMessage('');
    try {
      if (!(await claimTaskAttempt(storageKey, command))) {
        setMessage('Another update is pending on this device. Refresh to recover it.');
        return;
      }
      pending.current = command;
      const result = await changeStatus(task.taskId, command);
      if (result.kind === 'confirmed') {
        if (!(await clearTaskAttempt(storageKey, command.operationId))) throw Error('Pending update changed');
        pending.current = null;
        onRefresh();
      } else if (result.kind === 'conflict') {
        if (!(await clearTaskAttempt(storageKey, command.operationId))) throw Error('Pending update changed');
        pending.current = null;
        setMessage('This task changed. Refresh to see the latest version.');
      } else {
        setMessage('Could not confirm the change. Retry to check it.');
      }
    } catch {
      setMessage(pending.current ? 'Could not confirm the change. Retry to check it.' : 'Could not prepare the update. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 20, maxWidth: 760, width: '100%', alignSelf: 'center', gap: 16 }}>
      <Pressable
        accessibilityRole="button"
        disabled={busy || recovering || !!pending.current}
        accessibilityState={{ disabled: busy || recovering || !!pending.current }}
        onPress={onBack}
        style={{ ...control, alignSelf: 'flex-start', paddingHorizontal: 0 }}
      >
        <Text style={{ fontFamily: 'Lato_700Bold', color: isTech ? '#223042' : '#7B5418' }}>← Back to dashboard</Text>
      </Pressable>

      <View
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: 16,
          borderWidth: 1,
          borderColor: '#E5DCC6',
          padding: 20,
          gap: 14,
        }}
      >
        <Text accessibilityRole="header" style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 22, color: '#24211D' }}>
          {task.title}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          <Text style={{ fontFamily: 'Lato_700Bold', color: '#4A4235' }}>Status: {labels[task.status]}</Text>
          {ownerName && <Text style={{ fontFamily: 'Lato_400Regular', color: '#6C5A3B' }}>Owner: {ownerName}</Text>}
          {task.dueDay && <Text style={{ fontFamily: 'Lato_700Bold', color: isTech ? '#223042' : '#7B5418' }}>Due {formatDateMedium(task.dueDay)}</Text>}
        </View>

        <View style={{ gap: 8, paddingTop: 6 }}>
          <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13, color: '#6C5A3B' }}>Move to status</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(['planned', 'open', 'in_progress', 'waiting', 'blocked', 'done'] as Status[]).map((value) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                disabled={busy || recovering || storageFailed || (!!pending.current && pending.current.value !== value)}
                onPress={() => void change(value)}
                style={{
                  ...control,
                  backgroundColor: value === task.status ? activeBg : '#F0E9D8',
                  borderWidth: 1,
                  borderColor: value === task.status ? activeBg : '#DFD5BE',
                }}
              >
                <Text style={{ fontFamily: 'Lato_700Bold', color: value === task.status ? '#FFFFFF' : '#29241D' }}>
                  {pending.current?.value === value ? 'Retry' : labels[value]}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {!!message && <Text accessibilityRole="alert" style={{ color: '#8A2D23', fontFamily: 'Lato_700Bold' }}>{message}</Text>}
        {message.includes('Refresh') && (
          <Pressable accessibilityRole="button" onPress={onRefresh} style={{ ...control, alignSelf: 'flex-start', backgroundColor: '#F0E9D8' }}>
            <Text style={{ fontFamily: 'Lato_700Bold', color: '#313130' }}>Refresh task</Text>
          </Pressable>
        )}
        {busy && <ActivityIndicator accessibilityLabel="Saving task" />}
      </View>
    </ScrollView>
  );
}
