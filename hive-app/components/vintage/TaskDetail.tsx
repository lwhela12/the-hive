import { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import type { HiveTask } from '../../lib/hiveTaskView';
import {claimTaskAttempt,clearTaskAttempt} from '../../lib/vintageTaskStorage';

type Status = HiveTask['status'];
type Command = { kind:'status'; value:Status; revision:string; operationId:string };
type ChangeResult = { kind:'confirmed' } | { kind:'conflict' } | { kind:'unconfirmed' };
const labels: Record<Status,string> = {planned:'Planned',open:'To do',in_progress:'In progress',waiting:'Waiting',blocked:'Blocked',done:'Done'};
const control={minHeight:44,justifyContent:'center' as const,paddingHorizontal:14,borderRadius:8};
/** A confirmed write is followed by a fresh canonical read in the parent. */
export function TaskDetail({task,storageScope,changeStatus,onBack,onRefresh}: {task:HiveTask;storageScope:string;changeStatus:(taskId:string,command:Command)=>Promise<ChangeResult>;onBack:()=>void;onRefresh:()=>void}) {
  const [busy,setBusy]=useState(false), [message,setMessage]=useState('');
  const pending=useRef<Command | null>(null);
  const [recovering,setRecovering]=useState(true), [storageFailed,setStorageFailed]=useState(false);
  const storageKey=`hive-task-pending:${storageScope}:${task.taskId}`;
  useEffect(()=>{
    let active=true;setRecovering(true);setStorageFailed(false);pending.current=null;
    AsyncStorage.getItem(storageKey).then(raw=>{
      if(!active || !raw)return;
      const saved=JSON.parse(raw) as Command;
      if(saved.kind!=='status' || !['planned','open','in_progress','waiting','blocked','done'].includes(saved.value) || !/^[a-f0-9]{64}$/.test(saved.revision) || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(saved.operationId)) throw new Error('Invalid pending update');
      pending.current=saved;setMessage('A previous update needs confirmation. Retry to check it.');
    }).catch(()=>{if(active){setStorageFailed(true);setMessage('Could not check for a previous update.');}}).finally(()=>{if(active)setRecovering(false)});
    return ()=>{active=false};
  },[storageKey]);
  async function change(value:Status) {
    if (busy || recovering || storageFailed || (value===task.status && !pending.current)) return;
    // Retry an uncertain operation with the same ID; never send a different
    // choice while its outcome is unknown.
    if (pending.current && pending.current.value!==value) {setMessage('Retry the previous change first.');return;}
    const command=pending.current ?? {kind:'status' as const,value,revision:task.revision,operationId:Crypto.randomUUID()};
    setBusy(true);setMessage('');
    try {
      if(!await claimTaskAttempt(storageKey,command)){setMessage('Another update is pending on this device. Refresh to recover it.');return;}
      pending.current=command;
      const result=await changeStatus(task.taskId,command);
      if(result.kind==='confirmed') {if(!await clearTaskAttempt(storageKey,command.operationId))throw Error('Pending update changed');pending.current=null;onRefresh();}
      else if(result.kind==='conflict') {if(!await clearTaskAttempt(storageKey,command.operationId))throw Error('Pending update changed');pending.current=null;setMessage('This task changed. Refresh to see the latest version.');}
      else setMessage('Could not confirm the change. Retry to check it.');
    } catch {setMessage(pending.current ? 'Could not confirm the change. Retry to check it.' : 'Could not prepare the update. Please try again.');}
    finally {setBusy(false);}
  }
  return <View style={{padding:20,gap:16}}>
    <Pressable accessibilityRole="button" disabled={busy || recovering || !!pending.current} accessibilityState={{disabled:busy || recovering || !!pending.current}} onPress={onBack} style={control}><Text>Back to dashboard</Text></Pressable>
    <Text accessibilityRole="header" style={{fontSize:25,fontWeight:'700'}}>{task.title}</Text>
    <Text>Status: {labels[task.status]}</Text>
    {task.dueDay && <Text>Due {task.dueDay}</Text>}
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{(['planned','open','in_progress','waiting','blocked','done'] as Status[]).map(value=><Pressable key={value} accessibilityRole="button" disabled={busy || recovering || storageFailed || (!!pending.current && pending.current.value!==value)} onPress={()=>void change(value)} style={{...control,backgroundColor:value===task.status?'#6C521A':'#EEE6D4'}}><Text style={{color:value===task.status?'white':'#29241D'}}>{pending.current?.value===value?'Retry':labels[value]}</Text></Pressable>)}</View>
    {!!message && <Text accessibilityRole="alert">{message}</Text>}
    {message.includes('Refresh') && <Pressable accessibilityRole="button" onPress={onRefresh} style={control}><Text>Refresh task</Text></Pressable>}
    {busy && <ActivityIndicator accessibilityLabel="Saving task" />}
  </View>;
}
