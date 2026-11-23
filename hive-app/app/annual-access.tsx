import {useState} from 'react';
import {ActivityIndicator,Pressable,Text,View} from 'react-native';
import {Redirect} from 'expo-router';
import {useAuth} from '../lib/hooks/useAuth';
import {supabase} from '../lib/supabase';
export default function AnnualAccess(){
 const {session,communityId,loading,refreshProfile}=useAuth(),[checking,setChecking]=useState(false);
 if(loading)return <ActivityIndicator accessibilityLabel="Checking HIVE access"/>;
 if(!session)return <Redirect href="/(auth)/login"/>;
 if(communityId)return <Redirect href={'/hive' as never}/>;
 return <View style={{flex:1,backgroundColor:'#f8f3e8',justifyContent:'center',alignItems:'center',padding:24}}><View style={{width:'100%',maxWidth:460,gap:16}}><Text accessibilityRole="header" style={{fontSize:24,fontWeight:'700',color:'#30291d'}}>Your 2027 HIVE access</Text><Text style={{color:'#493c29'}}>There isn’t an active 2027 HIVE membership for this account. If you’re expecting access, contact a HIVE admin.</Text><Pressable accessibilityRole="button" disabled={checking} onPress={()=>{setChecking(true);void refreshProfile().finally(()=>setChecking(false))}} style={{minHeight:44,justifyContent:'center'}}><Text style={{fontWeight:'700',color:'#795817'}}>{checking?'Checking…':'Check again'}</Text></Pressable><Pressable accessibilityRole="button" onPress={()=>void supabase.auth.signOut()} style={{minHeight:44,justifyContent:'center'}}><Text>Sign out</Text></Pressable></View></View>;
}
