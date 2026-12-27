import json,html
J=json.load(open('journeys.json')); order=['นักวิ่ง','ผู้จัด','แอดมิน','ข้ามฝั่ง']
J.sort(key=lambda j:(order.index(j['group']),int(j['id'][1:])))
for j in J:
    assert not j.get('error'),j['id']
cnt={g:{s:sum(1 for j in J if j['group']==g and j['status']==s) for s in('full','partial','none')} for g in order}
T={s:sum(cnt[g][s] for g in order) for s in('full','partial','none')}
rows=''.join(f'<tr><td>{g}</td><td class="num">{sum(cnt[g].values())}</td><td class="num">{cnt[g]["full"]}</td><td class="num">{cnt[g]["partial"]}</td><td class="num">{cnt[g]["none"]}</td></tr>' for g in order)
gaps={}
for j in J:
    for m in j['missing']: gaps.setdefault(m,[]).append(j['title'])
for j in J:
    for s in j['steps']:
        if s['box']:
            x,y,w,h=s['box']; x0,y0=max(.005,x-.004),max(.006,y-.006); s['box']=[round(v,4) for v in (x0,y0,min(.995,x+w+.004)-x0,min(.994,y+h+.006)-y0)]
data=json.dumps(J,ensure_ascii=False).replace('</','<\\/')
css=open('../site/index.html').read(); css=css[css.index('<style>')+7:css.index('</style>')]
open('index.html','w').write(f'''<title>MyTrails เล่นทีละ Journey</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anuphan:wght@400;500;600;700&display=swap">
<style>{css}
/* Player: journey list on the left, the prototype screen on the right. On phones the list becomes a select. */
.in{{max-width:1320px}}.top.band{{padding-block:28px}}
.t{{font-style:normal}}.t.part{{color:var(--wait)}}.t.none{{color:var(--boss);border-style:dashed}}
.groups{{display:flex;flex-wrap:wrap;gap:8px}}
.groups button,.ctl button{{font:inherit;font-weight:600;padding:8px 18px;border-radius:99px;border:1.5px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer}}
.groups button[aria-pressed=true],.ctl .go{{background:var(--or);border-color:var(--or);color:#fff}}
button:focus-visible,select:focus-visible,.dots button:focus-visible{{outline:3px solid var(--or);outline-offset:2px}}
.play{{display:grid;grid-template-columns:300px minmax(0,1fr);gap:28px;align-items:start}}
.list{{display:grid;gap:4px}}
.list button{{font:inherit;text-align:left;display:grid;gap:2px;padding:10px 14px;border:0;border-radius:10px;background:none;color:var(--ink);cursor:pointer}}
.list button:hover{{background:var(--soft)}}.list button[aria-current=true]{{background:var(--soft);box-shadow:inset 3px 0 0 var(--or)}}
.list b{{font-weight:600;line-height:1.45}}.list small{{font-size:14px;color:var(--dim)}}
.pick{{display:none;font:inherit;padding:10px;border-radius:10px;border:1.5px solid var(--line);background:var(--card);color:var(--ink);width:100%}}
.stage{{display:grid;gap:14px}}
.stage header{{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center}}.stage header p{{flex-basis:100%;color:var(--dim)}}
.cap{{display:flex;gap:12px;align-items:baseline;font-size:19px;font-weight:600;min-height:2.9em}}
.cap .side{{flex:none;font-size:14px;padding:2px 10px;border-radius:99px;color:#fff;background:var(--c)}}
.cap .n{{flex:none;color:var(--dim);font-size:15px;font-weight:500}}
.scr{{position:relative;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:#fff;aspect-ratio:1280/900}}
.scr{{cursor:pointer}}.scr img{{position:absolute;inset:0;width:100%;height:100%;display:block}}
.ring{{position:absolute;border:3px solid var(--or);border-radius:8px;box-shadow:0 0 0 4px rgba(230,95,6,.28);pointer-events:none}}
@media (prefers-reduced-motion:no-preference){{.ring{{animation:p 1.4s ease-in-out infinite}}@keyframes p{{50%{{box-shadow:0 0 0 10px rgba(230,95,6,.12)}}}}}}
.ctl{{display:flex;flex-wrap:wrap;gap:10px;align-items:center}}.ctl button:disabled{{opacity:.4;cursor:default}}
.dots{{display:flex;flex-wrap:wrap;gap:6px;margin-left:auto}}.dots button{{width:28px;height:28px;padding:0;border-radius:50%;font-size:13px}}.dots button[aria-current=true]{{background:var(--ink);color:var(--bg);border-color:var(--ink)}}
.demo{{color:var(--wait);font-weight:600;font-size:15px}}
.gap{{border:1.5px dashed var(--boss);border-radius:10px;padding:14px 18px;display:grid;gap:6px}}.gap h4{{color:var(--boss)}}
.empty{{border:1.5px dashed var(--line);border-radius:12px;padding:48px 24px;text-align:center;color:var(--dim)}}
[hidden]{{display:none!important}}
@media(max-width:900px){{.play{{grid-template-columns:minmax(0,1fr)}}.list{{display:none}}.pick{{display:block}}.dots{{margin-left:0}}.cap{{font-size:17px;flex-wrap:wrap}}}}
</style>
<header class="band top"><div class="in">
  <h1>MyTrails เล่นให้ดูทีละ journey</h1>
  <p class="lead">ภาพทุกขั้นมาจากการกดต้นแบบจริงเมื่อ 27 ธ.ค. 2026 กรอบส้มคือจุดที่กดหรือจุดที่ต้องดู กดที่ภาพหรือปุ่มลูกศรเพื่อไปขั้นถัดไป ลองกดเองได้ที่ <a style="color:#ffcfa6" href="https://joey.theingress.co/mytrails-money-flow/">ลิงก์พรีวิว</a></p>
</div></header>
<section class="band" id="play"><div class="in">
  <div class="groups" role="group" aria-label="เลือกฝั่ง">{''.join(f'<button type="button" data-g="{g}">{g} · {sum(cnt[g].values())}</button>' for g in order)}</div>
  <select class="pick" aria-label="เลือก journey"></select>
  <div class="play"><div class="list" aria-label="รายการ journey"></div><div class="stage" aria-live="polite"></div></div>
</div></section>
<section class="band soft" id="sum"><div class="in">
  <h2>ตอนนี้รองรับแค่ไหน</h2>
  <p class="lead">จาก {len(J)} journey เล่นได้จนจบโดยไม่ขาดอะไร {T["full"]} · เล่นได้แต่มีบางขั้นขาด {T["partial"]} · ยังไม่มีหน้าจอเลย {T["none"]}</p>
  <div class="scroll"><table><thead><tr><th>ฝั่ง</th><th>Journey</th><th>ครบ</th><th>ขาดบางขั้น</th><th>ยังไม่มีหน้าจอ</th></tr></thead><tbody>{rows}</tbody></table></div>
  <h3>สิ่งที่ยังขาด</h3>
  <div class="scroll"><table><thead><tr><th>ขาดอะไร</th><th>กระทบ journey</th></tr></thead><tbody>{''.join(f"<tr><td>{html.escape(k)}</td><td>{html.escape(', '.join(dict.fromkeys(v)))}</td></tr>" for k,v in gaps.items())}</tbody></table></div>
</div></section>
<script>
const J={data},$=s=>document.querySelector(s),C={{'นักวิ่ง':'#1c5cab','ผู้จัด':'#b34700','แอดมิน':'#5b4a8a'}},L={{full:['ครบ','ok'],partial:['ขาดบางขั้น','part'],none:['ยังไม่มีหน้าจอ','none']}};
const E=t=>{{const d=document.createElement('i');d.textContent=t;return d.innerHTML}};
let g='นักวิ่ง',j=J[0],k=0,timer=null;
const stop=()=>{{clearInterval(timer);timer=null}};
function pick(id,step=0,auto){{stop();j=J.find(x=>x.id===id)||J[0];g=j.group;k=Math.min(step,Math.max(0,j.steps.length-1));lists();draw();if(auto)start()}}
function start(){{if(k>=j.steps.length-1)k=0;timer=setInterval(()=>{{if(k<j.steps.length-1){{k++;draw()}}else{{stop();draw()}}}},3200);draw()}}
function lists(){{document.querySelectorAll('.groups button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.g===g));
 const m=J.filter(x=>x.group===g);
 $('.list').innerHTML=m.map(x=>`<button type="button" data-j="${{x.id}}" aria-current="${{x===j}}"><b>${{E(x.title)}}</b><small>${{x.steps.length?x.steps.length+' ขั้น · ':''}}${{L[x.status][0]}}</small></button>`).join('');
 $('.pick').innerHTML=m.map(x=>`<option value="${{x.id}}" ${{x===j?'selected':''}}>${{E(x.title)}} (${{L[x.status][0]}})</option>`).join('')}}
function draw(){{const s=j.steps[k],n=j.steps.length;
 let h=`<header><h2>${{E(j.title)}}</h2><i class="t ${{L[j.status][1]}}">${{L[j.status][0]}}</i><p>เป้าหมาย: ${{E(j.goal)}}</p></header>`;
 if(s){{h+=`<div class="cap"><span class="side" style="--c:${{C[s.side]}}">${{s.side}}</span><span>${{E(s.text)}}</span><span class="n">${{k+1}} / ${{n}}</span></div>`+(s.demo?`<p class="demo">${{E(s.demo)}}</p>`:'')+
 `<div class="ctl"><button type="button" class="go" data-a="play">${{timer?'หยุด':'เล่นอัตโนมัติ'}}</button><button type="button" data-a="prev" ${{k?'':'disabled'}}>ก่อนหน้า</button><button type="button" data-a="next" ${{k<n-1?'':'disabled'}}>ถัดไป</button><div class="dots">${{j.steps.map((_,i)=>`<button type="button" data-s="${{i}}" aria-label="ขั้นที่ ${{i+1}}" aria-current="${{i===k}}">${{i+1}}</button>`).join('')}}</div></div>`+
 `<div class="scr"><img src="img/${{s.img}}.webp" alt="หน้าจอขั้นที่ ${{k+1}}: ${{E(s.text)}}">${{s.box?`<span class="ring" style="left:${{s.box[0]*100}}%;top:${{s.box[1]*100}}%;width:${{s.box[2]*100}}%;height:${{s.box[3]*100}}%"></span>`:''}}</div>`}}
 else h+='<div class="empty">journey นี้ยังไม่มีหน้าจอ จึงยังเล่นให้ดูไม่ได้</div>';
 if(j.missing.length)h+=`<div class="gap"><h4>ยังขาด</h4><ul class="li">${{j.missing.map(m=>`<li>${{E(m)}}</li>`).join('')}}</ul></div>`;
 const act=document.activeElement&&$('.stage').contains(document.activeElement)?document.activeElement.dataset.a:null;
 $('.stage').innerHTML=h;if(act)$(`[data-a=${{act}}]:not(:disabled)`)?.focus({{preventScroll:true}});
 for(const x of[k+1,k+2])if(j.steps[x])new Image().src=`img/${{j.steps[x].img}}.webp`;
 try{{history.replaceState(null,'','#'+j.id)}}catch{{}}}}
document.addEventListener('click',e=>{{if(e.target.closest('.scr')&&k<j.steps.length-1){{stop();k++;draw();return}}const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.g)pick(J.find(x=>x.group===d.g).id);else if(d.j)pick(d.j);else if(d.s){{stop();k=+d.s;draw()}}
 else if(d.a==='play'){{timer?(stop(),draw()):start()}}else if(d.a){{stop();k+=d.a==='next'?1:-1;draw()}}}});
$('.pick').addEventListener('change',e=>pick(e.target.value));
document.addEventListener('keydown',e=>{{if(/INPUT|SELECT/.test(e.target.tagName))return;if(e.key==='ArrowRight'&&k<j.steps.length-1){{stop();k++;draw()}}if(e.key==='ArrowLeft'&&k){{stop();k--;draw()}}}});
pick(location.hash.slice(1)||'r1');
</script>
''')
print(cnt,T,sum(len(j['steps']) for j in J))
