import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Crypto from 'expo-crypto';
import { Avatar } from '../ui/Avatar';
import { useAuth } from '../../lib/hooks/useAuth';
import { requestMediaLibraryPermission } from '../../lib/imagePicker';
import { supabase } from '../../lib/supabase';

export function VintageIdentityEditor() {
 const {profile,session,refreshProfile}=useAuth();
 const [name,setName]=useState(profile?.name ?? ''),[saving,setSaving]=useState(false),[message,setMessage]=useState(''),[photo,setPhoto]=useState<string|null>(null);
 const busy=useRef(false), userId=session?.user.id;
 useEffect(()=>{setName(profile?.name ?? '');setMessage('')},[profile?.id]);
 useEffect(()=>{let active=true;setPhoto(null);if(!userId)return()=>{active=false};void (async()=>{const {data,error}=await (supabase as any).from('hive_2027_avatars').select('object_key').eq('user_id',userId).maybeSingle();if(active&&!error&&data?.object_key)setPhoto(`vintage-avatar://${data.object_key}`)})();return()=>{active=false}},[userId]);
 async function saveName(){
  if(busy.current||!userId||profile?.id!==userId)return;
  const value=name.trim();if(!value||value.length>120){setMessage('Please enter a name of up to 120 characters.');return;}
  busy.current=true;setSaving(true);setMessage('');
  try{const {data,error}=await supabase.from('profiles').update({name:value}).eq('id',userId).select('id').maybeSingle();if(error||!data)throw error || Error('name not saved');await refreshProfile();setMessage('Name saved.');}catch{setMessage('Could not save your name. Please try again.');}finally{busy.current=false;setSaving(false)}
 }
 async function changePhoto(){
  if(busy.current||!userId||profile?.id!==userId)return;
  busy.current=true;setSaving(true);setMessage('');
  try{
   if(!await requestMediaLibraryPermission())return;
   const selected=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsEditing:true,aspect:[1,1],quality:0.8});
   if(selected.canceled||!selected.assets[0])return;
   const asset=selected.assets[0],response=await fetch(asset.uri);if(!response.ok)throw Error('image unavailable');
   const blob=await response.blob(), mime=asset.mimeType || blob.type || 'image/jpeg';
   const ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'} as Record<string,string>)[mime];
   if(!ext)throw Error('unsupported image');
   const path=`${userId}/avatar-${Crypto.randomUUID()}.${ext}`;
   const uploaded=await supabase.storage.from('hive-2027-avatars').upload(path,blob,{contentType:mime,upsert:false});if(uploaded.error)throw uploaded.error;
   const updated=await (supabase as any).from('hive_2027_avatars').upsert({user_id:userId,object_key:path},{onConflict:'user_id'}).select('object_key').maybeSingle();
   if(updated.error||updated.data?.object_key!==path)throw updated.error || Error('photo not saved');
   setPhoto(`vintage-avatar://${path}`);setMessage('Photo saved.');
  }catch{setMessage('Could not save that photo. Please try a JPEG, PNG, or WebP image.');}finally{busy.current=false;setSaving(false)}
 }
 if(!profile||!userId||profile.id!==userId)return null;
 return <View style={{paddingHorizontal:20,gap:10}}><View style={{flexDirection:'row',alignItems:'center',gap:12}}><Avatar name={profile.name || 'HIVE member'} url={photo} size={56}/><Pressable accessibilityRole="button" disabled={saving} onPress={()=>void changePhoto()} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:'#6C521A',fontWeight:'700'}}>Change photo</Text></Pressable></View><Text>Name</Text><TextInput accessibilityLabel="Name" value={name} onChangeText={setName} maxLength={120} style={{borderWidth:1,borderColor:'#9A8A6A',borderRadius:8,padding:12,minHeight:44}}/><Pressable accessibilityRole="button" disabled={saving} onPress={()=>void saveName()} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:'#6C521A',fontWeight:'700'}}>{saving?'Saving…':'Save name'}</Text></Pressable><Text style={{color:'#6c5a3b'}}>Your name is shared across HIVE. Your photo is for your 2027 HIVE profiles.</Text>{!!message&&<Text accessibilityLiveRegion="polite">{message}</Text>}</View>;
}
