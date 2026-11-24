import {supabase} from './supabase';
import type {AnnualEventDetail} from '../components/vintage/AnnualEventDetails';
type Birthday={day:string;name:string};
type Availability={id:string;name:string;kind:'away'|'available';start_date:string;end_date:string;note:string|null};
export type AnnualCalendarData={events:AnnualEventDetail[];helpLinks:Record<string,string>;birthdays:Birthday[];availability:Availability[]};
/** Fetch only the selected annual HIVE's calendar sources; do not read the legacy deck. */
export async function loadAnnualCalendar(communityId:string,userId:string):Promise<AnnualCalendarData>{
 const session=await supabase.auth.getSession();
 if(session.error||session.data.session?.user.id!==userId)throw Error('Calendar access unavailable');
 const area=await (supabase as any).rpc('hive_vintage_selected_area',{p_community:communityId,p_vintage:2027});
 if(area.error||!['legacy','tech'].includes(area.data))throw Error('Calendar access unavailable');
 const [links,birthdays,directory,availability]=await Promise.all([
  (supabase as any).from('hive_vintage_event_links').select('event_id',{count:'exact'}).eq('community_id',communityId).eq('vintage',2027),
  (supabase as any).rpc('hive_vintage_birthdays',{p_community:communityId,p_vintage:2027},{count:'exact'}),
  (supabase as any).rpc('hive_vintage_member_directory',{p_community:communityId,p_vintage:2027},{count:'exact'}),
  (supabase as any).from('hive_vintage_availability').select('id,user_id,kind,start_date,end_date,note',{count:'exact'}).eq('community_id',communityId).eq('vintage',2027),
 ]);
 if([links,birthdays,directory,availability].some(result=>result.error||!Array.isArray(result.data)||result.count!==result.data.length))throw Error('Calendar unavailable');
 const ids=links.data.map((row:{event_id:string})=>row.event_id);
 if(ids.length>=1000||availability.data.length>=1000||directory.data.length>=1000||birthdays.data.length>=1000||ids.some((id:unknown)=>typeof id!=='string'))throw Error('Calendar unavailable');
 const [events,help]=ids.length?await Promise.all([
  (supabase as any).from('events').select('id,title,event_date,end_date,event_time,end_time,event_type,description,location',{count:'exact'}).eq('community_id',communityId).in('id',ids).or('status.is.null,status.eq.scheduled'),
  (supabase as any).from('hive_vintage_help_event_links').select('event_id,post_id',{count:'exact'}).in('event_id',ids),
 ]):[{data:[],error:null,count:0},{data:[],error:null,count:0}];
 if(events.error||help.error||!Array.isArray(events.data)||!Array.isArray(help.data)||events.count!==events.data.length||help.count!==help.data.length||events.data.length>=1000||help.data.length>=1000)throw Error('Calendar unavailable');
 const names=new Map<string,string>(directory.data.map((row:{user_id:string;display_name:string})=>[row.user_id,row.display_name]));
 return {events:events.data,helpLinks:Object.fromEntries(help.data.map((row:{event_id:string;post_id:string})=>[row.event_id,row.post_id])),birthdays:birthdays.data.flatMap((row:{user_id:string;birthday_month_day:string})=>names.has(row.user_id)?[{day:row.birthday_month_day,name:names.get(row.user_id)!}]:[]),availability:availability.data.map((row:{id:string;user_id:string;kind:'away'|'available';start_date:string;end_date:string;note:string|null})=>({...row,name:names.get(row.user_id)||'HIVE member'}))};
}
