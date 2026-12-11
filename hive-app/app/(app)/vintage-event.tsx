import {useEffect,useState} from 'react';
import {ActivityIndicator,Pressable,ScrollView,Text,View} from 'react-native';
import {useLocalSearchParams,useRouter} from 'expo-router';
import {useAuth} from '../../lib/hooks/useAuth';
import {useVintageLinkedCommunity} from '../../lib/useVintageLinkedCommunity';
import {supabase} from '../../lib/supabase';
import {SafeAreaView} from '../../components/ui/SafeArea';
import {AppHeader} from '../../components/navigation';
import {formatDateMedium,formatDateRangeShort,formatTime,formatTimeRange} from '../../lib/dateUtils';

type Detail={id:string;title:string;event_date:string;end_date:string|null;event_time:string|null;end_time:string|null;location:string|null;description:string|null;helpPostId:string|null};
export default function VintageEvent(){
 const params=useLocalSearchParams<{eventId?:string|string[];communityId?:string|string[]}>(),eventId=typeof params.eventId==='string'?params.eventId:'',router=useRouter();
 const linkState=useVintageLinkedCommunity(params.communityId);
 const {communityId,session}=useAuth(),scope=`${session?.user.id??''}:${communityId??''}:${eventId}`;
 const [attempt,setAttempt]=useState(0),[result,setResult]=useState<{scope:string;event:Detail|null;failed:boolean}|null>(null);
 useEffect(()=>{let active=true;setResult(null);if(linkState!=='ready'||!communityId||!session?.user.id||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(eventId)){setResult({scope,event:null,failed:false});return()=>{active=false}}
  void (async()=>{try{
   const link=await (supabase as any).from('hive_vintage_event_links').select('event_id').eq('event_id',eventId).eq('community_id',communityId).eq('vintage',2027).maybeSingle();
   if(link.error)throw link.error;if(!link.data){if(active)setResult({scope,event:null,failed:false});return}
   const [event,help]=await Promise.all([supabase.from('events').select('id,title,event_date,end_date,event_time,end_time,location,description').eq('id',eventId).eq('community_id',communityId).or('status.is.null,status.eq.scheduled').maybeSingle(),supabase.from('hive_vintage_help_event_links').select('post_id').eq('event_id',eventId).maybeSingle()]);
   if(event.error||help.error)throw event.error??help.error;
   if(active)setResult({scope,event:event.data?{...event.data,helpPostId:help.data?.post_id??null} as Detail:null,failed:false});
  }catch{if(active)setResult({scope,event:null,failed:true})}})();return()=>{active=false}
 },[communityId,session?.user.id,eventId,scope,attempt,linkState]);
 const current=result?.scope===scope?result:null;
 return <SafeAreaView style={{flex:1,backgroundColor:'#f8f3e8'}} edges={['top']}><AppHeader title="Calendar"/><ScrollView contentContainerStyle={{padding:24,gap:14,maxWidth:800,width:'100%',alignSelf:'center'}}><Pressable accessibilityRole="button" onPress={()=>router.back()} style={{minHeight:44,justifyContent:'center'}}><Text>Back</Text></Pressable>{linkState==='loading'?<ActivityIndicator accessibilityLabel="Opening HIVE"/>:linkState==='unavailable'?<Text>This HIVE is not available to your account.</Text>:!current?<ActivityIndicator accessibilityLabel="Loading event"/>:current.failed?<><Text accessibilityRole="alert">Could not load this event.</Text><Pressable accessibilityRole="button" onPress={()=>setAttempt(n=>n+1)} style={{minHeight:44,justifyContent:'center'}}><Text>Try again</Text></Pressable></>:!current.event?<Text>This event is not available in the selected HIVE.</Text>:<View style={{gap:10}}><Pressable accessibilityRole="link" onPress={()=>router.push({pathname:'/(app)/meeting-helper',params:{communityId}} as never)} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:'#795817',fontWeight:'700'}}>Open HIVE calendar</Text></Pressable><Text accessibilityRole="header" style={{fontSize:24,fontWeight:'700',color:'#30291d'}}>{current.event.title}</Text><Text>{current.event.end_date&&current.event.end_date!==current.event.event_date?`${formatDateRangeShort(current.event.event_date,current.event.end_date)}${current.event.event_time?` · ${formatTimeRange(current.event.event_time,current.event.end_time)}`:''}`:`${formatDateMedium(current.event.event_date)}${current.event.event_time?` · ${current.event.end_time?formatTimeRange(current.event.event_time,current.event.end_time):formatTime(current.event.event_time)}`:''}`}</Text>{!!current.event.location&&<Text>{current.event.location}</Text>}{!!current.event.description&&<Text>{current.event.description}</Text>}{!!current.event.helpPostId&&<Pressable accessibilityRole="link" onPress={()=>router.push({pathname:'/(app)/board',params:{communityId,board:'help',postId:current.event!.helpPostId}} as never)} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:'#795817',fontWeight:'700'}}>Open HIVE Help discussion</Text></Pressable>}</View>}</ScrollView></SafeAreaView>;
}
