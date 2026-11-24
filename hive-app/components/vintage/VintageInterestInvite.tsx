import {useEffect,useState} from 'react';
import {Pressable,Text,TextInput,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import * as Crypto from 'expo-crypto';
import {supabase} from '../../lib/supabase';
import {claimFeedbackAttempt,clearFeedbackAttempt} from '../../lib/vintageFeedbackStorage';
import {appOrigin,expiryFor} from './VintageInvitations';

type Pending={body:{operation_id:string;expected:number;expires:string;preview:boolean}};
export function VintageInterestInvite({communityId,userId,interestId,decision,version,onChanged}:{communityId:string;userId:string;interestId:string;decision:string;version:number;onChanged:()=>void}){
 const key=`hive-interest-invite:2027:${communityId}:${userId}:${interestId}`,origin=appOrigin();
 const [ready,setReady]=useState(false),[pending,setPending]=useState<Pending|null>(null),[busy,setBusy]=useState(false),[expiry,setExpiry]=useState(''),[preview,setPreview]=useState(false),[token,setToken]=useState<string|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{let active=true;setReady(false);setError('');void AsyncStorage.getItem(key).then(raw=>{
  const value=raw?JSON.parse(raw) as Pending:null;if(value&&(!value.body?.operation_id||!Number.isInteger(value.body.expected)||typeof value.body.expires!=='string'||typeof value.body.preview!=='boolean'))throw Error('invalid');
  if(active){setPending(value);setReady(true)}
 }).catch(()=>{if(active)setError('Could not check an earlier invitation request. Reopen this list to retry.')});return()=>{active=false}},[key]);
 async function create(){if(!ready||busy||(!pending&&(decision!=='approved_for_invite'||!origin)))return;
  const expires=pending?.body.expires??expiryFor(expiry);if(!expires||(!pending&&Date.parse(expires)>Date.now()+90*86400000)){setError('Enter a future expiration date within 90 days as YYYY-MM-DD.');return}
  const op:Pending=pending??{body:{operation_id:Crypto.randomUUID(),expected:version,expires,preview}};
  let sending=false;setBusy(true);setError('');setNotice('');try{
   if(!await claimFeedbackAttempt(key,op)){setError('Another invitation request is pending on this device. Reopen this list.');return}setPending(op);sending=true;
   const result=await (supabase as any).rpc('hive_invite_from_new_annual_interest',{p_community:communityId,p_vintage:2027,p_interest:interestId,p_expected:op.body.expected,p_operation:op.body.operation_id,p_expires:op.body.expires,p_preview:op.body.preview});
   if(['40001','23505'].includes(result.error?.code)){
    if(!await clearFeedbackAttempt(key,op.body.operation_id))throw Error('storage changed');setPending(null);
    setError(result.error.code==='40001'?'The approval changed. Reload the request before inviting.':'An invitation for this email is already pending. Review it under 2027 invitations.');return;
   }
   if(result.error||typeof result.data!=='string')throw Error('unconfirmed');
   if(!await clearFeedbackAttempt(key,op.body.operation_id))throw Error('storage changed');setPending(null);setToken(result.data);setNotice('Invitation created. No message was sent.');
  }catch{setError(sending?'Could not confirm the invitation. Retry the earlier request.':'Could not prepare the invitation on this device. No invitation was created.')}finally{setBusy(false)}
 }
 async function copy(){if(!token||!origin)return;try{await Clipboard.setStringAsync(`${origin}/annual-invite?token=${encodeURIComponent(token)}`);setNotice('Invitation link copied. No message was sent.')}catch{setError('Could not copy the link. Find it under 2027 invitations.')}}
 if(ready&&!pending&&decision!=='approved_for_invite'&&!token)return null;
 return <View style={{gap:6,marginTop:8}}><Text style={{color:'#6c5a3b'}}>Create a link for this approved request. No message is sent, and membership begins only after acceptance.</Text>
 {!origin&&<Text accessibilityRole="alert">The 2027 app address is not configured, so new invitation links cannot be created yet.</Text>}
 {ready&&!pending&&!token&&decision==='approved_for_invite'&&<><TextInput accessibilityLabel="Interest invitation expiration date" value={expiry} onChangeText={setExpiry} placeholder="Expires · YYYY-MM-DD" maxLength={10} style={{borderWidth:1,borderColor:'#b8a987',borderRadius:8,padding:10,minHeight:44}}/><Pressable accessibilityRole="checkbox" accessibilityState={{checked:preview}} onPress={()=>setPreview(v=>!v)} style={{minHeight:44,justifyContent:'center'}}><Text>{preview?'☑':'☐'} Allow access before January 1</Text></Pressable></>}
 {ready&&!token&&(!!pending||decision==='approved_for_invite')&&<Pressable accessibilityRole="button" disabled={busy||(!pending&&!origin)} onPress={()=>void create()} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:'#795817',fontWeight:'700'}}>{busy?'Saving…':pending?'Retry earlier invitation':'Create invitation for this request'}</Text></Pressable>}
 {!!token&&!!origin&&<Pressable accessibilityRole="button" onPress={()=>void copy()} style={{minHeight:44,justifyContent:'center'}}><Text>Copy invitation link</Text></Pressable>}{!!notice&&<Text accessibilityLiveRegion="polite">{notice}</Text>}{!!error&&<Text accessibilityRole="alert">{error}</Text>}{error.includes('approval changed')&&<Pressable accessibilityRole="button" onPress={onChanged} style={{minHeight:44,justifyContent:'center'}}><Text>Reload request</Text></Pressable>}
 </View>;
}
