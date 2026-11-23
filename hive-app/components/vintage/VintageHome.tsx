import { useCallback } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaView } from '../ui/SafeArea';
import { AppHeader } from '../navigation';
import { TaskDashboardEntry } from './TaskDashboardEntry';
import { VintageBoardActivity } from './VintageBoardActivity';
import { useAuth } from '../../lib/hooks/useAuth';
import { changeHiveCanonicalStatus, loadHiveCanonicalTasks, type HiveStatusCommand } from '../../lib/hiveTaskService';

/** Never treats a missing task service as an empty team list. */
export function VintageHome() {
 const { communityId,session }=useAuth();
 const memberId=session?.user.id;
 const changeStatus=useCallback((id:string,command:HiveStatusCommand)=>{
  if(!communityId||!memberId)return Promise.resolve({kind:'unconfirmed' as const});
  return changeHiveCanonicalStatus({communityId,memberId,vintage:2027},id,command);
 },[communityId,memberId]);
 return <SafeAreaView style={{flex:1,backgroundColor:'#f8f3e8'}} edges={['top']}><AppHeader title="HIVE" tone="wide"/>{!session?<ActivityIndicator accessibilityLabel="Loading HIVE"/>:!communityId?<View style={{padding:20}}><Text>Choose a HIVE to see its dashboard.</Text></View>:<><VintageBoardActivity key={`activity:${memberId}:${communityId}`} communityId={communityId} userId={memberId!}/><TaskDashboardEntry key={`${memberId}:${communityId}`} memberId={memberId!} communityId={communityId} vintage={2027} loadTasks={loadHiveCanonicalTasks} changeStatus={changeStatus} onOpenTask={()=>{}}/></>}</SafeAreaView>;
}
