import AsyncStorage from '@react-native-async-storage/async-storage';
import {withDeviceStorageLock} from './vintageFeedbackStorage';

// Preserve the pending-file format already used by the board. On web the lock
// coordinates same-origin tabs; on native it covers the current JS runtime.
export async function claimFileAttempt(key:string,record:{object_key:string}):Promise<boolean>{
 return withDeviceStorageLock(key,async()=>{const raw=await AsyncStorage.getItem(key);if(raw){const previous=JSON.parse(raw);return previous?.object_key===record.object_key}await AsyncStorage.setItem(key,JSON.stringify(record));return true});
}
export async function clearFileAttempt(key:string,objectKey:string):Promise<boolean>{
 return withDeviceStorageLock(key,async()=>{
  const raw=await AsyncStorage.getItem(key);if(!raw)return true;const previous=JSON.parse(raw);if(previous?.object_key!==objectKey)return false;
  // A recovery interrupted after restoring the pending record may leave the
  // same identity in history. Remove that copy before clearing the record.
  const historyKey=`${key}:set-aside`,saved=await AsyncStorage.getItem(historyKey);
  if(saved){const history:unknown=JSON.parse(saved);if(!Array.isArray(history))throw Error('Invalid saved file attempts');
   if(history.some(item=>item?.object_key===objectKey))await AsyncStorage.setItem(historyKey,JSON.stringify(history.filter(item=>item?.object_key!==objectKey)));
  }
  await AsyncStorage.removeItem(key);return true;
 });
}

// Retain the original identity before letting a member choose another file.
// It may already exist remotely even when the upload response was lost.
export async function setAsideFileAttempt(key:string,objectKey:string):Promise<boolean>{
 return withDeviceStorageLock(key,async()=>{
  const raw=await AsyncStorage.getItem(key);if(!raw)return false;
  const pending=JSON.parse(raw);if(pending?.object_key!==objectKey)return false;
  const historyKey=`${key}:set-aside`, saved=await AsyncStorage.getItem(historyKey);
  const history:unknown=saved?JSON.parse(saved):[];
  if(!Array.isArray(history)||history.some(item=>!item||typeof item.object_key!=='string'))throw Error('Invalid saved file attempts');
  if(!history.some(item=>item.object_key===objectKey)){
   if(history.length>=100)throw Error('Too many unfinished files');
   await AsyncStorage.setItem(historyKey,JSON.stringify([...history,pending]));
  }
  await AsyncStorage.removeItem(key);return true;
 });
}

export async function restoreFileAttempt(key:string,objectKey:string):Promise<boolean>{
 return withDeviceStorageLock(key,async()=>{
  if(await AsyncStorage.getItem(key))return false;
  const historyKey=`${key}:set-aside`,raw=await AsyncStorage.getItem(historyKey),history:unknown=raw?JSON.parse(raw):[];
  if(!Array.isArray(history))throw Error('Invalid saved file attempts');
  const record=history.find(item=>item?.object_key===objectKey);if(!record)return false;
  await AsyncStorage.setItem(key,JSON.stringify(record));
  await AsyncStorage.setItem(historyKey,JSON.stringify(history.filter(item=>item?.object_key!==objectKey)));
  return true;
 });
}
