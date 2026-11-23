import {useEffect,useState} from 'react';
import {ActivityIndicator,Pressable,Text,View} from 'react-native';
import {useRouter} from 'expo-router';
import {supabase} from '../../lib/supabase';

type Event={id:string;title:string;event_date:string;event_time:string|null;event_type:string|null};
/** Show the selected year's community events from the date of this meeting. */
export function VintageMeetingEvents({communityId,userId,eventId,eventDate}:{communityId:string;userId:string;eventId:string;eventDate:string}){
 const router=useRouter(),scope=`${communityId}:${userId}:${eventId}:${eventDate}`;
 const [attempt,setAttempt]=useState(0),[result,setResult]=useState<{scope:string;rows:Event[]|null;failed:boolean}|null>(null);
 useEffect(()=>{let active=true;setResult(null);if(!/^2027-(0[1-9]|1[0-2])-\d{2}$/.test(eventDate)){setResult({scope,rows:[],failed:false});return()=>{active=false}}
  void (async()=>{try{
   const links=await (supabase as any).from('hive_vintage_event_links').select('event_id').eq('community_id',communityId).eq('vintage',2027);
   if(links.error||!Array.isArray(links.data)||links.data.length>1000)throw Error('unavailable');
   const ids=links.data.map((row:{event_id:string})=>row.event_id).filter((id:string)=>id!==eventId);
   if(!ids.length){if(active)setResult({scope,rows:[],failed:false});return}
   const events=await supabase.from('events').select('id,title,event_date,event_time,event_type').eq('community_id',communityId).in('id',ids).gte('event_date',eventDate).lte('event_date','2027-12-31').or('status.is.null,status.eq.scheduled').order('event_date',{ascending:true});
   if(events.error||!Array.isArray(events.data))throw Error('unavailable');
   const rows=(events.data as Event[]).filter(row=>row.event_type!=='meeting').slice(0,25);if(active)setResult({scope,rows,failed:false});
  }catch{if(active)setResult({scope,rows:null,failed:true})}})();return()=>{active=false};
 },[scope,communityId,eventId,eventDate,attempt]);
 const current=result?.scope===scope?result:null;
 return <View style={{gap:8}}>{!current?<ActivityIndicator accessibilityLabel="Loading community events"/>:current.failed?<><Text accessibilityRole="alert">Could not load community events.</Text><Pressable accessibilityRole="button" onPress={()=>setAttempt(n=>n+1)} style={{minHeight:44,justifyContent:'center'}}><Text>Try again</Text></Pressable></>:!current.rows?.length?<Text>No community events are listed from this meeting date.</Text>:current.rows.map(event=><Pressable key={event.id} accessibilityRole="link" onPress={()=>router.push({pathname:'/(app)/vintage-event',params:{eventId:event.id}} as never)} style={{minHeight:44,paddingVertical:7}}><Text style={{color:'#795817',fontWeight:'700'}}>{event.title}</Text><Text>{event.event_date}{event.event_time?` · ${event.event_time}`:''}</Text></Pressable>)}</View>;
}
