/** Read-only construction; sending occurs only when a caller invokes send. */
export function createResendBoardProvider({apiKey,from,origin,fetcher=fetch}){
 if(typeof apiKey!=='string'||!apiKey.trim()||typeof from!=='string'||!from.trim()||/[\r\n]/.test(from)||typeof fetcher!=='function')throw Error('Email provider not configured');
 let allowed;try{allowed=new URL(origin)}catch{throw Error('HIVE origin not configured')}
 if(allowed.protocol!=='https:'||allowed.username||allowed.password||allowed.pathname!=='/'||allowed.search||allowed.hash)throw Error('HIVE origin not configured');
 return {async send({channel,address,url,idempotencyKey}){
  if(channel!=='email'||typeof address!=='string'||address.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)||/[\r\n]/.test(address)||typeof idempotencyKey!=='string'||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(idempotencyKey))throw Error('Invalid email request');
  let destination;try{destination=new URL(url)}catch{throw Error('Invalid HIVE link')}
  if(destination.protocol!=='https:'||destination.origin!==allowed.origin||destination.username||destination.password)throw Error('Invalid HIVE link');
  const response=await fetcher('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json','Idempotency-Key':`hive-board/${idempotencyKey}`},body:JSON.stringify({from,to:[address],subject:'New HIVE activity',text:`There is new activity in your HIVE.\n\nOpen it: ${destination.href}`,tags:[{name:'hive_notice_id',value:idempotencyKey}]}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('Email acceptance unconfirmed');
  const data=await response.json();if(typeof data?.id!=='string'||!data.id.trim())throw Error('Email acceptance unconfirmed');return data.id;
 }};
}
