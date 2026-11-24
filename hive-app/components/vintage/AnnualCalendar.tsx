import {useEffect,useMemo,useState} from 'react';
import {ActivityIndicator,Pressable,ScrollView,Text,View} from 'react-native';
import {useRouter} from 'expo-router';
import {loadAnnualCalendar,type AnnualCalendarData} from '../../lib/annualCalendarData';
import {taskCalendarMonth} from '../../lib/hiveTaskView';
import {AnnualEventDetails} from './AnnualEventDetails';
import {AnnualEventComposer} from './AnnualEventComposer';
import {AnnualHelpNote} from './AnnualHelpNote';
import {VintageAvailability} from './VintageAvailability';

/** Annual-only calendar; never loads the legacy meeting deck. */
export function AnnualCalendar({communityId,userId}:{communityId:string;userId:string}){
 const router=useRouter(),scope=`${communityId}:${userId}`;
 const [loadedScope,setLoadedScope]=useState<string|null>(null);
 const [attempt,setAttempt]=useState(0),[result,setResult]=useState<{scope:string;data:AnnualCalendarData|null}|null>(null);
 const [month,setMonth]=useState(()=>{const now=new Date();return Math.min(2027*12+11,Math.max(2027*12,now.getFullYear()*12+now.getMonth()))});
 const [selected,setSelected]=useState<{scope:string;day:string}|null>(null);
 const [adding,setAdding]=useState<{scope:string;day:string}|null>(null);
 const [filter,setFilter]=useState<'all'|'meetings'|'help'|'other'>('all');
 useEffect(()=>{let active=true;setResult(null);loadAnnualCalendar(communityId,userId).then(data=>{if(active){setResult({scope,data});setLoadedScope(scope)}}).catch(()=>{if(active)setResult({scope,data:null})});return()=>{active=false}},[communityId,userId,scope,attempt]);
 const data=result?.scope===scope?result.data:null,loading=!result||result.scope!==scope;
 const year=Math.floor(month/12),monthNumber=month%12,cells=useMemo(()=>taskCalendarMonth(year,monthNumber),[year,monthNumber]);
 const heading=new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(year,monthNumber,1)));
 const selectedDay=selected?.scope===scope?selected.day:null;
 const matchingEvents=data?data.events.filter(e=>filter==='all'||(filter==='meetings'&&e.event_type==='meeting')||(filter==='help'&&!!data.helpLinks[e.id])||(filter==='other'&&e.event_type!=='meeting'&&!data.helpLinks[e.id])):[];
 const visibleEvents=selectedDay?matchingEvents.filter(e=>e.event_date<=selectedDay&&selectedDay<=(e.end_date||e.event_date)):[];
 const isBusy=(day:string)=>!!data&&(matchingEvents.some(e=>e.event_date<=day&&day<=(e.end_date||e.event_date))||(filter==='all'&&(data.birthdays.some(b=>b.day===day.slice(5))||data.availability.some(a=>a.start_date<=day&&day<=a.end_date))));
 return <ScrollView contentContainerStyle={{padding:20,gap:12,maxWidth:800,width:'100%',alignSelf:'center'}}><Text accessibilityRole="header" style={{fontSize:24,fontWeight:'700'}}>HIVE calendar</Text>
 {loading?<ActivityIndicator accessibilityLabel="Loading calendar"/>:!data?<><Text accessibilityRole="alert">Could not load the HIVE calendar.</Text><Pressable accessibilityRole="button" onPress={()=>setAttempt(n=>n+1)} style={{minHeight:44,justifyContent:'center'}}><Text>Try again</Text></Pressable></>:<><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={()=>{setMonth(n=>Math.max(2027*12,n-1));setSelected(null)}} style={{minWidth:44,minHeight:44,justifyContent:'center'}}><Text>‹</Text></Pressable><Text accessibilityRole="header" style={{fontWeight:'700'}}>{heading}</Text><Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={()=>{setMonth(n=>Math.min(2027*12+11,n+1));setSelected(null)}} style={{minWidth:44,minHeight:44,justifyContent:'center'}}><Text>›</Text></Pressable></View><View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>{([['all','All'],['meetings','Meetings'],['help','HIVE Help'],['other','Other events']] as const).map(([value,label])=><Pressable key={value} accessibilityRole="button" accessibilityState={{selected:filter===value}} onPress={()=>{setFilter(value);setSelected(null)}} style={{minHeight:44,justifyContent:'center',paddingHorizontal:12,borderWidth:1,borderColor:filter===value?'#795817':'#d8c9aa',borderRadius:22,backgroundColor:filter===value?'#f2e4bf':'#fffdf8'}}><Text style={{color:'#4b3b20',fontWeight:filter===value?'700':'400'}}>{label}</Text></Pressable>)}</View><View style={{flexDirection:'row'}}>{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=><Text key={d} style={{width:'14.2857%',textAlign:'center'}}>{d}</Text>)}</View><View style={{flexDirection:'row',flexWrap:'wrap'}}>{cells.map(cell=>cell.day?<Pressable key={cell.key} accessibilityRole="button" accessibilityLabel={`${cell.day}${isBusy(cell.day)?', has activity':''}`} onPress={()=>setSelected({scope,day:cell.day!})} style={{width:'14.2857%',minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:8,backgroundColor:isBusy(cell.day)?'#f5e8c8':'transparent'}}><Text style={{color:'#47391f'}}>{Number(cell.day.slice(-2))}</Text>{isBusy(cell.day)&&<Text style={{color:'#795817'}}>•</Text>}</Pressable>:<View key={cell.key} style={{width:'14.2857%',minHeight:44}} />)}</View>
 <AnnualEventDetails day={selectedDay} events={visibleEvents} birthdays={selectedDay&&filter==='all'?data.birthdays.filter(b=>b.day===selectedDay.slice(5)).map(b=>b.name):[]} availability={selectedDay&&filter==='all'?data.availability.filter(a=>a.start_date<=selectedDay&&selectedDay<=a.end_date):[]} helpLinks={data.helpLinks} onOpenHelp={postId=>{setSelected(null);router.push({pathname:'/(app)/board',params:{communityId,board:'help',postId}} as never)}} canAdd={true} onClose={()=>setSelected(null)} onAdd={()=>{if(selectedDay){setAdding({scope,day:selectedDay});setSelected(null)}}}/>
 </>}{loadedScope===scope&&Array.from({length:12},(_,index)=><View key={`${scope}:${index}`} style={{display:index===monthNumber?'flex':'none'}} accessibilityElementsHidden={index!==monthNumber} importantForAccessibility={index===monthNumber?'auto':'no-hide-descendants'}><AnnualHelpNote communityId={communityId} userId={userId} month={index+1}/></View>)}
 {loadedScope===scope&&<VintageAvailability key={`availability:${scope}`} communityId={communityId} userId={userId} onChanged={()=>setAttempt(n=>n+1)}/>}
 {adding?.scope===scope&&<AnnualEventComposer key={`${scope}:${adding.day}`} communityId={communityId} userId={userId} day={adding.day} onClose={()=>setAdding(null)} onSaved={()=>setAttempt(n=>n+1)}/>}</ScrollView>;
}
