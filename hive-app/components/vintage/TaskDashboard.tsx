import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { TaskCalendar } from './TaskCalendar';
import { groupHiveTasks, visibleHiveTasks, type HiveTask, type TaskAudience, type TaskView } from '../../lib/hiveTaskView';

type Props = { memberId: string; tasks: HiveTask[]; onOpenTask: (id: string) => void };
const button = { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center' as const, borderRadius: 8 };

/** Presentation only: callers must supply real, authorized canonical tasks. */
export function TaskDashboard({ memberId, tasks, onOpenTask }: Props) {
  const [audience,setAudience]=useState<TaskAudience>('team');
  const [view,setView]=useState<TaskView>('board');
  const visible=visibleHiveTasks(tasks,audience,memberId);
  const groups=groupHiveTasks(visible,view);
  return <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
    <Text accessibilityRole="header" style={{ fontSize: 26, fontWeight: '700', color: '#29241D' }}>Dashboard</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {(['team','mine'] as const).map(value => <Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:audience===value}} onPress={() => setAudience(value)} style={{...button,backgroundColor:audience===value?'#6C521A':'#EEE6D4'}}><Text style={{color:audience===value?'white':'#29241D'}}>{value==='team'?'Team':'Mine'}</Text></Pressable>)}
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {(['board','list','calendar'] as const).map(value => <Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:view===value}} onPress={() => setView(value)} style={{...button,backgroundColor:view===value?'#6C521A':'#EEE6D4'}}><Text style={{color:view===value?'white':'#29241D'}}>{value[0].toUpperCase()+value.slice(1)}</Text></Pressable>)}
    </View>
    {!visible.length && <Text>{audience==='mine'?'No tasks assigned to you.':'No team tasks yet.'}</Text>}
    {view==='calendar' ? <TaskCalendar tasks={visible} onOpenTask={onOpenTask} /> : <View style={{ flexDirection: view==='board'?'row':'column', flexWrap:'wrap', gap:12 }}>
      {groups.map(group => <View key={group.key} style={{ flexGrow:1, flexBasis:view==='board'?240:'100%', padding:14, borderRadius:10, backgroundColor:'#F7F2E7', gap:8 }}>
        {(view!=='list') && <Text accessibilityRole="header" style={{ fontSize:17, fontWeight:'600' }}>{group.title}</Text>}
        {group.tasks.map(task => <Pressable key={task.taskId} accessibilityRole="button" onPress={() => onOpenTask(task.taskId)} style={{ minHeight:48, padding:12, backgroundColor:'white', borderRadius:8 }}><Text style={{fontWeight:'600'}}>{task.title}</Text>{task.dueDay && <Text>Due {task.dueDay}</Text>}</Pressable>)}
      </View>)}
    </View>}
  </ScrollView>;
}
