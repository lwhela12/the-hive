import {useEffect,useState} from 'react';
import {ActivityIndicator,Pressable,Text,View} from 'react-native';
import {useRouter} from 'expo-router';
import {supabase} from '../../lib/supabase';

/** The monthly topic is selected from the meeting date, not the viewer's clock. */
export function VintageMeetingHelp({communityId,userId,eventId,eventDate}:{communityId:string;userId:string;eventId:string;eventDate:string}){
 const router=useRouter(),scope=`${communityId}:${userId}:${eventId}:${eventDate}`;
 const [attempt,setAttempt]=useState(0),[result,setResult]=useState<{scope:string;postId:string|null;failed:boolean}|null>(null);
 useEffect(()=>{let active=true;const match=/^2027-(0[1-9]|1[0-2])-\d{2}$/.exec(eventDate);setResult(null);
  if(!match){setResult({scope,postId:null,failed:false});return()=>{active=false}}
  void (async()=>{try{
   const board=await (supabase as any).from('hive_vintage_boards').select('id').eq('vintage',2027).eq('board_key','help').maybeSingle();
   if(board.error)throw board.error;if(!board.data){if(active)setResult({scope,postId:null,failed:false});return}
   const post=await (supabase as any).from('hive_vintage_board_posts').select('id').eq('board_id',board.data.id).eq('help_month',Number(match[1])).is('archived_at',null).maybeSingle();
   if(post.error)throw post.error;if(active)setResult({scope,postId:post.data?.id??null,failed:false});
  }catch{if(active)setResult({scope,postId:null,failed:true})}})();return()=>{active=false};
 },[scope,eventDate,attempt]);
 const current=result?.scope===scope?result:null;
 return <View style={{gap:8}}><Text>Discuss the current service focus and how members can take part.</Text>{!current?<ActivityIndicator accessibilityLabel="Loading HIVE Help discussion"/>:current.failed?<><Text accessibilityRole="alert">Could not load this month's discussion.</Text><Pressable accessibilityRole="button" onPress={()=>setAttempt(n=>n+1)} style={{minHeight:44,justifyContent:'center'}}><Text>Try again</Text></Pressable></>:current.postId?<Pressable accessibilityRole="link" onPress={()=>router.push({pathname:'/(app)/board',params:{board:'help',postId:current.postId!}} as never)} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:'#795817',fontWeight:'700'}}>Open this month's HIVE Help discussion</Text></Pressable>:<Text>This month's discussion is not available yet.</Text>}</View>;
}
