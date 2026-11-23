// Both identity verification and membership lookup run under the same caller's
// token. A service-role client here would make auth.uid() and RLS untrustworthy.
export function createHiveTaskAuthorizer({verify, userClientFor}) {
  if (typeof verify !== 'function' || typeof userClientFor !== 'function') throw new Error('Missing authorization dependencies');
  return async ({token,communityId,vintage}) => {
    if (typeof token !== 'string' || token.length > 8192 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return null;
    try {
      const identity=await verify(`Bearer ${token}`);
      if (!identity || identity.error || identity.token !== token || typeof identity.userId !== 'string') return null;
      const client=userClientFor(token);
      const {data,error}=await client.rpc('hive_vintage_task_project',{p_vintage:vintage,p_community:communityId});
      if (error || typeof data !== 'string' || !data || data.trim() !== data) return null;
      return {subject:identity.userId,project:data};
    } catch { return null; }
  };
}
