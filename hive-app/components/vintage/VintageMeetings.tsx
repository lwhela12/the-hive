import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from '../ui/SafeArea';
import { AppHeader } from '../navigation';
import { VintageAvailability } from './VintageAvailability';
import { VintageMeetingUpdates } from './VintageMeetingUpdates';
import { VintageMeetingPackets } from './VintageMeetingPackets';
import { useAuth } from '../../lib/hooks/useAuth';
import { supabase } from '../../lib/supabase';

type Meeting={id:string;title:string;event_date:string;event_time:string|null;location:string|null;meet_link:string|null};
export function VintageMeetings(){
 const {communityId,session}=useAuth(),router=useRouter(),userId=session?.user.id;
 const key=`${userId??''}:${communityId??''}`;
 const [result,setResult]=useState<{key:string;rows:Meeting[]|null;error:boolean}|null>(null),[retry,setRetry]=useState(0),[openError,setOpenError]=useState(''),[openUpdates,setOpenUpdates]=useState<string|null>(null);
 useEffect(()=>{let active=true;setResult(null);setOpenError('');if(!communityId||!userId){setResult({key,rows:null,error:false});return()=>{active=false}}
  void (async()=>{try{
   const links=await (supabase as any).from('hive_vintage_event_links').select('event_id').eq('community_id',communityId).eq('vintage',2027);
   if(links.error||!Array.isArray(links.data)||links.data.length>1000)throw Error('unavailable');
   const ids=links.data.map((row:{event_id:string})=>row.event_id);if(!ids.length){if(active)setResult({key,rows:[],error:false});return;}
   const response=await supabase.from('events').select('id,title,event_date,event_time,location,meet_link').eq('community_id',communityId).eq('event_type','meeting').in('id',ids).or('status.is.null,status.eq.scheduled').order('event_date',{ascending:true});
   if(response.error||!Array.isArray(response.data))throw Error('unavailable');if(active)setResult({key,rows:response.data as Meeting[],error:false});
  }catch{if(active)setResult({key,rows:null,error:true})}})();return()=>{active=false}
 },[communityId,userId,key,retry]);
 const current=result?.key===key?result:null;
 return <SafeAreaView style={{flex:1,backgroundColor:'#f8f3e8'}} edges={['top']}><AppHeader title="Meetings" tone="wide"/><ScrollView contentContainerStyle={{padding:24,width:'100%',maxWidth:800,alignSelf:'center',gap:16}}>
 <Text accessibilityRole="header" style={{fontSize:24,fontWeight:'700',color:'#30291d'}}>Your HIVE meetings · 2027</Text>
 <Pressable accessibilityRole="button" onPress={()=>router.push('/meeting-helper' as never)} style={{minHeight:44,justifyContent:'center'}}><Text style={{fontWeight:'700',color:'#745019'}}>Open calendar preview</Text></Pressable><Text style={{color:'#6c5a3b'}}>The calendar is available here; other slides may show earlier HIVE information.</Text>
 {!current?<ActivityIndicator accessibilityLabel="Loading meetings"/>:current.rows===null?<View style={{gap:8}}><Text>{current.error?'Could not load meetings.':'Choose a HIVE to see meetings.'}</Text>{current.error&&<Pressable accessibilityRole="button" onPress={()=>setRetry(n=>n+1)} style={{minHeight:44,justifyContent:'center'}}><Text>Try again</Text></Pressable>}</View>:current.rows.length===0?<Text>No meetings have been linked to this HIVE year yet.</Text>:current.rows.map(meeting=><View key={meeting.id} style={{padding:16,borderRadius:12,backgroundColor:'#fffdf8',borderWidth:1,borderColor:'#dfd1b5',gap:5}}><Text style={{fontWeight:'700',fontSize:17,color:'#30291d'}}>{meeting.title}</Text><Text>{meeting.event_date}{meeting.event_time?` · ${meeting.event_time}`:''}</Text><Pressable accessibilityRole="link" onPress={()=>router.push({pathname:"/(app)/vintage-meeting-guide",params:{communityId,eventId:meeting.id}} as never)} style={{minHeight:44,justifyContent:"center"}}><Text style={{color:"#745019",fontWeight:"700"}}>Open meeting guide</Text></Pressable>{!!meeting.location&&<Text>{meeting.location}</Text>}<Pressable accessibilityRole="button" accessibilityState={{expanded:openUpdates===meeting.id}} onPress={()=>setOpenUpdates(current=>current===meeting.id?null:meeting.id)} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:'#745019'}}>Meeting updates {openUpdates===meeting.id?'▴':'▾'}</Text></Pressable>{openUpdates===meeting.id&&communityId&&userId&&<VintageMeetingUpdates key={`${key}:${meeting.id}`} communityId={communityId} userId={userId} eventId={meeting.id}/>}{!!meeting.meet_link&&/^https:\/\//i.test(meeting.meet_link)&&<Pressable accessibilityRole="link" onPress={()=>{setOpenError('');void Linking.openURL(meeting.meet_link!).catch(()=>setOpenError('Could not open the meeting link.'))}} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:'#745019'}}>Open meeting link</Text></Pressable>}</View>)}
 {!!openError&&<Text accessibilityRole="alert">{openError}</Text>}
 {communityId&&userId&&<VintageAvailability key={`availability:${key}`} communityId={communityId} userId={userId}/>}
 {communityId&&userId&&<VintageMeetingPackets key={key} communityId={communityId} vintage={2027} userId={userId}/>}
 <Text style={{color:'#6c5a3b'}}>Scheduling and invitations for 2027 are still being connected.</Text>
 </ScrollView></SafeAreaView>;
}
