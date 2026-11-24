import {useEffect,useState} from 'react';
import {useRouter} from 'expo-router';
import {useAuth} from './hooks/useAuth';
import {isVintageNoticeId} from './vintageBoardNoticeLink';
/** A link may select only a HIVE in the signed-in member's annual memberships. */
export function useVintageLinkedCommunity(value:string|string[]|undefined):'ready'|'loading'|'unavailable'{
 const requested=typeof value==='string'?value:null;
 const {communityId,memberships,switchCommunity,loading}=useAuth(),router=useRouter();
 const [failure,setFailure]=useState<string|null>(null);
 const allowed=!!requested&&isVintageNoticeId(requested)&&memberships.some(member=>member.community_id===requested);
 useEffect(()=>{let active=true;setFailure(null);if(requested&&allowed&&requested!==communityId)void switchCommunity(requested).catch(()=>{if(active)setFailure(requested)});return()=>{active=false}},[requested,allowed,communityId,switchCommunity]);
 useEffect(()=>{if(requested&&allowed&&requested===communityId)router.setParams({communityId:undefined} as never)},[requested,allowed,communityId,router]);
 if(value!==undefined&&typeof value!=='string')return 'unavailable';
 if(!requested)return value===undefined?'ready':'unavailable';
 if(loading||(allowed&&requested!==communityId&&failure!==requested))return 'loading';
 if(!allowed||failure===requested)return 'unavailable';
 return 'ready';
}
