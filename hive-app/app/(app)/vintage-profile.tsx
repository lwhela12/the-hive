import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../lib/hooks/useAuth';
import { supabase } from '../../lib/supabase';
import { VintageIdentityEditor } from '../../components/vintage/VintageIdentityEditor';
import { VintageProfileEditor } from '../../components/vintage/VintageProfileEditor';
import type { VintageArea } from '../../lib/vintageBoardTypes';

export default function VintageProfileRoute() {
 const {session,communityId}=useAuth(),userId=session?.user.id;
 const [result,setResult]=useState<{key:string;area:VintageArea|null;failed:boolean}|null>(null),[attempt,setAttempt]=useState(0);
 const key=`${userId??''}:${communityId??''}`;
 useEffect(()=>{let active=true;setResult(null);if(process.env.EXPO_PUBLIC_HIVE_VINTAGE!=='2027' || !userId || !communityId){setResult({key,area:null,failed:false});return}void (async()=>{try{const {data,error}=await supabase.rpc('hive_vintage_selected_area',{p_vintage:2027,p_community:communityId});if(active)setResult({key,area:data==='legacy'||data==='tech'?data:null,failed:!!error})}catch{if(active)setResult({key,area:null,failed:true})}})();return()=>{active=false}},[key,userId,communityId,attempt]);
 return <View style={{flex:1}}><Pressable accessibilityRole="button" onPress={()=>router.replace('/hive' as never)} style={{minHeight:44,justifyContent:'center',paddingHorizontal:20}}><Text>Back to HIVE</Text></Pressable>{!result || result.key!==key?<ActivityIndicator accessibilityLabel="Loading profile"/>:result.area && userId && communityId?<><VintageIdentityEditor /><VintageProfileEditor key={key} communityId={communityId} userId={userId} vintage={2027} area={result.area}/></>:<View style={{padding:20}}><Text>{result.failed?'Could not open your profile.':'Your 2027 profile is not available for this HIVE.'}</Text>{result.failed && <Pressable accessibilityRole="button" onPress={()=>setAttempt(n=>n+1)} style={{minHeight:44,justifyContent:'center'}}><Text>Try again</Text></Pressable>}</View>}</View>;
}
