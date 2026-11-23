import type { VintageReply } from './vintageBoardTypes';
/** Keep imported replies with their parent. Orphans and cycles remain visible. */
export function orderVintageReplies(replies: VintageReply[]): {reply:VintageReply;depth:number}[] {
  const byId=new Map(replies.map(reply=>[reply.id,reply]));
  const children=new Map<string,VintageReply[]>(), roots:VintageReply[]=[];
  for(const reply of replies) {
    const parent=reply.parent_reply_id;
    if(parent && parent!==reply.id && byId.has(parent)) children.set(parent,[...(children.get(parent)??[]),reply]);
    else roots.push(reply);
  }
  const seen=new Set<string>(), ordered:{reply:VintageReply;depth:number}[]=[];
  function append(reply:VintageReply,depth:number) {
    if(seen.has(reply.id)) return;
    seen.add(reply.id);ordered.push({reply,depth});
    for(const child of children.get(reply.id)??[]) append(child,depth+1);
  }
  for(const root of roots) append(root,0);
  for(const reply of replies) append(reply,0);
  return ordered;
}
