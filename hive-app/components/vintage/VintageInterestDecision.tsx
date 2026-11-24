import {useEffect,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import {supabase} from '../../lib/supabase';
import {claimBoardWrite,clearBoardWrite} from '../../lib/vintageBoardWriteStorage';
type Decision='needs_review'|'approved_for_invite'|'not_moving_forward';
type Pending={id:string;expected:number;decision:Decision};
const labels:Record<Decision,string>={needs_review:'Needs review',approved_for_invite:'Approved for invitation',not_moving_forward:'Not moving forward'};
export function VintageInterestDecision({communityId,userId,interestId,decision,version,onUpdated,source='existing'}:{communityId:string;userId:string;interestId:string;decision:Decision;version:number;onUpdated:()=>void;source?:'existing'|'new'}){
 const key=`hive-interest-review:2027:${source}:${communityId}:${userId}:${interestId}`;
 const [ready,setReady]=useState(false),[pending,setPending]=useState<Pending|null>(null),[choice,setChoice]=useState<Decision|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let active=true;setReady(false);void AsyncStorage.getItem(key).then(raw=>{const value=raw?JSON.parse(raw) as Pending:null;if(value&&(!value.id||typeof value.expected!=='number'||!Object.hasOwn(labels,value.decision)))throw Error('invalid');if(active){setPending(value);setReady(true)}}).catch(()=>{if(active)setError('Could not check an earlier review. Reopen this list to retry.')});return()=>{active=false}},[key]);
 async function save(){if(!ready||busy||(!pending&&!choice))return;const op=pending??{id:Crypto.randomUUID(),expected:version,decision:choice!};setBusy(true);setError('');try{
  const claim=await claimBoardWrite(key,op);setPending(claim.previous);if(!claim.claimed){setError('Retry the earlier review first.');return}
  const result=await (supabase as any).rpc(source==='new'?'hive_decide_new_annual_interest':'hive_decide_annual_interest',{p_community:communityId,p_vintage:2027,p_interest:interestId,p_decision:op.decision,p_expected:op.expected,p_operation:op.id});
  if(result.error?.code==='40001'){if(!await clearBoardWrite(key,op))throw Error('Pending review changed');setPending(null);setError('Another admin changed this review. Reload the list before deciding.');return}
  if(result.error||result.data!==op.expected+1)throw Error('unconfirmed');if(!await clearBoardWrite(key,op))throw Error('Pending review changed');setPending(null);setChoice(value=>value===op.decision?null:value);onUpdated();
 }catch{setError('Could not confirm this review. Retry the earlier change.')}finally{setBusy(false)}}
 return <View style={{gap:4}}><Text>2027 review: {labels[decision]??'Needs review'}</Text><Text style={{color:'#6c5a3b'}}>A review decision does not send an invitation or grant membership.</Text>{!!error&&<Text accessibilityRole="alert">{error}</Text>}{error.includes('Reload')&&<Pressable accessibilityRole="button" onPress={onUpdated} style={{minHeight:44,justifyContent:'center'}}><Text>Reload interest</Text></Pressable>}{ready&&!pending&&(['needs_review','approved_for_invite','not_moving_forward'] as Decision[]).filter(value=>value!==decision).map(value=><Pressable key={value} accessibilityRole="button" disabled={busy} onPress={()=>setChoice(value)} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:'#795817'}}>{labels[value]}</Text></Pressable>)}{choice&&!pending&&<Text>Confirm: {labels[choice]}?</Text>}{(pending||choice)&&<Pressable accessibilityRole="button" disabled={busy} onPress={()=>void save()} style={{minHeight:44,justifyContent:'center'}}><Text style={{fontWeight:'700',color:'#795817'}}>{pending?'Retry review change':'Confirm review decision'}</Text></Pressable>}</View>;
}
