import {useEffect,useState} from 'react';
import {Linking,Pressable,Text,View} from 'react-native';
import {supabase} from '../../lib/supabase';
type Link={filename:string;url:string};
function validLink(value:unknown):value is Link{
 if(!value||typeof value!=='object')return false;const item=value as Partial<Link>;if(typeof item.filename!=='string'||typeof item.url!=='string')return false;
 try{const configured=new URL(process.env.EXPO_PUBLIC_SUPABASE_URL??'');const url=new URL(item.url);return configured.protocol==='https:'&&url.protocol==='https:'&&url.origin===configured.origin&&url.pathname.startsWith('/storage/v1/object/sign/attachments/')}catch{return false}
}
export function VintageFeedbackAttachments({communityId,feedbackId}:{communityId:string;feedbackId:string}){
 const [links,setLinks]=useState<Link[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[expires,setExpires]=useState(0);
 useEffect(()=>{if(!expires)return;const timer=setTimeout(()=>{setLinks([]);setExpires(0)},Math.max(0,expires-Date.now()));return()=>clearTimeout(timer)},[expires]);
 async function load(){if(busy)return;setBusy(true);setLinks([]);setError('');try{const result=await supabase.functions.invoke('annual-feedback-attachments',{body:{community_id:communityId,feedback_id:feedbackId}});const values=result.data?.attachments;if(result.error||!Array.isArray(values)||!values.length||values.length>6||!values.every(validLink))throw Error('unavailable');setLinks(values);setExpires(Date.now()+45000)}catch{setError('Could not load attachments. Try again.')}finally{setBusy(false)}}
 async function open(link:Link){if(Date.now()>=expires){setLinks([]);setExpires(0);setError('Attachment links expired. Load them again.');return}try{await Linking.openURL(link.url)}catch{setError('Could not open that attachment.')}}
 return <View style={{gap:4}}><Pressable accessibilityRole="button" disabled={busy} onPress={()=>void load()} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:'#745019',fontWeight:'700'}}>{busy?'Loading…':links.length?'Refresh attachment links':'Load attachments'}</Text></Pressable>{links.map((link,index)=><Pressable key={`${index}:${link.filename}`} accessibilityRole="link" onPress={()=>void open(link)} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:'#745019'}}>{link.filename||'Attachment'}</Text></Pressable>)}{!!error&&<Text accessibilityRole="alert">{error}</Text>}</View>;
}
