import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { TaskDashboard } from './TaskDashboard';
import { TaskDetail } from './TaskDetail';
import type { HiveStatusCommand } from '../../lib/hiveTaskService';
import type { HiveTask } from '../../lib/hiveTaskView';

type Selection = { memberId: string; communityId: string; vintage: number };
type Result = { key: string; status: 'ready'; tasks: HiveTask[]; loadedAt: Date } | { key: string; status: 'error' };

/** The caller supplies the authorized service; no local task copy or fallback. */
export function TaskDashboardEntry({
  memberId,
  communityId,
  vintage,
  memberNames,
  loadTasks,
  onOpenTask,
  changeStatus,
}: Selection & {
  memberNames?: Record<string, string>;
  loadTasks: (selection: Selection) => Promise<HiveTask[]>;
  onOpenTask: (id: string) => void;
  changeStatus?: (id: string, command: HiveStatusCommand) => Promise<{ kind: 'confirmed' | 'conflict' | 'unconfirmed' }>;
}) {
  const key = `${memberId}:${communityId}:${vintage}`;
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<{ key: string; id: string } | null>(null);

  useEffect(() => {
    let active = true;
    setResult(null);
    Promise.resolve()
      .then(() => loadTasks({ memberId, communityId, vintage }))
      .then((tasks) => {
        if (active) setResult({ key, status: 'ready', tasks, loadedAt: new Date() });
      })
      .catch(() => {
        if (active) setResult({ key, status: 'error' });
      });
    return () => {
      active = false;
    };
  }, [memberId, communityId, vintage, key, loadTasks, attempt]);

  if (!result || result.key !== key) {
    return (
      <View style={{ padding: 32, alignItems: 'center' }}>
        <ActivityIndicator accessibilityLabel="Loading tasks" />
      </View>
    );
  }
  if (result.status === 'error') {
    return (
      <View style={{ padding: 24, gap: 12, maxWidth: 640 }}>
        <Text accessibilityRole="header" style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 22, color: '#313130' }}>
          Dashboard
        </Text>
        <Text accessibilityRole="alert" style={{ fontFamily: 'Lato_400Regular', color: '#8a3427' }}>
          Tasks could not be loaded.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setAttempt((n) => n + 1)}
          style={{
            minHeight: 44,
            justifyContent: 'center',
            alignSelf: 'flex-start',
            paddingHorizontal: 16,
            borderRadius: 10,
            backgroundColor: '#313130',
          }}
        >
          <Text style={{ fontFamily: 'Lato_700Bold', color: '#FFFFFF' }}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  const current = selected?.key === key ? result.tasks.find((item) => item.taskId === selected.id) : null;
  if (current && changeStatus) {
    return (
      <TaskDetail
        key={`${key}:${current.taskId}`}
        task={current}
        ownerName={current.ownerId ? memberNames?.[current.ownerId] : undefined}
        storageScope={key}
        changeStatus={changeStatus}
        onBack={() => setSelected(null)}
        onRefresh={() => setAttempt((n) => n + 1)}
      />
    );
  }
  return (
    <TaskDashboard
      key={key}
      memberId={memberId}
      tasks={result.tasks}
      memberNames={memberNames}
      loadedAt={result.loadedAt}
      onRefresh={() => setAttempt((n) => n + 1)}
      onOpenTask={(id) => {
        if (changeStatus) setSelected({ key, id });
        else onOpenTask(id);
      }}
    />
  );
}
