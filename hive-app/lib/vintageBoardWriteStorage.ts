import AsyncStorage from '@react-native-async-storage/async-storage';
import {withDeviceStorageLock} from './vintageFeedbackStorage';

export async function claimBoardWrite(key:string,operation:{id:string}){
 return withDeviceStorageLock(key,async()=>{const raw=await AsyncStorage.getItem(key);if(raw!==null){const prior=JSON.parse(raw);if(!prior||typeof prior.id!=='string'||!prior.id)throw Error('Invalid pending board write');return {claimed:JSON.stringify(prior)===JSON.stringify(operation),previous:prior}}await AsyncStorage.setItem(key,JSON.stringify(operation));return {claimed:true,previous:operation}});
}
export async function clearBoardWrite(key:string,operation:{id:string}){
 return withDeviceStorageLock(key,async()=>{const raw=await AsyncStorage.getItem(key);if(raw===null)return true;const prior=JSON.parse(raw);if(JSON.stringify(prior)!==JSON.stringify(operation))return false;await AsyncStorage.removeItem(key);return true});
}
