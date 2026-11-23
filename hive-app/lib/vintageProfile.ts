import { supabase } from './supabase';
export type VintageProfile = {community_id:string;vintage:number;user_id:string;introduction:string;focus:string;help_needed:string;ask_me_about:string;share_scope:'hive'|'both';updated_at:string};
export type VintageProfileDraft = Pick<VintageProfile,'introduction'|'focus'|'help_needed'|'ask_me_about'|'share_scope'>;
export async function readVintageProfile(communityId:string,vintage:number,userId:string):Promise<VintageProfile|null> {
 const {data,error}=await supabase.from('hive_vintage_profiles').select('*').eq('community_id',communityId).eq('vintage',vintage).eq('user_id',userId).maybeSingle();
 if(error)throw error;return data;
}
export async function saveVintageProfile(communityId:string,vintage:number,userId:string,draft:VintageProfileDraft,revision:string|null):Promise<VintageProfile> {
 const session=await supabase.auth.getSession();if(session.error || session.data.session?.user.id!==userId)throw new Error('Profile access unavailable');
 const fields={introduction:draft.introduction.trim(),focus:draft.focus.trim(),help_needed:draft.help_needed.trim(),ask_me_about:draft.ask_me_about.trim(),share_scope:draft.share_scope};
 if(fields.share_scope!=='hive' && fields.share_scope!=='both')throw new Error('Choose who can see your profile.');
 if(fields.introduction.length>2000 || fields.focus.length>2000 || fields.help_needed.length>2000 || fields.ask_me_about.length>500)throw new Error('Profile is too long.');
 if(revision===null) {
   const {data,error}=await supabase.from('hive_vintage_profiles').insert({community_id:communityId,vintage,user_id:userId,...fields}).select('*').single();
   if(error?.code==='23505')throw new Error('Your profile changed. Refresh before saving.');
   if(error)throw error;return data;
 }
 const {data,error}=await supabase.from('hive_vintage_profiles').update(fields).eq('community_id',communityId).eq('vintage',vintage).eq('user_id',userId).eq('updated_at',revision).select('*').maybeSingle();
 if(error)throw error;if(!data)throw new Error('Your profile changed or access expired. Refresh before saving.');return data;
}
