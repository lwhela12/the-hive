// Runs only in trusted server code; never pass an admin client to a browser.
// This proves current Auth email verification only, not message consent.
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export function createVerifiedEmailResolver(admin,{now=()=>Date.now()}={}){
 if(typeof admin?.auth?.admin?.getUserById!=='function'||typeof now!=='function')throw Error('Auth lookup unavailable');
 return async(recipient,channel)=>{
  if(channel!=='email'||typeof recipient!=='string'||!UUID.test(recipient))return null;
  const result=await admin.auth.admin.getUserById(recipient);
  if(result.error)throw Error('Auth lookup unavailable');
  const user=result.data?.user;if(!user||user.id!==recipient||user.deleted_at||!user.email_confirmed_at||!Number.isFinite(Date.parse(user.email_confirmed_at)))return null;
  if(user.banned_until){const until=Date.parse(user.banned_until);if(!Number.isFinite(until)||until>now())return null}
  const email=typeof user.email==='string'?user.email.trim():'';
  if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||/[\r\n]/.test(email))return null;
  return {address:email,verified:true};
 };
}
