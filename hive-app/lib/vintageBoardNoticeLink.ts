/** Build an in-app board path only from an authorized queue candidate.
 * The receiving screen still verifies annual membership and post visibility.
 */
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export function isVintageNoticeId(value:unknown):value is string{return typeof value==='string'&&UUID.test(value)}
export function vintageBoardNoticePath(candidate:{community_id:unknown;board_key:unknown;post_id:unknown;reply_id?:unknown}):string|null{
 if(!isVintageNoticeId(candidate.community_id)||!isVintageNoticeId(candidate.post_id)||!['help','approved','discussion'].includes(candidate.board_key as string))return null;
 if(candidate.reply_id!==null&&candidate.reply_id!==undefined&&!isVintageNoticeId(candidate.reply_id))return null;
 const query=new URLSearchParams({communityId:candidate.community_id,board:candidate.board_key as string,postId:candidate.post_id});
 if(typeof candidate.reply_id==='string')query.set('replyId',candidate.reply_id);
 return `/board?${query.toString()}`;
}
