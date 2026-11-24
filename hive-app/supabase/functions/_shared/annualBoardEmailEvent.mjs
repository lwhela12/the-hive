const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
// verify must be a real provider signature verifier. Never pass parsed or
// reserialized JSON to it, and never invoke the store for an unverified event.
export async function handleAnnualBoardEmailEvent(req,{verify,record}){
 if(req.method!=='POST')return new Response('Method not allowed',{status:405});
 const headers={id:req.headers.get('svix-id'),timestamp:req.headers.get('svix-timestamp'),signature:req.headers.get('svix-signature')};
 if(!headers.id||!headers.timestamp||!headers.signature)return new Response('Invalid signature',{status:400});
 let raw='';try{
  const reader=req.body?.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let size=0;
  if(reader)while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>65536){await reader.cancel().catch(()=>{});return new Response('Too large',{status:413})}raw+=decoder.decode(part.value,{stream:true})}
  raw+=decoder.decode();
 }catch{return new Response('Invalid body',{status:400})}
 let event;try{event=await verify(raw,headers)}catch{return new Response('Invalid signature',{status:400})}
 if(!event||event.type!=='email.sent')return new Response('Ignored',{status:200});
 const notice=event.data?.tags?.hive_notice_id,receipt=event.data?.email_id;
 if(notice===undefined)return new Response('Ignored',{status:200});
 if(typeof notice!=='string'||!UUID.test(notice)||typeof receipt!=='string'||!UUID.test(receipt))return new Response('Invalid event',{status:400});
 try{if(await record(notice,receipt)==='accepted')return new Response('Recorded',{status:200});return new Response('Needs review',{status:503})}catch{return new Response('Unavailable',{status:503})}
}
