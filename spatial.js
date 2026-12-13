'use strict';
// Offline educational spatial geometry. All work is temporary, no student records.
const NovaSpatial=(()=>{
 let api,epoch=0,raf=0;
 const NS='http://www.w3.org/2000/svg', colors=['#4088d4','#67bd8d','#eab544','#ea8a9c','#9b82d4','#ee965e'];
 const add=(a,b)=>a.map((v,i)=>v+b[i]), mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const round=a=>a.map(v=>Math.abs(v)<1e-8?0:Math.round(v*1e8)/1e8), dirs=[[1,0],[-1,0],[0,1],[0,-1]], pos=(x,y)=>x+','+y;
 const norm=c=>{if(!c.length)return [];let x=Math.min(...c.map(p=>p.x)),y=Math.min(...c.map(p=>p.y));return c.map(p=>({...p,x:p.x-x,y:p.y-y})).sort((a,b)=>a.y-b.y||a.x-b.x)};
 const netKey=c=>norm(c).map(p=>pos(p.x,p.y)).join(';');
 function freeKey(c){let s=[];for(let mirror of [1,-1])for(let a=0;a<4;a++){let d=c.map(p=>{let x=p.x*mirror,y=p.y;for(let i=0;i<a;i++)[x,y]=[-y,x];return {x,y}});s.push(netKey(d))}return s.sort()[0]}
 function topology(c){
  if(c.length!==6||new Set(c.map(p=>pos(p.x,p.y))).size!==6)return null;
  c=norm(c);let by=new Map(c.map((p,i)=>[pos(p.x,p.y),i])),edges=0;
  for(let p of c)for(let [dx,dy] of [[1,0],[0,1]])if(by.has(pos(p.x+dx,p.y+dy)))edges++;
  if(edges!==5)return null;
  let root=c.reduce((best,p,i)=>dirs.filter(([dx,dy])=>by.has(pos(p.x+dx,p.y+dy))).length>dirs.filter(([dx,dy])=>by.has(pos(c[best].x+dx,c[best].y+dy))).length?i:best,0);
  let seen=new Set([root]),queue=[{i:root,parent:-1,dx:0,dy:0}];
  for(let j=0;j<queue.length;j++){let {i}=queue[j],p=c[i];for(let [dx,dy] of dirs){let k=by.get(pos(p.x+dx,p.y+dy));if(k!==undefined&&!seen.has(k)){seen.add(k);queue.push({i:k,parent:i,dx,dy})}}}
  return queue.length===6?{cells:c,root,tree:queue}:null
 }
 function foldFrames(net,amount=1,sign=1){
  let frames=[];
  for(let t of net.tree){
   if(t.parent<0){frames[t.i]={c:[0,0,0],u:[1,0,0],v:[0,1,0],n:[0,0,1]};continue}
   let p=frames[t.parent],a=(Array.isArray(amount)?amount[t.i]??0:amount)*Math.PI/2*sign,co=Math.cos(a),si=Math.sin(a),{dx,dy}=t;
   let u=dx?add(mul(p.u,co),mul(p.n,dx*si)):p.u,v=dy?add(mul(p.v,co),mul(p.n,dy*si)):p.v;
   let old=add(mul(p.u,dx),mul(p.v,dy)),next=add(mul(u,dx),mul(v,dy)),c=add(p.c,mul(add(old,next),.5));
   frames[t.i]={c,u,v,n:cross(u,v)};
  }return frames
 }
 function validNet(c){let net=topology(c);if(!net)return null;let frames=foldFrames(net);let normals=new Set(frames.map(f=>round(f.n).join(',')));if(normals.size!==6)return null;
  // Inward normal points from each face to same center.
  let centers=frames.map(f=>round(add(f.c,mul(f.n,.5))).join(','));return centers.every(c=>c===centers[0])?net:null
 }
 function allNets(){
  let shapes=[[{x:0,y:0}]];
  for(let n=1;n<6;n++){let seen=new Map();for(let s of shapes)for(let p of s)for(let [dx,dy] of dirs){let q={x:p.x+dx,y:p.y+dy};if(s.some(p=>p.x===q.x&&p.y===q.y))continue;let t=norm([...s,q]),k=freeKey(t);if(!seen.has(k))seen.set(k,t)}shapes=[...seen.values()]}
  return shapes.map(validNet).filter(Boolean)
 }
 const NETS=allNets();
 // Reference net: orange above red, green left, blue then gray right, purple below.
 const CLASSIC_CELLS=[{x:1,y:0},{x:0,y:1},{x:1,y:1},{x:2,y:1},{x:3,y:1},{x:1,y:2}];
 const CLASSIC_INDEX=NETS.findIndex(n=>netKey(n.cells)===netKey(CLASSIC_CELLS));
 const CLASSIC_COLORS=['#ffb648','#42c95b','#ed4149','#396cda','#92969f','#b34ac1'];
 const COLOR_NAMES={'#4088d4':'Mavi','#67bd8d':'Yeşil','#eab544':'Sarı','#ea8a9c':'Pembe','#9b82d4':'Mor','#ee965e':'Turuncu','#ffb648':'Turuncu','#42c95b':'Yeşil','#ed4149':'Kırmızı','#396cda':'Mavi','#92969f':'Gri','#b34ac1':'Mor'};
 const colorName=c=>COLOR_NAMES[c]||c;
 const paletteFor=n=>netKey(n.cells)===netKey(CLASSIC_CELLS)?CLASSIC_COLORS.slice():colors.slice();
 const neighborFaces=(net,i)=>Array.from({length:6},(_,j)=>j).filter(j=>j!==i&&j!==opposites(net)[i]);
 // Affine oblique view of the flat net; exact common edges preserved.
 const isoNetPoint=(x,y)=>[x*44+y*25,-x*13+y*17];
 function isoNetCorners(x,y){return [[x,y],[x+1,y],[x+1,y+1],[x,y+1]].map(([u,v])=>isoNetPoint(u,v))}
 function opposites(net){let f=foldFrames(net);return f.map(a=>f.findIndex(b=>dot(a.n,b.n)<-.999999))}
 function standardLabels(net){let opp=opposites(net),r=Array(6).fill(0),n=1;for(let i=0;i<6;i++)if(!r[i]){r[i]=n;r[opp[i]]=7-n;n++}return r}
 function node(tag,parent,attrs={}){let e=document.createElementNS(NS,tag);for(let [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(parent)parent.append(e);return e}
 function h(tag,p,t='',cl=''){let e=api.el(tag,t||null,p);if(cl)e.className=cl;return e}
 function b(p,t,f,cl='ws-btn'){let e=api.btn(t,f,p);e.type='button';e.className=cl;return e}
 function active(e,v){e.classList.toggle('ws-active',v);e.setAttribute('aria-pressed',String(v))}
 function svg(p,label,view='-160 -145 320 290'){return node('svg',p,{viewBox:view,role:'img','aria-label':label})}
 function cancel(){epoch++;if(raf&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(raf);raf=0}
 function screen(title,cl){cancel();api.clear(title);api.main.className='workshop-screen spatial-screen '+cl;return api.main}
 function range(p,label,min,max,val,change,step=1){let box=h('label',p,'','sp-range'),title=h('span',box,label),out=h('strong',box,String(val));let e=h('input',box);e.type='range';e.min=min;e.max=max;e.step=step;e.value=val;e.setAttribute('aria-label',label);e.oninput=()=>{out.textContent=e.value;change(Number(e.value))};return {e,out,set:v=>{e.value=v;out.textContent=String(v)}}}
 function select(p,values,value,fn,label){let s=h('select',p);s.setAttribute('aria-label',label);for(let [v,t] of values){let o=h('option',s,t);o.value=v}s.value=value;s.onchange=()=>fn(s.value);return s}
 function anim(from,to,ms,update,done){cancel();let id=epoch;if(typeof requestAnimationFrame!=='function'||(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)){update(to);done?.();return}let first=null;function step(t){if(id!==epoch)return;if(first===null)first=t;let x=Math.min(1,(t-first)/ms),e=x*x*(3-2*x);update(from+(to-from)*e);if(x<1)raf=requestAnimationFrame(step);else{raf=0;done?.()}}raf=requestAnimationFrame(step)}
 function camera(yaw,pitch){let y=yaw*Math.PI/180,p=pitch*Math.PI/180,cy=Math.cos(y),sy=Math.sin(y),cp=Math.cos(p),sp=Math.sin(p);return a=>{let x=a[0]*cy+a[2]*sy,z=-a[0]*sy+a[2]*cy;return [x,a[1]*cp-z*sp,a[1]*sp+z*cp]}}
 function fit(points,project,w=300,h=270){let p=points.map(project),xs=p.map(p=>p[0]),ys=p.map(p=>p[1]);let minx=Math.min(...xs),maxx=Math.max(...xs),miny=Math.min(...ys),maxy=Math.max(...ys),scale=Math.min(w/Math.max(.8,maxx-minx),h/Math.max(.8,maxy-miny),100);return {scale,map:v=>{let x=project(v);return [(x[0]-(minx+maxx)/2)*scale,(x[1]-(miny+maxy)/2)*scale,x[2]]}}}
 const corners=f=>[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([x,y])=>add(f.c,add(mul(f.u,x),mul(f.v,y))));
 const polygon=(parent,ps,attrs)=>node('polygon',parent,{points:ps.map(p=>p.slice(0,2).map(x=>x.toFixed(3)).join(',')).join(' '),...attrs});
 function dragCamera(s,cam,draw){let d=null;s.onpointerdown=e=>{if(e.button!==undefined&&e.button!==0)return;d={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:cam.yaw,pitch:cam.pitch};s.setPointerCapture?.(e.pointerId);e.preventDefault?.()};s.onpointermove=e=>{if(!d||d.id!==e.pointerId)return;cam.yaw=((d.yaw+(e.clientX-d.x)*.65)%360+360)%360;cam.pitch=Math.max(-90,Math.min(90,d.pitch+(e.clientY-d.y)*.55));draw();e.preventDefault?.()};let end=e=>{if(!d||d.id!==e.pointerId)return;d=null;try{s.releasePointerCapture?.(e.pointerId)}catch{}};s.onpointerup=s.onpointercancel=s.onlostpointercapture=end}
 const PIPS={1:[[0,0]],2:[[-.25,-.25],[.25,.25]],3:[[-.25,-.25],[0,0],[.25,.25]],4:[[-.25,-.25],[.25,-.25],[-.25,.25],[.25,.25]],5:[[-.25,-.25],[.25,-.25],[0,0],[-.25,.25],[.25,.25]],6:[[-.25,-.29],[.25,-.29],[-.25,0],[.25,0],[-.25,.29],[.25,.29]]};
 function cubeDrawing(s,net,amount,sign,cam,labels,palette,mark,selected){
  s.replaceChildren();let f=foldFrames(net,amount,sign),project=camera(cam.yaw,cam.pitch),points=f.flatMap(corners),map=fit(points,project,292,256).map;
  let order=f.map((v,i)=>({v,i,z:project(v.c)[2]})).sort((a,b)=>a.z-b.z);
  for(let {v,i} of order){let g=node('g',s),ps=corners(v).map(map);polygon(g,ps,{fill:palette[i],stroke:i===selected?'#123b61':'#415675','stroke-width':i===selected?3:1.5,'stroke-linejoin':'round'});
   let local=(x,y)=>map(add(v.c,add(mul(v.u,x),mul(v.v,y))));
   if(mark==='pips'){for(let [x,y] of PIPS[labels[i]]||PIPS[1])polygon(g,Array.from({length:16},(_,j)=>local(x+Math.cos(j*Math.PI/8)*.075,y+Math.sin(j*Math.PI/8)*.075)),{fill:'#fff',stroke:'#34435a','stroke-width':.35})}
   else if(mark==='symbols'){let shapes=['○','△','□','◇','✚','★'];let p=local(0,0),u=local(1,0),w=local(0,1);node('text',g,{transform:'matrix('+[u[0]-p[0],u[1]-p[1],w[0]-p[0],w[1]-p[1],p[0],p[1]].join(' ')+')',x:0,y:.14,'text-anchor':'middle','font-size':.43,fill:'#fff','font-weight':'800'}).textContent=shapes[labels[i]-1]}
   else if(mark==='number'){let p=local(0,0),u=local(1,0),w=local(0,1);node('text',g,{transform:'matrix('+[u[0]-p[0],u[1]-p[1],w[0]-p[0],w[1]-p[1],p[0],p[1]].join(' ')+')',x:0,y:.14,'text-anchor':'middle','font-size':.43,fill:'#fff','font-weight':'800'}).textContent=labels[i]}
  }
 }
 function cubeNet(){
  let net=NETS[0],netIndex=0,angles=Array(6).fill(0),sign=1,cam={yaw:-32,pitch:-24},labels=standardLabels(net),palette=paletteFor(net),selected=net.tree.find(x=>x.parent>=0).i,mark='pips',mode='sim',custom=[],quiz=null,netView='flat',practiceKind='opposite';
  let root=screen('Küp ve Zar Açınımı Atölyesi','sp-net');let tabs=h('nav',root,'','ws-segment lab-tabs');
  let tabButtons=[];for(let [k,t] of [['sim','Simülatör'],['guide','Rehberli öğrenme'],['practice','Alıştırmalar']])tabButtons.push([k,b(tabs,t,()=>{mode=k;if(k==='practice'){labels=standardLabels(net);if(mark!=='colors')mark='pips';quiz=null}cancel();render()})]);
  let body=h('section',root,'','sp-body');
  function reset(n){net=n;angles=Array(6).fill(0);labels=standardLabels(net);palette=paletteFor(net);selected=net.tree.find(x=>x.parent>=0).i;cam.yaw=-32;cam.pitch=-24;quiz=null}
  function render(){
   cancel();
   if(mode==='practice'){if(!quiz)quiz={i:Math.floor(Math.random()*6),done:false,picks:[],feedback:''};selected=quiz.i}
   if(mark==='colors'&&new Set(palette.map(colorName)).size!==6)palette=paletteFor(net);
   tabButtons.forEach(([k,e])=>active(e,k===mode));body.replaceChildren();h('p',body,mode==='sim'?'Zarı aç, katla ve parmağınla döndür. Her yüzü ayrı ayrı incele.':mode==='guide'?(mark==='colors'?'Renkli küpte komşu ve karşılıklı yüzleri keşfet.':'Zarda komşu ve karşılıklı yüzleri keşfet. Standart zarda karşılıklı sayıların toplamı 7’dir.'):'Önce açınımı incele, sonra karşılıklı yüzü tahmin et.','ws-lead');
   let tools=h('div',body,'','ws-toolbar');select(tools,NETS.map((n,i)=>[String(i),'Açınım '+(i+1)+(i===CLASSIC_INDEX?' · Klasik çapraz':'')]).concat([['custom','Kendi açınımım']]),netIndex,v=>{cancel();if(v==='custom'){netIndex='custom';custom=custom.length?custom:net.cells.map(p=>({...p}));render()}else{netIndex=Number(v);reset(NETS[netIndex]);render()}},'Küp açınımı');
   select(tools,[['pips','Zar noktaları'],['number','Sayılar'],['symbols','Semboller'],['colors','Yalnızca renkler']],mark,v=>{mark=v;quiz=null;render()},'Yüzey işaretleri');
   b(tools,'Renkli klasik açınım',()=>{netIndex=CLASSIC_INDEX;mark='colors';netView='iso';reset(NETS[CLASSIC_INDEX]);render()},'ws-primary');
   const faceName=i=>mark==='colors'?colorName(palette[i]):mark==='symbols'?['○','△','□','◇','✚','★'][labels[i]-1]:String(labels[i]);
   const faceText=i=>mark==='colors'?'':mark==='symbols'?['○','△','□','◇','✚','★'][labels[i]-1]:String(labels[i]);
   if(netIndex==='custom'){
    let panel=h('section',body,'','sp-custom'),grid=h('div',panel,'','sp-grid sp-grid-six'),notice=h('p',panel,validNet(custom)&&netKey(custom)===netKey(net.cells)?'Geçerli küp açınımı. Kareleri değiştirip yeniden doğrulayabilirsin.':'6 kare seç ve doğrula. Önizlemede son geçerli açınım gösterilir.','ws-note');
    for(let y=0;y<6;y++)for(let x=0;x<6;x++){let e=b(grid,'',()=>{let idx=custom.findIndex(p=>p.x===x&&p.y===y);if(idx>=0)custom.splice(idx,1);else if(custom.length<6)custom.push({x,y});else{notice.textContent='Önce bir kareyi kaldır.';return}active(e,custom.some(p=>p.x===x&&p.y===y));notice.textContent=custom.length+' / 6 kare · Doğrulamayı unutma.'},'ws-cell');active(e,custom.some(p=>p.x===x&&p.y===y));e.setAttribute('aria-label',(y+1)+'. satır '+(x+1)+'. sütun')}
    b(panel,'Açınımı doğrula',()=>{let v=validNet(custom);if(!v){notice.textContent='Bu şekil küpe kapanmıyor. Kareler üst üste gelir veya bağlantı hatalıdır.';return}reset(v);notice.textContent='Geçerli küp açınımı!';render()},'ws-primary')
   }
   let layout=h('div',body,'','sp-two'),left=h('article',layout,'','sp-panel'),right=h('article',layout,'','sp-panel');
   h('h2',left,'Açınım · Yüz seç');
   let vrow=h('div',left,'','ws-segment');
   for(let [k,t] of [['flat','Düz görünüm'],['iso','İzometrik görünüm']]){let e=b(vrow,t,()=>{netView=k;render()});active(e,netView===k)}
   if(netView==='flat'){
    let grid=h('div',left,'','sp-grid sp-net-grid'),maxx=Math.max(...net.cells.map(p=>p.x))+1,maxy=Math.max(...net.cells.map(p=>p.y))+1;grid.style.gridTemplateColumns='repeat('+maxx+',minmax(0,1fr))';
    for(let y=0;y<maxy;y++)for(let x=0;x<maxx;x++){let i=net.cells.findIndex(p=>p.x===x&&p.y===y);if(i<0){h('span',grid);continue}let e=b(grid,faceText(i),()=>{if(mode!=='practice'){selected=i;render()}},'sp-face');e.style.backgroundColor=palette[i];active(e,i===selected);e.setAttribute('aria-label',faceName(i)+' yüz'+(i===net.root?' (sabit)':''));if(mode==='practice')e.disabled=true}
   }else{
    let pts=net.cells.flatMap(p=>isoNetCorners(p.x,p.y)),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),x0=Math.min(...xs)-7,y0=Math.min(...ys)-7,w=Math.max(...xs)-x0+7,hh=Math.max(...ys)-y0+7;
    let wrap=h('div',left,'','sp-iso-stage'),netSvg=svg(wrap,'İzometrik küp açınımı',x0+' '+y0+' '+w+' '+hh);
    net.cells.forEach((p,i)=>{let g=node('g',netSvg,{role:'button',tabindex:mode==='practice'?-1:0,'aria-label':faceName(i)+' yüz'+(i===net.root?' (sabit)':''),'aria-pressed':String(i===selected)});polygon(g,isoNetCorners(p.x,p.y),{fill:palette[i],stroke:i===selected?'#143f65':'#566a7e','stroke-width':i===selected?3:1.25,'stroke-linejoin':'round'});if(mark!=='colors'){let [x,y]=isoNetPoint(p.x+.5,p.y+.5);node('text',g,{x,y:y+4,'text-anchor':'middle','font-size':13,'font-weight':800,fill:'white','pointer-events':'none'}).textContent=faceText(i)}let choose=()=>{if(mode!=='practice'){selected=i;render()}};g.onclick=choose;g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}}});
   }
   let desc=h('p',left,selected===net.root?'Sabit yüz: '+faceName(selected)+'. Katlamak için başka bir yüz seç.':'Seçili yüz: '+faceName(selected), 'ws-note');
   if(mode==='sim'){
    let row=h('div',left,'','ws-segment');
    let choices=mark==='colors'?Array.from(new Set([...paletteFor(net),...palette])):colors;
    choices.forEach(c=>{let e=b(row,'',()=>{let old=palette[selected],other=mark==='colors'?palette.findIndex(v=>colorName(v)===colorName(c)):palette.indexOf(c);if(other>=0&&other!==selected)palette[other]=old;palette[selected]=c;render()},'ws-swatch');e.style.backgroundColor=c;e.setAttribute('aria-label','Yüz rengi '+colorName(c));active(e,palette[selected]===c)});
    if(mark!=='colors')select(left,[1,2,3,4,5,6].map(n=>[String(n),'İşaret '+n]),String(labels[selected]),v=>{let i=labels.indexOf(+v);[labels[i],labels[selected]]=[labels[selected],labels[i]];render()},'Seçili yüz işareti');
   }
   if(mode==='guide'){h('p',left,'Karşı yüz: '+faceName(opposites(net)[selected])+' · Komşu yüzler: '+neighborFaces(net,selected).map(faceName).join(', ')+'.','sp-info')}
   h('h2',right,'Üç boyutlu zar');let canvas=h('div',right,'','sp-canvas'),s=svg(canvas,'Üç boyutlu katlanabilir zar');
   let fold=range(right,'Tüm yüzlerin katlanması (%)',0,100,Math.round(angles.reduce((a,v,i)=>a+(i===net.root?0:v),0)/5*100),v=>{cancel();angles=angles.map((_,i)=>i===net.root?0:v/100);one.set(Math.round(angles[selected]*100));draw()});
   let one=range(right,'Seçili yüzün katlanması (%)',0,100,Math.round(angles[selected]*100),v=>{if(selected===net.root)return;cancel();angles[selected]=v/100;fold.set(Math.round(angles.reduce((a,v,i)=>a+(i===net.root?0:v),0)/5*100));draw()});one.e.disabled=selected===net.root;
   let row=h('div',right,'','ws-segment');
   function foldTo(target){let from=angles.slice();anim(0,1,1100,v=>{angles=from.map((a,i)=>i===net.root?0:a+(target-a)*v);fold.set(Math.round(angles.reduce((a,v,i)=>a+(i===net.root?0:v),0)/5*100));one.set(Math.round(angles[selected]*100));draw()})}
   function foldOne(target){if(selected===net.root)return;let idx=selected,from=angles[idx];anim(from,target,600,v=>{angles[idx]=v;one.set(Math.round(v*100));fold.set(Math.round(angles.reduce((a,a2,i)=>a+(i===net.root?0:a2),0)/5*100));draw()})}
   let individual=h('div',right,'','ws-segment');let openOne=b(individual,'Seçili yüzü aç',()=>foldOne(0)),closeOne=b(individual,'Seçili yüzü katla',()=>foldOne(1));openOne.disabled=closeOne.disabled=selected===net.root;
   b(row,'Tam aç',()=>foldTo(0));b(row,'Yarı katla',()=>foldTo(.5));b(row,'Kapat',()=>foldTo(1),'ws-primary');
   b(row,'İçe / dışa: '+(sign===1?'İçe':'Dışa'),()=>{cancel();sign=-sign;render()});b(row,'Görünümü sıfırla',()=>{cam.yaw=-32;cam.pitch=-24;draw()});
   let view=h('div',right,'','ws-segment');for(let [t,y,p] of [['Ön',0,0],['3B',-32,-24],['Sağ',-90,0],['Sol',90,0],['Arka',180,0],['Üst',0,-90],['Alt',0,90]])b(view,t,()=>{cam.yaw=y;cam.pitch=p;draw()});
   let status=h('p',right,'','ws-note');
   function draw(){cubeDrawing(s,net,angles,sign,cam,labels,palette,mark,selected);status.textContent=angles.every((a,i)=>i===net.root||a>.999)?'Küp kapandı. Parmağınla döndürerek yüzleri incele.':'Yüzleri katla veya parmağınla modeli döndür.'}
   dragCamera(s,cam,draw);
   if(mode==='practice'){
    let q=h('section',body,'','sp-panel'),modes=h('div',q,'','ws-segment');
    for(let [k,t] of [['opposite','Karşı yüz'],['neighbors','Komşu yüzler']]){let e=b(modes,t,()=>{practiceKind=k;quiz={i:quiz.i,done:false,picks:[],feedback:''};angles=Array(6).fill(0);render()});active(e,practiceKind===k)}
    let isOpp=practiceKind==='opposite',ask=quiz.i,answers=isOpp?[opposites(net)[ask]]:neighborFaces(net,ask);
    h('h2',q,mark==='pips'&&isOpp?labels[ask]+' numaralı yüzün karşısı hangisi?':faceName(ask)+' yüzün '+(isOpp?'karşısı hangisi?':'dört komşusu hangileri?'));
    let opts=h('div',q,'','ws-segment'),feedback=h('p',q,quiz.feedback,'sp-info');
    function check(){if(quiz.done)return;quiz.done=true;let ok=quiz.picks.length===answers.length&&quiz.picks.every(i=>answers.includes(i));quiz.feedback=(ok?'Doğru! ':'Tekrar inceleyelim. ')+(isOpp?'Karşı yüz: ':'Komşu yüzler: ')+answers.map(faceName).join(', ')+'.';feedback.textContent=quiz.feedback;for(let [i,e] of buttons){e.disabled=true;if(answers.includes(i))e.classList.add('ws-right');else if(quiz.picks.includes(i))e.classList.add('ws-wrong')}if(checkBtn)checkBtn.disabled=true;foldTo(1)}
    let order=Array.from({length:6},(_,i)=>i).filter(i=>i!==ask);if(mark!=='colors')order.sort((a,b)=>labels[a]-labels[b]);
    let checkBtn=null,buttons=[];
    for(let i of order){let choice=b(opts,faceName(i),()=>{if(quiz.done)return;if(isOpp){quiz.picks=[i];check()}else{let p=quiz.picks.indexOf(i);if(p>=0)quiz.picks.splice(p,1);else if(quiz.picks.length<4)quiz.picks.push(i);active(choice,quiz.picks.includes(i));checkBtn.disabled=quiz.picks.length!==4}},'ws-btn sp-answer');if(mark==='colors'){choice.style.borderLeft='6px solid '+palette[i]}active(choice,quiz.picks.includes(i));choice.disabled=quiz.done;if(quiz.done&&answers.includes(i))choice.classList.add('ws-right');else if(quiz.done&&quiz.picks.includes(i))choice.classList.add('ws-wrong');buttons.push([i,choice])}
    if(!isOpp){checkBtn=b(q,'Komşuları kontrol et',check,'ws-primary');checkBtn.disabled=quiz.done||quiz.picks.length!==4}
    b(q,'Yeni alıştırma',()=>{quiz={i:(quiz.i+1+Math.floor(Math.random()*5))%6,done:false,picks:[],feedback:''};angles=Array(6).fill(0);render()})
   }
   draw()
  }render()
 }
 // Solid cube stacks: heights encode every supported cube, even hidden ones.
 const towerExample=()=>[[1,3,0,0],[2,1,2,0],[0,2,1,0],[0,0,0,0]];
 const copyHeights=h=>h.map(r=>r.slice());
 const cubeCount=h=>h.flat().reduce((a,v)=>a+v,0);
 function orthographic(h,which){
  let n=h.length,m=h[0].length;
  if(which==='top')return h.map(r=>r.map(v=>v>0?1:0));
  if(which==='front'||which==='back'){let heights=Array.from({length:m},(_,x)=>Math.max(...h.map(r=>r[x])));if(which==='back')heights.reverse();return Array.from({length:4},(_,i)=>heights.map(v=>v>=4-i?1:0))}
  let heights=h.map(r=>Math.max(...r));if(which==='right')heights.reverse();return Array.from({length:4},(_,i)=>heights.map(v=>v>=4-i?1:0))
 }
 const solidColor=['#6cace6','#4d88ca','#3874b6','#c2dff7','#79b0e0','#6099d3'];
 function exposedFaces(h,limit=4){
  let out=[],exists=(x,y,z)=>y<0||y>=h.length||x<0||x>=h[0].length||z<0?false:z<Math.min(h[y][x],limit);
  for(let y=0;y<h.length;y++)for(let x=0;x<h[y].length;x++)for(let z=0;z<Math.min(h[y][x],limit);z++){
   let cx=x+.5,cy=-z-.5,cz=y+.5;
   for(let [i,dx,dy,dz] of [[0,1,0,0],[1,-1,0,0],[2,0,1,0],[3,0,-1,0],[4,0,0,1],[5,0,0,-1]]){
    if(exists(x+dx,y+dz,z-dy))continue;
    // normal in world coordinates (y points downward).
    let n=[dx,dy,dz],c=[cx+dx*.5,cy+dy*.5,cz+dz*.5],u=dx?[0,0,1]:[1,0,0],v=dy?[0,0,1]:[0,1,0];
    out.push({n,c,u,v,i,cube:[x,y,z]})
   }
  }return out
 }
 function drawStructure(s,h,cam,limit){
  s.replaceChildren();let project=camera(cam.yaw,cam.pitch),f=exposedFaces(h,limit);
  // Include foundation in the fit so adding one cube does not shift the ground off screen.
  let n=h.length,points=[[0,0,0],[n,0,0],[n,0,n],[0,0,n],...f.flatMap(corners)],map=fit(points,project,292,255).map;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)polygon(s,[[x,0,y],[x+1,0,y],[x+1,0,y+1],[x,0,y+1]].map(map),{fill:'#f0f5fa',stroke:'#d0dce8','stroke-width':.8});
  let order=f.filter(v=>project(v.n)[2]>1e-7).sort((a,b)=>project(a.c)[2]-project(b.c)[2]);
  for(let v of order)polygon(s,corners(v).map(map),{fill:solidColor[v.i],stroke:'#395d82','stroke-width':1.15,'stroke-linejoin':'round'})
 }
 function structures(){
  let heights=towerExample(),selected=[1,1],cam={yaw:-35,pitch:-30},limit=4,showCount=false,undo=[];
  let root=screen('Üç Boyutlu Küp Yapıları Atölyesi','sp-structures');h('p',root,'Taban karesine dokun. Küp ekle veya çıkar; sonra modeli farklı yönlerden incele.','ws-lead');
  let body=h('div',root,'','sp-two'),edit=h('article',body,'','sp-panel'),view=h('article',body,'','sp-panel');
  h('h2',edit,'Küp inşa et · Üstten plan');let grid=h('div',edit,'','sp-grid sp-build-grid'),info=h('p',edit,'','ws-note');
  let controls=h('div',edit,'','ws-segment');function change(delta){let [x,y]=selected,n=Math.max(0,Math.min(4,heights[y][x]+delta));if(n===heights[y][x])return;undo.push(copyHeights(heights));heights[y][x]=n;refresh()}
  b(controls,'− Küp çıkar',()=>change(-1));b(controls,'+ Küp ekle',()=>change(1),'ws-primary');
  b(controls,'↶ Geri al',()=>{if(undo.length){heights=undo.pop();refresh()}});b(controls,'Temizle',()=>{undo.push(copyHeights(heights));heights=Array.from({length:4},()=>Array(4).fill(0));refresh()});
  b(controls,'Örnek yapı',()=>{undo.push(copyHeights(heights));heights=towerExample();limit=4;layer.set(4);layerInfo.textContent='Bütün katlar açık.';refresh()});
  let countBtn=b(edit,'Küp sayısını göster',()=>{showCount=!showCount;refresh()}),count=h('p',edit,'','sp-info');
  h('h2',view,'Üç boyutlu model');let stage=h('div',view,'','sp-canvas'),s=svg(stage,'Üç boyutlu küp yapısı');let row=h('div',view,'','ws-segment');
  for(let [t,y,p] of [['3B',-35,-30],['Ön',0,0],['Arka',180,0],['Sağ',-90,0],['Sol',90,0],['Üst',0,-90]])b(row,t,()=>{cam.yaw=y;cam.pitch=p;draw()});
  let layer=range(view,'Görünen katlar',1,4,4,n=>{limit=n;draw();layerInfo.textContent=n===4?'Bütün katlar açık.':'Üst katlar gizlendi; alttaki küpleri incele.'});let layerInfo=h('p',view,'Bütün katlar açık.','ws-note');
  h('h2',root,'Aynı yapının görünüşleri');let projections=h('section',root,'','sp-projections');
  function draw(){drawStructure(s,heights,cam,limit)}
  dragCamera(s,cam,draw);
  function refresh(){grid.replaceChildren();for(let y=0;y<4;y++)for(let x=0;x<4;x++){let e=b(grid,String(heights[y][x]),()=>{selected=[x,y];refresh()},'sp-build-cell');e.style.backgroundColor=heights[y][x]?['','#d9eafa','#a4c9ed','#73ace0','#4b8acb'][heights[y][x]]:'#fff';active(e,selected[0]===x&&selected[1]===y);e.setAttribute('aria-label',(y+1)+'. sıra '+(x+1)+'. sütun, '+heights[y][x]+' küp')}
   info.textContent='Seçili sütun: '+heights[selected[1]][selected[0]]+' küp · En fazla 4 kat.';countBtn.textContent=showCount?'Küp sayısını gizle':'Küp sayısını göster';count.textContent=showCount?'Toplam '+cubeCount(heights)+' küp (gizli destekler dahil).':'Toplamı tahmin et, sonra kontrol et.';draw();projections.replaceChildren();
   for(let [k,t] of [['top','Üstten'],['front','Önden'],['right','Sağdan'],['left','Soldan']]){let card=h('article',projections,'','sp-panel');h('h3',card,t);let g=h('div',card,'','sp-grid sp-projection-grid');let m=orthographic(heights,k);g.style.gridTemplateColumns='repeat('+m[0].length+',1fr)';for(let r of m)for(let v of r){let e=h('span',g);e.className=v?'sp-block-filled':'sp-block-empty'}}
  }refresh()
 }
 // Paper: each layer carries the original cell and its orientation. Folding
 // reflects stack positions; cutting acts on all layers at the selected spot.
 function paperStart(n=8){return Array.from({length:n*n},(_,i)=>({id:i,x:i%n,y:Math.floor(i/n),fx:1,fy:1}))}
 function paperBounds(p){return {x0:Math.min(...p.map(v=>v.x)),x1:Math.max(...p.map(v=>v.x)),y0:Math.min(...p.map(v=>v.y)),y1:Math.max(...p.map(v=>v.y))}}
 function foldPaper(p,dir){
  let r=paperBounds(p),horizontal=dir==='left'||dir==='right',min=horizontal?r.x0:r.y0,max=horizontal?r.x1:r.y1;
  let length=max-min+1;if(length<2||length%2)return null;let hinge=(min+max+1)/2,low=dir==='left'||dir==='up';
  let stationary=[],moving=[];
  for(let v of p){let q={...v},coord=horizontal?q.x:q.y,move=low?coord<hinge:coord>=hinge;if(move){if(horizontal){q.x=2*hinge-1-q.x;q.fx*=-1}else{q.y=2*hinge-1-q.y;q.fy*=-1}moving.push(q)}else stationary.push(q)}
  return {layers:[...stationary,...moving.reverse()],hinge,horizontal,low,dir}
 }
 function paperStacks(p){let m=new Map();for(let v of p){let k=pos(v.x,v.y);if(!m.has(k))m.set(k,[]);m.get(k).push(v)}return m}
 function cutPaper(p,x,y,kind,holes){let h=holes.map(v=>v&&({...v}));for(let v of p.filter(v=>v.x===x&&v.y===y))h[v.id]=kind==='erase'?null:{kind,fx:v.fx,fy:v.fy};return h}
 function paper(){
  let layers=paperStart(),holes=Array(64).fill(null),stack=[],tool='circle',history=[],busy=false;
  let root=screen('Kâğıt Katlama ve Kesme Atölyesi','sp-paper');h('p',root,'Kâğıdı katla, bir delik şekli seç ve kâğıda dokun. Tekrar açıldığında bütün katlardaki izleri gör.','ws-lead');
  let two=h('div',root,'','sp-two'),left=h('article',two,'','sp-panel'),right=h('article',two,'','sp-panel');
  h('h2',left,'Katlanan kâğıt');let scene=h('div',left,'','sp-canvas'),s=svg(scene,'Katlanan kağıt ve kesim alanı','-0.35 -0.35 8.7 8.7');let stat=h('p',left,'','sp-info');
  h('h2',right,'Kâğıt açıldığında');let preview=h('div',right,'','sp-canvas'),p=svg(preview,'Açılmış kağıt ve kesim deseni','-0.35 -0.35 8.7 8.7');let explanation=h('p',right,'Her katmandaki delik açınımda görünür.','ws-note');
  let folds=h('div',root,'','ws-segment sp-paper-folds'),fb=[];
  for(let [d,t] of [['left','Sol → sağ'],['right','Sağ → sol'],['up','Üst ↓ alt'],['down','Alt ↑ üst']])fb.push([d,b(folds,t,()=>doFold(d),'ws-primary')]);
  let actions=h('div',root,'','ws-segment'),unfold=b(actions,'Bir kat aç',()=>undoFold()),unfoldAll=b(actions,'Tam aç',()=>{if(!busy&&stack.length){remember();layers=paperStart();stack=[];draw()}}),undo=b(actions,'↶ Geri al',()=>{if(busy||!history.length)return;let old=history.pop();layers=old.layers;stack=old.stack;holes=old.holes;draw()});
  b(actions,'Sıfırla',()=>{cancel();busy=false;remember();layers=paperStart();holes=Array(64).fill(null);stack=[];draw()});
  h('p',root,'Kesim aracı','sp-kicker');let cutters=h('div',root,'','ws-segment'),buttons=[];
  for(let [k,t] of [['circle','○ Daire'],['square','□ Kare'],['triangle','△ Üçgen'],['erase','⌫ Silgi']])buttons.push([k,b(cutters,t,()=>{tool=k;draw()})]);
  b(cutters,'Örnek: iki kat + delik',()=>{cancel();busy=false;remember();layers=paperStart();stack=[];holes=Array(64).fill(null);for(let d of ['left','up']){let f=foldPaper(layers,d);stack.push({previous:layers,spec:f});layers=f.layers}let r=paperBounds(layers);holes=cutPaper(layers,r.x0,r.y0,'triangle',holes);draw()});
  function remember(){history.push({layers:layers.map(v=>({...v})),stack:stack.slice(),holes:holes.map(v=>v&&({...v}))});if(history.length>60)history.shift()}
  function drawMark(g,x,y,mark,fx=1,fy=1,partial=false){
   if(!mark)return;let a={fill:partial?'#e4ecf2':'#fff',stroke:partial?'#8799ad':'#395676','stroke-width':.045,'stroke-dasharray':partial?'.08 .06':'none','pointer-events':'none'};
   if(mark.kind==='circle')node('circle',g,{cx:x+.5,cy:y+.5,r:.255,...a});
   else if(mark.kind==='square')node('rect',g,{x:x+.22,y:y+.22,width:.56,height:.56,...a});
   else polygon(g,[[0,-.32],[.31,.28],[-.31,.28]].map(([u,v])=>[x+.5+u*mark.fx*fx,y+.5+v*mark.fy*fy]),a)
  }
  function paintPanel(svg,l,interactive,transformSpec=null){
   svg.replaceChildren();let stacks=paperStacks(l);
   let groups=[...stacks.values()];if(transformSpec){let {hinge,horizontal,low}=transformSpec,m=x=>low?(horizontal?x[0].x:x[0].y)<hinge:(horizontal?x[0].x:x[0].y)>=hinge;groups.sort((a,b)=>Number(m(a))-Number(m(b)))}
   for(let members of groups){
    let v=members[0],g=node('g',svg);if(transformSpec){let {hinge,horizontal,low,t}=transformSpec,coord=horizontal?v.x:v.y,move=low?coord<hinge:coord>=hinge;if(move){let c=Math.cos(t*Math.PI);g.setAttribute('transform',horizontal?`translate(${hinge} 0) scale(${c} 1) translate(${-hinge} 0)`:`translate(0 ${hinge}) scale(1 ${c}) translate(0 ${-hinge})`)}}
    let marks=members.filter(m=>holes[m.id]),all=marks.length===members.length;
    let rect=node('rect',g,{x:v.x,y:v.y,width:1,height:1,fill:members.length>1?'#b5d6f3':'#d5e8fa',stroke:'#7e9ab8','stroke-width':.035});
    if(marks.length){let m=marks[marks.length-1];drawMark(g,v.x,v.y,holes[m.id],m.fx,m.fy,!all)}
    if(interactive){rect.setAttribute('role','button');rect.setAttribute('tabindex','0');rect.setAttribute('aria-label',(v.y+1)+'. satır '+(v.x+1)+'. sütun, '+members.length+' kat');let f=()=>{if(busy)return;remember();holes=cutPaper(layers,v.x,v.y,tool,holes);draw()};rect.onclick=f;rect.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();f()}}}
   }
  }
  function draw(){buttons.forEach(([k,e])=>active(e,k===tool));fb.forEach(([d,e])=>e.disabled=busy||!foldPaper(layers,d));unfold.disabled=unfoldAll.disabled=busy||!stack.length;undo.disabled=busy||!history.length;
   paintPanel(s,layers,true);paintPanel(p,paperStart(),false);let r=paperBounds(layers),n=paperStacks(layers).size;stat.textContent=(r.x1-r.x0+1)+' × '+(r.y1-r.y0+1)+' kare · '+64/n+' kat · '+stack.length+' katlama';explanation.textContent=holes.filter(Boolean).length+' delik / kesim izi. Kesik çizgili delik yalnız bazı katmanlardadır.'
  }
  function doFold(dir){if(busy)return;let f=foldPaper(layers,dir);if(!f)return;remember();let prev=layers;busy=true;draw();anim(0,1,650,t=>paintPanel(s,prev,false,{...f,t}),()=>{stack.push({previous:prev,spec:f});layers=f.layers;busy=false;draw()})}
  function undoFold(){if(busy||!stack.length)return;remember();let item=stack.pop();busy=true;draw();anim(1,0,650,t=>paintPanel(s,item.previous,false,{...item.spec,t}),()=>{layers=item.previous;busy=false;draw()})}
  draw()
 }
 return {init:x=>api=x,cancel,cubeNet,structures,paper,NETS,validNet,foldFrames,opposites,standardLabels,corners,orthographic,exposedFaces,cubeCount,paperStart,paperBounds,foldPaper,paperStacks,cutPaper,freeKey,CLASSIC_INDEX,CLASSIC_COLORS,CLASSIC_CELLS,isoNetCorners,neighborFaces,paletteFor,colorName};
})();
