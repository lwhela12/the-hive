import AsyncStorage from '@react-native-async-storage/async-storage';
import {withDeviceStorageLock} from './vintageFeedbackStorage';

// Preserve the pending-file format already used by the board. On web the lock
// coordinates same-origin tabs; on native it covers the current JS runtime.
export async function claimFileAttempt(key:string,record:{object_key:string}):Promise<boolean>{
 return withDeviceStorageLock(key,async()=>{const raw=await AsyncStorage.getItem(key);if(raw){const previous=JSON.parse(raw);return previous?.object_key===record.object_key}await AsyncStorage.setItem(key,JSON.stringify(record));return true});
}
export async function clearFileAttempt(key:string,objectKey:string):Promise<boolean>{
 return withDeviceStorageLock(key,async()=>{const raw=await AsyncStorage.getItem(key);if(!raw)return true;const previous=JSON.parse(raw);if(previous?.object_key!==objectKey)return false;await AsyncStorage.removeItem(key);return true});
}
