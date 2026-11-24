// Provider-neutral orchestration; no worker, credentials, schedule or network
// implementation is installed here. Adapters must preserve the DB fence and
// independently prove contact ownership and channel consent at send time.
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
function targetUrl(origin,candidate){
 let parsed;try{parsed=new URL(origin)}catch{return null}
 if(parsed.protocol!=='https:'||parsed.username||parsed.password||parsed.pathname!=='/'||parsed.search||parsed.hash)return null;
 if(!UUID.test(candidate.community_id??'')||!UUID.test(candidate.post_id??'')||!['help','approved','discussion'].includes(candidate.board_key))return null;
 if(candidate.reply_id!=null&&!UUID.test(candidate.reply_id))return null;
 const query=new URLSearchParams({communityId:candidate.community_id,board:candidate.board_key,postId:candidate.post_id});
 if(candidate.reply_id)query.set('replyId',candidate.reply_id);
 return `${parsed.origin}/board?${query}`;
}
function usableContact(contact,channel){
 return contact && typeof contact.address==='string' && contact.address.trim().length>0 && contact.verified===true && (channel!=='sms'||contact.smsConsent===true);
}
/** A single attempt. The injected adapter must never call this without a
 * verified app origin and provider idempotency/reconciliation strategy. */
export async function deliverAnnualBoardNotice({id,lease,origin,repository,resolveContact,provider}){
 if(!UUID.test(id??'')||!UUID.test(lease??''))return {status:'invalid'};
 const claim=await repository.claim(id,lease);
 if(claim!=='acquired')return {status:claim};
 const candidate=await repository.candidate(id);
 if(!candidate||!['email','sms'].includes(candidate.channel))return {status:'not_eligible'};
 const url=targetUrl(origin,candidate);if(!url)return {status:'invalid_link'};
 const contact=await resolveContact(candidate.recipient,candidate.channel);
 if(!usableContact(contact,candidate.channel))return {status:'contact_unavailable'};
 const begun=await repository.begin(id,lease);
 if(begun!=='started')return {status:begun};
 // Re-read after begin; a production adapter must also make its consent and
 // provider call safe against a concurrent revocation, or not enable sending.
 let current;try{current=await resolveContact(candidate.recipient,candidate.channel)}catch{current=null}
 if(!usableContact(current,candidate.channel)||current.address!==contact.address){await repository.uncertain(id,lease);return {status:'contact_changed'};}
 let eligible;try{eligible=await repository.recheck(id,lease)}catch{eligible='unavailable'}
 if(eligible!=='eligible'){await repository.uncertain(id,lease).catch(()=>{});return {status:'withheld'};}
 let receipt;
 try{receipt=await provider.send({channel:candidate.channel,address:current.address,url,idempotencyKey:id})}catch{await repository.uncertain(id,lease);return {status:'uncertain'};}
 if(typeof receipt!=='string'||!receipt.trim()||receipt.length>300){await repository.uncertain(id,lease);return {status:'uncertain'};}
 // Finishing is idempotent for the same lease and receipt. If its response is
 // lost, retry that receipt once; never repeat the provider call here.
 for(let attempt=0;attempt<2;attempt++){
  try{const result=await repository.finish(id,lease,receipt);return {status:result==='accepted'?'accepted':'receipt_unconfirmed'}}catch{/* Retry the same receipt only. */}
 }
 return {status:'receipt_unconfirmed'};
}
