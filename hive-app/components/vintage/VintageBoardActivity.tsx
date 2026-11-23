import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';

type Activity={kind:'post'|'reply';board_key:'help'|'approved'|'discussion';post_id:string;reply_id:string|null;title:string;occurred_at:string};
/** Activity stays available regardless of notification preferences. */
export function VintageBoardActivity({communityId,userId}:{communityId:string;userId:string}) {
 const router=useRouter(),key=`${communityId}:${userId}`, [open,setOpen]=useState(false),[attempt,setAttempt]=useState(0);
 const [result,setResult]=useState<{key:string;rows:Activity[]|null;failed:boolean}|null>(null);
 useFocusEffect(useCallback(()=>{let active=true;setResult(null);void (async()=>{try {
  const {data,error}=await (supabase as any).rpc('hive_vintage_board_activity',{p_community:communityId,p_vintage:2027});
  if(error||!Array.isArray(data))throw Error('Activity unavailable');
  if(active)setResult({key,rows:data as Activity[],failed:false});
 }catch{if(active)setResult({key,rows:null,failed:true})}})();return()=>{active=false}},[communityId,key,attempt]));
 const current=result?.key===key?result:null;
 return <View style={{paddingHorizontal:20,paddingVertical:8}}><Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>setOpen(value=>!value)} style={{minHeight:44,justifyContent:'center'}}><Text style={{fontWeight:'700',color:'#6c521a'}}>Recent board activity {open?'▴':'▾'}</Text></Pressable>
 {open&&<View style={{gap:6}}><Text style={{color:'#6c5a3b'}}>Posts and replies from this HIVE’s shared boards.</Text>{!current?<ActivityIndicator accessibilityLabel="Loading board activity"/>:current.failed?<><Text accessibilityRole="alert">Could not load board activity.</Text><Pressable accessibilityRole="button" onPress={()=>setAttempt(n=>n+1)} style={{minHeight:44,justifyContent:'center'}}><Text>Try again</Text></Pressable></>:!current.rows?.length?<Text>No board activity yet.</Text>:<ScrollView style={{maxHeight:200}} nestedScrollEnabled>{current.rows.map(row=><Pressable key={`${row.kind}:${row.reply_id??row.post_id}`} accessibilityRole="link" onPress={()=>router.push({pathname:'/(app)/board',params:{board:row.board_key,postId:row.post_id,...(row.reply_id?{replyId:row.reply_id}:{})}} as never)} style={{minHeight:44,paddingVertical:8,borderBottomWidth:1,borderColor:'#dfd1b5'}}><Text style={{color:'#30291d'}}>{row.kind==='reply'?'Reply in':'Post:'} {row.title}</Text><Text style={{color:'#6c5a3b',fontSize:12}}>{new Date(row.occurred_at).toLocaleDateString()}</Text></Pressable>)}</ScrollView>}</View>}
 </View>;
}
