'use strict';
// Local-only attention labs: no scores, records, external resources or dependencies.
const NovaAttention=(()=>{
 let api,timer=0,raf=0,generation=0,visibilityAction=null;
 const NS='http://www.w3.org/2000/svg',COLORS=['#fff','#438bd1','#edab40','#8d73d0','#42ad7e','#df7896','#e27948'],NAMES=['Boş','Mavi','Turuncu','Mor','Yeşil','Pembe','Kırmızı'];
 const SYMBOLS=['●','▲','■','◆','★','✚'];
 const rnd=a=>Math.floor(Math.random()*a),shuffle=(a,r=Math.random)=>{a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 function h(tag,p,t='',cl=''){let e=api.el(tag,t||null,p);if(cl)e.className=cl;return e}
 function b(p,t,f,cl='ws-btn'){let e=api.btn(t,f,p);e.type='button';e.className=cl;return e}
 function act(e,v){e.classList.toggle('ws-active',v);e.setAttribute('aria-pressed',String(v))}
 function sn(tag,p,a={}){let e=document.createElementNS(NS,tag);for(let [k,v] of Object.entries(a))e.setAttribute(k,String(v));if(p)p.append(e);return e}
 function svg(p,label,box){return sn('svg',p,{viewBox:box,role:'img','aria-label':label})}
 function note(p,t=''){let e=h('p',p,t,'dc-note');e.setAttribute('aria-live','polite');return e}
 function stop(){generation++;if(timer)clearTimeout(timer);timer=0;if(raf&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(raf);raf=0}
 function cancel(){stop();visibilityAction=null}
 function screen(t,c,lead){api.clear(t);api.main.className='workshop-screen discovery-screen at-screen '+c;h('p',api.main,lead,'ws-lead');return api.main}
 function levels(p,level,select){let row=h('div',p,'','ws-segment');let buttons=['Başlangıç','Orta','İleri'].map((t,i)=>b(row,t,()=>select(i)));return ()=>buttons.forEach((e,i)=>act(e,i===level()))}
 function afterPaint(fn){let id=generation;if(typeof requestAnimationFrame==='function'){raf=requestAnimationFrame(()=>{if(id!==generation)return;raf=requestAnimationFrame(()=>{raf=0;if(id===generation)fn()})})}else if(id===generation)fn()}
 function memoryPattern(mode,level,random=Math.random){
  if(mode==='sequence')return {mode,n:0,items:Array.from({length:3+level*2},()=>Math.floor(random()*SYMBOLS.length)+1)};
  let n=level===2?5:4,count=3+level*2,cells=Array(n*n).fill(0),positions=shuffle(Array.from({length:n*n},(_,i)=>i),random).slice(0,count);
  for(let i of positions)cells[i]=mode==='location'?1:1+Math.floor(random()*(level+3));return {mode,n,items:cells}
 }
 function memoryCompare(target,answer){let length=target.length,correct=target.reduce((n,v,i)=>n+Number(v===answer[i]),0);return {exact:answer.length===length&&correct===length,wrong:length-correct}}
 function memory(){
  let mode='colors',level=0,seconds=6,phase='ready',target=memoryPattern(mode,level),answer=[],color=1,showSolution=false,info='';
  let root=screen('Görsel Hafıza Laboratuvarı','at-memory','Görseli dikkatlice incele. Kaybolunca hatırladıklarını yeniden oluştur. Cevap süresi sınırsız.');
  let tools=h('div',root,'','at-tools'),modes=h('div',tools,'','ws-segment');
  let modeBtns=[['colors','Renk ve konum'],['location','Konum hafızası'],['sequence','Şekil dizisi']].map(([m,t])=>[m,b(modes,t,()=>{mode=m;newRound()})]);
  let markLevel=levels(tools,()=>level,l=>{level=l;newRound()});
  let durationRow=h('div',tools,'','ws-segment'),durationButtons=[4,6,8,10].map(n=>[n,b(durationRow,n+' sn',()=>{seconds=n;newRound()})]);
  let body=h('section',root,'','dc-panel at-memory-panel');
  function newRound(){stop();target=memoryPattern(mode,level);answer=[];color=1;phase='ready';showSolution=false;info='';render()}
  function grid(p,values,n,interactive=false){let g=h('div',p,'','at-memory-grid');g.style.gridTemplateColumns='repeat('+n+',minmax(0,1fr))';for(let i=0;i<n*n;i++){
    let v=values[i]||0,e=interactive?b(g,'',()=>{answer[i]=answer[i]===color?0:color;info='';render()},'at-memory-cell'):h('span',g,'','at-memory-cell');
    e.style.backgroundColor=COLORS[v];e.setAttribute('aria-label',(Math.floor(i/n)+1)+'. satır '+(i%n+1)+'. sütun'+(interactive?', '+NAMES[v]:''));
   }return g
  }
  function sequence(p,items,n,editable){let row=h('div',p,'','at-sequence');for(let i=0;i<n;i++){let v=items[i],e=h('span',row,v?SYMBOLS[v-1]:'?','at-seq-cell');e.style.color=v?COLORS[v]:'#9caec0';e.setAttribute('aria-label',(i+1)+'. şekil '+(v?SYMBOLS[v-1]:'boş'))}return row}
  function paint(p,values,editable=false){if(mode==='sequence')return sequence(p,values,target.items.length,editable);return grid(p,values,target.n,editable)}
  function begin(){stop();answer=mode==='sequence'?[]:Array(target.items.length).fill(0);phase='study';info='';render();let id=generation;afterPaint(()=>{if(generation!==id||phase!=='study')return;if(document.hidden){visibilityAction?.();return}timer=setTimeout(()=>{timer=0;if(generation!==id||phase!=='study')return;phase='recall';render()},seconds*1000)})}
  function render(){modeBtns.forEach(([m,e])=>{act(e,m===mode);e.disabled=phase==='study'});markLevel();tools.querySelectorAll?.('button').forEach?.(e=>{e.disabled=phase==='study'});durationButtons.forEach(([n,e])=>act(e,n===seconds));body.replaceChildren();
   if(phase==='ready'){h('h2',body,'Hazır mısın?');note(body,info||seconds+' saniye boyunca '+(mode==='sequence'?target.items.length+' şekli sırayla':target.items.filter(Boolean).length+' renkli kareyi')+' hatırla.');b(body,'Görseli göster',begin,'ws-primary');return}
   if(phase==='study'){h('h2',body,'Dikkatlice incele');paint(body,target.items);note(body,'Görsel '+seconds+' saniye sonra kaybolacak.');b(body,'Bu çalışmayı bırak',()=>{info='Çalışma durduruldu.';newRound()});return}
   h('h2',body,phase==='result'?'Sonucu incele':mode==='sequence'?'Şekilleri sırayla seç':'Hatırladığın kareleri yerleştir');
   paint(body,answer,phase==='recall'&&mode!=='sequence');
   if(phase==='recall'){
    let palette=h('div',body,'','ws-segment at-palette');if(mode==='sequence'){SYMBOLS.forEach((s,i)=>{let e=b(palette,s,()=>{if(answer.length<target.items.length){answer.push(i+1);info='';render()}},'at-symbol');e.style.color=COLORS[i+1];e.setAttribute('aria-label','Şekil '+s);e.disabled=answer.length>=target.items.length})}else{
     (mode==='location'?[0,1]:[0,...Array.from({length:level+3},(_,i)=>i+1)]).forEach(i=>{let e=b(palette,i?NAMES[i]:'Silgi',()=>{color=i;render()});e.style.backgroundColor=COLORS[i];e.style.color=i?'#173450':'#23415e';act(e,color===i)})}
    let row=h('div',body,'','ws-segment');
    if(mode==='sequence')b(row,'↶ Son şekli sil',()=>{answer.pop();render()});
    b(row,'Temizle',()=>{answer=mode==='sequence'?[]:Array(target.items.length).fill(0);info='';render()});
    let check=b(row,'Kontrol et',()=>{let r=memoryCompare(target.items,answer);phase='result';showSolution=true;info=r.exact?'Harika! Hepsini doğru hatırladın.':mode==='sequence'?'Bazı şekiller farklı sırada. Doğru diziyi incele.':r.wrong+' karede fark var. Renkleri ve konumları karşılaştır.';render()},'ws-primary');check.disabled=mode==='sequence'&&answer.length!==target.items.length;
    b(row,'Yeni çalışma',newRound)
   }else{if(showSolution){h('h3',body,'Doğru görsel');paint(body,target.items)}b(body,'Yeni çalışma',newRound,'ws-primary');b(body,'Aynı görseli tekrar dene',()=>{phase='ready';answer=[];info='Aynı görsel yeniden gösterilecek.';render()})}
   if(info)note(body,info)
  }
  visibilityAction=()=>{if(phase==='study'){stop();phase='ready';info='Görsel gösterimi kesildi. Hazır olunca yeniden başlat.';render()}};
  render()
 }
 // Adjacent-lane swap network: every crossing exchanges only two lanes, no merged paths.
 function linePuzzle(level,r=Math.random){
  let n=3+level,steps=4+level*2,lanes=Array.from({length:n},(_,i)=>i),paths=lanes.map(i=>[i]),swaps=[];
  for(let j=0;j<steps;j++){let s=Math.floor(r()*(n-1));[lanes[s],lanes[s+1]]=[lanes[s+1],lanes[s]];swaps.push(s);paths.forEach((a,i)=>a.push(lanes.indexOf(i)))}
  // At least one path ends at a different label; avoid a trivial permutation.
  if(lanes.every((x,i)=>x===i)){let s=0;[lanes[0],lanes[1]]=[lanes[1],lanes[0]];swaps.push(s);paths.forEach((a,i)=>a.push(lanes.indexOf(i)))}
  let starts=paths.map((p,i)=>p.at(-1)!==i?i:-1).filter(i=>i>=0),start=starts[Math.floor(r()*starts.length)];
  return {n,steps:swaps.length,paths,swaps,start,end:paths[start].at(-1)}
 }
 function lines(){
  let level=0,p=linePuzzle(level),start=p.start,answer=null,reveal=false,trace=[],drag=null,tracePath=null;
  let root=screen('Çizgi Takibi ve Görsel Dikkat','at-lines','Bir başlangıç seç. Çizginin geçtiği yolu gözünle veya parmağınla izle; ulaştığın harfi işaretle.');
  let mark=levels(root,()=>level,l=>{level=l;newRound()});let startRow=h('div',root,'','ws-segment'),stage=h('div',root,'','at-line-stage'),s=svg(stage,'Çizgi takip tahtası','0 0 360 220'),answers=h('div',root,'','ws-segment'),actions=h('div',root,'','ws-segment'),info=note(root);
  b(actions,'Yolu göster',()=>{reveal=true;draw()});b(actions,'İzi temizle',()=>{trace=[];draw()});b(actions,'Yeni çizgiler',newRound,'ws-primary');
  function newRound(){p=linePuzzle(level);start=p.start;answer=null;reveal=false;trace=[];drag=null;draw()}
  function coords(j,k){return [28+j*(304/p.steps),27+k*(166/(p.n-1))]}
  function draw(){mark();startRow.replaceChildren();answers.replaceChildren();s.replaceChildren();
   for(let i=0;i<p.n;i++){let e=b(startRow,'Başlangıç '+(i+1),()=>{start=i;answer=null;reveal=false;trace=[];draw()});act(e,i===start)}
   sn('rect',s,{x:0,y:0,width:360,height:220,rx:10,fill:'#fbfdff'});
   // Render crossing pairs with a narrow white bridge beneath the upper segment.
   for(let j=0;j<p.steps;j++){let ps=p.paths.map((path,i)=>({i,a:coords(j,path[j]),c:coords(j+1,path[j+1]),lane:path[j]}));let top=ps.find(x=>x.lane===p.swaps[j]);let order=ps.filter(x=>x!==top).concat(top);
    for(let seg of order){let d='M'+seg.a.join(' ')+' L'+seg.c.join(' ');if(seg===top)sn('path',s,{d,stroke:'#fbfdff','stroke-width':6.5,fill:'none','stroke-linecap':'round'});sn('path',s,{d,stroke:'#526b84','stroke-width':2.5,fill:'none','stroke-linecap':'round'})}
   }
   tracePath=sn('polyline',s,{points:trace.map(x=>x.join(',')).join(' '),fill:'none',stroke:'#e8a938','stroke-width':3,'stroke-dasharray':'4 3','stroke-linecap':'round','pointer-events':'none'});
   if(reveal){let pts=p.paths[start].map((lane,j)=>coords(j,lane).join(',')).join(' ');sn('polyline',s,{points:pts,fill:'none',stroke:'#168b64','stroke-width':4,'stroke-linejoin':'round','stroke-linecap':'round'})}
   for(let i=0;i<p.n;i++){let [,y]=coords(0,i);sn('circle',s,{cx:12,cy:y,r:10,fill:i===start?'#147c91':'#e4eef6',stroke:'#7893a8'});sn('text',s,{x:12,y:y+4,'text-anchor':'middle','font-size':11,'font-weight':700,fill:i===start?'white':'#35546f'}).textContent=String(i+1);let correct=reveal&&i===p.paths[start].at(-1);sn('circle',s,{cx:348,cy:y,r:10,fill:correct?'#168b64':'#e4eef6',stroke:'#7893a8'});sn('text',s,{x:348,y:y+4,'text-anchor':'middle','font-size':11,'font-weight':700,fill:correct?'white':'#35546f'}).textContent='ABCDE'[i];
    let e=b(answers,'ABCDE'[i],()=>{answer=i;reveal=true;draw()},'ws-btn at-answer');e.disabled=reveal;if(reveal&&i===p.paths[start].at(-1))e.classList.add('ws-right');else if(answer===i)e.classList.add('ws-wrong')}
   info.textContent=answer!==null?(answer===p.paths[start].at(-1)?'Harika! Doğru çıkışı buldun.':'Bu kez doğru çıkış '+ 'ABCDE'[p.paths[start].at(-1)]+'. Yeşil çizgiyi takip et.'):reveal?'Yeşil çizgi doğru yolu gösteriyor.':'Başlangıç '+(start+1)+' hangi harfe ulaşıyor?'
  }
  function point(e){let m=s.getScreenCTM?.();if(m&&s.createSVGPoint){let q=s.createSVGPoint();q.x=e.clientX;q.y=e.clientY;let a=q.matrixTransform(m.inverse());return [a.x,a.y]}let r=s.getBoundingClientRect?.();return r&&r.width&&r.height?[(e.clientX-r.left)*360/r.width,(e.clientY-r.top)*220/r.height]:[e.clientX,e.clientY]}
  function paintTrace(){tracePath?.setAttribute('points',trace.map(x=>x.join(',')).join(' '))}
  s.onpointerdown=e=>{if(e.button!==undefined&&e.button!==0)return;drag=e.pointerId;trace=[point(e)];s.setPointerCapture?.(drag);e.preventDefault?.();paintTrace()};
  s.onpointermove=e=>{if(drag!==e.pointerId)return;let v=point(e).map((x,i)=>Math.max(0,Math.min(i?220:360,x)));if(trace.length<1000&&Math.hypot(v[0]-trace.at(-1)[0],v[1]-trace.at(-1)[1])>2){trace.push(v);paintTrace()}e.preventDefault?.()};
  s.onpointerup=s.onpointercancel=s.onlostpointercapture=e=>{if(drag===e.pointerId){drag=null;try{s.releasePointerCapture?.(e.pointerId)}catch{}}};draw()
 }
 // Hidden figures are exact unions of unit orthogonal/diagonal segments.
 const TEMPLATES=[
  [[0,2],[2,0],[2,2]],
  [[1,0],[2,1],[1,2],[0,1]],
  [[0,1],[1,0],[2,1],[2,3],[0,3]],
  [[0,0],[2,0],[2,1],[1,2],[0,1]],
  [[0,0],[2,0],[2,2],[1,1],[0,2]]
 ];
 const pk=(p)=>p.join(','),ek=(a,b)=>[pk(a),pk(b)].sort().join('|');
 function units(a,b){let dx=b[0]-a[0],dy=b[1]-a[1],n=Math.max(Math.abs(dx),Math.abs(dy));if(!n||dx&&dy&&Math.abs(dx)!==Math.abs(dy))return null;let ux=Math.sign(dx),uy=Math.sign(dy),out=[];for(let i=0;i<n;i++)out.push(ek([a[0]+ux*i,a[1]+uy*i],[a[0]+ux*(i+1),a[1]+uy*(i+1)]));return out}
 function edgesOf(vertices){let set=new Set();for(let i=0;i<vertices.length;i++){let e=units(vertices[i],vertices[(i+1)%vertices.length]);if(!e)return null;e.forEach(k=>set.add(k))}return set}
 function placements(shape,n,edges){let w=Math.max(...shape.map(v=>v[0])),h=Math.max(...shape.map(v=>v[1])),fits=[];for(let y=0;y<n-h;y++)for(let x=0;x<n-w;x++){let v=shape.map(p=>[p[0]+x,p[1]+y]),e=edgesOf(v);if([...e].every(z=>edges.has(z)))fits.push(v)}return fits}
 function hiddenPuzzle(level,r=Math.random){
  let n=7,shape=TEMPLATES[Math.floor(r()*TEMPLATES.length)].map(p=>p.slice()),w=Math.max(...shape.map(v=>v[0])),h=Math.max(...shape.map(v=>v[1])),x=Math.floor(r()*(n-w)),y=Math.floor(r()*(n-h)),target=shape.map(p=>[p[0]+x,p[1]+y]),targetEdges=edgesOf(target),edges=new Set(targetEdges),all=[];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)for(let [dx,dy] of [[1,0],[0,1],[1,1],[-1,1]]){let u=x+dx,v=y+dy;if(u>=0&&u<n&&v>=0&&v<n)all.push(ek([x,y],[u,v]))}
  let want=20+level*13;
  for(let e of shuffle(all,r)){if(edges.has(e))continue;edges.add(e);if(placements(shape,n,edges).length!==1)edges.delete(e);if(edges.size>=targetEdges.size+want)break}
  return {n,shape,target,targetEdges,edges}
 }
 function traceEdges(path,network){let set=new Set();for(let i=1;i<path.length;i++){let u=units(path[i-1],path[i]);if(!u||u.some(x=>!network.has(x)||set.has(x)))return null;u.forEach(x=>set.add(x))}return set}
 function traceMatches(path,p){if(path.length<4||pk(path[0])!==pk(path.at(-1)))return false;let e=traceEdges(path,p.edges);return !!e&&e.size===p.targetEdges.size&&[...e].every(x=>p.targetEdges.has(x))}
 function hidden(){
  let level=0,p=hiddenPuzzle(level),path=[],show=false,hint=false,info='';
  let root=screen('Gizli Şekiller Atölyesi','at-hidden','Örnek şekli çizgilerin içinde bul. Köşe noktalarına sırayla dokun ve başladığın noktada şekli kapat.');
  let mark=levels(root,()=>level,l=>{level=l;newRound()});let panes=h('div',root,'','dc-two'),left=h('section',panes,'','dc-panel'),right=h('section',panes,'','dc-panel');h('h2',left,'Aranan şekil');h('h2',right,'Gizli çizim');
  let sample=h('div',left,'','at-hidden-sample'),a=svg(sample,'Aranan şekil','-0.5 -0.5 4 4'),canvas=h('div',right,'','at-hidden-stage'),s=svg(canvas,'Gizli şekil çizim alanı','-0.45 -0.45 6.9 6.9');
  let controls=h('div',root,'','ws-segment');b(controls,'↶ Son noktayı sil',()=>{path.pop();show=false;info='';draw()});b(controls,'Temizle',()=>{path=[];show=false;hint=false;info='';draw()});
  b(controls,'Kontrol et',()=>{let yes=traceMatches(path,p);info=yes?'Harika! Gizli şekli buldun.':'Henüz değil. Örnek şeklin bütün çizgilerini kapalı olarak takip et.';show=yes;draw()},'ws-primary');b(controls,'İpucu',()=>{hint=true;draw()});b(controls,'Çözümü göster',()=>{show=true;info='Yeşil çizgi aradığın şekli gösteriyor.';draw()});b(controls,'Yeni şekil',newRound);let msg=note(root);
  function newRound(){p=hiddenPuzzle(level);path=[];show=hint=false;info='';draw()}
  function click(v){if(show)return;if(path.length&&pk(path[0])===pk(path.at(-1))&&path.length>1){path=[v];info='Yeni bir iz başlatıldı.';draw();return}let trial=[...path,v];if(trial.length>1&&!traceEdges(trial,p.edges)){info='Bu iki nokta arasında kesintisiz çizgi yok veya aynı çizgiyi tekrar geçtin.';draw();return}path=trial;info='';draw()}
  function draw(){mark();a.replaceChildren();s.replaceChildren();
   let w=Math.max(...p.shape.map(v=>v[0])),hh=Math.max(...p.shape.map(v=>v[1])),sx=(3-w)/2,sy=(3-hh)/2;sn('polygon',a,{points:p.shape.map(v=>[v[0]+sx,v[1]+sy].join(',')).join(' '),fill:'#dceaf8',stroke:'#245c91','stroke-width':.12,'stroke-linejoin':'round'});
   sn('rect',s,{x:-.4,y:-.4,width:6.8,height:6.8,rx:.1,fill:'#fcfdff'});
   for(let e of p.edges){let [a,b]=e.split('|').map(x=>x.split(',').map(Number));sn('line',s,{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'#506b85','stroke-width':.055,'stroke-linecap':'round'})}
   if(path.length>1)sn('polyline',s,{points:path.map(pk).join(' '),fill:'none',stroke:'#d38826','stroke-width':.115,'stroke-linejoin':'round','stroke-linecap':'round','pointer-events':'none'});
   if(show)sn('polygon',s,{points:p.target.map(pk).join(' '),fill:'#69bc8c','fill-opacity':.14,stroke:'#188355','stroke-width':.13,'stroke-linejoin':'round','pointer-events':'none'});
   if(hint)sn('circle',s,{cx:p.target[0][0],cy:p.target[0][1],r:.25,fill:'#f4cf63','fill-opacity':.7,stroke:'#a57421','stroke-width':.055,'pointer-events':'none'});
   for(let y=0;y<p.n;y++)for(let x=0;x<p.n;x++){sn('circle',s,{cx:x,cy:y,r:.075,fill:'#547b9d','pointer-events':'none'});let c=sn('circle',s,{cx:x,cy:y,r:.25,fill:'transparent',role:'button',tabindex:0,'aria-label':(y+1)+'. sıra '+(x+1)+'. nokta'});c.onclick=()=>click([x,y]);c.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click([x,y])}}}
   msg.textContent=info||'İlk köşeyi seç. Çizginin üzerinden diğer köşelere geçerek şekli kapat.'
  }draw()
 }
 function init(x){api=x;document.addEventListener('visibilitychange',()=>{if(document.hidden)visibilityAction?.()});window.addEventListener('pagehide',()=>visibilityAction?.())}
 return {init,cancel,memory,lines,hidden,memoryPattern,memoryCompare,linePuzzle,hiddenPuzzle,placements,traceEdges,traceMatches,units,edgesOf};
})();
