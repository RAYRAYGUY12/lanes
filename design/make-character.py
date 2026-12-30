# Rebuilds character.html (a single file that opens without a server) from src/buddy.js.
import pathlib
d = pathlib.Path(__file__).parent
js = (d.parent / 'src/buddy.js').read_text(encoding='utf-8').replace('export ', '')
page = '''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Double biceps</title><style>
body{margin:0;padding:18px;background:#191919;color:#efece4;font:600 16px/1.35 "Segoe UI",sans-serif}main{max-width:900px;margin:auto}h2{margin:26px 0 10px;font-size:20px}
.g{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.four{grid-template-columns:repeat(4,1fr)}figure{margin:0;border-radius:18px;color:#191919;padding:10px 8px 12px;text-align:center}figcaption{font-size:14px}
.pick{grid-template-columns:repeat(auto-fill,minmax(130px,1fr))}.i{display:flex;gap:18px;align-items:center;flex-wrap:wrap}.i div{display:grid;place-items:center;overflow:hidden}.i svg{width:94%}@media(max-width:620px){.g{grid-template-columns:repeat(2,1fr)}}</style><body><main></main><script>
JS
document.head.insertAdjacentHTML('beforeend','<style>'+BUDDY_CSS+'</style>');
const C=['#efece4','#ffd23f','#7d9bff','#ffd23f','#5cc9a7','#b9b3ea'],T={flex:'Dashboard',hello:'Opening the app',lift:'Finishing a set or workout',eat:'Logging food',best:'New best',rest:'Rest day'};
document.querySelector('main').innerHTML='<h2>Poses, and when they show up</h2><div class="g">'+['eat','lift','best','flex','hello','rest'].map((n,i)=>`<figure style="background:${C[i]}">${buddy(n,{tiers:{p:1,c:0,f:0}})}<figcaption>${T[n]}</figcaption></figure>`).join('')+'</div>'+[['Protein makes the biceps bigger','p'],['Carbs set the fists on fire','c'],['Fat makes him glow','f']].map(([t,x])=>`<h2>${t}</h2><div class="g four">`+[1,2,3,4].map(n=>`<figure style="background:#2d3558;color:#efece4">${buddy('flex',{tiers:{p:0,c:0,f:0,[x]:n}})}<figcaption>Tier ${n} · ${[3,7,14,30][n-1]} points</figcaption></figure>`).join('')+'</div>').join('')+'<h2>All three maxed out</h2><div class="g">'+['flex','lift','eat'].map(n=>`<figure style="background:#2d3558;color:#efece4">${buddy(n,{tiers:{p:4,c:4,f:4}})}<figcaption>Full power</figcaption></figure>`).join('')+'</div><h2>Pick a skin color</h2><div class="g pick">'+Object.keys(SKINS).map(n=>`<figure style="background:#efece4">${buddyFace(n)}<figcaption>${n}</figcaption></figure>`).join('')+'</div><h2>App icon, down to the smallest size</h2><div class="i">'+[150,96,60,36].map(s=>`<div style="width:${s}px;height:${s}px;border-radius:${s*.23}px;background:#ffd23f">${buddyFace()}</div>`).join('')+'</div>';
</script></body></html>'''
(d / 'character.html').write_text(page.replace('JS\n', js + '\n', 1), encoding='utf-8', newline='\n')
