import {useEffect,useState} from 'react';
import {ActivityIndicator,Pressable,Text,View} from 'react-native';
import {useRouter} from 'expo-router';
import {supabase} from '../../lib/supabase';
import {VintageHelpCurrentFocus} from './VintageHelpCurrentFocus';

/** The monthly topic is selected from the meeting date, not the viewer's clock. */
export function VintageMeetingHelp({communityId,userId,eventId,eventDate}:{communityId:string;userId:string;eventId:string;eventDate:string}){
 const router=useRouter(),scope=`${communityId}:${userId}:${eventId}:${eventDate}`;
 const [attempt,setAttempt]=useState(0),[result,setResult]=useState<{scope:string;postId:string|null;failed:boolean;notes:{area:'legacy'|'tech';content:string}[]|null}|null>(null);
 useEffect(()=>{let active=true;const match=/^2027-(0[1-9]|1[0-2])-\d{2}$/.exec(eventDate);setResult(null);
  if(!match){setResult({scope,postId:null,failed:false,notes:[]});return()=>{active=false}}
  void (async()=>{try{
   const board=await (supabase as any).from('hive_vintage_boards').select('id').eq('vintage',2027).eq('board_key','help').maybeSingle();
   if(board.error)throw board.error;if(!board.data){if(active)setResult({scope,postId:null,failed:false,notes:[]});return}
   const post=await (supabase as any).from('hive_vintage_board_posts').select('id').eq('board_id',board.data.id).eq('help_month',Number(match[1])).is('archived_at',null).maybeSingle();
   if(post.error)throw post.error;if(!post.data){if(active)setResult({scope,postId:null,failed:false,notes:[]});return}
   const notes=await (supabase as any).rpc('hive_vintage_help_notes',{p_community:communityId,p_month:Number(match[1])});
   if(active)setResult({scope,postId:post.data.id,failed:false,notes:!notes.error&&Array.isArray(notes.data)?notes.data:null});
  }catch{if(active)setResult({scope,postId:null,failed:true,notes:null})}})();return()=>{active=false};
 },[scope,communityId,eventDate,attempt]);
 const current=result?.scope===scope?result:null;
 return <View style={{gap:8}}><Text>Discuss the current service focus and how members can take part.</Text>{!current?<ActivityIndicator accessibilityLabel="Loading HIVE Help discussion"/>:current.failed?<><Text accessibilityRole="alert">Could not load this month's discussion.</Text><Pressable accessibilityRole="button" onPress={()=>setAttempt(n=>n+1)} style={{minHeight:44,justifyContent:'center'}}><Text>Try again</Text></Pressable></>:current.postId?<><VintageHelpCurrentFocus communityId={communityId} userId={userId} month={Number(eventDate.slice(5,7))}/><Text style={{fontWeight:"700"}}>Recent Help notes</Text>{current.notes===null?<><Text accessibilityRole="alert">Could not load the notes. You can still open the discussion.</Text><Pressable accessibilityRole="button" onPress={()=>setAttempt(n=>n+1)} style={{minHeight:44,justifyContent:"center"}}><Text>Try loading notes again</Text></Pressable></>:current.notes.length?current.notes.map((note,index)=><View key={index} style={{gap:3}}><Text style={{fontWeight:"700"}}>{note.area==='legacy'?'Legacy focus note':'Tech adaptation note'}</Text><Text>{note.content.replace(note.area==='legacy'?/^Legacy focus:\s*/:/^Tech adaptation:\s*/,'')}</Text></View>):<Text>No meeting notes have been shared here yet.</Text>}<Pressable accessibilityRole="link" onPress={()=>router.push({pathname:'/(app)/board',params:{communityId,board:'help',postId:current.postId!}} as never)} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:'#795817',fontWeight:'700'}}>Open this month's HIVE Help discussion</Text></Pressable></>:<Text>This month's discussion is not available yet.</Text>}</View>;
}
