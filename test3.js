const r = await api('/rest/v1/rpc/owner_revert', {method:'POST', body: JSON.stringify({p_event: 20})});
const cards = await api('/rest/v1/cards?select=id,prompt,answer,position,img,reveal,hint&order=position.asc');
const test = cards.find(c => c.answer === 'اختبار');
let del = null;
if (test) del = await api('/rest/v1/cards?id=eq.' + test.id, {method:'DELETE'});
const after = await api('/rest/v1/cards?select=id,prompt,answer,position&order=position.asc');
return JSON.stringify({revert: r, deleted_test: !!del, count: after.length, first: after[0], last: after[after.length-1]});
