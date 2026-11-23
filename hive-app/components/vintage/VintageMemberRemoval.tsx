import {useEffect,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import {supabase} from '../../lib/supabase';
export function VintageMemberRemoval({communityId,actorId,memberId,revoked,onRemoved}:{communityId:string;actorId:string;memberId:string;revoked:boolean;onRemoved:()=>void}){
 const key=`hive-removal:2027:${communityId}:${actorId}:${memberId}`, [operation,setOperation]=useState<string|null>(null),[ready,setReady]=useState(false),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let active=true;setReady(false);void AsyncStorage.getItem(key).then(value=>{if(active){setOperation(value);setReady(true)}}).catch(()=>{if(active)setError('Could not check an earlier removal request.')});return()=>{active=false}},[key]);
 async function remove(){if(!ready||busy)return;if(!operation&&!confirm){setConfirm(true);return}const id=operation??Crypto.randomUUID();setBusy(true);setError('');try{await AsyncStorage.setItem(key,id);setOperation(id);const result=await (supabase as any).rpc('hive_remove_annual_member',{p_community:communityId,p_vintage:2027,p_member:memberId,p_operation:id});if(result.error||typeof result.data!=='string')throw Error('unconfirmed');await AsyncStorage.removeItem(key);setOperation(null);onRemoved()}catch{setError('Could not confirm the removal. Retry the earlier request.')}finally{setBusy(false)}}
 if (revoked && ready && !operation) return null;
 return <View style={{gap:5}}>{confirm&&!operation&&<Text style={{color:'#6c5a3b'}}>This stops 2027 HIVE access. Drive and other external access will remain pending until checked separately.</Text>}{!!error&&<Text accessibilityRole="alert">{error}</Text>}<Pressable accessibilityRole="button" disabled={!ready||busy} onPress={()=>void remove()} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:'#8a3427',fontWeight:'700'}}>{operation?'Retry removal':confirm?'Confirm 2027 HIVE removal':'Remove 2027 HIVE access'}</Text></Pressable>{confirm&&!operation&&<Pressable accessibilityRole="button" onPress={()=>setConfirm(false)} style={{minHeight:44,justifyContent:'center'}}><Text>Cancel</Text></Pressable>}</View>;
}
