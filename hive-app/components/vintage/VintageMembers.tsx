import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { AppHeader } from '../navigation';
import { SafeAreaView } from '../ui/SafeArea';
import { Avatar } from '../ui/Avatar';
import { useAuth } from '../../lib/hooks/useAuth';
import { supabase } from '../../lib/supabase';

type Member = { user_id:string; display_name:string; avatar_url:string|null; introduction:string; focus:string; help_needed:string; ask_me_about:string; birthday_month_day?:string };
export function VintageMembers() {
 const { communityId, session } = useAuth();
 const key = `${session?.user.id ?? ''}:${communityId ?? ''}`;
 const [result,setResult]=useState<{key:string;members:Member[]|null;error:boolean}|null>(null);
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;setResult(null);if(!communityId||!session?.user){setResult({key,members:null,error:false});return()=>{active=false}}
  void (async()=>{try{const [directory,birthdays]=await Promise.all([(supabase as any).rpc('hive_vintage_member_directory',{p_community:communityId,p_vintage:2027}),(supabase as any).rpc('hive_vintage_birthdays',{p_community:communityId,p_vintage:2027})]);const failed=!!directory.error||!!birthdays.error;const byUser=new Map<string,string>((birthdays.data??[]).map((row:{user_id:string;birthday_month_day:string})=>[row.user_id,row.birthday_month_day]));if(active)setResult({key,members:failed?null:(directory.data??[]).map((member:Member)=>({...member,birthday_month_day:byUser.get(member.user_id)??''})),error:failed});}catch{if(active)setResult({key,members:null,error:true})}})();return()=>{active=false}
 },[communityId,key,session?.user,attempt]);
 const current=result?.key===key?result:null;
 return <SafeAreaView style={{flex:1,backgroundColor:'#f8f3e8'}} edges={['top']}><AppHeader title="Members" tone="wide"/><ScrollView contentContainerStyle={{padding:24,maxWidth:800,width:'100%',alignSelf:'center',gap:16}}>
 <Text accessibilityRole="header" style={{fontSize:24,fontWeight:'700',color:'#30291d'}}>Your HIVE · 2027</Text>
 {!current?<ActivityIndicator accessibilityLabel="Loading members"/>:current.members===null?<View style={{gap:12}}><Text>{current.error?'Could not open the member directory. Check your access or connection.':'Choose a HIVE to see its members.'}</Text>{current.error&&<Pressable accessibilityRole="button" onPress={()=>setAttempt(n=>n+1)} style={{minHeight:44,justifyContent:'center'}}><Text>Try again</Text></Pressable>}</View>:current.members.length===0?<Text>No members are listed yet.</Text>:current.members.map(member=><View key={member.user_id} style={{padding:16,borderRadius:12,backgroundColor:'#fffdf8',borderWidth:1,borderColor:'#dfd1b5',gap:10}}>
 <View style={{flexDirection:'row',alignItems:'center',gap:12}}><Avatar name={member.display_name} url={member.avatar_url} size={48}/><Text accessibilityRole="header" style={{fontSize:18,fontWeight:'700',color:'#30291d',flex:1}}>{member.display_name}</Text></View>
 {[['About',member.introduction],['Working on',member.focus],['Help needed',member.help_needed],['Ask me about',member.ask_me_about],['Birthday',member.birthday_month_day ?? '']].filter(([,value])=>!!value?.trim()).map(([label,value])=><View key={label} style={{gap:3}}><Text style={{fontWeight:'700',color:'#6c5a3b'}}>{label}</Text><Text style={{color:'#30291d'}}>{value}</Text></View>)}
 </View>)}
 </ScrollView></SafeAreaView>;
}
