return await (async () => {
  const ps = await api('/rest/v1/profiles?select=id,email');
  const t = ps.find(p => p.email === 'zz-test@efeh.joe');
  if (!t) return 'no-profile-row';
  const r = await api('/rest/v1/rpc/owner_reset_password', {method:'POST', body: JSON.stringify({p_user: t.id, p_new_password: 'Test12345aa'})});
  return JSON.stringify({id: t.id, reset: r});
})();
