import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { TaskDashboard } from './TaskDashboard';
import { TaskDetail } from './TaskDetail';
import type { HiveStatusCommand } from '../../lib/hiveTaskService';
import type { HiveTask } from '../../lib/hiveTaskView';

type Selection = { memberId: string; communityId: string; vintage: number };
type Result = { key: string; status: 'ready'; tasks: HiveTask[] } | { key: string; status: 'error' };
/** The caller supplies the authorized service; no local task copy or fallback. */
export function TaskDashboardEntry({ memberId, communityId, vintage, loadTasks, onOpenTask, changeStatus }: Selection & {
  loadTasks: (selection: Selection) => Promise<HiveTask[]>;
  onOpenTask: (id: string) => void;
  changeStatus?: (id:string,command:HiveStatusCommand)=>Promise<{kind:'confirmed'|'conflict'|'unconfirmed'}>;
}) {
  const key = `${memberId}:${communityId}:${vintage}`;
  const [result,setResult] = useState<Result | null>(null);
  const [attempt,setAttempt] = useState(0);
  const [selected,setSelected] = useState<{key:string;id:string}|null>(null);
  useEffect(() => {
    let active=true; setResult(null);
    Promise.resolve().then(() => loadTasks({memberId,communityId,vintage})).then(tasks => {
      if (active) setResult({key,status:'ready',tasks});
    }).catch(() => { if (active) setResult({key,status:'error'}); });
    return () => { active=false; };
  },[memberId,communityId,vintage,key,loadTasks,attempt]);
  if (!result || result.key!==key) return <ActivityIndicator accessibilityLabel="Loading tasks" />;
  if (result.status==='error') return <View style={{padding:20,gap:12}}><Text accessibilityRole="header" style={{fontSize:26,fontWeight:'700'}}>Dashboard</Text><Text accessibilityRole="alert">Tasks could not be loaded.</Text><Pressable accessibilityRole="button" onPress={()=>setAttempt(n=>n+1)} style={{minHeight:44,justifyContent:'center'}}><Text>Try again</Text></Pressable></View>;
  const current = selected?.key===key ? result.tasks.find(item=>item.taskId===selected.id) : null;
  if (current && changeStatus) return <TaskDetail key={`${key}:${current.taskId}`} task={current} storageScope={key} changeStatus={changeStatus} onBack={()=>setSelected(null)} onRefresh={()=>setAttempt(n=>n+1)} />;
  return <TaskDashboard key={key} memberId={memberId} tasks={result.tasks} onOpenTask={id=>{if(changeStatus)setSelected({key,id});else onOpenTask(id)}} />;
}
