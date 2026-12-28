// Shirts drawn from two colours per team. Colours only: no crests, sponsors or real kit designs.
const C = {};
const add = (c1, c2, names) => names.split(',').forEach(n => { C[n] = [c1, c2]; });
add('#1d63d8', '#ff8a1f', 'india'); add('#ffcf1a', '#0b6b3a', 'australia'); add('#0b7a43', '#ffffff', 'pakistan'); add('#14161a', '#ffffff', 'new zealand,germany,juventus,newcastle,newcastle united');
add('#0c7a4a', '#ffc72c', 'south africa'); add('#17389b', '#ffc72c', 'sri lanka'); add('#0a6b48', '#e3263a', 'bangladesh'); add('#1f5fd0', '#e3263a', 'afghanistan'); add('#7a1230', '#ffc72c', 'west indies');
add('#ffffff', '#d3202f', 'england'); add('#ffd21f', '#1f5fd0', 'chennai super kings,brazil'); add('#1450a8', '#e8c15a', 'mumbai indians'); add('#4b2a86', '#ecc24a', 'kolkata knight riders'); add('#c81e2b', '#17181c', 'royal challengers bengaluru,royal challengers bangalore,ac milan,milan');
add('#f26a1b', '#17181c', 'sunrisers hyderabad'); add('#e8468f', '#1d4fae', 'rajasthan royals'); add('#1c4fb0', '#dc2433', 'delhi capitals'); add('#d8202f', '#d9d9de', 'punjab kings'); add('#17254a', '#d9b45a', 'gujarat titans'); add('#1aa0d0', '#f26a1b', 'lucknow super giants');
add('#d3202f', '#ffffff', 'arsenal,ajax,benfica,bayern munich,bayern münchen,1. fc köln,fsv mainz 05,denmark,switzerland'); add('#c8102e', '#f6eb61', 'liverpool'); add('#c81e2b', '#ffd21f', 'manchester united,belgium'); add('#6cabdd', '#ffffff', 'manchester city,argentina,uruguay,lazio');
add('#1746b0', '#ffffff', 'chelsea,everton,rangers,brighton,schalke 04,hertha berlin,fc schalke 04,hertha bsc,ipswich,leicester'); add('#ffffff', '#16224f', 'tottenham,real madrid,leeds,leeds united'); add('#7a1b3c', '#8fc4ec', 'aston villa,west ham,burnley'); add('#ffd900', '#17181c', 'borussia dortmund,wolves');
add('#1f4fa8', '#a5173d', 'barcelona,crystal palace'); add('#c81e2b', '#ffffff', 'atletico madrid,nottingham forest,sunderland,brentford,athletic club,1. fc union berlin,union berlin,vfb stuttgart,rb leipzig'); add('#1553b5', '#17181c', 'inter,inter milan'); add('#149ade', '#ffffff', 'napoli,marseille'); add('#14264f', '#d8202f', 'paris saint germain,paris saint-germain');
add('#1d4fb0', '#ffffff', 'fc porto,italy'); add('#0a8a48', '#ffffff', 'celtic,werder bremen'); add('#f36c21', '#ffffff', 'netherlands'); add('#1b2f73', '#e3263a', 'france,norway'); add('#c60b1e', '#ffc400', 'spain,as roma,roma'); add('#b01030', '#0a6b3a', 'portugal,mexico');
const SPARE = [['#e0403a', '#ffffff'], ['#1c5fd6', '#ffd21f'], ['#0c8a55', '#ffffff'], ['#f0791e', '#17254a'], ['#6a35b8', '#ffd21f'], ['#0f8fa8', '#ffffff'], ['#d42a7c', '#17254a'], ['#ffc91f', '#17254a'], ['#17254a', '#55c4f0'], ['#8e1c34', '#f2c14e'], ['#58b0e8', '#17254a'], ['#2f7d32', '#ffc91f']];
const hash = s => [...s].reduce((a, c) => (Math.imul(a, 33) ^ c.codePointAt(0)) >>> 0, 5381);
const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).reduce((a, v, i) => a + (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4) * [.2126, .7152, .0722][i], 0);
export const colours = name => C[name.toLowerCase().replace(/ (women|w)$/, '')] || SPARE[hash(name) % SPARE.length];
const PAT = [c => '', c => `<path d="M16 0h4v44h-4zM28 0h4v44h-4z" fill="${c}"/>`, c => `<path d="M12 33h24v6H12z" fill="${c}"/>`, c => `<path d="M12 6l6-4 20 34v8z" fill="${c}"/>`, c => `<path d="M12 9h24v5H12z" fill="${c}"/>`];
export function shirt(name, text, [a, b] = colours(name), pat = hash(name + 'x') % PAT.length) {
  const ink = lum(a) > .3 ? '#0c1b45' : '#ffffff';
  return `<svg class="shirt" viewBox="-1 1 50 43" aria-hidden="true"><path d="M16 3L6 8 1 19l8 4 3-4V42H36V19l3 4 8-4L42 8 32 3Q24 10 16 3Z" fill="${b}"/><g clip-path="url(#torso)"><path d="M12 0h24v44H12z" fill="${a}"/><g opacity=".85">${PAT[pat](b)}</g></g><path d="M16 3L6 8 1 19l8 4 3-4V42H36V19l3 4 8-4L42 8 32 3Q24 10 16 3Z" class="edge"/><text x="24" y="29" text-anchor="middle" fill="${ink}" stroke="${a}">${text}</text></svg>`;
}
export const balls = {
  football: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#fff" stroke="#0c1b45" stroke-width="1.4"/><path d="M12 7.6l4.2 3-1.6 5H9.4l-1.6-5z" fill="#0c1b45"/><path d="M12 7.6V2.4M16.2 10.6l5-1.6M14.600 15.600l3 4.300M9.400 15.600l-3 4.300M7.800 10.600l-5-1.600" stroke="#0c1b45" stroke-width="1.4"/></svg>',
  cricket: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.500" fill="#c41f36"/><path d="M8.500 2.500q4 9.500 0 19M15.500 2.500q-4 9.500 0 19" fill="none" stroke="#fff" stroke-width="1.500" stroke-dasharray="1.800 1.500"/></svg>',
  basketball: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.500" fill="#f0791e"/><path d="M1.500 12h21M12 1.500v21M4.500 4.500q6 7.500 0 15M19.500 4.500q-6 7.500 0 15" fill="none" stroke="#3a1a06" stroke-width="1.400"/></svg>',
};
