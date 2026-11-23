import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { taskCalendarMonth, type HiveTask } from '../../lib/hiveTaskView';
const cell = { width:'14.2857%' as const, minHeight:44, padding:3 };
export function TaskCalendar({ tasks, onOpenTask }: { tasks: HiveTask[]; onOpenTask: (id: string) => void }) {
  const now=new Date();
  const [monthIndex,setMonthIndex]=useState(() => process.env.EXPO_PUBLIC_HIVE_VINTAGE === '2027' ? Math.max(2027*12,now.getFullYear()*12+now.getMonth()) : now.getFullYear()*12+now.getMonth());
  const year=Math.floor(monthIndex/12), month=monthIndex%12;
  const [selected,setSelected]=useState<string | null>(null);
  const cells=useMemo(()=>taskCalendarMonth(year,month),[year,month]);
  const heading=new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(year,month,1)));
  const chosen=selected ? tasks.filter(task => task.dueDay===selected) : [];
  const undated=tasks.filter(task => !task.dueDay);
  const card=(task: HiveTask) => <Pressable key={task.taskId} accessibilityRole="button" onPress={()=>onOpenTask(task.taskId)} style={{minHeight:44, padding:12, backgroundColor:'white', borderRadius:8}}><Text>{task.title}</Text></Pressable>;
  return <View style={{gap:12}}>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
      <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={()=>{setMonthIndex(i=>Math.max(12000,i-1));setSelected(null)}} style={{minWidth:44,minHeight:44,justifyContent:'center'}}><Text>‹</Text></Pressable>
      <Text accessibilityRole="header" style={{fontWeight:'600',fontSize:18}}>{heading}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={()=>{setMonthIndex(i=>Math.min(119999,i+1));setSelected(null)}} style={{minWidth:44,minHeight:44,justifyContent:'center',alignItems:'flex-end'}}><Text>›</Text></Pressable>
    </View>
    <View style={{flexDirection:'row'}}>{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(day=><Text key={day} style={{...cell,minHeight:28,textAlign:'center'}}>{day}</Text>)}</View>
    <View style={{flexDirection:'row',flexWrap:'wrap'}}>{cells.map(item=>item.day ? <Pressable key={item.key} accessibilityRole="button" accessibilityLabel={`${item.day}, ${tasks.filter(task=>task.dueDay===item.day).length} tasks`} accessibilityState={{selected:selected===item.day}} onPress={()=>setSelected(item.day)} style={{...cell,alignItems:'center',justifyContent:'center',backgroundColor:selected===item.day?'#E9D9B5':'transparent',borderRadius:8}}><Text>{Number(item.day.slice(-2))}</Text>{tasks.some(task=>task.dueDay===item.day) && <Text>•</Text>}</Pressable> : <View key={item.key} style={cell} />)}</View>
    {selected && <View style={{gap:8}}><Text accessibilityRole="header" style={{fontWeight:'600'}}>{selected}</Text>{chosen.length ? chosen.map(card) : <Text>No tasks due.</Text>}</View>}
    {undated.length>0 && <View style={{gap:8}}><Text accessibilityRole="header" style={{fontWeight:'600'}}>No due date</Text>{undated.map(card)}</View>}
  </View>;
}
