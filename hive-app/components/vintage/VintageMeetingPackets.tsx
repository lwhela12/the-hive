import {useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Linking,Pressable,Text,View} from 'react-native';
import {supabase} from '../../lib/supabase';
type Packet={meeting_id:string;meeting_date:string;packet_url:string};
export function VintageMeetingPackets({communityId,vintage,userId}:{communityId:string;vintage:number;userId:string}) {
 const scope=`${userId}:${communityId}:${vintage}`,scopeRef=useRef(scope);scopeRef.current=scope;
 const [packets,setPackets]=useState<Packet[]>([]),[busy,setBusy]=useState(false),[more,setMore]=useState(false),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 async function load(cursor:Packet|null){
  setBusy(true);setError('');
  try {const {data,error:failure}=await supabase.rpc('hive_vintage_packet_page',{p_community:communityId,p_vintage:vintage,p_before_date:cursor?.meeting_date??null,p_before_id:cursor?.meeting_id??null});if(failure)throw failure;if(scopeRef.current!==scope)return;const rows=data??[];setPackets(old=>cursor?[...old,...rows.filter(row=>!old.some(item=>item.meeting_id===row.meeting_id))]:rows);setMore(rows.length===20)}
  catch {if(scopeRef.current===scope)setError('Could not load meeting packets.')}
  finally {if(scopeRef.current===scope)setBusy(false)}
 }
 useEffect(()=>{setPackets([]);setMore(false);void load(null)},[scope,retry]);
 async function open(packet:Packet){try{await Linking.openURL(packet.packet_url)}catch{setError('Could not open this meeting packet.')}}
 return <View style={{gap:8,marginBottom:20}}><Text accessibilityRole="header" style={{fontSize:18,fontWeight:'600'}}>Meeting packets</Text>{packets.map(packet=><Pressable key={packet.meeting_id} accessibilityRole="link" onPress={()=>void open(packet)} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:'#795817'}}>Open packet · {packet.meeting_date}</Text></Pressable>)}{!busy&&!error&&!packets.length&&<Text>No meeting packets available yet.</Text>}{!!error&&<><Text accessibilityRole="alert">{error}</Text><Pressable accessibilityRole="button" onPress={()=>setRetry(n=>n+1)} style={{minHeight:44,justifyContent:'center'}}><Text>Try again</Text></Pressable></>}{more&&!busy&&<Pressable accessibilityRole="button" onPress={()=>void load(packets[packets.length-1]??null)} style={{minHeight:44,justifyContent:'center'}}><Text>Load older packets</Text></Pressable>}{busy&&<ActivityIndicator accessibilityLabel="Loading meeting packets"/>}</View>;
}
