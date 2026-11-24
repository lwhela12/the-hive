import AsyncStorage from '@react-native-async-storage/async-storage';
import {withDeviceStorageLock} from './vintageFeedbackStorage';
export type HelpNoteAttempt={operation:string;focus:string};
export async function claimHelpNote(key:string,candidate:HelpNoteAttempt):Promise<HelpNoteAttempt>{
 return withDeviceStorageLock(key,async()=>{const raw=await AsyncStorage.getItem(key);if(raw){const saved=JSON.parse(raw);if(typeof saved?.operation!=='string'||!saved.operation||typeof saved?.focus!=='string')throw Error('Invalid pending HIVE Help note');return saved}await AsyncStorage.setItem(key,JSON.stringify(candidate));return candidate});
}
export async function clearHelpNote(key:string,attempt:HelpNoteAttempt):Promise<boolean>{
 return withDeviceStorageLock(key,async()=>{const raw=await AsyncStorage.getItem(key);if(!raw)return true;const saved=JSON.parse(raw);if(saved?.operation!==attempt.operation||saved?.focus!==attempt.focus)return false;await AsyncStorage.removeItem(key);return true});
}
export async function saveDeferredHelpDraft(key:string,focus:string):Promise<void>{
 await withDeviceStorageLock(key,async()=>{const name=`${key}:draft`,saved=await AsyncStorage.getItem(name);if(saved!==null&&saved!==focus)throw Error('Another draft is already saved');await AsyncStorage.setItem(name,focus)});
}
export async function clearDeferredHelpDraft(key:string,focus:string):Promise<boolean>{
 return withDeviceStorageLock(key,async()=>{const name=`${key}:draft`,saved=await AsyncStorage.getItem(name);if(saved===null)return true;if(saved!==focus)return false;await AsyncStorage.removeItem(name);return true});
}
export async function replaceDeferredHelpDraft(key:string,expected:string,next:string):Promise<boolean>{
 return withDeviceStorageLock(key,async()=>{const name=`${key}:draft`,saved=await AsyncStorage.getItem(name);if(saved!==expected)return false;await AsyncStorage.setItem(name,next);return true});
}
