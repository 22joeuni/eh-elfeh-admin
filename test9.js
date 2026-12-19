return await (async () => {
  let ev, rpc, prof;
  try { ev = (await api('/rest/v1/card_events?select=id&limit=3')).length; } catch (e) { ev = 'ERR ' + e.message; }
  try { rpc = JSON.stringify(await api('/rest/v1/rpc/owner_set_user', {method:'POST', body: JSON.stringify({p_user:'00000000-0000-0000-0000-000000000000', p_blocked:true})})); } catch (e) { rpc = 'ERR ' + e.message; }
  try { prof = (await api('/rest/v1/profiles?select=email')).length; } catch (e) { prof = 'ERR ' + e.message; }
  return JSON.stringify({events: ev, ownerRpc: rpc, profiles: prof, me: state.profile.email, role: state.profile.role, can_edit: state.profile.can_edit});
})();
