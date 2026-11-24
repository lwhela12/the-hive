import {useEffect,useState} from 'react';
import {ActivityIndicator,Pressable,Text,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import {supabase} from '../../lib/supabase';
import {claimBoardWrite,clearBoardWrite} from '../../lib/vintageBoardWriteStorage';
type Member={user_id:string;display_name:string;membership_state:string};
type Pending={id:string;expected:string|null;member:string|null};
export function VintageTreasurer({communityId,userId,members}:{communityId:string;userId:string;members:Member[]}){
 const storageKey=`hive-treasurer:2027:${communityId}:${userId}`;
 const [ready,setReady]=useState(false),[current,setCurrent]=useState<string|null>(null),[pending,setPending]=useState<Pending|null>(null),[choice,setChoice]=useState<string|null|undefined>(undefined),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{setChoice(undefined)},[storageKey]);
 useEffect(()=>{let active=true;setReady(false);setError('');void (async()=>{try{
  const [stored,result]=await Promise.all([AsyncStorage.getItem(storageKey),(supabase as any).rpc('hive_annual_treasurer',{p_community:communityId,p_vintage:2027})]);
  if(result.error||!(result.data===null||typeof result.data==='string'))throw Error('unavailable');
  const item=stored?JSON.parse(stored) as Pending:null;
  if(item&&(!item.id||!(item.expected===null||typeof item.expected==='string')||!(item.member===null||typeof item.member==='string')))throw Error('invalid');
  if(active){setCurrent(result.data);setPending(item);setReady(true)}
 }catch{if(active)setError('Could not load the treasurer role.')}})();return()=>{active=false}},[storageKey,communityId,retry]);
 async function save(){if(!ready||busy||(!pending&&choice===undefined))return;const operation=pending??{id:Crypto.randomUUID(),expected:current,member:choice??null};setBusy(true);setError('');setNotice('');try{
  const claim=await claimBoardWrite(storageKey,operation);setPending(claim.previous);if(!claim.claimed){setError('Retry the earlier role change first.');return}
  const result=await (supabase as any).rpc('hive_set_annual_treasurer',{p_community:communityId,p_vintage:2027,p_expected:operation.expected,p_member:operation.member,p_operation:operation.id});
  if(result.error?.code==='40001'){if(!await clearBoardWrite(storageKey,operation))throw Error('Pending role change changed');setPending(null);setError('The treasurer changed elsewhere. Refresh before choosing again.');return}
  if(result.error||result.data!==true)throw Error('unconfirmed');
  if(!await clearBoardWrite(storageKey,operation))throw Error('Pending role change changed');setPending(null);setChoice(value=>value===operation.member?undefined:value);setNotice('Treasurer role saved.');setRetry(n=>n+1);
 }catch{setError('Could not confirm the role change. Retry the earlier request.')}finally{setBusy(false)}}
 const name=members.find(m=>m.user_id===current)?.display_name??'No one selected';
 return <View style={{gap:8,padding:16,backgroundColor:'#fffdf8',borderRadius:12}}><Text accessibilityRole="header" style={{fontSize:18,fontWeight:'700'}}>2027 treasurer</Text><Text>{ready?name:'Loading role…'}</Text><Text style={{color:'#6c5a3b'}}>This assigns the HIVE role. The 2027 Honey Pot and financial access are not connected yet.</Text>{!ready&&!error&&<ActivityIndicator accessibilityLabel="Loading treasurer"/>}{!!error&&<><Text accessibilityRole="alert">{error}</Text>{!pending&&<Pressable accessibilityRole="button" onPress={()=>setRetry(n=>n+1)} style={{minHeight:44,justifyContent:'center'}}><Text>Refresh role</Text></Pressable>}</>}{ready&&!pending&&members.filter(m=>m.membership_state==='active'&&m.user_id!==current).map(m=><Pressable key={m.user_id} accessibilityRole="button" disabled={busy} onPress={()=>setChoice(m.user_id)} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:'#795817'}}>Choose {m.display_name}</Text></Pressable>)}{ready&&!pending&&current&&<Pressable accessibilityRole="button" disabled={busy} onPress={()=>setChoice(null)} style={{minHeight:44,justifyContent:'center'}}><Text>Clear treasurer</Text></Pressable>}{ready&&!pending&&choice!==undefined&&<Text>Confirm: {choice===null?'leave the role unassigned':`choose ${members.find(m=>m.user_id===choice)?.display_name??'this member'}`}?</Text>}{(pending||choice!==undefined)&&<Pressable accessibilityRole="button" disabled={busy} onPress={()=>void save()} style={{minHeight:44,justifyContent:'center'}}><Text style={{fontWeight:'700',color:'#795817'}}>{pending?'Retry role change':'Confirm role change'}</Text></Pressable>}{!!notice&&<Text accessibilityLiveRegion="polite">{notice}</Text>}</View>;
}
