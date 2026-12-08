'use strict';
const $=s=>document.querySelector(s), main=$('#main'), enc=new TextEncoder(), dec=new TextDecoder();let key=null,data=null,session=null;const STORE='nova07.v1', LETTERS='ABCDEF';const bytes=n=>crypto.getRandomValues(new Uint8Array(n));const b64=a=>{let parts=[];for(let i=0;i<a.length;i+=32768)parts.push(String.fromCharCode(...a.subarray(i,i+32768)));return btoa(parts.join(''))};const un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));let salt,timer;const el=(tag,t,parent=main)=>{let e=document.createElement(tag);if(t!=null)e.textContent=t;parent.append(e);return e};const btn=(t,f,p=main)=>{let e=el('button',t,p);e.onclick=f;return e};const clear=t=>{clearInterval(timer);main.className="";main.replaceChildren();el('h1',t)};const input=(placeholder,type='text')=>{let e=el('input');e.placeholder=placeholder;e.type=type;e.setAttribute('aria-label',placeholder);return e};const msg=t=>el('p',t);async function derive(p,s){let k=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:s,iterations:600000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}let deviceMode=false;
const DEVICE_KEY='nova07.device-key';
async function sealWith(k,sa,device=false){
 let iv=bytes(12),cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},k,enc.encode(JSON.stringify(data))));
 return JSON.stringify(device?{v:2,mode:'device',iv:b64(iv),cipher:b64(cipher)}:{v:1,salt:b64(sa),iv:b64(iv),cipher:b64(cipher)})
}
async function seal(){return sealWith(key,salt,deviceMode)}
let dbPromise;
function openDB(){if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{let r=indexedDB.open('nova07-private',1);r.onupgradeneeded=()=>r.result.createObjectStore('vault');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('Yerel veri deposu açılamadı.'));r.onblocked=()=>reject(Error('Diğer NOVA-07 sekmelerini kapatıp tekrar açın.'))});return dbPromise}
async function dbRead(id){let db=await openDB();return new Promise((resolve,reject)=>{let r=db.transaction('vault','readonly').objectStore('vault').get(id);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('Kayıt okunamadı.'))})}
async function readStore(){return (await dbRead(STORE))??localStorage.getItem(STORE)}
async function save(){let payload=await seal(),db=await openDB();await new Promise((resolve,reject)=>{let tx=db.transaction('vault','readwrite'),os=tx.objectStore('vault');os.put(payload,STORE);if(deviceMode)os.put(key,DEVICE_KEY);tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(Error('Kayıt yapılamadı. Cihazda yeterli alan olup olmadığını denetleyin.'))});try{localStorage.removeItem(STORE)}catch{}}
async function pinHash(p,s){let k=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveBits']);return b64(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:s,iterations:600000,hash:'SHA-256'},k,256)))}
function checkData(x){if(!x||!Array.isArray(x.packs)||!Array.isArray(x.results))throw Error('Kayıt biçimi tanınamadı.');return x}
async function openDeviceVault(r){if(r.v!==2||r.mode!=='device')throw Error('Kayıt biçimi tanınamadı.');let k=await dbRead(DEVICE_KEY);if(!k)throw Error('Cihaza ait anahtar bulunamadı. Kayıtlar değiştirilmedi.');let d=checkData(JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un(r.iv)},k,un(r.cipher)))));key=k;data=d;deviceMode=true}
async function createDeviceVault(d){data=checkData(d);key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);deviceMode=true;await save()}
let loginFailures=0,loginUntil=0;
async function migrateLegacy(r,pass){let k=await derive(pass,un(r.salt));let d=checkData(JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un(r.iv)},k,un(r.cipher)))));await createDeviceVault(d)}
function migrationScreen(r){
 clear('Tek seferlik geçiş');main.className='auth-screen';msg('Önceki şifreli testler ve sonuçlar korunacak. Mevcut uygulama parolanı son kez gir. Bundan sonra çalışma alanı parolasız açılır.');
 let p=input('Eski uygulama parolası','password');p.autocomplete='current-password';
 let status=msg('');status.setAttribute('role','status');
 let b=btn('Geçişi tamamla',async()=>{if(Date.now()<loginUntil){status.textContent='Bir dakika bekleyin.';return}
 b.disabled=true;status.textContent='Kayıtlar taşınıyor…';try{await migrateLegacy(r,p.value);loginFailures=0;home()}catch(e){data=key=null;deviceMode=false;if(++loginFailures>=5){loginUntil=Date.now()+60000;loginFailures=0}status.textContent='Parola yanlış veya geçiş tamamlanamadı. Eski kayıtlar silinmedi.';b.disabled=false}});
}
async function login(){key=data=session=null;deviceMode=false;$('#lock').hidden=true;clear('Çalışma alanı açılıyor…');main.className='auth-screen';try{
 let raw=await readStore();
 if(!raw){await createDeviceVault({pinSalt:null,pinHash:null,packs:[],results:[]});home();return}
 let r=JSON.parse(raw);
 if(r.v===1){migrationScreen(r);return}
 await openDeviceVault(r);home()
 }catch(e){key=data=null;deviceMode=false;clear('Kayıt açılamadı');main.className='auth-screen';msg('Mevcut kayıtlar değiştirilmedi. '+(e.message||'Tekrar deneyin.'));btn('Tekrar dene',login)}
}
$('#lock').onclick=home;
function completedResult(p){
 // New records use stable package IDs; older versions stored title and total only.
 return data.results.slice().reverse().find(r=>r.packId===p.id||(!r.packId&&r.title===p.title&&r.total===p.questions.length&&data.packs.filter(x=>x.title===p.title&&x.questions.length===p.questions.length).length===1));
}
function isCompleted(p){return typeof p.completionOverride==='boolean'?p.completionOverride:!!completedResult(p)}
function restoreCompletion(p,previous){if(previous===undefined)delete p.completionOverride;else p.completionOverride=previous}
async function setCompletion(p,value){const previous=p.completionOverride;p.completionOverride=value;try{await save()}catch(e){restoreCompletion(p,previous);throw e}}
async function deletePack(p){const i=data.packs.indexOf(p);if(i<0)throw Error('Test bulunamadı.');data.packs.splice(i,1);try{await save()}catch(e){data.packs.splice(i,0,p);throw e}}
const LEVELS=[[0,'Meraklı Zihin'],[100,'Minik Kâşif'],[250,'Dikkat Ustası'],[500,'Yetenek Kâşifi'],[1000,'Örüntü Ustası'],[1750,'Mantık Ustası'],[2750,'Zihin Ustası'],[4000,'NOVA Uzmanı'],[6000,'NOVA Yıldızı'],[8500,'NOVA Zirvesi']];
const AVATARS=[['rocket','🚀','Roket'],['planet','🪐','Gezegen'],['star','⭐','Yıldız'],['moon','🌙','Ay'],['comet','☄️','Kuyruklu yıldız'],['ufo','🛸','Uzay aracı'],['fox','🦊','Tilki'],['owl','🦉','Baykuş'],['panda','🐼','Panda'],['koala','🐨','Koala'],['penguin','🐧','Penguen'],['butterfly','🦋','Kelebek'],['cat','🐱','Kedi'],['dog','🐶','Köpek'],['lion','🦁','Aslan'],['tiger','🐯','Kaplan'],['dolphin','🐬','Yunus'],['turtle','🐢','Kaplumbağa'],['robot','🤖','Robot'],['bulb','💡','Ampul'],['telescope','🔭','Teleskop'],['puzzle','🧩','Yapboz'],['rainbow','🌈','Gökkuşağı'],['diamond','💎','Elmas']];
function newProfile(){return {v:1,name:'NOVA Kâşifi',avatar:'rocket',entries:[],reviewAwards:[],improved:false,legacyChampion:false}}
function packKey(id){return 'id:'+id}
function legacyKey(title,total){return 'legacy:'+JSON.stringify([title,total])}
function keyForResult(r){
 if(typeof r.packId==='string'&&r.packId)return packKey(r.packId);
 let matches=data.packs.filter(p=>p.title===r.title&&p.questions.length===r.total);
 if(matches.length===1)return packKey(matches[0].id);
 const known=[...new Set(data.results.filter(x=>x.title===r.title&&x.total===r.total&&typeof x.packId==='string'&&x.packId).map(x=>x.packId))];
 return matches.length===0&&known.length===1?packKey(known[0]):legacyKey(r.title,r.total)
}
function entryXP(e){return e.best*10+20+(e.perfect?30:0)}
function totalXP(p=ensureProfile()){return p.entries.reduce((n,e)=>n+entryXP(e),0)+reviewXP(p)}
function addEarning(profile,r){
 if(!Number.isInteger(r.total)||r.total<1||!Number.isFinite(r.correct))return 0;
 const correct=Math.max(0,Math.min(r.total,Math.trunc(r.correct)));
 const key=keyForResult(r),oldKey=legacyKey(r.title,r.total);
 let index=profile.entries.findIndex(e=>e.key===key);
 // A previously deleted legacy pack may return with a stable ID; retain its prior awards.
 if(index<0&&key.startsWith('id:'))index=profile.entries.findIndex(e=>e.key===oldKey);
 let previous=index<0?null:profile.entries[index];
 let entry={key:key.startsWith('id:')?key:(previous?.key||key),title:String(r.title||'Test'),total:r.total,best:Math.max(correct,previous?.best||0),perfect:correct===r.total||!!previous?.perfect};
 if(previous&&previous.total!==r.total){
  // Same package identity: never grant a second completion/perfect bonus.
  entry.total=Math.max(previous.total,r.total);entry.best=Math.min(entry.total,entry.best)
 }
 if(index<0)profile.entries.push(entry);else {if(entry.best>previous.best)profile.improved=true;profile.entries[index]=entry;}
 return Math.max(0,entryXP(entry)-(previous?entryXP(previous):0))
}
function ensureProfile(){
 if(data.profile&&data.profile.v===1&&Array.isArray(data.profile.entries)){
  let p=data.profile;
  if(!Array.isArray(p.reviewAwards))p.reviewAwards=[];
  if(typeof p.improved!=='boolean')p.improved=false;
  if(typeof p.legacyChampion!=='boolean')p.legacyChampion=p.entries.reduce((n,e)=>n+e.best,0)>=100;
  return p
 }
 const profile=newProfile();
 for(const r of data.results)addEarning(profile,r);
 data.profile=profile;return profile
}
function levelInfo(xp){let i=0;for(let n=1;n<LEVELS.length;n++)if(xp>=LEVELS[n][0])i=n;else break;let next=LEVELS[i+1];return {number:i+1,title:LEVELS[i][1],next:next?.[0],percent:next?Math.min(100,Math.max(0,(xp-LEVELS[i][0])/(next[0]-LEVELS[i][0])*100)):100}}
function badgesFor(p=ensureProfile()){
 const entries=p.entries,correct=entries.reduce((n,e)=>n+e.best,0),fixed=p.reviewAwards.filter(a=>a.first).length;
 const good=(regex)=>entries.some(e=>e.total>=10&&e.best/e.total>=.8&&regex.test(e.title.toLocaleLowerCase('tr-TR')));
 const badge=(icon,title,desc,earned,group)=>({icon,title,desc,earned:!!earned,group});
 let out=[];
 for(let [i,t,n] of [['🚩','İlk Adım',1],['🌱','Gelişen Zihin',5],['🔥','Azimli Zihin',10],['🧭','Büyük Kâşif',20],['🚀','NOVA Yolcusu',30],['🌌','Galaksi Kâşifi',50]])out.push(badge(i,t,n+' farklı testi tamamla.',entries.length>=n,'Çalışma ve deneyim'));
 out.push(badge('🎯','Tam İsabet','Bir testte tüm soruları doğru cevapla.',entries.some(e=>e.perfect),'Başarı'));
 for(let [i,t,n] of [['🥉','Bronz Başarı',50],['🥈','Gümüş Başarı',100],['🥇','Altın Başarı',250],['💎','Elmas Zihin',500],['🏆','NOVA Şampiyonu',1000]])out.push(badge(i,t,n+' doğru (farklı testlerin en iyi sonuçlarının toplamı).'+(t==='NOVA Şampiyonu'&&p.legacyChampion?' (v0.9 hakkın korundu.)':''),correct>=n||(t==='NOVA Şampiyonu'&&p.legacyChampion),'Başarı'));
 for(let [i,t,re] of [['🔷','Şekil Ustası',/şekil|desen|görsel|uzam/],['🧩','Desen Ustası',/desen/],['🔄','Örüntü Ustası',/örüntü|seri tamamlama/],['🪞','Simetri Ustası',/simetri|ayna/],['🧠','Hafıza Ustası',/hafıza|bellek/],['💡','Güçlü Mantık',/mantık|akıl yürütme|örüntü|seri tamamlama/]])out.push(badge(i,t,'İlgili en az 10 soruluk testte %80 başarı.',good(re),'Yetenek alanları'));
 for(let [i,t,n] of [['🌟','Yeni Başlangıç',1],['🔑','Çözüm Avcısı',5],['🛡️','Pes Etmeyen',10],['🎓','Öğrenme Ustası',25]])out.push(badge(i,t,n+' farklı yanlış soruyu düzelt.',fixed>=n,'Öğrenme ve gelişim'));
 out.push(badge('📈','Kendini Aş','Önceki en iyi test sonucunu geliştir.',p.improved,'Öğrenme ve gelişim'),badge('👑','NOVA Zirvesi','Seviye 10’a ulaş.',levelInfo(totalXP(p)).number===10,'Öğrenme ve gelişim'));
 return out
}
function profileStats(){let attempts=0,total=0,correct=0;
 for(const r of data.results)if(Number.isInteger(r.total)&&r.total>0&&Number.isFinite(r.correct)){attempts++;total+=r.total;correct+=Math.max(0,Math.min(r.total,Math.trunc(r.correct)))}
 return {attempts,total,correct,other:total-correct,rate:total?Math.round(correct/total*100):null}
}
function renderProfile(parent=main,compact=false){
 let p=ensureProfile(),xp=totalXP(p),level=levelInfo(xp),badges=badgesFor(p);
 let box=el('section',null,parent);box.className='profile-card';
 let top=el('div',null,box);top.className='profile-head';
 let avatar=el('span',(AVATARS.find(a=>a[0]===p.avatar)||AVATARS[0])[1],top);avatar.className='profile-avatar';avatar.setAttribute('aria-hidden','true');
 let who=el('div',null,top);who.className='profile-who';el('strong',p.name||'NOVA Kâşifi',who);
 el('span','Seviye '+level.number+' · '+level.title,who).className='level-caption';
 let score=el('div',null,top);score.className='profile-xp';el('strong',xp.toLocaleString('tr-TR'),score);el('span','XP',score);
 let track=el('div',null,box);track.className='xp-track';track.setAttribute('role','progressbar');track.setAttribute('aria-label','Seviye ilerlemesi');track.setAttribute('aria-valuemin',0);track.setAttribute('aria-valuemax',100);track.setAttribute('aria-valuenow',Math.round(level.percent));el('span',null,track).style.width=level.percent+'%';
 let detail=el('div',null,box);detail.className='profile-detail';
 el('span',level.next?('Sonraki seviyeye '+(level.next-xp).toLocaleString('tr-TR')+' XP'):'En yüksek seviyedesin!',detail);
 el('span',badges.filter(b=>b.earned).length+' / '+badges.length+' rozet',detail);
 if(compact)btn('Profilim →',profileScreen,box).className='profile-link';
 return box
}
function profileScreen(){
 clear('Profilim');main.className='profile-screen';renderProfile();
 let st=profileStats(),stats=el('div');stats.className='profile-stats';
 for(let [label,value] of [['Test denemesi',st.attempts],['Çözülen soru',st.total],['Doğru cevap',st.correct],['Yanlış / boş',st.other],['Başarı oranı',st.rate===null?'—':'%'+st.rate]]){let card=label==='Yanlış / boş'?btn(null,openMistakes,stats):el('div',null,stats);el('strong',String(value),card);el('span',label,card);if(label==='Yanlış / boş'){card.className='wrong-stat';el('span','Soruları incele →',card)}}
 renderLearning();
 el('h2','Rozetler');let group='',grid;
 for(let b of badgesFor()){if(b.group!==group){group=b.group;el('h3',group);grid=el('div');grid.className='badge-grid'}let card=el('div',null,grid);card.className='badge-card '+(b.earned?'earned':'pending');el('span',b.icon,card).className='badge-icon';el('strong',b.title,card);el('span',b.desc,card).className='badge-desc';el('span',b.earned?'Kazanıldı ✓':'Henüz kazanılmadı',card).className='badge-state'}
 el('h2','Puanlar nasıl kazanılır?');
 msg('İlk tamamlanan test +20 XP, en iyi sonuca eklenen her doğru +10 XP, ilk tam doğru sonuç +30 XP. Tekrar çözmek puan kaybettirmez. Hız için ek puan yok. Yanlış sorunun ilk doğru tekrarında +5 XP, en az 24 saat sonra öğrenildi olduğunda +10 XP (her soru için bir kez).');
 msg('Üst istatistikler tamamlanan normal testleri içerir. Soru geçmişi ve tekrar sonuçları ayrı izlenir; eski sürümde soru ayrıntıları kaydedilmedi.');
 btn('Çalışma alanına dön',home).className='secondary-button'
}
async function editProfile(name,avatar){
 let p=ensureProfile(),previous=data.profile;name=String(name).trim().slice(0,40);
 if(!name)throw Error('Profil adı boş olamaz.');
 if(!AVATARS.some(a=>a[0]===avatar))throw Error('Geçerli bir simge seçin.');
 data.profile={...p,name,avatar};try{await save()}catch(e){data.profile=previous;throw e}
}
async function resetProgress(mode){
 const oldProfile=ensureProfile(),oldHistory=history(),oldResults=data.results,oldPacks=data.packs,oldOverrides=oldPacks.map(p=>p.completionOverride);
 if(mode==='points'){data.profile={...oldProfile,entries:[],reviewAwards:[],improved:false,legacyChampion:false}}
 else if(mode==='statuses'){data.packs.forEach(p=>p.completionOverride=false)}
 else if(mode==='profile'){data.profile=newProfile();data.questionHistory=[];data.results=[];data.packs.forEach(p=>p.completionOverride=false)}
 else if(mode==='packs'){data.packs=[]}
 else throw Error('Geçersiz işlem.');
 try{await save()}catch(e){data.profile=oldProfile;data.questionHistory=oldHistory;data.results=oldResults;data.packs=oldPacks;oldPacks.forEach((p,i)=>restoreCompletion(p,oldOverrides[i]));throw e}
}
function home(){
 session=null;clear('Çalışma alanı');main.className='workspace';renderProfile(main,true);let c=reviewCounts();let reviewLink=btn('↻ Yanlış sorularım · '+(c.needed+c.developing)+' tekrar bekliyor',openMistakes);reviewLink.className='home-review';let welcome=msg('Bugün hangi testi çözmek istersin?');welcome.className='welcome';
 const items=data.packs.map(p=>({p,result:isCompleted(p)}));
 if(items.length){
  const completed=items.filter(x=>x.result).length;
  let summary=el('div',null);summary.className='pack-summary';
  el('span','✓ '+completed+' tamamlandı',summary).className='summary-done';
  el('span',(items.length-completed)+' çözülmedi',summary).className='summary-new';
  let progress=el('div',null);progress.className='progress-track';progress.setAttribute('role','progressbar');progress.setAttribute('aria-label','Tamamlanan testler');progress.setAttribute('aria-valuenow',completed);progress.setAttribute('aria-valuemax',items.length);progress.setAttribute('aria-valuemin',0);let fill=el('span',null,progress);fill.style.width=(100*completed/items.length)+'%';
  let list=el('div',null);list.className='pack-list';
  for(let {p,result} of items){
   let b=btn(null,()=>start(p),list);b.className='pack-button '+(result?'pack-done':'pack-new');
   let name=el('span',p.title,b);name.className='pack-name';
   let meta=el('span',p.questions.length+' soru',b);meta.className='pack-meta';
   let status=el('span',result?'✓ Tamamlandı':'Çözülmedi',b);status.className='pack-status';
   b.setAttribute('aria-label',p.title+', '+p.questions.length+' soru, '+(result?'tamamlandı, tekrar çöz':'çözülmedi'));
  }
 }else msg('Henüz soru paketi yok. Veli panelinden ekleyin.');
 btn('Veli paneli',gate).className='parent-button';
}let failures=0,until=0;
function pinInput(title){let p=input(title,'password');p.inputMode='numeric';p.maxLength=6;p.autocomplete='off';return p}
function gate(){
 clear('Veli paneli');main.className='auth-screen';msg('Testleri yönetmek ve sonuçları görmek için veli PIN kodunu gir.');
 if(!data.pinHash){setupPin();return}
 let p=pinInput('Veli PIN (6 rakam)'),status=msg('');status.setAttribute('role','status');
 let enter=btn('Veli panelini aç',async()=>{if(Date.now()<until){status.textContent='Bir dakika bekleyin.';return}if(!/^\d{6}$/.test(p.value)){status.textContent='6 rakamlı PIN girin.';return}
 enter.disabled=true;try{const ok=await pinHash(p.value,un(data.pinSalt))===data.pinHash;if(!main.contains(p))return;if(ok){failures=0;admin()}else{if(++failures>=5){until=Date.now()+60000;failures=0}status.textContent='PIN yanlış.'}}catch(e){status.textContent='PIN kontrolü yapılamadı.'}finally{enter.disabled=false}});
 btn('Çalışma alanına dön',home).className='secondary-button';
}
function setupPin(){clear('Veli PIN kurulumu');main.className='auth-screen';msg('Yalnızca ilk kullanımda: Veli paneli için 6 rakamlı bir PIN belirleyin. Çocuk çalışma alanına parolasız girebilir.');pinForm(false)}
function pinForm(change){
 let old=change?pinInput('Mevcut veli PIN'):null;
 let a=pinInput('Yeni veli PIN (6 rakam)'),b=pinInput('Yeni PIN tekrar'),status=msg('');status.setAttribute('role','status');
 let submit=btn('PIN kaydet',async()=>{
 if(!/^\d{6}$/.test(a.value)||a.value!==b.value){status.textContent='PIN 6 rakam olmalı ve tekrar ile eşleşmeli.';return}
 submit.disabled=true;back.disabled=true;$('#update').disabled=true;
 let prevSalt=data.pinSalt,prevHash=data.pinHash;
 try{if(change&&(await pinHash(old.value,un(prevSalt)))!==prevHash)throw Error('Mevcut PIN yanlış.');
 let ps=bytes(16);let ph=await pinHash(a.value,ps);data.pinSalt=b64(ps);data.pinHash=ph;await save();admin('Veli PIN kodu kaydedildi.')}
 catch(e){data.pinSalt=prevSalt;data.pinHash=prevHash;status.textContent=e.message;submit.disabled=false;back.disabled=false}
 finally{$('#update').disabled=false}
 });
 let back=btn('Vazgeç',change?()=>admin():home);back.className='secondary-button';
}
function changePin(){clear('Veli PIN kodunu değiştir');main.className='auth-screen';pinForm(true)}
function validImage(o){return Number.isFinite(o.width)&&o.width>0&&o.width<=4096&&Number.isFinite(o.height)&&o.height>0&&o.height<=4096&&typeof o.src==='string'&&o.src.length<=5000000&&/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(o.src)}
function validate(p){if(!p||typeof p.id!=='string'||typeof p.title!=='string'||!Array.isArray(p.questions)||!p.questions.length||p.questions.length>500)throw Error('Geçersiz paket');for(let [i,q] of p.questions.entries()){let prefix=`${i+1}. soru: `;if(!q||typeof q.prompt!=='string'||!Array.isArray(q.options)||![4,6].includes(q.options.length)||!Number.isInteger(q.answer)||q.answer<0||q.answer>=q.options.length)throw Error(prefix+'Soru veya cevap yapısı geçersiz');for(let [j,a] of [q.visual,...q.options].entries()){let loc=prefix+(j===0?'soru görseli':LETTERS[j-1]+' şıkkı');if(typeof a==='string'&&a.trim())continue;if(j===0&&(a==null||a===''))continue;if(!Array.isArray(a)||a.length>40||(j>0&&a.length===0))throw Error(loc+' — görsel dizisi geçersiz');for(let [k,o] of a.entries()){let label=loc+` / öğe ${k+1}: `;if(!o||!Number.isFinite(o.x)||!Number.isFinite(o.y))throw Error(label+'koordinat geçersiz');if(o.shape==='image'){if(!validImage(o))throw Error(label+'resim boyutu veya PNG/JPG/JPEG/WebP Base64 biçimi geçersiz');}else if(!['circle','square','triangle','diamond','line'].includes(o.shape)||!Number.isFinite(o.size))throw Error(label+'şekil türü veya boyutu geçersiz');}}}return p}
async function verifyImages(p){for(let [i,q] of p.questions.entries())for(let a of [q.visual,...q.options])if(Array.isArray(a))for(let o of a)if(o.shape==='image'){let im=new Image();im.src=imageSrc(o);try{await im.decode();if(!im.naturalWidth||!im.naturalHeight||im.naturalWidth*im.naturalHeight>16000000)throw Error()}catch(e){throw Error((i+1)+'. soruda bozuk veya çok büyük resim')}}}
function admin(notice=''){
 clear('Veli paneli');main.className='admin';
 msg('JSON soru paketi yükle · 4 veya 6 şık · PNG/JPG/JPEG/WebP');
 let f=input('JSON','file');f.accept='.json,application/json';
 let status=msg(notice);status.className='admin-notice';status.setAttribute('role','status');
 let busy=false;
 async function action(work,success){
  if(busy)return;busy=true;
  const controls=[...main.querySelectorAll('button,input,select'),$('#lock'),$('#update')];
  const previous=controls.map(e=>e.disabled);controls.forEach(e=>e.disabled=true);
  status.textContent='Kaydediliyor…';status.classList.remove('bad');
  let ok=false;
  try{await work();ok=true}catch(e){status.textContent=e.message||'İşlem yapılamadı.';status.classList.add('bad')}
  finally{controls.forEach((e,i)=>e.disabled=previous[i]);busy=false}
  if(ok)admin(success);else if(f)f.value='';
 }
 f.onchange=()=>action(async()=>{
  let file=f.files[0];if(!file||file.size>20000000)throw Error('Dosya çok büyük veya eksik');
  let p=validate(JSON.parse(await file.text()));await verifyImages(p);
  if(data.packs.some(x=>x.id===p.id))throw Error('Bu paket zaten yüklü');
  // An imported pack starts as unsolved even when an older copy was deleted.
  p.completionOverride=false;data.packs.push(p);
  try{await save()}catch(e){data.packs.pop();throw e}
 },'Test yüklendi.');
 el('h2','Öğrenci profili');
 let profile=ensureProfile(),profileBox=el('section');profileBox.className='admin-profile';
 let nameLabel=el('label','Profil adı',profileBox),name=el('input',null,profileBox);name.type='text';name.id='profileName';nameLabel.htmlFor=name.id;name.maxLength=40;name.value=profile.name;
 let avatarLabel=el('label','Profil simgesi',profileBox),avatar=el('select',null,profileBox);avatar.id='profileAvatar';avatarLabel.htmlFor=avatar.id;
 for(let [id,emoji,title] of AVATARS){let option=el('option',emoji+' '+title,avatar);option.value=id}avatar.value=profile.avatar;
 let choices=el('div',null,profileBox);choices.className='avatar-choices';let buttons=[];
 function highlight(){buttons.forEach(b=>{const chosen=b.dataset.avatar===avatar.value;b.classList.toggle('chosen',chosen);b.setAttribute('aria-pressed',String(chosen))})}
 for(let [id,emoji,title] of AVATARS){let b=btn(emoji,()=>{avatar.value=id;highlight()},choices);b.dataset.avatar=id;b.title=title;b.setAttribute('aria-label',title);buttons.push(b)}avatar.onchange=highlight;highlight();

 btn('Profili kaydet',()=>action(()=>editProfile(name.value,avatar.value),'Profil güncellendi.'),profileBox);
 let stat=profileStats();el('p',totalXP(profile).toLocaleString('tr-TR')+' XP · '+stat.attempts+' deneme · '+badgesFor(profile).filter(b=>b.earned).length+' rozet',profileBox).className='muted';
 el('h2','Sıfırlama ve temizlik');
 let resets=el('section');resets.className='reset-options';
 for(let [mode,title,description,warning] of [
 ['points','Puanları sıfırla','XP, seviyeler ve rozetler sıfırlanır. Testler, öğrenme durumları ve eski sonuçlar korunur.','Puanlar ve rozetler sıfırlansın mı? Eski sonuçlar yeniden XP olarak sayılmayacak.'],
 ['statuses','Çözülme durumlarını sıfırla','Tüm testler mavi olur. Puanlar ve sonuç geçmişi korunur.','Tüm testler çözülmedi olarak işaretlensin mi?'],
 ['profile','Profili tamamen sıfırla','Ad, simge, puanlar, rozetler, sonuç ve soru geçmişi, çözülme durumları sıfırlanır. Soru paketleri ve PIN korunur.','Profil ve tüm sonuç geçmişi kalıcı olarak sıfırlansın mı? Soru paketleri silinmez.'],
 ['packs','Tüm testleri sil','Cihazdaki soru paketleri kaldırılır. Profil, puanlar ve sonuçlar korunur.','Tüm soru paketleri bu cihazdan silinsin mi? Yeniden yüklemek için kaynak JSON dosyaları gerekir.']
 ]){
  let row=el('div',null,resets);row.className='reset-row';el('strong',title,row);el('p',description,row);
  btn(title,()=>{if(!busy&&confirm(warning))return action(()=>resetProgress(mode),'İşlem tamamlandı.')},row).className=mode==='profile'||mode==='packs'?'reset-danger':'reset-soft';
 }
 el('h2','Test yönetimi');
 msg('Durumu elle değiştirebilir veya testi silebilirsin. Eski sonuç kayıtları korunur.');
 const list=el('div');list.className='manage-list';
 if(!data.packs.length)el('p','Henüz test yok.',list);
 for(const p of data.packs){
  const done=isCompleted(p);
  let row=el('section',null,list);row.className='manage-pack';
  let title=el('div',null,row);title.className='manage-heading';
  el('strong',p.title,title);
  el('span',p.questions.length+' soru · '+(done?'✓ Çözüldü':'Çözülmedi'),title).className='manage-state '+(done?'state-done':'state-new');
  let buttons=el('div',null,row);buttons.className='manage-actions';
  btn(done?'Çözülmedi olarak işaretle':'Çözüldü olarak işaretle',()=>action(()=>setCompletion(p,!done),'Test durumu güncellendi.'),buttons).className=done?'mark-new':'mark-done';
  btn('Testi sil',()=>{if(!busy&&confirm('“'+p.title+'” testi bu cihazdan silinsin mi? Soru paketi kaldırılacak, önceki sonuçlar korunacak.'))action(()=>deletePack(p),'Test silindi.')},buttons).className='delete-pack';
 }
 el('h2','Sonuçlar');
 for(let r of data.results.slice(-30).reverse())msg(`${r.title}: ${r.correct}/${r.total} · ${r.seconds} sn · ${new Date(r.date).toLocaleDateString('tr')}`);
 btn('Şifreli yedek indir',backupScreen);
 btn('Veli PIN kodunu değiştir',changePin);btn('Veli panelinden çık',home).className='secondary-button'
}
function backupScreen(){
 clear('Şifreli yedek indir');main.className='auth-screen';msg('Bu yedek dosyasını korumak için ayrı bir parola belirleyin. Bu parola uygulama açılışında istenmez.');
 let a=input('Yedek parolası (en az 8 karakter)','password'),b=input('Yedek parolası tekrar','password'),status=msg('');
 let submit=btn('Yedeği indir',async()=>{if(a.value.length<8||a.value!==b.value){status.textContent='En az 8 karakterli, eşleşen parola girin.';return}
 submit.disabled=true;back.disabled=true;$('#update').disabled=true;
 try{let sa=bytes(16),k=await derive(a.value,sa),payload=await sealWith(k,sa);
 let link=document.createElement('a');link.href=URL.createObjectURL(new Blob([payload],{type:'application/json'}));link.download='nova-backup.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);admin('Şifreli yedek hazırlandı.')}
 catch(e){status.textContent='Yedek hazırlanamadı: '+e.message;submit.disabled=false;back.disabled=false}
 finally{$('#update').disabled=false}
 });let back=btn('Vazgeç',()=>admin());back.className='secondary-button';
}
function imageSrc(o){return o.src.replace(/^data:image\/jpg;/,'data:image/jpeg;')}
function pureRaster(a){return Array.isArray(a)&&a.length===1&&a[0].shape==='image'&&validImage(a[0])}
function bounds(arrays){let x0=0,y0=0,x1=320,y1=120;for(let a of arrays){if(!Array.isArray(a)||pureRaster(a))continue;for(let o of a){let w=o.shape==='image'?o.width/2:Math.abs(o.size)+3,h=o.shape==='image'?o.height/2:Math.abs(o.size)+3;x0=Math.min(x0,o.x-w);x1=Math.max(x1,o.x+w);y0=Math.min(y0,o.y-h);y1=Math.max(y1,o.y+h)}}return [x0,y0,x1-x0,y1-y0].join(' ')}
function visual(a,p,box){if(typeof a==='string'){el('span',a,p).className='answer-text';return}if(!Array.isArray(a)||!a.length)return;if(pureRaster(a)){let im=el('img',null,p);im.className='raster';im.alt='';im.src=imageSrc(a[0]);im.draggable=false;return}let ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox',box||bounds([a]));svg.setAttribute('preserveAspectRatio','xMidYMid meet');p.append(svg);for(let o of a){let {x,y,size:s}=o,c=/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(o.color||'')?o.color:'#172b49';if(o.shape==='image'){if(!validImage(o))continue;let im=document.createElementNS(ns,'image');for(let [k,v] of Object.entries({x:x-o.width/2,y:y-o.height/2,width:o.width,height:o.height,href:imageSrc(o),preserveAspectRatio:'xMidYMid meet'}))im.setAttribute(k,v);svg.append(im);continue}let tag=o.shape==='circle'?'circle':o.shape==='square'?'rect':o.shape==='line'?'line':'polygon',e=document.createElementNS(ns,tag);let attrs=tag==='circle'?{cx:x,cy:y,r:s}:tag==='rect'?{x:x-s,y:y-s,width:2*s,height:2*s}:tag==='line'?{x1:x-s,y1:y,x2:x+s,y2:y,stroke:c,'stroke-width':4}:{points:o.shape==='triangle'?`${x},${y-s} ${x-s},${y+s} ${x+s},${y+s}`:`${x},${y-s} ${x+s},${y} ${x},${y+s} ${x-s},${y}`};for(let [k,v] of Object.entries(attrs))e.setAttribute(k,v);e.setAttribute('fill',c);svg.append(e)}}
const REVIEW_DAY=86400000;
const questionSignatures=new WeakMap();
function questionSignature(q){
 if(questionSignatures.has(q))return questionSignatures.get(q);
 // Fingerprint the actual task, ignoring timing or explanatory-text edits.
 const s=JSON.stringify([q.prompt,q.visual??null,q.options,q.answer]);let a=2166136261,b=2246822519;
 for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,3266489917)}
 const sig=(a>>>0).toString(16)+'-'+(b>>>0).toString(16)+'-'+s.length;
 questionSignatures.set(q,sig);return sig
}
function categoryFor(p){return typeof p.category==='string'&&p.category.trim()?p.category.trim():p.title.split('·')[0].replace(/\s*[-–:]?\s*(test|deneme)\s*\d+.*$/i,'').trim()||p.title}
function questionRef(p,index){const q=p.questions[index];return {key:JSON.stringify([p.id,index,questionSignature(q)]),packId:p.id,index,title:p.title,category:categoryFor(p),question:q}}
function history(){if(!Array.isArray(data.questionHistory))data.questionHistory=[];return data.questionHistory}
function mistakes(){return history().filter(r=>r.wrong+r.timeout>0)}
function resolveQuestion(r){let p=data.packs.find(p=>p.id===r.packId);if(!p||!p.questions[r.index])return null;let ref=questionRef(p,r.index);return ref.key===r.key?ref:null}
function reviewCounts(){let all=mistakes();return {total:all.length,needed:all.filter(r=>r.stage===0).length,developing:all.filter(r=>r.stage===1).length,learned:all.filter(r=>r.stage===2).length,due:all.filter(r=>r.stage===1&&Date.now()>=r.nextReview).length}}
function stageText(r){return ['Tekrar gerekli','Gelişiyor','Öğrenildi'][r.stage]||'Tekrar gerekli'}
function reviewDate(t){return t?new Date(t).toLocaleDateString('tr-TR',{day:'numeric',month:'short',year:'numeric'}):'—'}
function reviewTime(t){return Math.max(0,Math.round(t/1000))+' sn'}
function reviewXP(p){return (p.reviewAwards||[]).reduce((n,a)=>n+(a.first?5:0)+(a.learned?10:0),0)}
function grantReview(p,key,kind){
 let i=p.reviewAwards.findIndex(a=>a.key===key),old=i<0?{key,first:false,learned:false}:p.reviewAwards[i];
 if(old[kind])return 0;let next={...old,[kind]:true};
 if(i<0)p.reviewAwards.push(next);else p.reviewAwards[i]=next;
 return kind==='first'?5:10
}
async function recordQuestionAnswer(ref,outcome,elapsed,sessionId,now=Date.now()){
 const p=ensureProfile(),rows=history(),index=rows.findIndex(r=>r.key===ref.key),previous=index<0?null:rows[index],oldAwards=p.reviewAwards.slice();
 let r=previous?{...previous}:{key:ref.key,packId:ref.packId,index:ref.index,title:ref.title,category:ref.category,attempts:0,correct:0,wrong:0,timeout:0,totalMs:0,stage:0,firstCorrectAt:0,firstSession:'',nextReview:0};
 let wasMistake=r.wrong+r.timeout>0,earned=0;
 r.attempts++;r.totalMs+=Math.max(0,Math.min(86400000,elapsed));r.last=now;r.title=ref.title;r.category=ref.category;
 if(outcome==='correct'){
  r.correct++;
  if(wasMistake&&r.stage===0){r.stage=1;r.firstCorrectAt=now;r.firstSession=sessionId;r.nextReview=now+REVIEW_DAY;earned+=grantReview(p,r.key,'first')}
  else if(wasMistake&&r.stage===1&&now>=r.nextReview&&sessionId!==r.firstSession){r.stage=2;r.nextReview=0;earned+=grantReview(p,r.key,'learned')}
 }else{if(outcome==='timeout')r.timeout++;else r.wrong++;r.stage=0;r.firstCorrectAt=0;r.firstSession='';r.nextReview=0}
 if(index<0)rows.push(r);else rows[index]=r;
 try{await save();return {earned,row:r}}catch(e){if(index<0)rows.pop();else rows[index]=previous;p.reviewAwards=oldAwards;throw e}
}
function renderLearning(parent=main){
 const c=reviewCounts(),box=el('section',null,parent);box.className='learning-card';
 el('h2','Öğrenme gelişimim',box);
 let summary=el('div',null,box);summary.className='learning-stats';
 for(let [n,v,cl] of [['Karşılaşılan yanlış',c.total,''],['Öğrenildi',c.learned,'learned'],['Öğrenme oranı',c.total?'%'+Math.round(100*c.learned/c.total):'—','']]){let card=el('div',null,summary);card.className=cl;el('strong',String(v),card);el('span',n,card)}
 let track=el('div',null,box);track.className='xp-track learning-track';el('span',null,track).style.width=(c.total?100*c.learned/c.total:0)+'%';
 btn('Yanlış sorularım →',openMistakes,box).className='profile-link';btn('Tüm soru geçmişim →',()=>{notebookSettings.state='history';notebookSettings.category='';notebook()},box).className='profile-link'
}
function makeSelect(parent,label,values,selected){let lab=el('label',label,parent),sel=el('select',null,lab);sel.setAttribute('aria-label',label);for(let [v,t] of values){let o=el('option',t,sel);o.value=v}sel.value=selected;return sel}
function shuffle(list){let a=list.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
let notebookSettings={category:'',state:'active',timed:false,limit:'5'};
function openMistakes(){notebookSettings.state='active';notebookSettings.category='';notebook()}
function notebook(){
 session=null;clear(notebookSettings.state==='history'?'Soru geçmişim':'Yanlış sorularım');main.className='notebook-screen';
 const all=mistakes(),c=reviewCounts();
 let summary=el('div');summary.className='notebook-summary';
 for(let [s,n,cl] of [['Tekrar gerekli',c.needed,'stage-0'],['Gelişiyor',c.developing,'stage-1'],['Öğrenildi',c.learned,'stage-2']])el('span',n+' '+s,summary).className=cl;
 msg('İlk doğru tekrardan en az 24 saat sonra farklı bir denemede yeniden doğru cevap verirsen soru öğrenildi olarak işaretlenir.');
 if(c.due)msg('Bugün tekrar zamanı gelen '+c.due+' soru var.').className='due-notice';
 if(!history().length){msg('Henüz kayıtlı soru geçmişi yok. Soru ayrıntıları v1.0’dan itibaren kaydedilir.');btn('Profilime dön',profileScreen).className='secondary-button';return}
 let filter=el('section');filter.className='review-filters';
 const cats=[...new Set(history().map(r=>r.category))].sort((a,b)=>a.localeCompare(b,'tr'));
 if(!cats.includes(notebookSettings.category))notebookSettings.category='';
 let category=makeSelect(filter,'Konu',[['','Tüm konular'],...cats.map(c=>[c,c])],notebookSettings.category);
 let state=makeSelect(filter,'Durum',[['active','Tekrar bekleyenler'],['due','Tekrar zamanı gelenler'],['0','Tekrar gerekli'],['1','Gelişiyor'],['2','Öğrenildi'],['all','Tüm yanlış geçmişi'],['history','Tüm soru geçmişi']],notebookSettings.state);
 let timed=makeSelect(filter,'Tekrar süresi',[['no','Süresiz tekrar'],['yes','Süreli tekrar']],notebookSettings.timed?'yes':'no');
 let count=makeSelect(filter,'Test uzunluğu',[['5','Hızlı · 5 soru'],['10','Normal · 10 soru'],['20','Kapsamlı · 20 soru'],['all','Tüm uygun sorular']],notebookSettings.limit);
 function sync(){notebookSettings={category:category.value,state:state.value,timed:timed.value==='yes',limit:count.value}}
 category.onchange=state.onchange=()=>{sync();notebook()};timed.onchange=count.onchange=sync;
 let rows=(notebookSettings.state==='history'?history():all).filter(r=>(!notebookSettings.category||r.category===notebookSettings.category)&&(
 notebookSettings.state==='history'||notebookSettings.state==='all'||(notebookSettings.state==='active'&&r.stage!==2)||(notebookSettings.state==='due'&&r.stage===1&&Date.now()>=r.nextReview)||String(r.stage)===notebookSettings.state));
 rows.sort((a,b)=>(a.stage-b.stage)||(a.nextReview-b.nextReview)||(a.last-b.last));
 let available=rows.map(r=>({r,ref:resolveQuestion(r)})).filter(o=>o.ref&&o.r.stage!==2&&o.r.wrong+o.r.timeout>0);
 let make=btn('Yanlışlarımdan tekrar testi oluştur',()=>{sync();let n=notebookSettings.limit==='all'?available.length:Number(notebookSettings.limit);let refs=shuffle(available).slice(0,n).map(o=>o.ref);if(refs.length)startReview(refs,notebookSettings.timed)},filter);make.className='review-create';make.disabled=!available.length;
 el('span',available.length+' uygun soru · Seçimden az soru varsa mevcut sorular kullanılır.',filter).className='muted';
 if(!rows.length)msg('Bu seçimde gösterilecek soru yok.');
 let list=el('div');list.className='review-list';
 for(let r of rows){
  let ref=resolveQuestion(r),card=el('article',null,list);card.className='review-item';
  el('strong',r.title+' · Soru '+(r.index+1),card);
  const wasWrong=r.wrong+r.timeout>0;el('span',wasWrong?stageText(r):'Doğru çözüldü',card).className='review-stage stage-'+(wasWrong?r.stage:2);
  if(ref){let preview=el('div',null,card);preview.className='review-preview';if(ref.question.visual)visual(ref.question.visual,preview);else el('span',ref.question.prompt,preview)}
  else el('p','Kaynak test şu anda yüklü değil. Aynı JSON yeniden yüklenirse soru çözülebilir.',card).className='muted';
  el('p','Deneme: '+r.attempts+' · Doğru: '+r.correct+' · Yanlış: '+r.wrong+' · Süre doldu: '+r.timeout,card).className='review-meta';
  el('p','Ort. süre: '+reviewTime(r.totalMs/r.attempts)+' · Son çözüm: '+reviewDate(r.last),card).className='review-meta';
  if(wasWrong&&r.stage===1)el('p',Date.now()>=r.nextReview?'Tekrar zamanı geldi!':'Öğrenildi kontrolü: '+reviewDate(r.nextReview),card).className='due-notice';
  if(wasWrong){let retry=btn('Tekrar çöz',()=>{sync();if(ref)startReview([ref],notebookSettings.timed)},card);retry.disabled=!ref;}
 }
 btn('Profilime dön',profileScreen).className='secondary-button';btn('Çalışma alanına dön',home).className='secondary-button'
}
function startReview(refs,timed){if(!refs.length)return;session={mode:'review',refs,p:{title:'Yanlışlardan tekrar',questions:refs.map(r=>r.question)},i:0,correct:0,start:Date.now(),id:b64(bytes(12)),timed,reviewEarned:0,oldLevel:levelInfo(totalXP()).number,oldBadges:badgesFor().filter(b=>b.earned).map(b=>b.title)};question()}
function start(p){session={mode:'normal',p,i:0,correct:0,start:Date.now(),id:b64(bytes(12)),timed:true,reviewEarned:0,oldLevel:levelInfo(totalXP()).number,oldBadges:badgesFor().filter(b=>b.earned).map(b=>b.title)};question()}
function quizAwards(s,earned){let points=msg(earned?'+'+earned+' XP kazandın!':'Güzel çalışma! Her deneme öğrenmene yardımcı olur.');points.className='earned-xp';
 const level=levelInfo(totalXP());if(level.number>s.oldLevel)msg('Yeni seviye: '+level.number+' · '+level.title+' ✨');
 let newBadges=badgesFor().filter(b=>b.earned&&!s.oldBadges.includes(b.title));if(newBadges.length)msg('Yeni rozet: '+newBadges.map(b=>b.icon+' '+b.title).join(' · '))}
async function endQuiz(s){
 clear(s.mode==='review'?'Tekrar tamamlandı':'Çalışma tamamlandı');main.className='result-screen';msg(s.correct+' / '+s.p.questions.length+' doğru');
 if(s.mode==='review'){quizAwards(s,s.reviewEarned);msg('Tekrar sonuçları soru geçmişine kaydedildi. Normal test puanı ve tamamlanma durumu değişmedi.');btn('Yanlış sorularıma dön',()=>notebook());btn('Ana ekran',home);return}
 const previous=s.p.completionOverride,profile=ensureProfile(),oldEntries=profile.entries.slice(),oldImproved=profile.improved;
 s.p.completionOverride=true;const r={packId:s.p.id,title:s.p.title,correct:s.correct,total:s.p.questions.length,seconds:Math.round((Date.now()-s.start)/1000),date:Date.now()};
 data.results.push(r);const earned=addEarning(profile,r);$('#update').disabled=true;
 try{await save();quizAwards(s,earned+s.reviewEarned)}
 catch(e){data.results.pop();profile.entries=oldEntries;profile.improved=oldImproved;restoreCompletion(s.p,previous);msg('Test sonucu ve test puanı kaydedilemedi. Kaydedilmiş tekil soru geçmişi korunur.');
  btn('Sonucu kaydetmeyi tekrar dene',()=>endQuiz(s))}
 finally{$('#update').disabled=false}
 btn('Ana ekran',home)
}
function question(){
 let s=session,q=s.p.questions[s.i],ref=s.mode==='review'?s.refs[s.i]:questionRef(s.p,s.i);
 clear((s.mode==='review'?'Tekrar · ':'')+(s.i+1)+' / '+s.p.questions.length);main.className='quiz';
 let duration=Number.isFinite(q.seconds??q.duration)?Math.max(10,Math.min(300,Math.round(q.seconds??q.duration))):(/örüntü|sıradaki/i.test(q.prompt)?35:45);
 let clock=el('div',s.timed?duration+' sn':'Süresiz');clock.className='clock';if(s.timed)clock.setAttribute('role','timer');
 let prompt=msg(q.prompt);prompt.className='prompt';let picture=el('div');picture.className='picture';
 if(q.visual==null||q.visual===''||(Array.isArray(q.visual)&&!q.visual.length))main.classList.add('no-picture');visual(q.visual,picture);
 let grid=el('div');grid.className='grid cols-'+q.options.length;let locked=false,saved=false,saving=false,outcome,elapsed,feedbackText='';
 let optionBox=bounds(q.options);let opts=q.options.map((a,i)=>{let b=btn(null,()=>finish(i),grid);b.className='option';b.setAttribute('aria-label',LETTERS[i]+' şıkkı'+(typeof a==='string'?': '+a:''));el('span',LETTERS[i],b).className='letter';let content=el('span',null,b);content.className='art';visual(a,content,optionBox);return b});
 let feedback=el('div');feedback.className='feedback';feedback.setAttribute('aria-live','polite');let controls=el('div');controls.className='controls';
 const nextText=s.i===s.p.questions.length-1?'Sonucu göster':'Sonraki soru';
 const next=btn(nextText,async()=>{if(saving||!locked)return;if(!saved){await persist();return}next.disabled=true;if(++s.i<s.p.questions.length)question();else await endQuiz(s)},controls);next.disabled=true;
 const exit=btn('Çık',()=>{if(saving)return;if(confirm(!saved&&locked?'Son yanıt kaydedilmedi. Yine de çıkılsın mı?':'Çalışma sonlandırılsın mı? Kaydedilen soru geçmişi korunur.'))s.mode==='review'?notebook():home()},controls);
 async function persist(){if(saving||saved)return;saving=true;next.disabled=exit.disabled=$('#update').disabled=true;feedback.textContent=feedbackText;
  try{let r=await recordQuestionAnswer(ref,outcome,elapsed,s.id);saved=true;s.reviewEarned+=r.earned;
   if(r.earned)feedback.textContent+=' · +'+r.earned+' öğrenme XP';
   if(r.row.stage===1&&outcome==='correct'&&r.row.wrong+r.row.timeout>0)feedback.textContent+=' · Öğrenme tekrarın kaydedildi.';
   if(r.row.stage===2&&outcome==='correct')feedback.textContent+=' · Öğrenildi ✓';
   next.textContent=nextText
  }catch(e){feedback.textContent=feedbackText+' · Yanıt kaydedilemedi. Yeniden dene.';next.textContent='Kaydı tekrar dene'}
  finally{saving=false;next.disabled=exit.disabled=$('#update').disabled=false}
 }
 let opened=Date.now();
 function finish(i){if(locked)return;locked=true;clearInterval(timer);elapsed=Date.now()-opened;outcome=i===q.answer?'correct':i===-1?'timeout':'wrong';
 opts.forEach((b,j)=>{b.disabled=true;if(j===q.answer)b.classList.add('right');else if(j===i)b.classList.add('wrong')});
 if(i===q.answer){s.correct++;feedbackText='✓ Doğru!';feedback.classList.add('good')}
 else{feedbackText=(i===-1?'Süre doldu.':'Yanlış cevap.')+' Doğru seçenek: '+LETTERS[q.answer]+'. '+(q.explanation||'Doğru seçeneği incele.');feedback.classList.add('bad')}
 return persist()
 }
 if(s.timed){let deadline=opened+duration*1000;timer=setInterval(()=>{let remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000));clock.textContent=remaining+' sn';clock.classList.toggle('urgent',remaining<=5);if(!remaining)finish(-1)},200)}
}
const updateButton=$('#update'), updateStatus=$('#updateStatus');
if('serviceWorker' in navigator){let reg;const hadController=!!navigator.serviceWorker.controller;let changed=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadController){changed=true;updateStatus.textContent='Yeni sürüm hazır. Güncelle düğmesine dokunun.';}});navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>{reg=r;return r.update()}).catch(()=>{updateStatus.textContent='Güncelleme kontrolü yapılamadı.'});updateButton.onclick=async()=>{if(!navigator.onLine){updateStatus.textContent='İnternet bağlantısı gerekli.';return}if(session&&!confirm('Çalışma kapanabilir. Devam edilsin mi?'))return;try{if(reg)await reg.update();location.replace('./?refresh='+Date.now())}catch(e){updateStatus.textContent='Güncelleme başarısız: '+e.message}}}else updateButton.hidden=true;login();