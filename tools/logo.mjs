// The logo. build_icons.mjs turns this into static/logo.svg and the app icons.
const K='#191919',R='#f0402e',W='#fff';
const TONE={brown:['#c07d4e','#96592f','#dda173'],ink:['#cfcdc7','#8f8d87','#f3f1eb'],tan:['#e2a878','#b97a4b','#f7cda6']};
const p=(d,f='none',w=6,s=K)=>`<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const flat=(d,f)=>`<path d="${d}" fill="${f}"/>`;
let n=0;
// Right arm in a 180 x 185 box, shoulder at the lower left, fist curling in at the top.
function arm(t,band=R){const [m,d,l]=TONE[t],id='a'+n++,A='M14 150C-4 134 2 106 22 102 30 54 92 52 106 102 100 84 102 72 108 58L144 52C168 82 184 120 172 154 166 182 142 184 128 178 92 168 46 180 14 150z';
return `<clipPath id="${id}"><path d="${A}"/></clipPath>${p(A,m,7)}<g clip-path="url(#${id})">${flat('M6 142C40 158 88 150 118 138 134 130 150 134 160 118L186 118 184 194H0z',d)}${flat('M144 48C152 84 160 104 146 138L190 150V40z',d)}${flat('M34 96C42 70 72 64 86 82 74 78 52 80 34 96z',l)}${flat('M114 78C120 74 130 76 132 92 134 108 130 118 124 124 124 106 120 92 114 78z',l)}</g>`
+p('M22 102C22 132 78 146 104 116','none',5)+p('M106 102C112 118 112 128 104 138','none',5)+p('M134 84C144 104 144 120 134 136','none',4)+p('M34 156C56 160 74 156 88 150','none',4)+p('M150 158C158 152 162 144 162 136','none',4)
+p('M101 72L148 62 152 46 104 52z',band,6)
+p('M104 50C94 40 98 14 116 8 134 0 156 10 156 30 156 44 150 52 142 54z',m,7)+flat('M140 12C150 18 152 36 140 49L150 46C156 34 154 18 140 12z',d)
+[8,20,32].map((y,i)=>`<rect x="${[88,83,86][i]}" y="${y}" width="${[36,40,34][i]}" height="15" rx="7.500" fill="${m}" stroke="${K}" stroke-width="5"/>`).join('')+p('M136 32C130 24 116 26 110 34 104 44 116 52 126 46',m,5)}
const eye=(x,y,o)=>{const id='e'+n++;return `<clipPath id="${id}"><ellipse cx="${x}" cy="${y}" rx="43" ry="55"/></clipPath><ellipse cx="${x}" cy="${y}" rx="43" ry="55" fill="${W}"/><g clip-path="url(#${id})"><ellipse cx="${x+o.dx}" cy="${y+o.dy}" rx="19" ry="25" fill="${K}"/><ellipse cx="${x+o.dx+6}" cy="${y+o.dy-10}" rx="6" ry="8" fill="${W}"/>${o.lid?`<path d="${o.lid(x,y)}" fill="${o.skin}" stroke="${K}" stroke-width="7"/>`:''}</g><ellipse cx="${x}" cy="${y}" rx="43" ry="55" fill="none" stroke="${K}" stroke-width="8"/>`};
// Noodle legs and chunky high-tops.
const shoe=(c)=>p('M-20-34H18C20-22 20-14 26-10 48-8 66 2 66 20H-22C-26 0-22-18-20-34z',c,7)+flat('M36-6C54-4 63 6 63 17H40C46 8 44 0 36-6z',W)+p('M36-7C46 0 46 10 41 18','none',5)+p('M-25 19H68Q72 33 60 33H-16Q-28 33-25 19z',W,6)+p('M8-20L20-24M12-9L25-14','none',5,W)+`<circle cx="-6" cy="-16" r="6" fill="${W}"/>`+p('M-22-34H20','none',9);
const legs=(c)=>[-1,1].map(s=>`<g transform="translate(220 0) scale(${s} 1)">${p('M18 226C22 252 50 262 46 290 44 304 40 312 38 322','none',19)}<g transform="translate(38 352)">${shoe(c)}</g></g>`).join('');
const arms=(t,y,out,s=1,b=R)=>[-1,1].map(k=>`<g transform="translate(${220+k*out} ${y}) scale(${k*s} ${s})">${arm(t,b)}</g>`).join('');
const lid=(x,y)=>x<220?`M${x-60} ${y-70}V${y-34}L${x+60} ${y-8}V${y-70}z`:`M${x+60} ${y-70}V${y-34}L${x-60} ${y-8}V${y-70}z`;
const eyes=(y,o)=>eye(177,y,o)+eye(263,y,{...o,dx:o.dx2??-o.dx});
const svg = s => s.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
export const logo = svg(`<svg viewBox="-68 14 576 384">${arms('brown',66,104)}${legs(R)}${eyes(144,{dx:9,dy:12,lid,skin:TONE.brown[0]})}</svg>`);
export const logoIcon = svg(`<svg viewBox="40 6 360 250">${arms('brown',24,6,.98)}<g transform="translate(220 160) scale(1.12) translate(-220 -140)">${eyes(140,{dx:9,dy:12,lid,skin:TONE.brown[0]})}</g></svg>`);
