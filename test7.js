return JSON.stringify({direct: answerMatches('test','اختبار'), viaExtras: ['تست','test'].some(x=>answerMatches('test',x)), n: (window.ITEMS||[]).length});
