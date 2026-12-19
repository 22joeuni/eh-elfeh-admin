const del = await api('/rest/v1/cards?id=eq.1d3538d8-c17b-4c2e-9576-8f7010ae5e48', {method:'DELETE'});
const left = await api('/rest/v1/cards?select=id');
return JSON.stringify({deleted: true, left: left.length});
