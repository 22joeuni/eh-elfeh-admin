const r = await api('/rest/v1/cards', {method:'POST', headers:{Prefer:'return=representation'}, body: JSON.stringify({position: 999, cat:'ميم', prompt:'اختبار الربط', answer:'اختبار', extra_answers:['تست','test'], active:true})});
return JSON.stringify({id: r && r[0] && r[0].id});
