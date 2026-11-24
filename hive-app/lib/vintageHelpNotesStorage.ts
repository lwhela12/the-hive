import AsyncStorage from '@react-native-async-storage/async-storage';
import {withDeviceStorageLock} from './vintageFeedbackStorage';
export type HelpNoteAttempt={operation:string;focus:string};
export async function claimHelpNote(key:string,candidate:HelpNoteAttempt):Promise<HelpNoteAttempt>{
 return withDeviceStorageLock(key,async()=>{const raw=await AsyncStorage.getItem(key);if(raw){const saved=JSON.parse(raw);if(typeof saved?.operation!=='string'||!saved.operation||typeof saved?.focus!=='string')throw Error('Invalid pending HIVE Help note');return saved}await AsyncStorage.setItem(key,JSON.stringify(candidate));return candidate});
}
export async function clearHelpNote(key:string,attempt:HelpNoteAttempt):Promise<boolean>{
 return withDeviceStorageLock(key,async()=>{const raw=await AsyncStorage.getItem(key);if(!raw)return true;const saved=JSON.parse(raw);if(saved?.operation!==attempt.operation||saved?.focus!==attempt.focus)return false;await AsyncStorage.removeItem(key);return true});
}
