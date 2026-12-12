'use strict';
// Independent offline learning tools. No writes to the question bank, vault, or XP.
const NovaWorkshops=(()=>{
 const COLORS=['#fff','#2983d6','#f4be3e','#68bc81','#e97eaf','#9475d7','#ef786b'];
 const NAMES=['Silgi','Mavi','Sarı','Yeşil','Pembe','Mor','Kırmızı'];
 const ANGLES=[45,90,135,180,225,270,315,360], letters='ABCDEF';
 const NS='http://www.w3.org/2000/svg';let api,renderId=0,animations=[];
 const pick=(a,r=Math.random)=>a[Math.floor(r()*a.length)];
 function shuffle(a,r=Math.random){a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
 const normalize=c=>{if(!c.length)return [];let x=Math.min(...c.map(p=>p.x)),y=Math.min(...c.map(p=>p.y));return c.map(p=>({...p,x:p.x-x,y:p.y-y})).sort((a,b)=>a.y-b.y||a.x-b.x)};
 function rotate(c,quarters){let k=((quarters%4)+4)%4;return normalize(c.map(p=>{let {x,y}=p;for(let i=0;i<k;i++)[x,y]=[-y,x];return {...p,x,y}}))}
 const reflect=c=>normalize(c.map(p=>({...p,x:-p.x})));
 const key=(c,ignoreColor=false)=>normalize(c).map(p=>p.x+','+p.y+','+(ignoreColor?0:p.c)).join(';');
 const canonical=(c,ignoreColor=false)=>[0,1,2,3].map(k=>key(rotate(c,k),ignoreColor)).sort()[0];
 const equivalent=(a,b)=>canonical(a)===canonical(b);
 function connected(c){if(!c.length)return false;let v=new Set([c[0].x+','+c[0].y]),queue=[c[0]];while(queue.length){let p=queue.shift();for(let t of c){let k=t.x+','+t.y;if(Math.abs(t.x-p.x)+Math.abs(t.y-p.y)===1&&!v.has(k)){v.add(k);queue.push(t)}}}return v.size===c.length}
 function randomShape(n,r){
  let c=[{x:0,y:0,c:3}];while(c.length<n){
   let neighbors=[];for(let p of c)for(let [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){let x=p.x+dx,y=p.y+dy;if(!c.some(q=>q.x===x&&q.y===y)&&!neighbors.some(q=>q.x===x&&q.y===y))neighbors.push({x,y,c:3})}
   c.push(pick(neighbors,r));
  }return normalize(c)
 }
 function colorShape(c,level,r){let base=pick([1,3,5,6],r),mark=pick([2,4].filter(v=>v!==base),r);c=c.map(p=>({...p,c:base}));if(level>1)c[Math.floor(r()*c.length)].c=mark;return c}
 function variants(c,level,r){
  let out=[],seen=new Set([canonical(c)]),add=(cells,reason)=>{if(!connected(cells)||cells.length!==c.length)return;let k=canonical(cells);if(!seen.has(k)){seen.add(k);out.push({cells:normalize(cells),reason})}};
  add(reflect(c),'mirror');
  if(level>1){let counts={};for(let p of c)counts[p.c]=(counts[p.c]||0)+1;let i=c.findIndex(p=>counts[p.c]===1);
   if(i>=0)for(let j=0;j<c.length;j++){if(i===j)continue;let d=c.map(p=>({...p}));[d[i].c,d[j].c]=[d[j].c,d[i].c];add(d,'color')}
  }
  if(level>1&&out.length)return out;
  for(let i of shuffle(c.map((_,i)=>i),r)){
   let rest=c.filter((_,j)=>j!==i);if(!connected(rest))continue;
   for(let p of rest)for(let [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){let x=p.x+dx,y=p.y+dy;if(!rest.some(q=>q.x===x&&q.y===y))add([...rest,{x,y,c:c[i].c}],'shape');if(out.length>=8)return out}
  }
  return out
 }
 function generate(level=2,r=Math.random,previous=''){
  level=Math.max(1,Math.min(3,Number(level)||2));let base,odd,attempt=0;
  for(;attempt<150;attempt++){
   let n=level===1?pick([4,5],r):level===2?pick([5,6],r):pick([6,7],r);
   base=colorShape(randomShape(n,r),level,r);if(canonical(base)===previous)continue;
   let v=variants(base,level,r);if(level===3){let tough=v.filter(x=>x.reason==='mirror'||x.reason==='color');if(tough.length)v=tough}
   else if(level===2){let marked=v.filter(x=>x.reason==='color'||x.reason==='mirror');if(marked.length)v=marked}
   if(v.length){odd=pick(v,r);break}
  }
  if(!odd){base=[{x:0,y:0,c:3},{x:1,y:0,c:3},{x:2,y:0,c:level===1?3:4},{x:0,y:1,c:3},{x:0,y:2,c:3}];odd={cells:[{x:0,y:0,c:3},{x:1,y:0,c:3},{x:2,y:0,c:level===1?3:4},{x:1,y:1,c:3},{x:1,y:2,c:3}],reason:'shape'}}
  let count=level===1?4:6,angles=level===3?[0,45,90,135,180,225,270,315]:[0,90,180,270],order=shuffle(angles,r);
  // Original coordinates are retained: display rotation is a pure rigid transform.
  let options=Array.from({length:count-1},(_,i)=>({cells:base.map(p=>({...p})),angle:order[i%order.length],shift:i>=order.length?1:0,odd:false}));
  options.push({cells:odd.cells,angle:pick(angles,r),odd:true});options=shuffle(options,r);
  let answer=options.findIndex(o=>o.odd),keys=options.map(o=>canonical(o.cells));if(keys.filter(k=>k!==canonical(base)).length!==1)throw Error('Atölye soru doğrulaması');
  return {base,options,answer,reason:odd.reason,signature:canonical(base),level}
 }
 function bestAlignment(base,c){
  let a=new Map(normalize(base).map(p=>[p.x+','+p.y,p.c]));let best={k:0,score:-1};
  for(let k=0;k<4;k++){let b=rotate(c,k),score=b.reduce((n,p)=>n+(a.has(p.x+','+p.y)?100+(a.get(p.x+','+p.y)===p.c?1:0):0),0);if(score>best.score)best={k,score}}
  return best.k
 }
 function node(tag,parent,attrs={}){let e=document.createElementNS(NS,tag);for(let [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(parent)parent.append(e);return e}
 function html(tag,parent,t='',cl=''){let e=api.el(tag,t||null,parent);if(cl)e.className=cl;return e}
 function button(parent,t,fn,cl=''){let b=api.btn(t,fn,parent);b.type='button';b.className=cl||'ws-btn';return b}
 function pressed(b,on){b.setAttribute('aria-pressed',String(on));b.classList.toggle('ws-active',on)}
 function svg(parent,view='-160 -160 320 320',label='Şekil'){let s=node('svg',parent,{viewBox:view,role:'img','aria-label':label});return s}
 function board(g,n,cell,colors,marks,grid=true){
  let offset=-n*cell/2; if(grid){node('rect',g,{x:offset,y:offset,width:n*cell,height:n*cell,fill:'#fff',stroke:'#9caec2','stroke-width':1.6,rx:2});for(let i=1;i<n;i++){let p=offset+i*cell;node('path',g,{d:'M'+p+' '+offset+' V'+(-offset)+' M'+offset+' '+p+' H'+(-offset),stroke:'#d9e2ed','stroke-width':1})}}
  colors.forEach((c,i)=>{if(!c)return;let x=offset+i%n*cell,y=offset+Math.floor(i/n)*cell;node('rect',g,{x,y,width:cell,height:cell,fill:COLORS[c],stroke:'#455a70','stroke-width':1.5});let m=marks?.[i];if(m){let midx=x+cell/2,midy=y+cell/2;if(m==='dot')node('circle',g,{cx:midx,cy:midy,r:cell*.12,fill:'#fff',stroke:'#263e56','stroke-width':1});else if(m==='arrow'){node('path',g,{d:'M'+midx+' '+(midy-cell*.30)+' l'+(cell*.22)+' '+(cell*.27)+' h'+(-cell*.13)+' v'+(cell*.28)+' h'+(-cell*.18)+' v'+(-cell*.28)+' h'+(-cell*.13)+' Z',fill:'#fff',stroke:'#263e56','stroke-width':1})}else if(m==='triangle')node('path',g,{d:`M${midx} ${midy-cell*.26} L${midx+cell*.24} ${midy+cell*.22} H${midx-cell*.24} Z`,fill:'#fff',stroke:'#263e56','stroke-width':1})}});
 }
 function centered(c){let d=normalize(c),w=Math.max(...d.map(p=>p.x))+1,h=Math.max(...d.map(p=>p.y))+1;return d.map(p=>({...p,x:p.x-w/2,y:p.y-h/2}))}
 function drawCells(g,c,cell=32,attrs={},center=true){for(let p of (center?centered(c):normalize(c))){node('rect',g,{x:p.x*cell,y:p.y*cell,width:cell,height:cell,fill:COLORS[p.c],stroke:'#455a70','stroke-width':1.4,...attrs})}}
 function cellScale(options){let extent=Math.max(...options.map(o=>{let c=normalize(o.cells),w=Math.max(...c.map(p=>p.x))+1,h=Math.max(...c.map(p=>p.y))+1;return Math.hypot(w,h)}));let maxSide=Math.max(...options.map(o=>{let c=normalize(o.cells);return (Math.max(Math.max(...c.map(p=>p.x)),Math.max(...c.map(p=>p.y)))+1+(o.shift?2.4:1.1))*Math.SQRT2}));return Math.min(52,240/extent,308/maxSide)}
 function art(parent,opt,cell,grid=true){
  let s=svg(parent),g=node('g',s,{transform:'rotate('+opt.angle+')'});let c=normalize(opt.cells),w=Math.max(...c.map(p=>p.x))+1,h=Math.max(...c.map(p=>p.y))+1;
  // The substrate rotates with the figure, not the screen. Equal scale for every choice.
  if(grid){let n=Math.max(w,h)+(opt.shift?2.4:1.1),half=n*cell/2;node('rect',g,{x:-half,y:-half,width:half*2,height:half*2,fill:'#fff',stroke:'#d1dce8','stroke-width':1.2,rx:3});let x=-w*cell/2,y=-h*cell/2;for(let i=-1;i<=w+1;i++){let p=x+i*cell;if(p>-half&&p<half)node('path',g,{d:`M${p} ${-half} V${half}`,stroke:'#e2e8f0','stroke-width':1})}for(let i=-1;i<=h+1;i++){let p=y+i*cell;if(p>-half&&p<half)node('path',g,{d:`M${-half} ${p} H${half}`,stroke:'#e2e8f0','stroke-width':1})}}
  let shape=node('g',g,{transform:'translate('+((opt.shift||0)*cell)+' 0)'});drawCells(shape,opt.cells,cell);return {s,g,shape}
 }
 function cancel(){renderId++;for(let a of animations){try{a.cancel()}catch{}}animations=[]}
 function screen(title,extra=''){cancel();api.clear(title);api.main.className='workshop-screen '+extra;return api.main}
 function animate(g,from,to,duration=850,delay=0,onFinish){
  let reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finish=()=>{g.setAttribute('transform','rotate('+to+')');onFinish?.()};
  if(reduced||typeof requestAnimationFrame!=='function'){finish();return}
  let id=renderId,started=null,frame=0,stopped=false;
  g.setAttribute('transform','rotate('+from+')');
  let handle={cancel(){stopped=true;if(typeof cancelAnimationFrame==='function')cancelAnimationFrame(frame)}};
  animations.push(handle);
  function tick(now){if(stopped||id!==renderId)return;if(!g.isConnected&&g.isConnected!==undefined)return;if(started===null)started=now;
   let p=Math.min(1,Math.max(0,(now-started-delay)/duration)),e=p*p*(3-2*p);
   g.setAttribute('transform','rotate('+(from+(to-from)*e)+')');
   if(p<1)frame=requestAnimationFrame(tick);else{animations=animations.filter(x=>x!==handle);finish()}
  }
  frame=requestAnimationFrame(tick);
 }
 const desc=angle=>angle===180?'Yarım tur. 180° sağa ve sola aynı sonucu verir.':angle===360?'Tam tur. Şekil başladığı yere döner.':angle===90?'Çeyrek tur.':angle===270?'Üç çeyrek tur. Ters yöndeki 90° ile eşdeğerdir.':angle+'°: Karelerin birbirlerine göre konumları değişmez.';
 function rotExample(n){let colors=Array(n*n).fill(0),marks=Array(n*n).fill('');[[0,0,1],[0,1,1],[1,1,1],[2,1,1],[2,2,2]].forEach(([r,c,v])=>{colors[r*n+c]=v});return {colors,marks}}
 function rotation(){
  let n=5,state=rotExample(n),ink=1,mark='',angle=180,dir=1,shown=false,mirror=false,undo=[];
  let root=screen('Şekil Döndürme Atölyesi','ws-rotation');html('p',root,'Kendi şeklini çiz, yönü ve açıyı seç, sonra döndür.','ws-lead');
  let toolbar=html('div',root,'','ws-toolbar'),mode=html('div',toolbar,'','ws-segment'),sizes=html('div',toolbar,'','ws-segment');
  let free=button(mode,'Serbest tasarım',()=>{},'ws-btn ws-active');free.setAttribute('aria-pressed','true');button(mode,'Tahmin et',prediction,'ws-btn');
  const sizeButtons=[];for(let k of [3,4,5,6])sizeButtons.push(button(sizes,k+'×'+k,()=>{n=k;state=rotExample(n);undo=[];shown=false;mirror=false;refreshButtons();drawEditor();drawResult()},'ws-btn ws-small'));
  let boards=html('section',root,'','ws-boards'),left=html('article',boards,'','ws-panel'),right=html('article',boards,'','ws-panel');
  html('h2',left,'Şeklim');let editorStage=html('div',left,'','ws-editor-stage'),editor=html('div',editorStage,'','ws-editor');html('h2',right,'Sonuç');let result=html('div',right,'','ws-result');let status=html('p',right,'Açıyı seç ve Döndür’e dokun.','ws-note');status.setAttribute('role','status');
  let paletteRow=html('div',root,'','ws-toolbar'),p=html('div',paletteRow,'','ws-palette'),marks=html('div',paletteRow,'','ws-segment'),tools=html('div',paletteRow,'','ws-segment');
  let swatches=[];for(let i of [1,2,3,4,5,6,0]){let b=button(p,i===0?'⌫':'',()=>{ink=i;refreshButtons()},'ws-swatch');if(i)b.style.backgroundColor=COLORS[i];b.setAttribute('aria-label',NAMES[i]);b.title=NAMES[i];swatches.push([i,b])}
  let mb=[];for(let [v,label] of [['','İşaretsiz'],['dot','●'],['arrow','↑'],['triangle','△']]){let b=button(marks,label,()=>{mark=v;if(!ink)ink=1;refreshButtons()},'ws-btn ws-small');b.setAttribute('aria-label',v==='dot'?'Nokta':v==='arrow'?'Ok':v==='triangle'?'Üçgen':'İşaretsiz');mb.push([v,b])}
  function remember(){undo.push({colors:state.colors.slice(),marks:state.marks.slice()});if(undo.length>80)undo.shift()}
  button(tools,'↶ Geri al',()=>{if(!undo.length)return;state=undo.pop();invalidate();drawEditor();drawResult()});
  button(tools,'Temizle',()=>{remember();state={colors:Array(n*n).fill(0),marks:Array(n*n).fill('')};invalidate();drawEditor();drawResult()});
  button(tools,'Örnek',()=>{remember();state=rotExample(n);invalidate();drawEditor();drawResult()});
  let directions=html('div',root,'','ws-toolbar'),d=html('div',directions,'','ws-segment'),a=html('div',directions,'','ws-angle');
  let db=[[-1,button(d,'↶ Sola',()=>{dir=-1;invalidate();refreshButtons();drawResult()})],[1,button(d,'Sağa ↷',()=>{dir=1;invalidate();refreshButtons();drawResult()})]];
  let ab=ANGLES.map(k=>[k,button(a,k+'°',()=>{angle=k;invalidate();refreshButtons();drawResult()},'ws-btn ws-small')]);
  let actions=html('div',root,'','ws-actions');button(actions,'Döndür ▶',()=>{if(!state.colors.some(Boolean)){status.textContent='Önce en az bir kare boya.';return}mirror=false;shown=true;drawResult(true)},'ws-primary');button(actions,'Ayna görüntüsü',()=>{if(!state.colors.some(Boolean)){status.textContent='Önce bir şekil çiz.';return}shown=true;mirror=true;drawResult()},'ws-btn');button(actions,'Tahmin çalışması',prediction,'ws-btn');
  function invalidate(){shown=false;mirror=false;cancel()}
  function refreshButtons(){sizeButtons.forEach((b,i)=>pressed(b,n===i+3));swatches.forEach(([i,b])=>pressed(b,ink===i));mb.forEach(([v,b])=>pressed(b,mark===v));db.forEach(([v,b])=>pressed(b,dir===v));ab.forEach(([v,b])=>pressed(b,angle===v))}
  function paint(i){let c=ink,m=c?mark:'';if(state.colors[i]===c&&state.marks[i]===m)return;remember();state.colors[i]=c;state.marks[i]=m;invalidate();updateCell(i);drawResult()}
  function updateCell(i){let b=editor.children[i];b.style.backgroundColor=COLORS[state.colors[i]];b.textContent=state.marks[i]==='dot'?'●':state.marks[i]==='arrow'?'↑':state.marks[i]==='triangle'?'△':'';b.setAttribute('aria-label',`${Math.floor(i/n)+1}. satır ${i%n+1}. sütun, ${state.colors[i]?NAMES[state.colors[i]]:'boş'}`)}
  function drawEditor(){editor.replaceChildren();editor.style.gridTemplateColumns=`repeat(${n},minmax(0,1fr))`;for(let i=0;i<n*n;i++){let b=button(editor,'',()=>paint(i),'ws-cell');updateCell(i);b.onpointerenter=e=>{if(e.buttons===1&&e.pointerType==='mouse')paint(i)}}}
  function drawResult(motion=false){cancel();result.replaceChildren();let s=svg(result),g=node('g',s),cell=220/n;
   if(!shown){board(g,n,cell,Array(n*n).fill(0),[],true);status.textContent='Açıyı seç ve Döndür’e dokun.'}
   else{board(g,n,cell,state.colors,state.marks,true);if(mirror){g.setAttribute('transform','scale(-1 1)');status.textContent='Ayna görüntüsü: sağ ve sol yer değiştirir. Bu bir döndürme değildir.'}else{g.setAttribute('transform','rotate('+dir*angle+')');if(motion)animate(g,0,dir*angle,angle===360?1500:angle>=180?1050:650);status.textContent=desc(angle)}}
   node('circle',s,{cx:0,cy:0,r:3.3,fill:'#fff',stroke:'#253e58','stroke-width':1.8})
  }
  refreshButtons();drawEditor();drawResult();
 }
 function prediction(){
  let root=screen('Şekil Döndürme Atölyesi','ws-predict');html('p',root,'Önce zihninde döndür. Sonra cevabını kontrol et.','ws-lead');let bar=html('div',root,'','ws-segment');button(bar,'← Serbest tasarım',rotation);let area=html('section',root,'','ws-task');let score=0,total=0;
  function next(){cancel();area.replaceChildren();let q=generate(2),c=q.base;
   // Require four distinct orientations, even if original shape has a symmetry.
   for(let i=0;i<100&&new Set([0,1,2,3].map(k=>key(rotate(c,k)))).size<4;i++)c=generate(2).base;
   if(new Set([0,1,2,3].map(k=>key(rotate(c,k)))).size<4)c=[{x:0,y:0,c:1},{x:1,y:0,c:2},{x:0,y:1,c:1},{x:0,y:2,c:1}];
   let angle=pick(ANGLES),dir=pick([-1,1]),target=dir*angle,choices=shuffle([0,90,180,270].map(v=>({cells:c,angle:target+v,correct:v===0}))),idx=choices.findIndex(o=>o.correct),scale=cellScale(choices);
   let top=html('div',area,'','ws-predict-top');let card=html('div',top,'','ws-predict-source');art(card,{cells:c,angle:0},scale);let text=html('div',top,'','ws-predict-instruction');html('h2',text,(dir===1?'Sağa ↷ ':'↶ Sola ')+angle+'°');html('p',text,'Hangi şekil oluşur?');let stat=html('small',text,score+' / '+total+' doğru');
   let grid=html('div',area,'','ws-choices ws-four'),buttons=[],selected=-1,done=false;let feedback=html('p',area,'Bir seçenek seç.','ws-feedback');feedback.setAttribute('role','status');
   let actions=html('div',area,'','ws-actions'),check=button(actions,'Kontrol et',()=>{if(selected<0||done)return;done=true;total++;if(selected===idx)score++;stat.textContent=score+' / '+total+' doğru';buttons.forEach((b,i)=>{b.disabled=true;b.classList.toggle('ws-right',i===idx);b.classList.toggle('ws-wrong',i===selected&&i!==idx)});check.disabled=true;feedback.textContent=(selected===idx?'Tebrikler! ':'Tekrar inceleyelim. ')+desc(angle)+' Doğru seçenek: '+letters[idx]+'.';show.hidden=false;nextBtn.hidden=false},'ws-primary');
   check.disabled=true;let show=button(actions,'Dönüşü izle',()=>{if(!done)return;cancel();card.replaceChildren();let s=art(card,{cells:c,angle:target},scale);animate(s.g,0,target,angle===360?1500:1000)});show.hidden=true;
   let nextBtn=button(actions,'Yeni soru →',next,'ws-primary');nextBtn.hidden=true;
   choices.forEach((o,i)=>{let b=button(grid,'',()=>{if(done)return;selected=i;buttons.forEach((b,j)=>pressed(b,j===i));check.disabled=false},'ws-choice');b.setAttribute('aria-label',letters[i]+' seçeneği');html('span',b,letters[i],'ws-letter');art(b,o,scale);buttons.push(b)})
  }next()
 }
 function comparison(){
  let root=screen('Benzeme–Benzememe Atölyesi','ws-compare');html('p',root,'Şekiller dönebilir; renklerin ve karelerin birbirlerine göre yeri değişmez.','ws-lead');
  let toolbar=html('div',root,'','ws-toolbar'),levels=html('div',toolbar,'','ws-segment'),stat=html('span',toolbar,'','ws-stat');
  let area=html('section',root,'','ws-task'),level=2,score=0,total=0,last='',lb=[];
  for(let [k,label] of [[1,'Başlangıç'],[2,'Orta'],[3,'İleri']])lb.push([k,button(levels,label,()=>{level=k;score=total=0;next()},'ws-btn')]);
  function next(){
   cancel();area.replaceChildren();lb.forEach(([k,b])=>pressed(b,k===level));stat.textContent=score+' / '+total+' doğru';
   let q=generate(level,Math.random,last);last=q.signature;let scale=cellScale(q.options),selected=-1,done=false,aligned=false,buttons=[],arts=[];
   html('h2',area,'Hangisi diğerlerinden farklıdır?','ws-question');
   let grid=html('div',area,'','ws-choices '+(q.options.length===4?'ws-four':'ws-six'));
   let feedback=html('p',area,'Bütün şekilleri incele. Birini seç.','ws-feedback');feedback.setAttribute('role','status');
   let actions=html('div',area,'','ws-actions'),check=button(actions,'Kontrol et',()=>{if(selected<0||done)return;done=true;total++;if(selected===q.answer)score++;stat.textContent=score+' / '+total+' doğru';buttons.forEach((b,i)=>{b.disabled=true;b.classList.toggle('ws-right',i===q.answer);b.classList.toggle('ws-wrong',i===selected&&i!==q.answer)});check.hidden=true;align.hidden=false;newBtn.hidden=false;
    let why=q.reason==='mirror'?'Farklı şekil ayna görüntüsü. Sadece döndürerek eşleşmez.':q.reason==='color'?'Renkli karenin yeri diğerlerinden farklı.': 'Bir karenin bağlantı yeri farklı. Şeklin yapısı değişmiş.';
    feedback.textContent=(selected===q.answer?'Tebrikler! ':'Birlikte inceleyelim. ')+'Doğru seçenek '+letters[q.answer]+'. '+why
   },'ws-primary');check.disabled=true;
   let align=button(actions,'Şekilleri hizala ▶',()=>{if(!done)return;aligned=!aligned;cancel();align.textContent=aligned?'İlk konuma dön':'Şekilleri hizala ▶';q.options.forEach((o,i)=>{let target=aligned?bestAlignment(q.base,o.cells)*90:o.angle;let from=Number(arts[i].g.getAttribute?.('transform')?.match(/rotate\(([-.0-9]+)\)/)?.[1]);if(!Number.isFinite(from))from=aligned?o.angle:bestAlignment(q.base,o.cells)*90;arts[i].shape.setAttribute('transform','translate('+(aligned?0:(o.shift||0)*scale)+' 0)');animate(arts[i].g,from,target,650,i*120);buttons[i].classList.toggle('ws-aligned',aligned)});
    overlay.hidden=!aligned;if(aligned){overlay.replaceChildren();html('h3',overlay,'Üst üste karşılaştırma');let odd=q.options[q.answer],other=q.options.find(o=>!o.odd),s=svg(overlay,'-165 -165 330 330','Üst üste karşılaştırma'),g=node('g',s);
     let b=normalize(other.cells),c=rotate(odd.cells,bestAlignment(b,odd.cells)),w=Math.max(...b.map(p=>p.x),...c.map(p=>p.x))+1,h=Math.max(...b.map(p=>p.y),...c.map(p=>p.y))+1,z=Math.min(42,245/Math.max(w,h));
     let layer=node('g',g,{transform:`translate(${-w*z/2} ${-h*z/2})`});drawCells(layer,b,z,{'fill-opacity':.65},false);drawCells(layer,c,z,{'fill-opacity':.35,stroke:'#a22d3a','stroke-width':3,'stroke-dasharray':'5 3'},false);
     let bm=new Map(b.map(p=>[p.x+','+p.y,p.c])),cm=new Map(c.map(p=>[p.x+','+p.y,p.c]));
     for(let p of [...b,...c])if(bm.get(p.x+','+p.y)!==cm.get(p.x+','+p.y))node('circle',layer,{cx:(p.x+.5)*z,cy:(p.y+.5)*z,r:z*.38,fill:'none',stroke:'#a22d3a','stroke-width':3});
     html('p',overlay,'Kırmızı kesik çizgi farklı şekli; halkalar eşleşmeyen kareleri gösteriyor.','ws-note');
    }
   });align.hidden=true;
   let newBtn=button(actions,'Yeni soru →',next,'ws-primary');newBtn.hidden=true;
   let skip=button(actions,'Başka soru',next,'ws-btn'); // practice, no penalty
   let overlay=html('section',area,'','ws-overlay');overlay.hidden=true;
   q.options.forEach((o,i)=>{let b=button(grid,'',()=>{if(done)return;selected=i;buttons.forEach((b,j)=>pressed(b,j===i));check.disabled=false},'ws-choice');b.setAttribute('aria-label',letters[i]+' seçeneği');html('span',b,letters[i],'ws-letter');arts.push(art(b,o,scale));buttons.push(b)});
  }next()
 }
 return {init:x=>api=x,rotation,comparison,cancel,generate,rotate,reflect,normalize,canonical,equivalent,key,connected,bestAlignment};
})();
