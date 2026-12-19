const evs = await api('/rest/v1/card_events?select=id,action,card_id,at,before,after&order=at.desc&limit=12');
const brief = evs.map(e => ({id:e.id, a:e.action, prompt: (e.before&&e.before.prompt)||(e.after&&e.after.prompt), ans:(e.before&&e.before.answer)||(e.after&&e.after.answer)}));
return JSON.stringify(brief);
