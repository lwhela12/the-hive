import {useEffect,useState} from 'react';
import {Pressable,Text,TextInput,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import {supabase} from '../../lib/supabase';
import {claimFeedbackAttempt,clearFeedbackAttempt} from '../../lib/vintageFeedbackStorage';

type State='approved'|'declined'|'completed';
type Review={state:State;note:string;version:number};
type HistoryEntry={state:State;note:string;version:number;recorded_at:string};
type Pending={body:{operation_id:string;state:State;note:string;expected:number}};
const labels:Record<State,string>={approved:'Approved for work',declined:'Not approved',completed:'Completed'};

export function VintageFeedbackReview({communityId,userId,feedbackId}:{communityId:string;userId:string;feedbackId:string}){
 const key=`hive-feedback-review:2027:${communityId}:${userId}:${feedbackId}`;
 const [review,setReview]=useState<Review|null>(null),[pending,setPending]=useState<Pending|null>(null),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[note,setNote]=useState(''),[choice,setChoice]=useState<State|null>(null),[attempt,setAttempt]=useState(0);
 const [history,setHistory]=useState<HistoryEntry[]|null>(null),[historyMore,setHistoryMore]=useState(false),[historyBusy,setHistoryBusy]=useState(false),[historyError,setHistoryError]=useState('');
 useEffect(()=>{setHistory(null);setHistoryMore(false);setHistoryError('')},[key,attempt]);
 useEffect(()=>{let active=true;setReady(false);setError('');void (async()=>{try{
  const raw=await AsyncStorage.getItem(key);const saved=raw?JSON.parse(raw) as Pending:null;
  if(saved&&(!saved.body?.operation_id||!Object.hasOwn(labels,saved.body.state)||typeof saved.body.note!=='string'||!Number.isInteger(saved.body.expected)))throw Error('invalid pending');
  const result=await (supabase as any).rpc('hive_annual_feedback_review',{p_community:communityId,p_feedback:feedbackId});
  if(result.error||!Array.isArray(result.data)||result.data.length>1)throw Error('load');
  const row=result.data[0]??null;if(row&&(!Object.hasOwn(labels,row.state)||typeof row.note!=='string'||!Number.isInteger(row.version)))throw Error('invalid review');
  if(active){setReview(row);setPending(saved);setChoice(null);setNote('');setReady(true)}
 }catch{if(active)setError('Could not load this review. Try again.')}})();return()=>{active=false}},[key,communityId,feedbackId,attempt]);
 async function save(){if(!ready||busy||(!pending&&!choice))return;
  const op:Pending=pending??{body:{operation_id:Crypto.randomUUID(),state:choice!,note:note.trim(),expected:review?.version??0}};
  if(!op.body.note||op.body.note.length>2000){setError('Add a note of up to 2,000 characters.');return}
  let sending=false;setBusy(true);setError('');try{
   if(!await claimFeedbackAttempt(key,op)){setError('Another review is pending on this device. Reload to see it.');return}
   setPending(op);
   sending=true;const result=await (supabase as any).rpc('hive_set_annual_feedback_review',{p_community:communityId,p_feedback:feedbackId,p_expected_version:op.body.expected,p_state:op.body.state,p_note:op.body.note,p_operation:op.body.operation_id});
   if(result.error?.code==='40001'){
    if(!await clearFeedbackAttempt(key,op.body.operation_id))throw Error('storage changed');
    setPending(null);setError('This review changed elsewhere. Reload before deciding.');return;
   }
   if(result.error||result.data!==op.body.expected+1)throw Error('unconfirmed');
   if(!await clearFeedbackAttempt(key,op.body.operation_id))throw Error('storage changed');
   setPending(null);setAttempt(n=>n+1);
  }catch{setError(sending?'Could not confirm the change. Retry the earlier review.':'Could not prepare the review on this device. No change was sent.')}finally{setBusy(false)}
 }
 async function loadHistory(older=false){if(historyBusy)return;setHistoryBusy(true);setHistoryError('');try{
  const cursor=older&&history?.length?history[history.length-1].version:null;
  const result=await (supabase as any).rpc('hive_annual_feedback_review_history',{p_community:communityId,p_feedback:feedbackId,p_before_version:cursor});
  if(result.error||!Array.isArray(result.data)||result.data.some((item:HistoryEntry)=>!Object.hasOwn(labels,item.state)||typeof item.note!=='string'||!Number.isInteger(item.version)||typeof item.recorded_at!=='string'))throw Error('history');
  setHistory(previous=>older?[...(previous??[]),...result.data]:result.data);setHistoryMore(result.data.length===20);
 }catch{setHistoryError('Could not load review history. Try again.')}finally{setHistoryBusy(false)}}
 const options:State[]=review?.state==='approved'?['completed','declined']:review?.state==='declined'||review?.state==='completed'?['approved']:['approved','declined'];
 return <View style={{gap:6,marginTop:8}}><Text style={{fontWeight:'700'}}>Review: {review?labels[review.state]:'Needs review'}</Text>{review&&<Text selectable>{review.note}</Text>}<Text style={{color:'#6c5a3b'}}>Approval records your decision; it does not assign or complete the work.</Text>
 {!!error&&<Text accessibilityRole="alert">{error}</Text>}{!!error&&!pending&&<Pressable accessibilityRole="button" onPress={()=>setAttempt(n=>n+1)} style={{minHeight:44,justifyContent:'center'}}><Text>Reload review</Text></Pressable>}
 {ready&&!pending&&options.map(value=><Pressable key={value} accessibilityRole="button" accessibilityState={{selected:choice===value,disabled:busy}} disabled={busy} onPress={()=>setChoice(value)} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:'#745019',fontWeight:choice===value?'700':'400'}}>{value==='approved'&&review?.state==='completed'?'Reopen for work':labels[value]}</Text></Pressable>)}
 {ready&&!pending&&!!choice&&<TextInput accessibilityLabel={choice==='completed'?'Completion note':'Review note'} value={note} onChangeText={setNote} placeholder={choice==='completed'?'What was done and how was it checked?':review?'Why are you changing this decision?':'Add a note about this decision'} multiline maxLength={2000} style={{borderWidth:1,borderColor:'#b8a987',borderRadius:8,padding:10,minHeight:60}}/>}
 {ready&&(!!pending||!!choice)&&<Pressable accessibilityRole="button" disabled={busy} onPress={()=>void save()} style={{minHeight:44,justifyContent:'center'}}><Text style={{fontWeight:'700',color:'#745019'}}>{busy?'Saving…':pending?'Retry earlier review':'Save review'}</Text></Pressable>}
 {ready&&!!review&&<Pressable accessibilityRole="button" disabled={historyBusy} onPress={()=>history?setHistory(null):void loadHistory()} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:'#745019'}}>{history?'Hide review history':'Show review history'}</Text></Pressable>}
 {history?.map(item=><View key={item.version} style={{paddingLeft:10,borderLeftWidth:2,borderColor:'#dfd1b5'}}><Text style={{fontWeight:'700'}}>{labels[item.state]} · {new Date(item.recorded_at).toLocaleString()}</Text><Text selectable>{item.note}</Text></View>)}
 {historyMore&&history&&<Pressable accessibilityRole="button" disabled={historyBusy} onPress={()=>void loadHistory(true)} style={{minHeight:44,justifyContent:'center'}}><Text>Load older decisions</Text></Pressable>}{!!historyError&&<Text accessibilityRole="alert">{historyError}</Text>}
 </View>;
}
