import AsyncStorage from '@react-native-async-storage/async-storage';
import {withDeviceStorageLock} from './vintageFeedbackStorage';

export type AvailabilityEntry={id:string;community_id:string;vintage:number;user_id:string;kind:'away'|'available';start_date:string;end_date:string;note:string};
const fields=['id','community_id','vintage','user_id','kind','start_date','end_date','note'] as const;
export const sameAvailability=(a:AvailabilityEntry,b:AvailabilityEntry)=>fields.every(key=>a[key]===b[key]);
function parse(raw:string,communityId:string,userId:string):AvailabilityEntry{
 const v=JSON.parse(raw);
 if(!v||typeof v!=='object'||typeof v.id!=='string'||!v.id||v.community_id!==communityId||v.user_id!==userId||v.vintage!==2027||(v.kind!=='away'&&v.kind!=='available')||typeof v.start_date!=='string'||typeof v.end_date!=='string'||typeof v.note!=='string')throw Error('Invalid availability retry record');
 return v;
}
export async function readAvailabilityAttempt(key:string,communityId:string,userId:string){
 return withDeviceStorageLock(key,async()=>{const raw=await AsyncStorage.getItem(key);return raw===null?null:parse(raw,communityId,userId)});
}
export async function claimAvailabilityAttempt(key:string,entry:AvailabilityEntry){
 return withDeviceStorageLock(key,async()=>{const raw=await AsyncStorage.getItem(key);if(raw!==null)return sameAvailability(parse(raw,entry.community_id,entry.user_id),entry);await AsyncStorage.setItem(key,JSON.stringify(entry));return true});
}
export async function clearAvailabilityAttempt(key:string,entry:AvailabilityEntry){
 return withDeviceStorageLock(key,async()=>{const raw=await AsyncStorage.getItem(key);if(raw===null)return true;if(!sameAvailability(parse(raw,entry.community_id,entry.user_id),entry))return false;await AsyncStorage.removeItem(key);return true});
}
