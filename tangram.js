'use strict';
// Independent tangram engine. Coordinates are mathematical units, not pixels.
const NovaTangram=(()=>{
const EPS=1e-7,NS='http://www.w3.org/2000/svg',PALETTE=['#438de8','#f4b74d','#4fbe86','#ec79ab','#f28a52','#a48bdf','#41bfc0'];
const names=['Büyük üçgen 1','Büyük üçgen 2','Orta üçgen','Küçük üçgen 1','Kare','Küçük üçgen 2','Paralelkenar'];
const raw=[[[0,0],[4,0],[2,2]],[[0,0],[2,2],[0,4]],[[4,4],[2,4],[4,2]],[[4,0],[4,2],[3,1]],[[2,2],[3,1],[4,2],[3,3]],[[2,2],[3,3],[1,3]],[[0,4],[1,3],[3,3],[2,4]]];
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const signed=p=>p.reduce((n,a,i)=>{let b=p[(i+1)%p.length];return n+a[0]*b[1]-b[0]*a[1]},0)/2;
const area=p=>Math.abs(signed(p));
const ccw=p=>signed(p)<0?p.slice().reverse():p;
const center=p=>[p.reduce((s,v)=>s+v[0],0)/p.length,p.reduce((s,v)=>s+v[1],0)/p.length];
const pieces=raw.map(p=>{let [x,y]=center(p);return ccw(p.map(v=>[v[0]-x,v[1]-y]))});
const areaTotal=pieces.reduce((n,p)=>n+area(p),0);
function poly(i,p){let r=p.rot*Math.PI/4,c=Math.cos(r),s=Math.sin(r);return ccw(pieces[i].map(([x,y])=>{if(p.flip)x=-x;return [p.x+c*x-s*y,p.y+s*x+c*y]}))}
function clip(a,b){let out=a;for(let i=0;i<b.length&&out.length;i++){let x=b[i],y=b[(i+1)%b.length],input=out;out=[];for(let j=0;j<input.length;j++){let p=input[j],q=input[(j+1)%input.length],dp=cross(x,y,p),dq=cross(x,y,q),inside=dp>=-EPS,next=dq>=-EPS;if(inside)out.push(p);if(inside!==next){let t=dp/(dp-dq);out.push([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])])}}}return out}
function intersection(a,b){return area(clip(a,b))}
function bounds(polys){let vs=polys.flat();return [Math.min(...vs.map(x=>x[0])),Math.min(...vs.map(x=>x[1])),Math.max(...vs.map(x=>x[0])),Math.max(...vs.map(x=>x[1]))]}
function edgeContact(a,b){for(let i=0;i<a.length;i++){let p=a[i],q=a[(i+1)%a.length],dx=q[0]-p[0],dy=q[1]-p[1],len=dx*dx+dy*dy;for(let j=0;j<b.length;j++){let r=b[j],s=b[(j+1)%b.length];if(Math.abs(cross(p,q,r))>EPS||Math.abs(cross(p,q,s))>EPS)continue;let t=((r[0]-p[0])*dx+(r[1]-p[1])*dy)/len,u=((s[0]-p[0])*dx+(s[1]-p[1])*dy)/len;if(Math.min(1,Math.max(t,u))-Math.max(0,Math.min(t,u))>EPS)return true}}return false}
function validPose(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<=30&&Math.abs(p.y)<=30&&Number.isInteger(p.rot)&&p.rot>=0&&p.rot<8&&typeof p.flip==='boolean'}
function validSolution(pos){if(!Array.isArray(pos)||pos.length!==7||!pos.every(validPose))return false;let ps=pos.map((p,i)=>poly(i,p)),[x,y,X,Y]=bounds(ps);if(X-x>9.6||Y-y>9.6||x<.2||y<.2||X>11.8||Y>11.8)return false;for(let i=0;i<7;i++)for(let j=0;j<i;j++)if(intersection(ps[i],ps[j])>1e-5)return false;let connected=new Set([0]);for(let pass=0;pass<7;pass++)for(let i=0;i<7;i++)if(!connected.has(i)&&[...connected].some(j=>edgeContact(ps[i],ps[j])))connected.add(i);return connected.size===7}
function solved(poses,target,tolerance=.0001){if(poses.length!==7||!poses.every(validPose))return false;let ps=poses.map((p,i)=>poly(i,p)),ts=target.map((p,i)=>poly(i,p));for(let i=0;i<7;i++){for(let j=0;j<i;j++)if(intersection(ps[i],ps[j])>tolerance)return false;let covered=ts.reduce((n,t)=>n+intersection(ps[i],t),0);if(Math.abs(covered-area(ps[i]))>tolerance)return false}return true}
function placementFlags(poses,target){let ts=target.map((p,i)=>poly(i,p)),ps=poses.map((p,i)=>poly(i,p));return ps.map((p,i)=>Math.abs(ts.reduce((n,t)=>n+intersection(p,t),0)-area(p))<.0001&&!ps.some((q,j)=>j!==i&&intersection(p,q)>.0001))}
function fitCount(poses,target){return placementFlags(poses,target).filter(Boolean).length}
// Prefer a congruent target slot over a merely nearby edge. Only translate:
 // rotation, reflection and the actual shape must already match.
const MAGNET=.52;
function slotCandidates(i,p,target,limit=MAGNET){
 let out=[],a=area(pieces[i]);for(let j=0;j<target.length;j++){
  let t=target[j],dist=Math.hypot(p.x-t.x,p.y-t.y);if(dist>limit||Math.abs(a-area(pieces[j]))>1e-6)continue;
  let q={...p,x:t.x,y:t.y};if(Math.abs(intersection(poly(i,q),poly(j,t))-a)<1e-6)out.push({slot:j,pose:q,dist})
 }return out.sort((a,b)=>a.dist-b.dist)
}
// Recover a visually complete saved board. Every piece must individually match
// a congruent slot, each slot exactly once, and exact coverage must still pass.
function settle(poses,target){
 if(solved(poses,target))return poses;
 let choices=poses.map((p,i)=>slotCandidates(i,p,target)),order=choices.map((_,i)=>i).sort((a,b)=>choices[a].length-choices[b].length);
 if(choices.some(c=>!c.length))return null;
 let used=new Set(),out=poses.slice();
 function visit(k){if(k===7)return solved(out,target)?out.slice():null;let i=order[k];for(let v of choices[i]){if(used.has(v.slot))continue;used.add(v.slot);out[i]=v.pose;let found=visit(k+1);if(found)return found;used.delete(v.slot)}return null}
 return visit(0)
}
const round=x=>Math.round(x*1e7)/1e7;
function points(p){return p.map(v=>v.map(round).join(',')).join(' ')}
function taskKey(t){return JSON.stringify(t.solution.map((p,i)=>poly(i,p).map(v=>v.map(round))))}
function validatePack(p){if(!p||p.kind!=='nova07-tangram'||p.version!==1||typeof p.id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(p.id)||typeof p.title!=='string'||!p.title.trim()||p.title.length>100||!Array.isArray(p.tasks)||!p.tasks.length||p.tasks.length>100)throw Error('Geçersiz tangram paketi.');let ids=new Set(),keys=new Set();let tasks=p.tasks.map(t=>{if(!t||typeof t.id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(t.id)||ids.has(t.id)||typeof t.title!=='string'||!t.title.trim()||t.title.length>100||![1,2,3].includes(t.level)||!validSolution(t.solution))throw Error('Geometrisi veya kimliği geçersiz tangram görevi.');let v={id:t.id,title:t.title.trim(),level:t.level,solution:t.solution.map(p=>({x:p.x,y:p.y,rot:p.rot,flip:p.flip}))};let k=taskKey(v);if(keys.has(k))throw Error('Pakette aynı tangram görevi tekrar ediyor.');ids.add(t.id);keys.add(k);return v});return {kind:p.kind,version:1,id:p.id,title:p.title.trim(),tasks}}
const empty=()=>({limit:1,packs:[],records:[]});
function get(d){return d.tangram||empty()}
function keyFor(p,t){return p.id+'/'+t.id}
function recordFor(s,p,t){return s.records.find(r=>r.key===keyFor(p,t))}
function dayCount(s,day){return s.records.filter(r=>r.day===day).length}
function list(s){return s.packs.flatMap(p=>p.tasks.map(t=>({p,t,r:recordFor(s,p,t)})))}
function available(s,day){let rows=list(s);return rows.find(x=>x.r&&!x.r.completedAt)|| (dayCount(s,day)<s.limit?rows.find(x=>!x.r):null)}
function tray(){return [[14.7,2.8],[20.1,2.8],[14.9,6.2],[18.4,6.3],[21.8,6.5],[15.2,9.8],[20.1,9.8]].map(([x,y])=>({x,y,rot:0,flip:false}))}
function openRecord(s,p,t,day){let existing=recordFor(s,p,t);if(existing)return existing;let next=available(s,day);if(!next||next.p.id!==p.id||next.t.id!==t.id||next.r)throw Error('Bu görev henüz açılmadı.');return {key:keyFor(p,t),packId:p.id,taskId:t.id,title:t.title,level:t.level,signature:taskKey(t),day,poses:tray(),hints:0,activeMs:0,completedAt:0,xp:0}}
function putRecord(s,r){return {...s,records:[...s.records.filter(x=>x.key!==r.key),r]}}
function finish(r,t,now){if(r.completedAt)return r;let aligned=settle(r.poses,t.solution);return aligned?{...r,poses:aligned,completedAt:now,xp:15}:r}
function validateState(s){if(s===undefined)return;if(!s||!Number.isInteger(s.limit)||s.limit<1||s.limit>5||!Array.isArray(s.packs)||s.packs.length>100||!Array.isArray(s.records)||s.records.length>10000)throw Error('Tangram yedeği geçersiz.');let ids=new Set();for(let p of s.packs){validatePack(p);if(ids.has(p.id))throw Error('Tangram paket kimliği tekrar ediyor.');ids.add(p.id)}let keys=new Set();for(let r of s.records){if(!r||typeof r.packId!=='string'||typeof r.taskId!=='string'||r.key!==r.packId+'/'+r.taskId||keys.has(r.key)||typeof r.title!=='string'||typeof r.signature!=='string'||r.signature.length>4000||![1,2,3].includes(r.level)||!/^\d{4}-\d{2}-\d{2}$/.test(r.day)||!Array.isArray(r.poses)||r.poses.length!==7||!r.poses.every(validPose)||!Number.isInteger(r.hints)||r.hints<0||!Number.isFinite(r.activeMs)||r.activeMs<0||!Number.isFinite(r.completedAt)||r.completedAt<0||r.xp!==(r.completedAt?15:0))throw Error('Tangram görev kaydı geçersiz.');let p=s.packs.find(p=>p.id===r.packId),t=p?.tasks.find(t=>t.id===r.taskId);if(t&&(r.signature!==taskKey(t)||r.completedAt&&!solved(r.poses,t.solution)))throw Error('Tamamlanan tangram çözümü geçersiz.');keys.add(r.key)}}
function snap(i,p,poses,target){if(solved(poses.map((v,j)=>j===i?p:v),target))return p;let shape=poly(i,p),rest=poses.flatMap((q,j)=>j===i?[]:[poly(j,q)]),targets=target.map((q,j)=>poly(j,q)),candidates=[];
 // A target slot that matches the entire piece is more reliable than a single
 // coincident vertex. Do not steal another piece's exact occupied slot.
 for(let v of slotCandidates(i,p,target)){
  let g=poly(i,v.pose),occupied=rest.some(r=>Math.abs(area(r)-area(g))<1e-6&&Math.abs(intersection(r,g)-area(g))<1e-6);if(!occupied)return v.pose
 }
 // Vertex matching supports alternate tilings not represented by a stored slot.
 for(let v of shape)for(let w of [...targets,...rest].flat()){let dx=w[0]-v[0],dy=w[1]-v[1],dist=Math.hypot(dx,dy);if(dist<.28)candidates.push({dx,dy,dist})}
 for(let v of shape)for(let p of [...targets,...rest])for(let j=0;j<p.length;j++){let a=p[j],b=p[(j+1)%p.length],dx=b[0]-a[0],dy=b[1]-a[1],t=((v[0]-a[0])*dx+(v[1]-a[1])*dy)/(dx*dx+dy*dy);if(t<=0||t>=1)continue;let x=a[0]+t*dx-v[0],y=a[1]+t*dy-v[1],dist=Math.hypot(x,y);if(dist<.22)candidates.push({dx:x,dy:y,dist:dist+.08})}
 candidates.sort((a,b)=>a.dist-b.dist);for(let c of candidates){let q={...p,x:p.x+c.dx,y:p.y+c.dy},g=poly(i,q);if(!rest.some(r=>intersection(r,g)>1e-5))return q}return p}
let H=null;
function init(host){H=host}
function state(){return get(H.data())}
async function change(next){let d=H.data(),prev=d.tangram,profile=H.profile();let earned=next.records.filter(r=>r.completedAt&&!prev?.records.some(x=>x.key===r.key&&x.completedAt)).reduce((n,r)=>n+r.xp,0);d.tangram=next;if(earned)d.profile={...profile,tangramXP:(profile.tangramXP||0)+earned};try{await H.save()}catch(e){if(prev===undefined)delete d.tangram;else d.tangram=prev;d.profile=profile;throw e}}
function node(tag,text,parent){return H.el(tag,text,parent)}
function button(text,fn,parent){return H.btn(text,fn,parent)}
function svgNode(tag,attrs,parent){let e=document.createElementNS(NS,tag);for(let [k,v] of Object.entries(attrs))e.setAttribute(k,v);parent.append(e);return e}
function thumb(t,parent,guided=false){let svg=svgNode('svg',{viewBox:'0 0 12 12',class:'tg-thumb','aria-hidden':'true'},parent);t.solution.forEach((p,i)=>svgNode('polygon',{points:points(poly(i,p)),fill:'#394b7d',stroke:guided?'#fff':'#394b7d','stroke-width':guided?.035:.02},svg));return svg}
function hub(){H.end();H.clear('Tangram Atölyesi');H.main.className='tg-hub';let s=state(),rows=list(s),today=H.day(),next=available(s,today),complete=rows.filter(x=>x.r?.completedAt).length;node('p','Günlük '+s.limit+' yeni görev · Süre baskısı yok',H.main).className='muted';let c=node('section',null,H.main);c.className='tg-hero';node('h2',next?'Bugünün görevi':rows.length?'Bugünkü görevler tamamlandı':'Henüz tangram paketi yok',c);if(next){thumb(next.t,c,next.t.level===1);node('strong',next.t.title,c);node('p',levelLabel(next.t.level)+' · '+(next.r?'Kaldığın yerden devam et':'Yeni görev'),c);let b=button(next.r?'Devam et':'Göreve başla',async()=>{b.disabled=true;H.lock(true);try{if(!next.r){await change(putRecord(state(),openRecord(state(),next.p,next.t,H.day())))}await play(next.p,next.t,false)}catch(e){H.error(e);b.disabled=false}finally{H.lock(false)}},c)}else node('p',rows.length?(complete===rows.length?'Yeni paket eklenebilir.':'Yarın yeni görev açılacak. Önceki görevleri tekrar çözebilirsin.'):'Veli panelinden tangram JSON paketi yüklenebilir.',c);
 node('p',complete+' / '+rows.length+' görev tamamlandı',H.main);for(let p of s.packs){let section=node('section',null,H.main);section.className='analysis-card';node('h2',p.title,section);let g=node('div',null,section);g.className='tg-task-list';for(let t of p.tasks){let r=recordFor(s,p,t),open=next?.p.id===p.id&&next?.t.id===t.id,b=button(null,()=>r?.completedAt?play(p,t,true):r?play(p,t,false):null,g);b.className='tg-task '+(r?.completedAt?'tg-done':open?'tg-open':'');b.disabled=!r;b.setAttribute('aria-label',t.title+(r?.completedAt?' tamamlandı':r?' devam et':' kilitli'));if(r||open)thumb(t,b,t.level===1);else node('span','🔒',b).className='tg-task-lock';node('strong',t.title,b);node('small',r?.completedAt?'✓ Tekrar çöz':r?'Devam et':open?'Bugün hazır':'🔒 Kilitli',b)}}}
const levelLabel=n=>['','Rehberli','Silüet','Zor silüet'][n];
function play(p,t,replay){let old=recordFor(state(),p,t);if(!old)return hub();let r=replay?{...old,poses:tray(),hints:0,activeMs:0,completedAt:0,xp:0}:old,poses=r.poses.map(x=>({...x})),selected=0,undo=[],busy=false,drag=null,start=Date.now(),visible=!document.hidden;H.clear('Tangram · '+t.title);H.main.className='tg-play';H.begin(()=>exit(true),visibility);
 let bar=node('div',null,H.main);bar.className='tg-play-top';node('strong',levelLabel(t.level)+(replay?' · Tekrar':' · Günlük görev'),bar);let count=node('span','',bar);
 let board=node('div',null,H.main);board.className='tg-board';let svg=svgNode('svg',{viewBox:'0 0 24 12',class:'tg-svg',role:'img','aria-label':'Tangram hedefi ve hareketli parçalar'},board);
 svgNode('rect',{x:0,y:0,width:12,height:12,rx:.25,fill:'#f0f3fa',stroke:'#c6d2e5','stroke-width':.04},svg);
 svgNode('rect',{x:12.15,y:0,width:11.85,height:12,rx:.25,fill:'#fff',stroke:'#c6d2e5','stroke-width':.04},svg);
 svgNode('text',{x:.4,y:.55,'font-size':.34,fill:'#4b5a7a'},svg).textContent='Hedef alan';
 svgNode('text',{x:12.55,y:.55,'font-size':.34,fill:'#4b5a7a'},svg).textContent='Parçaların';
 t.solution.forEach((x,i)=>svgNode('polygon',{points:points(poly(i,x)),fill:'#d7e0f0',stroke:'#d7e0f0','stroke-width':.035},svg));
 if(t.level===1)t.solution.forEach((x,i)=>svgNode('polygon',{points:points(poly(i,x)),fill:'none',stroke:'#8499bc','stroke-width':.035,'stroke-dasharray':'.12 .09'},svg));
 let ghost=svgNode('polygon',{fill:'#f3bf4777',stroke:'#ab792b','stroke-width':.06,visibility:'hidden'},svg);
 let group=svgNode('g',{},svg),elements=poses.map((x,i)=>svgNode('polygon',{fill:PALETTE[i],stroke:'#394c68','stroke-width':.055,'stroke-linejoin':'round',tabindex:0,role:'button','aria-label':names[i],class:'tg-piece'},group));
 let controls=node('div',null,H.main);controls.className='tg-controls';
 let rotate=button('↻ Döndür 45°',()=>edit(()=>{poses[selected].rot=(poses[selected].rot+1)%8}),controls);
 let flip=button('⇄ Ters çevir',()=>edit(()=>{poses[selected].flip=!poses[selected].flip}),controls);
 let back=button('↩ Geri al',async()=>{if(!busy&&undo.length){let previous=undo.pop();poses=previous;await commit(false)}},controls);
 let hint=button('💡 İpucu',async()=>{if(busy)return;let i=poses.findIndex((v,j)=>!solvedPiece(j,v,t.solution[j]));if(i<0)i=selected;selected=i;ghost.setAttribute('points',points(poly(i,t.solution[i])));ghost.setAttribute('visibility','visible');r={...r,hints:r.hints+1};await commit(false)},controls);
 let restart=button('Baştan başla',()=>edit(()=>{poses=tray()}),controls);
 let check=button('✓ Kontrol et',()=>commit(true,true),controls);let out=button('Kaydet ve çık',()=>exit(false),controls);let msg=node('p','Bir parçayı dokunup sürükle. Döndürmek için parçayı seç.',H.main);msg.className='tg-message';
 function solvedPiece(i,a,b){return Math.abs(intersection(poly(i,a),poly(i,b))-area(pieces[i]))<1e-5}
 function elapsed(){return r.activeMs+(visible?Math.max(0,Date.now()-start):0)}
 function visibility(force=false){if(document.hidden||force){if(visible){r={...r,activeMs:elapsed()};visible=false}}else if(!visible){start=Date.now();visible=true}}
 function refresh(){let flags=placementFlags(poses,t.solution);elements.forEach((e,i)=>{e.setAttribute('points',points(poly(i,poses[i])));e.setAttribute('stroke',flags[i]?'#26885d':i===selected?'#164c93':'#394c68');e.setAttribute('stroke-width',i===selected?.12:flags[i]?.085:.055);e.setAttribute('aria-pressed',String(i===selected))});count.textContent=flags.filter(Boolean).length+' / 7 parça';back.disabled=busy||!undo.length;[rotate,flip,hint,restart,check,out].forEach(b=>b.disabled=busy)}
 function snapshot(){return poses.map(x=>({...x}))}
 function clamp(i){let [x,y,X,Y]=bounds([poly(i,poses[i])]);poses[i].x+=x<0?-x:X>24?24-X:0;poses[i].y+=y<0?-y:Y>12?12-Y:0}
 async function edit(fn){if(busy||drag)return;undo.push(snapshot());fn();clamp(selected);poses[selected]=snap(selected,poses[selected],poses,t.solution);ghost.setAttribute('visibility','hidden');await commit(true)}
 async function commit(test,manual=false){if(busy||drag)return false;busy=true;H.lock(true);refresh();let candidate={...r,poses:snapshot(),activeMs:elapsed()};if(test){candidate=finish(candidate,t,Date.now());if(candidate.completedAt)poses=candidate.poses.map(v=>({...v}))}try{if(!replay){await change(putRecord(state(),candidate))}r=candidate;start=Date.now();visible=!document.hidden;if(candidate.completedAt){H.end();H.clear('Tangram tamamlandı!');H.main.className='tg-hub';let c=node('section',null,H.main);c.className='tg-hero';thumb(t,c,true);node('h2','Harika, bütün parçalar yerinde!',c);node('p',replay?'Tekrar tamamlandı. Ek XP yok.':'+15 XP · '+(r.hints?'İpucu kullanıldı':'İpucusuz tamamlandı'),c);button('Atölyeye dön',hub,c);return true}msg.textContent=manual?fitCount(poses,t.solution)+' / 7 parça doğru yerleşti. Yeşil kenarlı parçalar hazır; diğerlerini tekrar kontrol et.':'İlerlemen kaydedildi.';return true}catch(e){msg.textContent='Kayıt yapılamadı. Tekrar kaydetmeyi dene.';return false}finally{busy=false;H.lock(false);refresh()}}
 async function exit(toHome=false){if(busy)return;if(!replay&&!(await commit(true)))return;if(r.completedAt)return;if(toHome)H.home();else hub()}
 function coord(ev){let pt=svg.createSVGPoint();pt.x=ev.clientX;pt.y=ev.clientY;let p=pt.matrixTransform(svg.getScreenCTM().inverse());return [p.x,p.y]}
 elements.forEach((e,i)=>{
  e.addEventListener('pointerdown',ev=>{if(busy||drag)return;ev.preventDefault();selected=i;let [x,y]=coord(ev);drag={i,dx:poses[i].x-x,dy:poses[i].y-y,before:snapshot(),id:ev.pointerId};group.append(e);e.setPointerCapture(ev.pointerId);refresh()});
  e.addEventListener('pointermove',ev=>{if(!drag||drag.id!==ev.pointerId)return;let [x,y]=coord(ev);poses[i]={...poses[i],x:x+drag.dx,y:y+drag.dy};clamp(i);refresh()});
  e.addEventListener('pointerup',ev=>{if(!drag||drag.id!==ev.pointerId)return;undo.push(drag.before);drag=null;poses[i]=snap(i,poses[i],poses,t.solution);ghost.setAttribute('visibility','hidden');return commit(true)});
  e.addEventListener('pointercancel',()=>{if(drag){poses=drag.before;drag=null;refresh()}});
  e.addEventListener('focus',()=>{selected=i;refresh()});
  e.addEventListener('keydown',ev=>{let delta={ArrowLeft:[-.25,0],ArrowRight:[.25,0],ArrowUp:[0,-.25],ArrowDown:[0,.25]}[ev.key];if(delta){ev.preventDefault();selected=i;edit(()=>{poses[i].x+=delta[0];poses[i].y+=delta[1]})}})
 });
 // Tap to select, then tap an empty target position (accessible alternative to dragging).
 svg.addEventListener('pointerdown',ev=>{if(busy||drag||elements.includes(ev.target))return;let [x,y]=coord(ev);if(x<12&&y>.65)edit(()=>{poses[selected].x=x;poses[selected].y=y})});refresh();if(!replay&&settle(poses,t.solution))return commit(true)
}
function admin(parent,action){let s=state(),box=node('section',null,parent);box.className='analysis-card';node('h2','Tangram Atölyesi · yönetim',box);node('p','Tangram JSON paketleri normal soru paketlerinden ayrı tutulur.',box);let input=node('input',null,box);input.type='file';input.accept='.json,application/json';input.setAttribute('aria-label','Tangram JSON paketi');input.onchange=()=>action(async()=>{let f=input.files[0];if(!f||f.size>1000000)throw Error('Tangram paketi eksik veya çok büyük.');let p=validatePack(JSON.parse(await f.text())),s=state();if(s.packs.some(x=>x.id===p.id))throw Error('Tangram paketi zaten yüklü.');for(let r of s.records.filter(r=>r.packId===p.id)){let t=p.tasks.find(t=>t.id===r.taskId);if(!t||r.signature!==taskKey(t)||r.completedAt&&!solved(r.poses,t.solution))throw Error('Önceki görev geçmişiyle uyuşmayan paket.')}await change({...s,packs:[...s.packs,p]})},'Tangram paketi yüklendi.');
 let limit=H.select(box,'Günlük yeni görev',[1,2,3,4,5].map(v=>[String(v),String(v)+' görev']),String(s.limit));button('Tangram ayarını kaydet',()=>action(()=>change({...state(),limit:Number(limit.value)}),'Günlük görev ayarı kaydedildi.'),box);
 for(let p of s.packs){let row=node('div',null,box);row.className='tg-admin-row';node('strong',p.title+' · '+p.tasks.length+' görev',row);button('Paketi kaldır',()=>{if(confirm('Tangram paketi kaldırılsın mı? Önceki tamamlanma ve XP kayıtları korunur.'))action(()=>change({...state(),packs:state().packs.filter(x=>x.id!==p.id)}),'Tangram paketi kaldırıldı.')},row)}report(box,0)}
function report(parent,days=0){let s=state(),rows=s.records.filter(r=>r.completedAt&&(!days||r.completedAt>=Date.now()-days*86400000));let section=node('section',null,parent);section.className='analysis-card';node('h2','Tangram gelişimi',section);let grid=node('div',null,section);grid.className='analytics-summary';for(let [label,v] of [['Tamamlanan',rows.length],['İpucusuz',rows.filter(r=>!r.hints).length],['Ort. aktif süre',rows.length?Math.round(rows.reduce((n,r)=>n+r.activeMs,0)/rows.length/1000)+' sn':'—'],['Çalışılan gün',new Set(rows.map(r=>H.dateDay(r.completedAt))).size]]){let c=node('div',null,grid);node('strong',String(v),c);node('span',label,c)}for(let i=1;i<=3;i++)node('p',levelLabel(i)+': '+rows.filter(r=>r.level===i).length+' tamamlanan görev',section);node('small','Tangram çalışmaları normal test ve sınav doğruluk oranlarına dahil edilmez. Süre, yalnızca kayıtlı etkinlik süresidir.',section).className='muted'}
return {init,hub,admin,report,saveState:change,get,empty,validateState,validatePack,poly,area,intersection,edgeContact,bounds,pieces,raw,center,areaTotal,validSolution,solved,fitCount,taskKey,tray,openRecord,putRecord,finish,available,dayCount,recordFor,list,snap,settle,slotCandidates,placementFlags};
})();
if(typeof module!=='undefined')module.exports=NovaTangram;
