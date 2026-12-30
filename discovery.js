'use strict';
// v1.8: offline interactive educational labs. No persistence, XP or network.
const NovaDiscovery=(()=>{
 let api;
 const NS='http://www.w3.org/2000/svg',COL=['#ffffff','#3989d5','#f2b34d','#8c72d0','#4ab68a','#e77898'];
 const NAMES=['Silgi','Mavi','Turuncu','Mor','Yeşil','Pembe'], clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 function h(tag,p,t='',cl=''){let e=api.el(tag,t||null,p);if(cl)e.className=cl;return e}
 function b(p,t,f,cl='ws-btn'){let e=api.btn(t,f,p);e.type='button';e.className=cl;return e}
 function act(e,v){e.classList.toggle('ws-active',v);e.setAttribute('aria-pressed',String(v))}
 function svg(p,label,box){return sn('svg',p,{viewBox:box,role:'img','aria-label':label})}
 function sn(tag,p,attrs={}){let e=document.createElementNS(NS,tag);for(let [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(p)p.append(e);return e}
 function screen(title,cls,lead){api.clear(title);api.main.className='workshop-screen discovery-screen '+cls;h('p',api.main,lead,'ws-lead');return api.main}
 function panel(parent,title){let x=h('section',parent,'','dc-panel');h('h2',x,title);return x}
 function note(p,t=''){let e=h('p',p,t,'dc-note');e.setAttribute('aria-live','polite');return e}
 function palette(p,get,set){let row=h('div',p,'','ws-segment dc-palette'),buttons=COL.map((c,i)=>{let e=b(row,i===0?'⌫':'',()=>{set(i);buttons.forEach((x,j)=>act(x,j===get()))},'ws-swatch');e.style.backgroundColor=c;e.setAttribute('aria-label',NAMES[i]);act(e,i===get());return e});return row}
 function grid(p,n,get,click,can=()=>true){let g=h('div',p,'','dc-grid');g.style.gridTemplateColumns='repeat('+n+',minmax(0,1fr))';let cells=[];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){let e=b(g,'',()=>{if(can(x,y))click(x,y)},'dc-cell');e.setAttribute('aria-label',(y+1)+'. satır '+(x+1)+'. sütun');cells.push(e)}
  return {g,cells,draw(){cells.forEach((e,i)=>{let x=i%n,y=Math.floor(i/n),v=get(x,y);e.style.backgroundColor=COL[v||0];e.disabled=!can(x,y);e.setAttribute('aria-label',(y+1)+'. satır '+(x+1)+'. sütun, '+(v?NAMES[v]:'boş'));e.classList.toggle('dc-locked',e.disabled)})}}
 }
 const empty=n=>Array(n*n).fill(0);
 function board(n,items){let a=empty(n);for(let [x,y,c] of items)a[y*n+x]=c;return a}
 const sampleCards=()=>[board(5,[[0,1,1],[1,1,1],[2,1,1],[2,2,1],[2,3,1],[3,3,4]]),board(5,[[1,0,2],[1,1,2],[1,2,2],[2,2,2],[3,2,3],[3,3,3]])];
 // Rotate a card around its center, reflect first, then translate into the shared 9x9 workspace.
 function cardPoint(x,y,turn=0,mirror=false,dx=0,dy=0){if(mirror)x=4-x;for(let k=0;k<((turn%4)+4)%4;k++)[x,y]=[4-y,x];return [x+2+dx,y+2+dy]}
 function composite(a,c,t={turn:0,mirror:false,dx:0,dy:0}){let A=empty(9),B=empty(9);for(let i=0;i<25;i++){
  if(a[i])A[(Math.floor(i/5)+2)*9+i%5+2]=a[i];if(c[i]){let [x,y]=cardPoint(i%5,Math.floor(i/5),t.turn,t.mirror,t.dx,t.dy);if(x>=0&&x<9&&y>=0&&y<9)B[y*9+x]=c[i]}}
  let overlap=0,union=0;for(let i=0;i<81;i++){if(A[i]&&B[i])overlap++;if(A[i]||B[i])union++}return {A,B,overlap,union}
 }
 function overlay(){
  let cards=sampleCards(),selected=1,color=2,t={turn:0,mirror:false,dx:0,dy:0},opacity=.65,visible=[true,true],showCount=true,history=[],drag=null;
  let root=screen('Şeffaf Kartlar Atölyesi','dc-overlay','İki kart çiz. B kartını döndür, kaydır veya yansıt; üst üste gelince nelerin değiştiğini keşfet.');
  let panes=h('div',root,'','dc-two'),edit=panel(panes,'Kart tasarla'),result=panel(panes,'Kartları üst üste getir');
  let tabs=h('div',edit,'','ws-segment'),tabsB=[b(tabs,'A kartı',()=>{selected=0;draw()}),b(tabs,'B kartı',()=>{selected=1;draw()})];
  palette(edit,()=>color,v=>color=v);
  let g=grid(edit,5,(x,y)=>cards[selected][y*5+x],(x,y)=>{remember();let i=y*5+x;cards[selected][i]=cards[selected][i]===color?0:color;draw()});
  let eControls=h('div',edit,'','ws-segment');
  b(eControls,'Kartı temizle',()=>{remember();cards[selected]=empty(5);draw()});b(eControls,'Örnek kartlar',()=>{remember();cards=sampleCards();t={turn:0,mirror:false,dx:0,dy:0};draw()});
  b(eControls,'↶ Geri al',()=>{let old=history.pop();if(old){cards=old.cards;t=old.t;draw()}});
  let combined=h('div',result,'','dc-stage'),s=svg(combined,'Üst üste binen şeffaf kartlar','0 0 9 9');
  let toolbar=h('div',result,'','ws-segment');
  b(toolbar,'↶ 90°',()=>change({turn:(t.turn+3)%4}));b(toolbar,'90° ↷',()=>change({turn:(t.turn+1)%4}));
  let mirrorBtn=b(toolbar,'Ayna',()=>change({mirror:!t.mirror}));b(toolbar,'Konumu sıfırla',()=>change({turn:0,mirror:false,dx:0,dy:0}));
  let moves=h('div',result,'','dc-arrows');
  let directions=[['←',-1,0,'Sola kaydır'],['↑',0,-1,'Yukarı kaydır'],['↓',0,1,'Aşağı kaydır'],['→',1,0,'Sağa kaydır']].map(([label,x,y,a])=>{let q=b(moves,label,()=>change({dx:clamp(t.dx+x,-2,2),dy:clamp(t.dy+y,-2,2)}));q.setAttribute('aria-label',a);return [q,x,y]});
  let sr=h('label',result,'B kartının opaklığı','dc-range'),range=h('input',sr);range.type='range';range.min=25;range.max=100;range.value=65;range.setAttribute('aria-label','B kartının opaklığı');range.oninput=()=>{opacity=Number(range.value)/100;draw()};
  let toggles=h('div',result,'','ws-segment'),aBtn=b(toggles,'A kartı görünür',()=>{visible[0]=!visible[0];draw()}),bBtn=b(toggles,'B kartı görünür',()=>{visible[1]=!visible[1];draw()}),countBtn=b(toggles,'Kare sayısını gizle',()=>{showCount=!showCount;draw()});
  let info=note(result),hint=h('p',root,'Önce kaç karenin üst üste geleceğini tahmin et; ardından kare sayısını açıp kontrol et. B kartı oklarla veya parmakla hareket eder.','dc-note');
  function remember(){history.push({cards:cards.map(x=>x.slice()),t:{...t}});if(history.length>60)history.shift()}
  function change(p){remember();Object.assign(t,p);draw()}
  function draw(){g.draw();tabsB.forEach((e,i)=>act(e,i===selected));act(mirrorBtn,t.mirror);act(aBtn,visible[0]);act(bBtn,visible[1]);act(countBtn,showCount);countBtn.textContent=showCount?'Kare sayısını gizle':'Kare sayısını göster';aBtn.textContent=visible[0]?'A kartı görünür':'A kartı gizli';bBtn.textContent=visible[1]?'B kartı görünür':'B kartı gizli';
   for(let [e,x,y] of directions)e.disabled=Math.abs(t.dx+x)>2||Math.abs(t.dy+y)>2;
   let c=composite(cards[0],cards[1],t);s.replaceChildren();
   sn('rect',s,{x:0,y:0,width:9,height:9,fill:'#f8fbfe'});
   for(let i=0;i<=9;i++){sn('path',s,{d:'M'+i+' 0 V9 M0 '+i+' H9',stroke:'#dce6ef','stroke-width':.025})}
   if(visible[0])sn('rect',s,{x:2,y:2,width:5,height:5,fill:'#3989d5','fill-opacity':.045,stroke:'#357cc0','stroke-width':.07});
   if(visible[1])sn('rect',s,{x:2+t.dx,y:2+t.dy,width:5,height:5,fill:'#d58e32','fill-opacity':.035,stroke:'#bc7833','stroke-width':.08,'stroke-dasharray':'.15 .10'});
   for(let i=0;i<81;i++){let x=i%9,y=Math.floor(i/9);if(visible[0]&&c.A[i])sn('rect',s,{x:x+.04,y:y+.04,width:.92,height:.92,rx:.04,fill:COL[c.A[i]],'fill-opacity':.9,stroke:'#355b80','stroke-width':.035});if(visible[1]&&c.B[i])sn('rect',s,{x:x+.04,y:y+.04,width:.92,height:.92,rx:.04,fill:COL[c.B[i]],'fill-opacity':opacity,stroke:'#975c25','stroke-width':.035});}
   info.textContent='B: '+t.turn*90+'° · '+(t.mirror?'Yansıdı · ':'')+'Konum '+t.dx+', '+t.dy+(showCount?' · '+c.overlap+' ortak kare · '+c.union+' dolu kare':' · Kaç kare ortak?');
  }
  function point(e){let m=s.getScreenCTM?.();if(m&&s.createSVGPoint){let q=s.createSVGPoint();q.x=e.clientX;q.y=e.clientY;let z=q.matrixTransform(m.inverse());return [z.x,z.y]}let r=s.getBoundingClientRect?.();return r&&r.width&&r.height?[(e.clientX-r.left)*9/r.width,(e.clientY-r.top)*9/r.height]:[e.clientX,e.clientY]}
  s.onpointerdown=e=>{if(!visible[1]||(e.button!==undefined&&e.button!==0))return;let [x,y]=point(e);if(x<2+t.dx||x>7+t.dx||y<2+t.dy||y>7+t.dy)return;remember();drag={id:e.pointerId,x,y,dx:t.dx,dy:t.dy};s.setPointerCapture?.(e.pointerId);e.preventDefault?.()};
  s.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;let [x,y]=point(e);t.dx=clamp(drag.dx+Math.round(x-drag.x),-2,2);t.dy=clamp(drag.dy+Math.round(y-drag.y),-2,2);draw();e.preventDefault?.()};
  s.onpointerup=s.onpointercancel=s.onlostpointercapture=e=>{if(drag?.id===e.pointerId){drag=null;try{s.releasePointerCapture?.(e.pointerId)}catch{}}};draw()
 }
 const AXES=[['vertical','Dikey'],['horizontal','Yatay'],['diagonal','Çapraz ↘'],['anti','Çapraz ↗']];
 function reflect(x,y,n,axis){return axis==='vertical'?[n-1-x,y]:axis==='horizontal'?[x,n-1-y]:axis==='diagonal'?[y,x]:[n-1-y,n-1-x]}
 function reflectBoard(a,n,axis){let out=empty(n);a.forEach((v,i)=>{let [x,y]=reflect(i%n,Math.floor(i/n),n,axis);out[y*n+x]=v});return out}
 function side(x,y,n,axis){return axis==='vertical'?x-(n-1)/2:axis==='horizontal'?y-(n-1)/2:axis==='diagonal'?y-x:x+y-(n-1)}
 function symmetryTarget(a,n,axis){let out=a.slice();for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(side(x,y,n,axis)>0){let [u,v]=reflect(x,y,n,axis);out[y*n+x]=a[v*n+u]}return out}
 function symSeed(n,axis,seed=0){
  let a=empty(n),candidates=[];for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(side(x,y,n,axis)<0)candidates.push([x,y]);
  // Distinct, nonempty shapes; change palette/positions on each exercise.
  let start=((seed*5+3)%candidates.length+candidates.length)%candidates.length;for(let i=0;i<5;i++){let [x,y]=candidates[(start+i*4)%candidates.length];a[y*n+x]=1+(seed+i)%5}return a
 }
 function symmetry(){
  let n=7,axis='vertical',mode='free',color=1,a=board(n,[[0,1,1],[1,1,1],[2,1,1],[2,2,3],[2,3,4]]),history=[],seed=0,feedback='',reveal=false;
  let root=screen('Ayna ve Simetri Atölyesi','dc-symmetry','Şekil çiz, ayna eksenini değiştir veya eksik yarıyı kendin tamamla.');
  let tabs=h('div',root,'','ws-segment'),tabFns=[['free','Serbest simülatör'],['complete','Simetriyi tamamla']].map(([m,t])=>[m,b(tabs,t,()=>{mode=m;history=[];feedback='';reveal=false;a=m==='complete'?symSeed(n,axis,++seed):board(n,[[0,1,1],[1,1,1],[2,1,1],[2,2,3],[2,3,4]]);render()})]);
  let axes=h('div',root,'','ws-segment'),axisBtns=AXES.map(([k,t])=>[k,b(axes,t,()=>{axis=k;history=[];feedback='';reveal=false;if(mode==='complete')a=symSeed(n,axis,++seed);render()})]);
  palette(root,()=>color,v=>color=v);
  let body=h('div',root,'','dc-sym-body');
  function remember(){history.push(a.slice());if(history.length>60)history.shift();feedback='';reveal=false}
  function render(){
   tabFns.forEach(([m,e])=>act(e,m===mode));axisBtns.forEach(([k,e])=>act(e,k===axis));body.replaceChildren();
   let two=h('div',body,'','dc-two'),left=panel(two,mode==='free'?'Kendi şeklin':'Eksik yarıyı boya'),right=panel(two,mode==='free'?'Ayna görüntüsü':'Ayna kontrolü');
   let wrap=h('div',left,'','dc-grid-wrap'),g=grid(wrap,n,(x,y)=>a[y*n+x],(x,y)=>{remember();let i=y*n+x;a[i]=a[i]===color?0:color;draw()},(x,y)=>mode==='free'||side(x,y,n,axis)>0);
   let line=h('div',wrap,'','dc-axis dc-axis-'+axis);line.setAttribute('aria-hidden','true');
   let stage=h('div',right,'','dc-stage'),s=svg(stage,'Simetri görüntüsü','0 0 7 7'),message=note(right);
   let row=h('div',left,'','ws-segment');
   b(row,'↶ Geri al',()=>{if(history.length){a=history.pop();reveal=false;feedback='';draw()}});
   b(row,'Temizle',()=>{remember();a=mode==='free'?empty(n):a.map((v,i)=>side(i%n,Math.floor(i/n),n,axis)>0?0:v);draw()});
   if(mode==='free')b(row,'Örnek şekil',()=>{remember();a=symSeed(n,axis,++seed);draw()});
   else{b(row,'Kontrol et',()=>{let target=symmetryTarget(a,n,axis),wrong=a.reduce((sum,v,i)=>sum+Number(v!==target[i]),0);feedback=wrong?'Henüz değil. '+wrong+' kareyi yeniden kontrol et.':'Harika! Tam simetri oluştu.';reveal=false;draw()},'ws-primary');b(row,'Çözümü göster',()=>{reveal=true;feedback='Aynı renk, eksene aynı uzaklıkta olmalı.';draw()});b(row,'Yeni görev',()=>{a=symSeed(n,axis,++seed);history=[];feedback='';reveal=false;draw()})}
   function draw(){g.draw();let arr=mode==='free'?reflectBoard(a,n,axis):reveal?symmetryTarget(a,n,axis):a;
    s.replaceChildren();for(let y=0;y<n;y++)for(let x=0;x<n;x++){let v=arr[y*n+x];sn('rect',s,{x:x+.025,y:y+.025,width:.95,height:.95,rx:.06,fill:COL[v],'stroke':'#b3c7d7','stroke-width':.035});if(mode==='complete'&&!reveal&&side(x,y,n,axis)>0){/* answer remains hidden until explicitly requested */}}
    let path=axis==='vertical'?'M3.5 0V7':axis==='horizontal'?'M0 3.5H7':axis==='diagonal'?'M0 0L7 7':'M7 0L0 7';sn('path',s,{d:path,stroke:'#244c73','stroke-width':.09,'stroke-dasharray':'.16 .12','pointer-events':'none'});
    message.textContent=mode==='free'?'Her kare eksene eşit uzaklıkta karşıya yansır.':feedback||'Renkleri kullanarak boş yarıyı tamamla. Hazır olunca kontrol et.';message.classList.toggle('dc-correct',feedback.startsWith('Harika'));
   }draw()
  }render()
 }
 const OBJECTS=[{name:'Mavi kare',color:'#438bd1',shape:'square'},{name:'Turuncu daire',color:'#edb043',shape:'circle'},{name:'Mor üçgen',color:'#977bd3',shape:'triangle'}];
 const weight=(counts,weights)=>counts.reduce((sum,n,i)=>sum+n*weights[i],0);
 function compareWeight(a,b,w){return Math.sign(weight(a,w)-weight(b,w))}
 const PROBLEMS=[
  {w:[2,1,3],left:[1,0,0],right:[0,0,0],ask:1,hint:'1 mavi kare = 2 turuncu daire.',text:'Bir mavi kareyi kaç turuncu daire dengeler?'},
  {w:[2,1,4],left:[0,0,1],right:[0,0,0],ask:0,hint:'1 mor üçgen = 2 mavi kare.',text:'Bir mor üçgeni kaç mavi kare dengeler?'},
  {w:[2,1,3],left:[1,0,1],right:[0,0,0],ask:1,hint:'Mavi kare 2, mor üçgen 3 turuncu daireye eşit.',text:'İkisini birlikte kaç turuncu daire dengeler?'},
  {w:[1,2,3],left:[0,2,0],right:[0,0,0],ask:0,hint:'1 turuncu daire = 2 mavi kare.',text:'İki turuncu daireyi kaç mavi kare dengeler?'},
  {w:[3,1,2],left:[1,0,1],right:[0,0,0],ask:1,hint:'Mavi kare 3, mor üçgen 2 turuncu daireye eşit.',text:'Mavi kare ve mor üçgeni kaç turuncu daire dengeler?'},
  {w:[2,3,1],left:[0,1,1],right:[0,0,0],ask:0,hint:'Turuncu daire 3 birim, mor üçgen 1 birim, mavi kare 2 birim.',text:'Turuncu daire ile mor üçgeni kaç mavi kare dengeler?'}
 ];
 function shape(p,i,x,y,size=15){let o=OBJECTS[i],a={fill:o.color,stroke:'#425a76','stroke-width':1.2};if(o.shape==='circle')return sn('circle',p,{cx:x,cy:y,r:size/2,...a});if(o.shape==='triangle')return sn('polygon',p,{points:[[x,y-size*.62],[x-size*.58,y+size*.48],[x+size*.58,y+size*.48]].map(z=>z.join(',')).join(' '),...a});return sn('rect',p,{x:x-size/2,y:y-size/2,width:size,height:size,rx:2,...a})}
 function balance(){
  let mode='free',weights=[2,1,3],counts=[[1,0,0],[0,2,0]],sel=0,show=true,question=0,checked=false,feedback='',history=[];
  let root=screen('Terazi ve Denge Atölyesi','dc-balance','Nesneyi kefeye sürükle veya seçip Ekle düğmesine dokun. Ağırlıkları karşılaştır ve dengeyi kur.');
  let tabs=h('div',root,'','ws-segment'),freeBtn=b(tabs,'Serbest simülatör',()=>{mode='free';weights=[2,1,3];counts=[[1,0,0],[0,2,0]];sel=0;show=true;checked=false;feedback='';history=[];render()}),taskBtn=b(tabs,'Denge görevleri',()=>{mode='task';question=0;load()});
  let content=h('div',root,'','dc-balance-body');
  function load(){let q=PROBLEMS[question];weights=q.w.slice();counts=[q.left.slice(),q.right.slice()];sel=q.ask;show=false;checked=false;feedback='';history=[];render()}
  function remember(){history.push({weights:weights.slice(),counts:counts.map(x=>x.slice())});if(history.length>60)history.shift()}
  function render(){
   content.replaceChildren();act(freeBtn,mode==='free');act(taskBtn,mode==='task');
   let q=PROBLEMS[question];
   if(mode==='task'){h('h2',content,'Görev '+(question+1)+' / '+PROBLEMS.length+' · '+q.text,'dc-question');note(content,q.hint)}
   let two=h('div',content,'','dc-two dc-balance-layout'),scene=panel(two,'Terazi'),control=panel(two,'Nesneleri yerleştir');
   let stage=h('div',scene,'','dc-stage dc-scale-stage'),s=svg(stage,'İki kefeli terazi','0 0 340 205'),status=note(scene),feedbackBox=note(scene);
   let choices=h('div',control,'','dc-objects'),choiceBtns=OBJECTS.map((o,i)=>{let e=b(choices,'',()=>{sel=i;draw()},'ws-btn dc-object');let sv=svg(e,o.name,'0 0 30 30');shape(sv,i,15,15,16);h('span',e,o.name);return e});
   let rows=h('div',control,'','dc-pan-controls'),adjust=[];
   for(let side=0;side<2;side++){let p=h('div',rows,'','dc-pan-row'),title=h('strong',p,side===0?'Sol kefe':'Sağ kefe'),minus=b(p,'− Çıkar',()=>change(side,-1)),plus=b(p,'+ Ekle',()=>change(side,1),'ws-primary'),num=h('small',p);adjust.push({minus,plus,num})}
   // Drag a shape from the palette straight onto a pan; tap and +/- also work.
   let dragObject=null;
   choiceBtns.forEach((e,i)=>{
    e.onpointerdown=ev=>{if(e.disabled||(ev.button!==undefined&&ev.button!==0))return;sel=i;dragObject={id:ev.pointerId,i,x:ev.clientX,y:ev.clientY,moved:false};e.setPointerCapture?.(ev.pointerId)};
    e.onpointermove=ev=>{if(dragObject?.id!==ev.pointerId)return;if(Math.hypot(ev.clientX-dragObject.x,ev.clientY-dragObject.y)>9){dragObject.moved=true;stage.classList.add('dc-drop-target');ev.preventDefault?.()}};
    e.onpointerup=ev=>{if(dragObject?.id!==ev.pointerId)return;let drag=dragObject;dragObject=null;stage.classList.remove('dc-drop-target');try{e.releasePointerCapture?.(ev.pointerId)}catch{};if(!drag.moved)return;let m=s.getScreenCTM?.(),x,y;if(m&&s.createSVGPoint){let p=s.createSVGPoint();p.x=ev.clientX;p.y=ev.clientY;let z=p.matrixTransform(m.inverse());x=z.x;y=z.y}else{let r=s.getBoundingClientRect?.();if(r&&r.width&&r.height){x=(ev.clientX-r.left)*340/r.width;y=(ev.clientY-r.top)*205/r.height}else{x=ev.clientX;y=ev.clientY}}if(x>=0&&x<=340&&y>=35&&y<=205){sel=drag.i;change(x<170?0:1,1)}else draw()};
    e.onpointercancel=e.onlostpointercapture=ev=>{if(dragObject?.id===ev.pointerId){dragObject=null;stage.classList.remove('dc-drop-target');draw()}};
   });
   let actions=h('div',control,'','ws-segment'),undo=b(actions,'↶ Geri al',()=>{let old=history.pop();if(old){weights=old.weights;counts=old.counts;feedback='';checked=false;draw()}});b(actions,'Sıfırla',()=>{if(mode==='task')load();else{remember();counts=[[0,0,0],[0,0,0]];feedback='';draw()}});
   let weightInputs=[],weightToggle=null;
   if(mode==='free'){let settings=h('div',control,'','dc-weight-settings');h('h3',settings,'Nesne ağırlıkları (birim)');OBJECTS.forEach((o,i)=>{let lab=h('label',settings,o.name,'dc-range');let input=h('input',lab);input.type='range';input.min=1;input.max=5;input.value=weights[i];input.setAttribute('aria-label',o.name+' ağırlığı');let val=h('strong',lab,String(weights[i]));input.oninput=()=>{remember();weights[i]=clamp(Math.round(Number(input.value)),1,5);draw()};weightInputs.push([input,val])});weightToggle=b(actions,'Ağırlıkları gizle',()=>{show=!show;draw()})}
   let check=null,next=null;
   if(mode==='task'){check=b(actions,'Kontrol et',()=>{if(compareWeight(counts[0],counts[1],weights)===0&&counts[1][q.ask]>0){feedback='Harika! '+counts[1][q.ask]+' '+OBJECTS[q.ask].name.toLocaleLowerCase('tr')+' dengeyi sağladı.';checked=true}else feedback='Henüz dengede değil. Sağ kefeye nesne ekle veya çıkar.';draw()},'ws-primary');next=b(actions,'Yeni görev →',()=>{question=(question+1)%PROBLEMS.length;load()})}
   function change(side,d){if(checked||mode==='task'&&(side===0||sel!==q.ask))return;let a=counts[side],total=a.reduce((s,v)=>s+v,0);if(d>0&&total>=6||d<0&&a[sel]===0)return;remember();a[sel]+=d;feedback='';draw()}
   function draw(){
    let L=weight(counts[0],weights),R=weight(counts[1],weights),relation=Math.sign(L-R),theta=-relation*Math.min(13,5+Math.abs(L-R)*1.2)*Math.PI/180;
    s.replaceChildren();sn('rect',s,{x:0,y:0,width:340,height:205,rx:9,fill:'#f6f9fd'});sn('path',s,{d:'M170 55V169 M126 184H214',stroke:'#647b91','stroke-width':10,'stroke-linecap':'round'});sn('path',s,{d:'M151 175L170 126L189 175Z',fill:'#a0b4ca',stroke:'#647b91'});
    let ends=[-112,112].map(v=>[170+v*Math.cos(theta),59+v*Math.sin(theta)]);sn('line',s,{x1:ends[0][0],y1:ends[0][1],x2:ends[1][0],y2:ends[1][1],stroke:'#46627d','stroke-width':7,'stroke-linecap':'round'});sn('circle',s,{cx:170,cy:59,r:9,fill:'#e7b953',stroke:'#46627d','stroke-width':2});
    ends.forEach(([x,y],side)=>{let py=y+75;sn('path',s,{d:'M'+x+' '+y+' L'+(x-47)+' '+py+' M'+x+' '+y+' L'+(x+47)+' '+py,stroke:'#8193a7','stroke-width':1.8,fill:'none'});let items=counts[side].flatMap((n,i)=>Array(n).fill(i));items.forEach((i,j)=>shape(s,i,x-26+(j%3)*26,py-12-Math.floor(j/3)*20,19));sn('path',s,{d:'M'+(x-48)+' '+py+' Q'+x+' '+(py+21)+' '+(x+48)+' '+py+' Z',fill:'#aac3dc',stroke:'#5a7995','stroke-width':1.6});sn('text',s,{x,y:py+28,'text-anchor':'middle','font-size':12,fill:'#36556f','font-weight':700}).textContent=side===0?'SOL':'SAĞ'});
    status.textContent=(relation===0?'⚖ Dengede':relation>0?'Sol kefe daha ağır.':'Sağ kefe daha ağır.')+(show||checked?' · '+L+(relation===0?' = ':relation>0?' > ':' < ')+R+' birim':'');
    feedbackBox.textContent=feedback;feedbackBox.classList.toggle('dc-correct',checked);
    choiceBtns.forEach((e,i)=>{act(e,i===sel);e.disabled=mode==='task'&&i!==q.ask||checked});
    adjust.forEach(({minus,plus,num},i)=>{let disabled=checked||mode==='task'&&i===0;let sum=counts[i].reduce((a,b)=>a+b,0);minus.disabled=disabled||counts[i][sel]===0;plus.disabled=disabled||sum>=6;num.textContent=sum+' nesne'});
    undo.disabled=!history.length||checked;weightInputs.forEach(([e,v],i)=>{e.value=weights[i];v.textContent=show?String(weights[i]):'?';e.hidden=!show});if(weightToggle)weightToggle.textContent=show?'Ağırlıkları gizle':'Ağırlıkları göster';if(check)check.disabled=checked;if(next)next.disabled=!checked;
   }
   draw()
  }render()
 }
 function hub(){
  let root=screen('Keşif ve Simülasyon Merkezi','dc-hub','Deneyerek öğren! Bir atölye seç. Süre veya puan baskısı olmadan keşfet.');
  const groups=[['Şekiller ve desenler',[
   ['🔄','Şekil Döndürme Atölyesi','Kendi şeklini çiz ve döndür','tile-cyan',()=>NovaWorkshops.rotation()],
   ['🔍','Benzeme–Benzememe Atölyesi','Şekilleri hizala, karşılaştır','tile-green',()=>NovaWorkshops.comparison()],
   ['🪟','Şeffaf Kartlar','Döndür, kaydır, üst üste getir','tile-blue',overlay,false],
   ['🪞','Ayna ve Simetri','Yansıma çiz, simetriyi tamamla','tile-purple',symmetry,false]
  ]],['Uzamsal düşünme',[
   ['🎲','Küp ve Zar Açınımı','Aç, katla, döndür','tile-cyan',()=>NovaSpatial.cubeNet()],
   ['🧊','Üç Boyutlu Küp Yapıları','Küp inşa et, farklı yönlerden bak','tile-blue',()=>NovaSpatial.structures()],
   ['✂️','Kâğıt Katlama ve Kesme','Katla, kes, aç ve incele','tile-purple',()=>NovaSpatial.paper()]
  ]],['Sayısal mantık',[
   ['⚖️','Terazi ve Denge','Ağırlıkları karşılaştır, dengele','tile-green',balance,false],
   ['▦','Sudoku Atölyesi','Şekil, renk ve sayılarla mantık','tile-purple',()=>NovaSudoku.open(),true]
  ]],['Bellek ve dikkat',[
   ['🧠','Görsel Hafıza Laboratuvarı','Renk, konum ve şekil dizisini hatırla','tile-purple',()=>NovaAttention.memory(),true],
   ['〰️','Çizgi Takibi ve Görsel Dikkat','Başlangıçtan doğru çıkışa ulaş','tile-cyan',()=>NovaAttention.lines(),true],
   ['🔎','Gizli Şekiller Atölyesi','Gizlenen şekli bul ve çiz','tile-blue',()=>NovaAttention.hidden(),true]
  ]]];
  for(let [name,items] of groups){let group=h('section',root,'','dc-group');h('h2',group,name);let list=h('div',group,'','home-tiles dc-hub-tiles');for(let [icon,title,desc,cl,fn,isNew] of items){let e=b(list,'',()=>api.open(fn),'home-tile '+cl);h('span',e,icon,'tile-icon');h('strong',e,title);h('small',e,desc);if(isNew)h('span',e,'YENİ','dc-new')}}
  note(root,'Bu atölyeler serbest keşif içindir; öğrenci puanını, sınav sonuçlarını veya soru bankalarını değiştirmez.')
 }
 return {init:x=>api=x,hub,overlay,symmetry,balance,cardPoint,composite,reflect,reflectBoard,side,symmetryTarget,symSeed,weight,compareWeight,PROBLEMS};
})();
