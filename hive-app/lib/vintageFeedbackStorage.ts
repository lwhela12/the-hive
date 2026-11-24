import AsyncStorage from '@react-native-async-storage/async-storage';
import {Platform} from 'react-native';

// Web Locks cover other same-origin tabs; the in-process queue covers native
// screens within this JS runtime. No cross-device lock is implied.
const queues=new Map<string,Promise<void>>();
export async function withDeviceStorageLock<T>(key:string,fn:()=>Promise<T>):Promise<T>{
 if(Platform.OS==='web'){
  if(typeof navigator==='undefined'||!navigator.locks)throw new Error('Feedback storage lock unavailable');
  return navigator.locks.request(`hive-feedback:${key}`,fn);
 }
 const previous=queues.get(key)??Promise.resolve();let release!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve});const tail=previous.then(()=>gate);queues.set(key,tail);await previous;
 try{return await fn()}finally{release();if(queues.get(key)===tail)queues.delete(key)}
}
export async function claimFeedbackAttempt(key:string,record:{body:{operation_id:string}}):Promise<boolean>{
 return withDeviceStorageLock(key,async()=>{const existing=await AsyncStorage.getItem(key);if(existing){const value=JSON.parse(existing);return value?.body?.operation_id===record.body.operation_id}await AsyncStorage.setItem(key,JSON.stringify(record));return true});
}
export async function clearFeedbackAttempt(key:string,operation:string):Promise<boolean>{
 return withDeviceStorageLock(key,async()=>{const existing=await AsyncStorage.getItem(key);if(!existing)return true;const value=JSON.parse(existing);if(value?.body?.operation_id!==operation)return false;await AsyncStorage.removeItem(key);return true});
}
