import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaView } from '../ui/SafeArea';
import { AppHeader } from '../navigation';
import { TaskDashboardEntry } from './TaskDashboardEntry';
import { VintageBoardActivity } from './VintageBoardActivity';
import { useAuth } from '../../lib/hooks/useAuth';
import { supabase } from '../../lib/supabase';
import { changeHiveCanonicalStatus, loadHiveCanonicalTasks, type HiveStatusCommand } from '../../lib/hiveTaskService';

/** Never treats a missing task service as an empty team list. */
export function VintageHome() {
  const { communityId, session } = useAuth();
  const memberId = session?.user.id;
  const [memberNames, setMemberNames] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    setMemberNames({});
    if (!communityId || !memberId) return () => { active = false; };
    void (async () => {
      try {
        const { data, error } = await (supabase as any).rpc('hive_vintage_member_directory', {
          p_community: communityId,
          p_vintage: 2027,
        });
        if (!active || error || !Array.isArray(data)) return;
        const map: Record<string, string> = {};
        for (const row of data as { user_id?: string; display_name?: string }[]) {
          if (row.user_id && row.display_name) map[row.user_id] = row.display_name;
        }
        setMemberNames(map);
      } catch {
        // Optional display labels; never block canonical tasks on directory read.
      }
    })();
    return () => { active = false; };
  }, [communityId, memberId]);

  const changeStatus = useCallback(
    (id: string, command: HiveStatusCommand) => {
      if (!communityId || !memberId) return Promise.resolve({ kind: 'unconfirmed' as const });
      return changeHiveCanonicalStatus({ communityId, memberId, vintage: 2027 }, id, command);
    },
    [communityId, memberId],
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F6F4E5' }} edges={['top']}>
      <AppHeader title="Dashboard" />
      {!session ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator accessibilityLabel="Loading HIVE" />
        </View>
      ) : !communityId ? (
        <View style={{ padding: 24 }}>
          <Text style={{ fontFamily: 'Lato_400Regular', color: '#313130' }}>Choose a HIVE to see its dashboard.</Text>
        </View>
      ) : (
        <>
          <VintageBoardActivity key={`activity:${memberId}:${communityId}`} communityId={communityId} userId={memberId!} />
          <TaskDashboardEntry
            key={`${memberId}:${communityId}`}
            memberId={memberId!}
            communityId={communityId}
            vintage={2027}
            memberNames={memberNames}
            loadTasks={loadHiveCanonicalTasks}
            changeStatus={changeStatus}
            onOpenTask={() => {}}
          />
        </>
      )}
    </SafeAreaView>
  );
}
