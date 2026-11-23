// HTTP envelope for an injected gateway; it contains no credentials or provider.
const fields=(obj,keys)=>obj && typeof obj==='object' && !Array.isArray(obj) && Object.keys(obj).sort().join(',')===[...keys].sort().join(',');
export function createHiveTaskHttp(gateway) {
  return async request => {
    const headers={'Content-Type':'application/json','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
    const send=(status,body)=>new Response(JSON.stringify(body),{status,headers});
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
    if(request.method!=='POST')return send(405,{error:'method_not_allowed'});
    const match=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(request.headers.get('authorization')??'');
    if(!match)return send(401,{error:'unauthorized'});
    if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')??''))return send(415,{error:'invalid_request'});
    try {
      const text=await request.text();if(text.length>65536)return send(413,{error:'invalid_request'});
      const body=JSON.parse(text), common={token:match[1],communityId:body?.communityId,vintage:body?.vintage};
      let result;
      if(fields(body,['operation','communityId','vintage']) && body.operation==='list') result=await gateway.list(common);
      else if(fields(body,['operation','communityId','vintage','id']) && body.operation==='read') result=await gateway.read({...common,id:body.id});
      else if(fields(body,['operation','communityId','vintage','id','command']) && body.operation==='change') result=await gateway.change({...common,id:body.id,command:body.command});
      else return send(400,{error:'invalid_request'});
      if(!result || ![200,400,403,404,409,503].includes(result.status))return send(503,{error:'unavailable'});
      if(result.status!==200)return send(result.status,{error:result.status===403?'forbidden':result.status===404?'not_found':result.status===409 && result.code==='revision_conflict'?'conflict':result.status===409?'unconfirmed':result.status===400?'invalid_request':'unavailable'});
      // A change result must never forward provider internals to the browser.
      if(body.operation==='change')return result.code==='verified' ? send(200,{ok:true}) : send(503,{error:'unconfirmed'});
      return send(200,body.operation==='list'?{tasks:result.tasks}:{task:result.task});
    } catch { return send(503,{error:'unavailable'}); }
  };
}
