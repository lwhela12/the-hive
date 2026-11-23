import {supabase} from './supabase';
export type VintageNotificationActivity='meeting'|'task'|'board'|'event';
export type VintageNotificationPreference={community_id:string;vintage:number;user_id:string;activity:VintageNotificationActivity;email_enabled:boolean;sms_enabled:boolean;updated_at:string};
type Scope={communityId:string;vintage:number;userId:string};
async function verify(scope:Scope){const session=await supabase.auth.getSession();if(session.error || session.data.session?.user.id!==scope.userId)throw new Error('Notification settings unavailable');}
export async function loadVintageNotificationPreferences(scope:Scope):Promise<VintageNotificationPreference[]> {
 await verify(scope);
 const {data,error}=await supabase.from('hive_vintage_notification_preferences').select('*').eq('community_id',scope.communityId).eq('vintage',scope.vintage).eq('user_id',scope.userId);
 if(error)throw error;return data??[];
}
/** Only changes one channel. Missing rows are created with both channels off. */
export async function setVintageNotificationPreference(scope:Scope,activity:VintageNotificationActivity,channel:'email_enabled'|'sms_enabled',enabled:boolean):Promise<VintageNotificationPreference> {
 await verify(scope);
 const update=async()=>supabase.from('hive_vintage_notification_preferences').update({[channel]:enabled}).eq('community_id',scope.communityId).eq('vintage',scope.vintage).eq('user_id',scope.userId).eq('activity',activity).select('*').maybeSingle();
 const first=await update();if(first.error)throw first.error;if(first.data)return first.data;
 const row={community_id:scope.communityId,vintage:scope.vintage,user_id:scope.userId,activity,email_enabled:channel==='email_enabled'&&enabled,sms_enabled:channel==='sms_enabled'&&enabled};
 const inserted=await supabase.from('hive_vintage_notification_preferences').insert(row).select('*').single();
 if(inserted.error?.code==='23505') {const retry=await update();if(retry.error)throw retry.error;if(retry.data)return retry.data;throw new Error('Notification settings unavailable');}
 if(inserted.error)throw inserted.error;return inserted.data;
}
