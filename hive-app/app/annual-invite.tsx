import {useEffect,useState} from 'react';
import {ActivityIndicator,Pressable,ScrollView,Text,View} from 'react-native';
import {Redirect,useLocalSearchParams,useRouter} from 'expo-router';
import {useAuth} from '../lib/hooks/useAuth';
import {supabase} from '../lib/supabase';
import {CREED_AGREE_LABEL,parseCreed} from '../lib/creed';
import {markAppArrived} from '../components/ui/ThinkingBee';

type Terms={creed_text:string;creed_hash:string};
type RenewalPreview={
  community_id:string;
  is_returning:boolean;
  prior_vintage:number|null;
  introduction:string;
  focus:string;
  help_needed:string;
  ask_me_about:string;
  birthday_month_day:string;
};
type EligibleField='introduction'|'focus'|'help_needed'|'ask_me_about'|'birthday_month_day';
type RenewalMode='fresh'|'carry_selected';

const FIELD_LABELS: [EligibleField, string][] = [
  ['introduction', 'A little about me'],
  ['focus', 'What I am working toward / exploring'],
  ['help_needed', 'Where I could use help'],
  ['ask_me_about', 'Ask me about'],
  ['birthday_month_day', 'Birthday (MM-DD)'],
];

export default function AnnualInvite(){
 const params=useLocalSearchParams<{token?:string|string[]}>(),token=typeof params.token==='string'?params.token:'',router=useRouter();
 const {session,loading,refreshProfile}=useAuth();
 const [busy,setBusy]=useState(false);
 const [accepted,setAccepted]=useState<{access_starts:string;preview:boolean;mode?:string;copied_fields?:string[]}|null>(null);
 const [declined,setDeclined]=useState(false);
 const [confirmDecline,setConfirmDecline]=useState(false);
 const [error,setError]=useState('');
 const [terms,setTerms]=useState<Terms|null>(null);
 const [preview,setPreview]=useState<RenewalPreview|null>(null);
 const [mode,setMode]=useState<RenewalMode>('fresh');
 const [selectedFields,setSelectedFields]=useState<EligibleField[]>([]);
 const [agreed,setAgreed]=useState(false);
 const [attempt,setAttempt]=useState(0);
 const valid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(token),userId=session?.user.id;

 useEffect(()=>{if(loading)return;const frame=requestAnimationFrame(markAppArrived);return()=>cancelAnimationFrame(frame)},[loading]);

 useEffect(()=>{
  let active=true;
  setTerms(null);setPreview(null);setMode('fresh');setSelectedFields([]);setAgreed(false);setError('');setDeclined(false);setConfirmDecline(false);
  if(!userId||!valid||process.env.EXPO_PUBLIC_HIVE_VINTAGE!=='2027')return()=>{active=false};
  void (async()=>{
   try{
    const [creedResult,previewResult]=await Promise.all([
     (supabase as any).rpc('hive_annual_invitation_creed',{p_token:token}),
     (supabase as any).rpc('hive_annual_renewal_profile_preview',{p_token:token}),
    ]);
    const row=creedResult.data?.[0];
    if(creedResult.error||typeof row?.creed_text!=='string'||!row.creed_text.trim()||!/^\w{32}$/.test(row.creed_hash))throw Error('unavailable');
    const prior=previewResult && !previewResult.error && Array.isArray(previewResult.data) ? previewResult.data[0] as RenewalPreview|undefined : undefined;
    if(active){setTerms(row);setPreview(prior??null)}
   }catch{
    if(active)setError('Could not open the invitation and HIVE Ethos. Check your invited email and try again.');
   }
  })();
  return()=>{active=false};
 },[token,userId,valid,attempt]);

 if(loading)return <ActivityIndicator accessibilityLabel="Checking invitation"/>;
 if(process.env.EXPO_PUBLIC_HIVE_VINTAGE!=='2027'||!valid)return <View style={{padding:24}}><Text>This invitation is not available.</Text></View>;
 if(!session)return <Redirect href={{pathname:'/(auth)/login',params:{returnTo:`/annual-invite?token=${encodeURIComponent(token)}`}} as never}/>;

 const eligibleFields=preview?.is_returning
  ? FIELD_LABELS.filter(([field])=>Boolean(preview[field]?.trim()))
  : [];

 function toggleField(field:EligibleField){
  setSelectedFields(prev=>prev.includes(field)?prev.filter(item=>item!==field):[...prev,field]);
 }

 async function accept(){
  if(busy||!terms||!agreed)return;
  if(mode==='carry_selected'&&selectedFields.length===0){
   setError('Select at least one profile detail to carry over, or choose Join fresh.');
   return;
  }
  setBusy(true);setError('');
  try{
   const rpcResult=await (supabase as any).rpc('hive_accept_annual_invite_with_choice',{
    p_token:token,
    p_creed_hash:terms.creed_hash,
    p_mode:mode,
    p_selected_fields:mode==='carry_selected'?selectedFields:[],
   });
   if(rpcResult.error?.code==='40001'){
    setTerms(null);setAgreed(false);
    setError('The HIVE Ethos changed. Please reload and review the current words.');
    return;
   }
   if(rpcResult.error||!Array.isArray(rpcResult.data)||!rpcResult.data[0]||typeof rpcResult.data[0].access_starts!=='string')throw Error('unavailable');
   setAccepted(rpcResult.data[0]);
   try{await refreshProfile()}catch{setError('Your invitation was accepted, but HIVE could not refresh your access. Continue and check again.')}
  }catch{
   setError('We could not accept this invitation. Check that you signed in with the invited, verified email, or contact a HIVE admin.');
  }finally{setBusy(false)}
 }

 async function decline(){
  if(busy)return;
  setBusy(true);setError('');
  try{
   const {data,error:failure}=await (supabase as any).rpc('hive_decline_annual_invite',{p_token:token});
   if(failure||!Array.isArray(data)||!data[0]?.declined)throw Error('unavailable');
   setDeclined(true);setConfirmDecline(false);
  }catch{
   setError('Could not record your decline. Please try again or contact a HIVE admin.');
  }finally{setBusy(false)}
 }

 return (
  <ScrollView style={{flex:1,backgroundColor:'#f8f3e8'}} contentContainerStyle={{flexGrow:1,justifyContent:'center',alignItems:'center',padding:24}}>
   <View style={{width:'100%',maxWidth:580,gap:16}}>
    <Text accessibilityRole="header" style={{fontSize:24,fontWeight:'700',color:'#30291d'}}>Your 2027 HIVE invitation</Text>
    {declined ? (
     <View style={{padding:16,backgroundColor:'#fffdf8',borderWidth:1,borderColor:'#dfd1b5',borderRadius:12,gap:10}}>
      <Text accessibilityLiveRegion="polite" style={{fontWeight:'700',color:'#30291d'}}>You declined this 2027 HIVE invitation.</Text>
      <Text style={{color:'#493c29'}}>No 2027 membership was activated, and your previous HIVE membership and profile remain untouched in their original vintage.</Text>
      <Pressable accessibilityRole="button" onPress={()=>void supabase.auth.signOut()} style={{minHeight:44,justifyContent:'center'}}><Text style={{fontWeight:'700',color:'#795817'}}>Sign out</Text></Pressable>
     </View>
    ) : accepted ? (
     <View style={{padding:16,backgroundColor:'#fffdf8',borderWidth:1,borderColor:'#dfd1b5',borderRadius:12,gap:10}}>
      <Text>{Date.now()>=Date.parse(accepted.access_starts)?'Your invitation is accepted and HIVE access is available.':accepted.preview?'Your invitation is accepted and preview access is available.':'Your invitation is accepted. Your HIVE access begins January 1, 2027.'}</Text>
      <Text style={{color:'#6c5a3b'}}>{accepted.mode==='carry_selected'&&accepted.copied_fields?.length?`Carried forward only your selected fields (${accepted.copied_fields.length}); your 2026 profile stays untouched in 2026.`:'You joined fresh for 2027. Nothing was copied from 2026.'}</Text>
      <Pressable accessibilityRole="button" onPress={()=>router.replace('/' as never)} style={{minHeight:44,justifyContent:'center'}}><Text style={{fontWeight:'700',color:'#795817'}}>Continue</Text></Pressable>
     </View>
    ) : (
     <>
      <Text>Accept with the email address this invitation was sent to. Nothing is copied or activated until you choose below.</Text>
      {terms ? (
       <>
        <View style={{padding:16,backgroundColor:'#fffdf8',borderWidth:1,borderColor:'#dfd1b5',borderRadius:12,gap:10}}>
         <Text accessibilityRole="header" style={{fontSize:18,fontWeight:'700',color:'#30291d'}}>Choose how to join this HIVE for 2027</Text>
         <Pressable accessibilityRole="radio" accessibilityState={{checked:mode==='fresh',disabled:busy}} disabled={busy} onPress={()=>{setMode('fresh');setSelectedFields([])}} style={{minHeight:44,justifyContent:'center'}}>
          <Text style={{fontWeight:mode==='fresh'?'700':'400',color:'#30291d'}}>{mode==='fresh'?'◉':'○'} Join fresh (start 2027 with a blank profile)</Text>
         </Pressable>
         {preview?.is_returning && eligibleFields.length > 0 && (
          <>
           <Pressable accessibilityRole="radio" accessibilityState={{checked:mode==='carry_selected',disabled:busy}} disabled={busy} onPress={()=>setMode('carry_selected')} style={{minHeight:44,justifyContent:'center'}}>
            <Text style={{fontWeight:mode==='carry_selected'?'700':'400',color:'#30291d'}}>{mode==='carry_selected'?'◉':'○'} Join with selected profile details from {preview.prior_vintage ?? 2026}</Text>
           </Pressable>
           {mode==='carry_selected' && (
            <View style={{paddingLeft:16,gap:8}}>
             <Text style={{color:'#6c5a3b'}}>Only the fields you tick below will be copied into your 2027 profile for this HIVE. Your {preview.prior_vintage ?? 2026} profile stays unchanged.</Text>
             {eligibleFields.map(([field,label])=>{
              const checked=selectedFields.includes(field);
              return (
               <Pressable key={field} accessibilityRole="checkbox" accessibilityState={{checked,disabled:busy}} disabled={busy} onPress={()=>toggleField(field)} style={{minHeight:44,justifyContent:'center',padding:8,borderRadius:8,backgroundColor:checked?'#f4e7c4':'#f8f3e8'}}>
                <Text style={{fontWeight:'700',color:'#30291d'}}>{checked?'☑':'☐'} {label}</Text>
                <Text numberOfLines={2} style={{color:'#6c5a3b'}}>{preview[field]}</Text>
               </Pressable>
              );
             })}
            </View>
           )}
          </>
         )}
        </View>

        <Text accessibilityRole="header" style={{fontSize:19,fontWeight:'700'}}>The HIVE Ethos</Text>
        {parseCreed(terms.creed_text).map((line,index)=><Text key={index} style={{color:'#30291d',fontWeight:line.kind==='promise'?'700':'400'}}>{line.kind==='promise'?`• ${line.title}${line.detail?`\n  ${line.detail}`:''}`:line.text}</Text>)}
        <Pressable accessibilityRole="checkbox" accessibilityState={{checked:agreed,disabled:busy}} disabled={busy} onPress={()=>setAgreed(value=>!value)} style={{minHeight:44,justifyContent:'center'}}><Text>{agreed?'☑':'☐'} {CREED_AGREE_LABEL}</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{disabled:busy||!agreed||(mode==='carry_selected'&&selectedFields.length===0)}} disabled={busy||!agreed||(mode==='carry_selected'&&selectedFields.length===0)} onPress={()=>void accept()} style={{minHeight:44,justifyContent:'center',paddingHorizontal:14,borderRadius:8,backgroundColor:'#6c521a',opacity:agreed&&(mode==='fresh'||selectedFields.length>0)?1:0.5}}><Text style={{fontWeight:'700',color:'white'}}>{busy?'Accepting…':'Accept invitation'}</Text></Pressable>

        {!confirmDecline ? (
         <Pressable accessibilityRole="button" disabled={busy} onPress={()=>setConfirmDecline(true)} style={{minHeight:44,justifyContent:'center'}}>
          <Text style={{color:'#8a3427'}}>Decline 2027 invitation (keep my 2026 profile in 2026)</Text>
         </Pressable>
        ) : (
         <View style={{padding:12,backgroundColor:'#fff4f2',borderRadius:10,borderWidth:1,borderColor:'#e4b8b0',gap:8}}>
          <Text style={{color:'#8a3427',fontWeight:'700'}}>Decline this 2027 invitation?</Text>
          <Text style={{color:'#493c29'}}>You will not be added to 2027 for this HIVE, and your 2026 membership and profile stay untouched in 2026.</Text>
          <View style={{flexDirection:'row',gap:12}}>
           <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void decline()} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:'#8a3427',fontWeight:'700'}}>{busy?'Recording…':'Confirm decline'}</Text></Pressable>
           <Pressable accessibilityRole="button" disabled={busy} onPress={()=>setConfirmDecline(false)} style={{minHeight:44,justifyContent:'center'}}><Text>Cancel</Text></Pressable>
          </View>
         </View>
        )}
       </>
      ) : !error ? <ActivityIndicator accessibilityLabel="Loading HIVE Ethos"/> : null}
      <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void supabase.auth.signOut()} style={{minHeight:44,justifyContent:'center'}}><Text>Use a different account</Text></Pressable>
     </>
    )}
    {!!error&&<><Text accessibilityRole="alert">{error}</Text>{!terms&&<Pressable accessibilityRole="button" onPress={()=>setAttempt(n=>n+1)} style={{minHeight:44,justifyContent:'center'}}><Text>Reload invitation</Text></Pressable>}</>}
   </View>
  </ScrollView>
 );
}
