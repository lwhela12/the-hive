import AsyncStorage from '@react-native-async-storage/async-storage';
import {withDeviceStorageLock} from './vintageFeedbackStorage';

// Preserve the existing stored command format so interrupted older attempts
// remain recoverable. Locks cover same-origin web tabs or one native runtime.
export async function claimTaskAttempt(key:string,command:{operationId:string}):Promise<boolean>{
 return withDeviceStorageLock(key,async()=>{const raw=await AsyncStorage.getItem(key);if(raw){const previous=JSON.parse(raw);return previous?.operationId===command.operationId}await AsyncStorage.setItem(key,JSON.stringify(command));return true});
}
export async function clearTaskAttempt(key:string,operationId:string):Promise<boolean>{
 return withDeviceStorageLock(key,async()=>{const raw=await AsyncStorage.getItem(key);if(!raw)return true;const previous=JSON.parse(raw);if(previous?.operationId!==operationId)return false;await AsyncStorage.removeItem(key);return true});
}
