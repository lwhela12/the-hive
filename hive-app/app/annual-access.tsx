import {useEffect,useState} from 'react';
import {ActivityIndicator,Platform,Pressable,Text,View} from 'react-native';
import {Redirect,useLocalSearchParams} from 'expo-router';
import {useAuth} from '../lib/hooks/useAuth';
import {supabase} from '../lib/supabase';
import {sanitizeReturnTo} from '../lib/authReturnTo';
import {markAppArrived} from '../components/ui/ThinkingBee';
export default function AnnualAccess(){
 const {session,communityId,loading,refreshProfile}=useAuth(),[checking,setChecking]=useState(false);
 const {returnTo}=useLocalSearchParams<{returnTo?:string}>();const target=sanitizeReturnTo(returnTo);const safeTarget=target&&new URL(target,'https://hive.invalid').pathname.replace(/\/+$/,'')==='/annual-access'?null:target;
 useEffect(()=>{if(loading)return;const frame=requestAnimationFrame(markAppArrived);return()=>cancelAnimationFrame(frame)},[loading]);
 useEffect(()=>{if(Platform.OS!=='web'||!safeTarget||typeof window==='undefined')return;const timer=setTimeout(()=>{const url=new URL(window.location.href);if(url.pathname!=='/annual-access'||url.searchParams.get('returnTo')===safeTarget)return;url.searchParams.set('returnTo',safeTarget);window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash)},0);return()=>clearTimeout(timer)},[safeTarget]);
 if(loading)return <ActivityIndicator accessibilityLabel="Checking HIVE access"/>;
 if(!session)return <Redirect href={(safeTarget?{pathname:'/(auth)/login',params:{returnTo:safeTarget}}:'/(auth)/login') as never}/>;
 if(communityId)return <Redirect href={(safeTarget??'/hive') as never}/>;
 return <View style={{flex:1,backgroundColor:'#f8f3e8',justifyContent:'center',alignItems:'center',padding:24}}><View style={{width:'100%',maxWidth:460,gap:16}}><Text accessibilityRole="header" style={{fontSize:24,fontWeight:'700',color:'#30291d'}}>Your 2027 HIVE access</Text><Text style={{color:'#493c29'}}>There isn’t an active 2027 HIVE membership for this account. If you’re expecting access, contact a HIVE admin.</Text><Pressable accessibilityRole="button" disabled={checking} onPress={()=>{setChecking(true);void refreshProfile().finally(()=>setChecking(false))}} style={{minHeight:44,justifyContent:'center'}}><Text style={{fontWeight:'700',color:'#795817'}}>{checking?'Checking…':'Check again'}</Text></Pressable><Pressable accessibilityRole="button" onPress={()=>void supabase.auth.signOut()} style={{minHeight:44,justifyContent:'center'}}><Text>Sign out</Text></Pressable></View></View>;
}
