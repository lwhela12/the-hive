import {supabase} from './supabase';
import type {AnnualEventDetail} from '../components/vintage/AnnualEventDetails';
type Birthday={day:string;name:string};
type Availability={id:string;name:string;kind:'away'|'available';start_date:string;end_date:string;note:string|null};
export type AnnualCalendarData={events:AnnualEventDetail[];helpLinks:Record<string,string>;birthdays:Birthday[];availability:Availability[]};
// Exact counts detect a server-imposed page cap and membership/data changes
// during pagination. A stable unique ordering prevents page overlap.
export async function readAll<T>(query:()=>any,order:string):Promise<T[]>{
 const rows:T[]=[];let expected:number|null=null;
 while(true){const result=await query().order(order,{ascending:true}).range(rows.length,rows.length+99);
  if(result.error||!Array.isArray(result.data)||!Number.isInteger(result.count)||result.count<0||result.count>10000)throw Error('Calendar unavailable');
  if(expected===null)expected=result.count;else if(expected!==result.count)throw Error('Calendar changed while loading');
  const total=expected;if(total===null)throw Error('Calendar unavailable');
  if(rows.length+result.data.length>total)throw Error('Calendar unavailable');
  rows.push(...result.data);if(rows.length===total)return rows;
  if(result.data.length===0)throw Error('Calendar unavailable');
 }
}
/** Fetch only the selected annual HIVE's calendar sources; do not read the legacy deck. */
export async function loadAnnualCalendar(communityId:string,userId:string):Promise<AnnualCalendarData>{
 const session=await supabase.auth.getSession();
 if(session.error||session.data.session?.user.id!==userId)throw Error('Calendar access unavailable');
 const area=await (supabase as any).rpc('hive_vintage_selected_area',{p_community:communityId,p_vintage:2027});
 if(area.error||!['legacy','tech'].includes(area.data))throw Error('Calendar access unavailable');
 const [links,birthdays,directory,availability]=await Promise.all([
  readAll<{event_id:string}>(()=>(supabase as any).from('hive_vintage_event_links').select('event_id',{count:'exact'}).eq('community_id',communityId).eq('vintage',2027),'event_id'),
  readAll<{user_id:string;birthday_month_day:string}>(()=>(supabase as any).rpc('hive_vintage_birthdays',{p_community:communityId,p_vintage:2027},{count:'exact'}),'user_id'),
  readAll<{user_id:string;display_name:string}>(()=>(supabase as any).rpc('hive_vintage_member_directory',{p_community:communityId,p_vintage:2027},{count:'exact'}),'user_id'),
  readAll<{id:string;user_id:string;kind:'away'|'available';start_date:string;end_date:string;note:string|null}>(()=>(supabase as any).from('hive_vintage_availability').select('id,user_id,kind,start_date,end_date,note',{count:'exact'}).eq('community_id',communityId).eq('vintage',2027),'id'),
 ]);
 const ids=links.map(row=>row.event_id);if(ids.some(id=>typeof id!=='string'))throw Error('Calendar unavailable');
 const events:AnnualEventDetail[]=[],helpLinks:Record<string,string>={};
 // Small batches avoid oversized URLs and retain completeness checks per query.
 for(let i=0;i<ids.length;i+=100){const batch=ids.slice(i,i+100);const [eventRows,helpRows]=await Promise.all([
  readAll<AnnualEventDetail>(()=>(supabase as any).from('events').select('id,title,event_date,end_date,event_time,end_time,event_type,description,location',{count:'exact'}).eq('community_id',communityId).in('id',batch).or('status.is.null,status.eq.scheduled'),'id'),
  readAll<{event_id:string;post_id:string}>(()=>(supabase as any).from('hive_vintage_help_event_links').select('event_id,post_id',{count:'exact'}).in('event_id',batch),'event_id'),
 ]);events.push(...eventRows);for(const row of helpRows)helpLinks[row.event_id]=row.post_id;}
 const names=new Map(directory.map(row=>[row.user_id,row.display_name]));
 return {events,helpLinks,birthdays:birthdays.flatMap(row=>names.has(row.user_id)?[{day:row.birthday_month_day,name:names.get(row.user_id)!}]:[]),availability:availability.map(row=>({...row,name:names.get(row.user_id)||'HIVE member'}))};
}
