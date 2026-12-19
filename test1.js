const ps = await api('/rest/v1/profiles?select=id,email,blocked,can_edit');
const aya = ps.find(p => p.email === 'aya@efeh.joe');
const r1 = await api('/rest/v1/rpc/owner_set_user', {method:'POST', body: JSON.stringify({p_user: aya.id, p_blocked: true})});
const r2 = await api('/rest/v1/rpc/owner_set_user', {method:'POST', body: JSON.stringify({p_user: aya.id, p_blocked: false})});
const r3 = await api('/rest/v1/rpc/owner_reset_password', {method:'POST', body: JSON.stringify({p_user: aya.id, p_new_password: '123'})});
const r4 = await api('/rest/v1/rpc/owner_revert', {method:'POST', body: JSON.stringify({p_event: 1})});
return JSON.stringify({aya: aya.id, block: r1, unblock: r2, weak: r3, revert_self_guard: r4});
