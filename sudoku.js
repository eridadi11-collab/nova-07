'use strict';
// NOVA-07 v2.1 — independent offline Sudoku learning lab.
const NovaSudoku=(()=>{
 let api;
 const LEVELS=[
  {name:'Başlangıç',size:4,blanks:6,logic:1,desc:'4×4 · Şekillerle öğren'},
  {name:'Kolay',size:4,blanks:9,logic:1,desc:'4×4 · Daha az ipucu'},
  {name:'Orta',size:6,blanks:18,logic:2,desc:'6×6 · 2×3 bölgeler'},
  {name:'İleri',size:6,blanks:24,logic:2,desc:'6×6 · Daha çok düşün'},
  {name:'Ekstra',size:9,blanks:45,logic:2,desc:'9×9 · İsteğe bağlı'}
 ];
 const SHAPES=['●','▲','■','◆','★','✚'],SHAPE_NAMES=['Daire','Üçgen','Kare','Elmas','Yıldız','Artı'];
 const COLORS=['#2369b8','#c04535','#18816a','#8752b7','#c5891a','#b64380'];
 const COLOR_NAMES=['Mavi','Kırmızı','Yeşil','Mor','Turuncu','Pembe'];
 const range=n=>Array.from({length:n},(_,i)=>i);
 function shuffle(a,r=Math.random){a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
 const models=new Map();
 function model(n){
  if(models.has(n))return models.get(n);
  const [br,bc]=n===4?[2,2]:n===6?[2,3]:n===9?[3,3]:[0,0];
  if(!br)throw Error('Desteklenmeyen sudoku boyutu');
  const rowOf=range(n*n).map(i=>Math.floor(i/n)),colOf=range(n*n).map(i=>i%n);
  const boxOf=range(n*n).map(i=>Math.floor(rowOf[i]/br)*(n/bc)+Math.floor(colOf[i]/bc));
  const units=Array.from({length:3*n},()=>[]);
  for(let i=0;i<n*n;i++){units[rowOf[i]].push(i);units[n+colOf[i]].push(i);units[2*n+boxOf[i]].push(i)}
  const peers=range(n*n).map(i=>[...new Set([...units[rowOf[i]],...units[n+colOf[i]],...units[2*n+boxOf[i]]])].filter(j=>i!==j));
  const m={n,br,bc,rowOf,colOf,boxOf,units,peers,full:(1<<n)-1};models.set(n,m);return m;
 }
 const bit=v=>1<<(v-1), val=b=>32-Math.clz32(b);
 function initMasks(a,m){
  if(!Array.isArray(a)||a.length!==m.n*m.n)return null;
  let rows=Array(m.n).fill(0),cols=rows.slice(),boxes=rows.slice();
  for(let i=0;i<a.length;i++){let v=a[i];if(!Number.isInteger(v)||v<0||v>m.n)return null;if(!v)continue;let r=m.rowOf[i],c=m.colOf[i],b=m.boxOf[i],k=bit(v);if((rows[r]|cols[c]|boxes[b])&k)return null;rows[r]|=k;cols[c]|=k;boxes[b]|=k}
  return {rows,cols,boxes};
 }
 function maskAt(m,s,i){return m.full&~(s.rows[m.rowOf[i]]|s.cols[m.colOf[i]]|s.boxes[m.boxOf[i]])}
 function countSolutions(a,n,limit=2){
  const m=model(n),s=initMasks(a,m);if(!s)return 0;
  let board=a.slice(),count=0,steps=0,cutoff=false;
  function visit(){
   if(++steps>80000){cutoff=true;return}
   let best=-1,choices=0,min=n+1;
   for(let i=0;i<board.length;i++)if(!board[i]){
    let k=maskAt(m,s,i);if(!k)return;
    let p=k,num=0;while(p){p&=p-1;num++}
    if(num<min){min=num;best=i;choices=k;if(num===1)break}
   }
   if(best<0){count++;return}
   let r=m.rowOf[best],c=m.colOf[best],b=m.boxOf[best];
   while(choices&&count<limit&&!cutoff){let k=choices&-choices;choices^=k;board[best]=val(k);s.rows[r]|=k;s.cols[c]|=k;s.boxes[b]|=k;visit();board[best]=0;s.rows[r]^=k;s.cols[c]^=k;s.boxes[b]^=k}
  }
  visit();return cutoff?limit:count;
 }
 function solved(n,r=Math.random){
  let m=model(n),groups=(parts,width)=>shuffle(range(parts),r).flatMap(g=>shuffle(range(width),r).map(x=>g*width+x));
  let rows=groups(n/m.br,m.br),cols=groups(n/m.bc,m.bc),digits=shuffle(range(n).map(i=>i+1),r);
  return rows.flatMap(y=>cols.map(x=>digits[(y*m.bc+Math.floor(y/m.br)+x)%n]));
 }
 function candidates(a,i,n){
  let m=model(n),used=new Set(m.peers[i].map(j=>a[j]));return range(n).map(x=>x+1).filter(v=>!used.has(v));
 }
 function conflicts(a,n){
  let m=model(n),bad=new Set();
  for(let i=0;i<a.length;i++)if(a[i]&&m.peers[i].some(j=>a[j]===a[i]))bad.add(i);return bad;
 }
 function logicalHint(a,n,allowHidden=true,prefer=-1){
  let m=model(n),s=initMasks(a,m);if(!s)return null;
  let masks=a.map((v,i)=>v?0:maskAt(m,s,i));
  if(a.some((v,i)=>!v&&!masks[i]))return null;
  let singles=[];
  for(let i=0;i<a.length;i++){let k=masks[i];if(k&&!(k&(k-1)))singles.push({i,v:val(k),kind:'naked'})}
  if(singles.length)return singles.find(h=>h.i===prefer)||singles[0];
  if(!allowHidden)return null;
  let hints=[];
  for(let u=0;u<m.units.length;u++){
   let positions=m.units[u],present=positions.reduce((mask,i)=>a[i]?mask|bit(a[i]):mask,0);
   for(let v=1;v<=n;v++){let k=bit(v);if(present&k)continue;let f=positions.filter(i=>masks[i]&k);if(f.length===1)hints.push({i:f[0],v,kind:'hidden',unit:u})}
  }
  return hints.find(h=>h.i===prefer)||hints[0]||null;
 }
 function logicalSolve(a,n,allowHidden){
  let b=a.slice(),hidden=0,steps=0;
  while(b.includes(0)){let h=logicalHint(b,n,allowHidden);if(!h)return {solved:false,hidden,steps};if(h.kind==='hidden')hidden++;b[h.i]=h.v;steps++}
  return {solved:!!initMasks(b,model(n)),hidden,steps};
 }
 function generate(level=0,r=Math.random){
  let L=LEVELS[level]||LEVELS[0],n=L.size,best=null;
  for(let attempt=0;attempt<12;attempt++){
   let solution=solved(n,r),puzzle=solution.slice(),removed=0;
   for(let i of shuffle(range(n*n),r)){
    let old=puzzle[i];puzzle[i]=0;
    if(countSolutions(puzzle,n)!==1||!logicalSolve(puzzle,n,L.logic===2).solved)puzzle[i]=old;
    else if(++removed===L.blanks)break;
   }
   let logic=logicalSolve(puzzle,n,L.logic===2);
   let score=removed*100+(level>=2?Math.min(logic.hidden,8):0);
   if(!best||score>best.score)best={n,puzzle,solution,removed,score,logic};
   if(removed>=L.blanks&&(level<3||logic.hidden>0))break;
  }
  return best;
 }
 function h(tag,p,t='',cl=''){let e=api.el(tag,t||null,p);if(cl)e.className=cl;return e}
 function b(p,t,f,cl='ws-btn'){let e=api.btn(t,f,p);e.type='button';e.className=cl;return e}
 function active(e,v){e.classList.toggle('ws-active',v);e.setAttribute('aria-pressed',String(v))}
 function open(){
  api.clear('Sudoku Atölyesi');let root=api.main;root.className='workshop-screen discovery-screen sudoku-screen';
  let level=0,mode='guided',format='shape',preferred='shape',game,board=[],initial=[],selected=-1,history=[],checked=false,done=false,hint=null,message='',tone='',drag=null;
  h('p',root,'Her satırda, sütunda ve kalın çizgili bölgede her sembol yalnızca bir kez yer alır.','ws-lead');
  let settings=h('div',root,'','su-settings'),levGroup=h('div',settings,'','su-setting');
  h('h2',levGroup,'Seviye');let levels=h('div',levGroup,'','su-levels');
  let levelBtns=LEVELS.map((L,i)=>{let e=b(levels,'',()=>{if(i===level)return;if(!canLeave())return;level=i;format=L.size===9?'number':preferred;newPuzzle()});h('strong',e,L.name);h('small',e,L.desc);return e});
  let options=h('div',settings,'','su-options'),kind=h('div',options,'','su-setting');
  h('h2',kind,'Görünüm');let kinds=h('div',kind,'','ws-segment');
  let formats=[['shape','Şekiller'],['color','Renkler'],['number','Sayılar']].map(([f,t])=>[f,b(kinds,t,()=>{if(game.n===9&&f!=='number')return;format=f;preferred=f;hint=null;message='';tone='';draw()})]);
  let modeBox=h('div',options,'','su-setting');h('h2',modeBox,'Çalışma biçimi');let modes=h('div',modeBox,'','ws-segment');
  let modeBtns=[['guided','Rehberli'],['free','Serbest']].map(([m,t])=>[m,b(modes,t,()=>{mode=m;checked=false;hint=null;message='';tone='';draw()})]);
  let panes=h('div',root,'','su-panes'),left=h('section',panes,'','dc-panel su-board-panel'),right=h('section',panes,'','dc-panel su-control-panel');
  let headline=h('div',left,'','su-head');let title=h('h2',headline,'');let progress=h('span',headline,'','su-progress');let grid=h('div',left,'','su-grid');grid.setAttribute('aria-label','Sudoku tablosu');
  let legend=h('div',left,'','su-legend');h('span',legend,'▧ Verilen hücre');h('span',legend,'□ Boş hücre');h('span',legend,'▣ Seçili hücre');
  let completed=h('p',left,'','su-completed');completed.hidden=true;completed.setAttribute('role','status');
  h('h2',right,'Sembol seç');h('p',right,'Önce bir hücreye, sonra sembole dokun. İstersen sembolü hücreye sürükle.','su-instructions');
  let pal=h('div',right,'','su-palette');
  let available=h('div',right,'','su-available');let actions=h('div',right,'','su-actions');
  let erase=b(actions,'⌫ Sil',()=>put(selected,0)),undo=b(actions,'↶ Geri al',()=>{let old=history.pop();if(old){board=old.board;selected=old.selected;changed();draw()}});
  let hintBtn=b(actions,'İpucu',showHint),check=b(actions,'Kontrol et',checkBoard,'ws-primary');
  let help=h('div',right,'','su-help');h('h3',help,'Düşünme ipucu');let status=h('p',help,'','su-status');status.setAttribute('aria-live','polite');let apply=b(help,'İpucunu uygula',()=>{if(hint&&board[hint.i]===0)put(hint.i,hint.v)});apply.hidden=true;
  let footer=h('div',right,'','su-actions'),reset=b(footer,'Baştan başla',()=>{if(!canLeave())return;board=initial.slice();history=[];selected=board.indexOf(0);changed();draw()}),next=b(footer,'Yeni sudoku ↻',()=>{if(canLeave())newPuzzle()},'ws-primary');
  let cells=[],palette=[];
  function label(v){return v?format==='shape'?SHAPE_NAMES[v-1]:format==='color'?COLOR_NAMES[v-1]:String(v):'boş'}
  function makeSymbol(e,v){
   e.replaceChildren();if(!v)return;
   let s=h('span',e,format==='shape'?SHAPES[v-1]:format==='number'?String(v):'','su-symbol'+(format==='color'?' su-color':''));
   s.setAttribute('aria-hidden','true');if(format!=='number'){s.style.color=COLORS[v-1];if(format==='color')s.style.backgroundColor=COLORS[v-1]}
  }
  function canLeave(){return done||!board.some((v,i)=>v!==initial[i])||window.confirm('Bu sudoku tamamlanmadı. Yeni çalışmaya geçilsin mi?')}
  function newPuzzle(){
   let previous=game?.puzzle?.join(',');
   game=generate(level);for(let tries=0;tries<3&&game.puzzle.join(',')===previous;tries++)game=generate(level);
   initial=game.puzzle.slice();board=initial.slice();history=[];selected=board.indexOf(0);changed();build();draw();
  }
  function changed(){checked=false;hint=null;message='';tone='';done=board.every((v,i)=>v===game.solution[i]);if(done){message='Harika! Bütün satırlar, sütunlar ve bölgeler doğru.';tone='success'}}
  function selectCell(i,focus=false){
   if(i<0||i>=board.length)return;selected=i;hint=null;if(!done){message='';tone=''}draw();if(focus)cells[i].focus();
  }
  function put(i,v){
   if(done||i<0||i>=board.length||initial[i]||v<0||v>game.n||board[i]===v)return;
   history.push({board:board.slice(),selected:i});if(history.length>150)history.shift();board[i]=v;selected=i;changed();draw();
  }
  function build(){
   let {n}=game,m=model(n);grid.replaceChildren();grid.style.setProperty('--su-n',n);grid.dataset.size=n;cells=[];
   for(let i=0;i<n*n;i++){
    let r=m.rowOf[i],c=m.colOf[i],e=b(grid,'',()=>selectCell(i),'su-cell');
    e.dataset.sudokuCell=i;
    if(c%m.bc===0&&c>0)e.classList.add('su-left-line');if(r%m.br===0&&r>0)e.classList.add('su-top-line');
    e.onkeydown=ev=>{
     let k=ev.key,next=i;
     if(k==='ArrowLeft')next=i%n?i-1:i;
     else if(k==='ArrowRight')next=i%n<n-1?i+1:i;
     else if(k==='ArrowUp')next=i>=n?i-n:i;
     else if(k==='ArrowDown')next=i+n<n*n?i+n:i;
     else if(k==='Backspace'||k==='Delete'||k==='0'){ev.preventDefault();put(i,0);return}
     else if(/^[1-9]$/.test(k)&&+k<=n){ev.preventDefault();put(i,+k);return}else return;
     ev.preventDefault();selectCell(next,true);
    };
    cells.push(e);
   }
   pal.replaceChildren();palette=[];
   for(let v=1;v<=n;v++){
    let e=b(pal,'',()=>{if(e._dragged){e._dragged=false;return}put(selected,v)},'su-palette-choice');e.dataset.value=v;
    e.onpointerdown=ev=>{e._dragged=false;if(e.disabled||ev.button!==0)return;drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,v,moved:false,target:-1};e.setPointerCapture?.(ev.pointerId)};
    e.onpointermove=ev=>{
     if(drag?.id!==ev.pointerId)return;if(Math.hypot(ev.clientX-drag.x,ev.clientY-drag.y)>8)drag.moved=true;if(!drag.moved)return;
     let target=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-sudoku-cell]'),i=target&&grid.contains(target)?Number(target.dataset.sudokuCell):-1;
     if(drag.target!==i){if(drag.target>=0)cells[drag.target].classList.remove('su-drop');drag.target=i;if(i>=0&&!initial[i])cells[i].classList.add('su-drop')}
    };
    function endDrag(ev,drop){
     if(drag?.id!==ev.pointerId)return;let d=drag;drag=null;if(d.target>=0)cells[d.target].classList.remove('su-drop');
     if(d.moved){e._dragged=true;if(drop){let target=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-sudoku-cell]');if(target&&grid.contains(target))put(Number(target.dataset.sudokuCell),v)}}
     try{e.releasePointerCapture?.(ev.pointerId)}catch{}
    }
    e.onpointerup=ev=>endDrag(ev,true);e.onpointercancel=e.onlostpointercapture=ev=>endDrag(ev,false);
    palette.push(e);
   }
  }
  function checkBoard(){
   if(done)return;checked=true;hint=null;let bad=board.filter((v,i)=>v&&v!==game.solution[i]).length;
   if(bad){message=bad+' hücreyi yeniden düşün. İşaretlenen yerleri satır, sütun ve bölgeyle karşılaştır.';tone='error'}
   else{let blanks=board.filter(v=>!v).length;message='Şu ana kadarki yerleştirmeler doğru. '+blanks+' boş hücre kaldı.';tone='success'}draw();
  }
  function showHint(){
   if(done)return;checked=false;hint=null;
   let wrong=board.findIndex((v,i)=>v&&v!==game.solution[i]);if(wrong>=0){selected=wrong;checked=true;message='Önce bu hücreyi yeniden düşün. Gerekirse silip satırını, sütununu ve bölgesini kontrol et.';tone='error';draw();return}
   hint=logicalHint(board,game.n,true,selected);if(!hint){message='Önce boş hücrelerin satırlarını, sütunlarını ve bölgelerini incele.';tone='';draw();return}
   selected=hint.i;let n=game.n,loc=(Math.floor(hint.i/n)+1)+'. satır, '+(hint.i%n+1)+'. sütun';
   if(hint.kind==='naked')message=loc+': Buraya yalnızca '+label(hint.v)+' uyuyor. Diğer semboller satır, sütun veya bölgede zaten var.';
   else{let u=hint.unit,where=u<n?'satırda':u<2*n?'sütunda':'bölgede';message=loc+': Bu '+where+' '+label(hint.v)+' sadece bu boş hücreye yerleşebilir.'}
   tone='hint';draw();
  }
  function draw(){
   let {n}=game,m=model(n),bad=mode==='guided'||checked?conflicts(board,n):new Set(),wrong=checked?new Set(range(n*n).filter(i=>board[i]&&board[i]!==game.solution[i])):new Set(),relevant=selected>=0?new Set(m.peers[selected]):new Set();
   levelBtns.forEach((e,i)=>active(e,i===level));formats.forEach(([f,e])=>{e.disabled=n===9&&f!=='number';active(e,format===f)});modeBtns.forEach(([k,e])=>active(e,mode===k));
   title.textContent=n+' × '+n+' Sudoku';let filled=initial.reduce((a,v,i)=>a+Number(!v&&board[i]>0),0);
   progress.textContent=filled+' / '+game.removed+' hücre';completed.hidden=!done;completed.textContent=done?'✓ Sudoku tamamlandı! Yeni bir bulmaca çözebilirsin.':'';
   cells.forEach((e,i)=>{
    makeSymbol(e,board[i]);e.classList.toggle('su-given',!!initial[i]);e.classList.toggle('su-peer',mode==='guided'&&relevant.has(i));e.classList.toggle('su-selected',selected===i);e.classList.toggle('su-bad',bad.has(i)||wrong.has(i));e.classList.toggle('su-hint-cell',hint?.i===i);
    e.setAttribute('aria-pressed',String(selected===i));e.setAttribute('aria-label',(m.rowOf[i]+1)+'. satır, '+(m.colOf[i]+1)+'. sütun, '+label(board[i])+(initial[i]?', verilen':', düzenlenebilir')+(bad.has(i)||wrong.has(i)?', yeniden kontrol et':''));
   });
   let editable=selected>=0&&!initial[selected]&&!done,opts=editable?candidates(board,selected,n):[];
   palette.forEach((e,i)=>{makeSymbol(e,i+1);e.setAttribute('aria-label',label(i+1));e.disabled=done;let possible=opts.includes(i+1);e.classList.toggle('su-possible',mode==='guided'&&editable&&possible);e.classList.toggle('su-unlikely',mode==='guided'&&editable&&!possible)});
   available.hidden=mode!=='guided'||done;available.textContent=!editable?'Verilen hücreler değişmez. Boş veya kendi doldurduğun bir hücreyi seç.':opts.length?'Bu hücreye şu anda uyabilecekler: '+opts.map(label).join(', ')+'.':'Bu hücreye hiçbir sembol uymuyor; yakınındaki yerleştirmeleri yeniden düşün.';
   erase.disabled=!editable||!board[selected];undo.disabled=!history.length;hintBtn.disabled=done;check.disabled=done;apply.hidden=!hint||done;reset.disabled=!history.length&&!done;
   status.textContent=message||(done?'Harika! Sudoku tamamlandı.':mode==='guided'&&bad.size?'Aynı sembol iki kez kullanılmış. Kırmızı işaretli hücreleri karşılaştır.':mode==='guided'?'Bir boş hücre seç. Kalın çizgiler bölge sınırlarını gösterir.':'Süre yok. Hazır olduğunda Kontrol et düğmesine dokun.');
   status.dataset.tone=tone||(!checked&&mode==='guided'&&bad.size?'error':'');
  }
  newPuzzle();
 }
 return {init:x=>api=x,open,model,generate,solved,countSolutions,candidates,conflicts,logicalHint,logicalSolve,LEVELS};
})();
