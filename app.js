'use strict';
const $=s=>document.querySelector(s), main=$('#main'), enc=new TextEncoder(), dec=new TextDecoder();let key=null,data=null,session=null;const STORE='nova07.v1', LETTERS='ABCDEF';const bytes=n=>crypto.getRandomValues(new Uint8Array(n));const b64=a=>{let parts=[];for(let i=0;i<a.length;i+=32768)parts.push(String.fromCharCode(...a.subarray(i,i+32768)));return btoa(parts.join(''))};const un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));let salt,timer,discoveryActive=false;const el=(tag,t,parent=main)=>{let e=document.createElement(tag);if(t!=null)e.textContent=t;parent.append(e);return e};const btn=(t,f,p=main)=>{let e=el('button',t,p);e.onclick=f;return e};const clear=t=>{cancelWarm();if(typeof NovaAttention!=='undefined')NovaAttention.cancel();if(typeof NovaWorkshops!=='undefined')NovaWorkshops.cancel();if(typeof NovaSpatial!=='undefined')NovaSpatial.cancel();clearInterval(timer);main.className="";main.replaceChildren();el('h1',t);let nav=$('#homeNav');if(nav)nav.hidden=!data||!key;let parent=$('#parentNav');if(parent)parent.hidden=true;let discover=$('#discoveryNav');if(discover)discover.hidden=!discoveryActive||!data||!key;window.scrollTo?.(0,0)};const input=(placeholder,type='text')=>{let e=el('input');e.placeholder=placeholder;e.type=type;e.setAttribute('aria-label',placeholder);return e};const msg=t=>el('p',t);async function derive(p,s){let k=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:s,iterations:600000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}let deviceMode=false;
const DEVICE_KEY='nova07.device-key';
async function sealWith(k,sa,device=false,content=data){
 let iv=bytes(12),cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},k,enc.encode(JSON.stringify(content))));
 return JSON.stringify(device?{v:2,mode:'device',iv:b64(iv),cipher:b64(cipher)}:{v:1,salt:b64(sa),iv:b64(iv),cipher:b64(cipher)})
}
async function seal(){return sealWith(key,salt,deviceMode)}
let dbPromise;
function openDB(){if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{let r=indexedDB.open('nova07-private',1);r.onupgradeneeded=()=>r.result.createObjectStore('vault');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('Yerel veri deposu açılamadı.'));r.onblocked=()=>reject(Error('Diğer NOVA-07 sekmelerini kapatıp tekrar açın.'))});return dbPromise}
async function dbRead(id){let db=await openDB();return new Promise((resolve,reject)=>{let r=db.transaction('vault','readonly').objectStore('vault').get(id);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('Kayıt okunamadı.'))})}
async function readStore(){return (await dbRead(STORE))??localStorage.getItem(STORE)}
async function save(){let profile=ensureProfile(),oldLedger=profile.badgeLedger;try{if(!data.examActive)syncBadges();let payload=await seal(),db=await openDB();await new Promise((resolve,reject)=>{let tx=db.transaction('vault','readwrite'),os=tx.objectStore('vault');os.put(payload,STORE);if(deviceMode)os.put(key,DEVICE_KEY);tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(Error('Kayıt yapılamadı. Cihazda yeterli alan olup olmadığını denetleyin.'))});try{localStorage.removeItem(STORE)}catch{}}catch(e){profile.badgeLedger=oldLedger;throw e}}
async function pinHash(p,s){let k=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveBits']);return b64(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:s,iterations:600000,hash:'SHA-256'},k,256)))}
function checkData(x){if(!x||!Array.isArray(x.packs)||!Array.isArray(x.results))throw Error('Kayıt biçimi tanınamadı.');return x}
async function openDeviceVault(r){if(r.v!==2||r.mode!=='device')throw Error('Kayıt biçimi tanınamadı.');let k=await dbRead(DEVICE_KEY);if(!k)throw Error('Cihaza ait anahtar bulunamadı. Kayıtlar değiştirilmedi.');let d=checkData(JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un(r.iv)},k,un(r.cipher)))));key=k;data=d;deviceMode=true}
async function createDeviceVault(d){data=checkData(d);initializeBadges();key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);deviceMode=true;await save()}
let loginFailures=0,loginUntil=0;
async function migrateLegacy(r,pass){let k=await derive(pass,un(r.salt));let d=checkData(JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un(r.iv)},k,un(r.cipher)))));await createDeviceVault(d)}
function migrationScreen(r){
 clear('Tek seferlik geçiş');main.className='auth-screen';msg('Önceki şifreli testler ve sonuçlar korunacak. Mevcut uygulama parolanı son kez gir. Bundan sonra çalışma alanı parolasız açılır.');
 let p=input('Eski uygulama parolası','password');main.append(p);p.autocomplete='current-password';
 let status=msg('');status.setAttribute('role','status');
 let b=btn('Geçişi tamamla',async()=>{if(Date.now()<loginUntil){status.textContent='Bir dakika bekleyin.';return}
 b.disabled=true;status.textContent='Kayıtlar taşınıyor…';try{await migrateLegacy(r,p.value);loginFailures=0;home()}catch(e){data=key=null;deviceMode=false;if(++loginFailures>=5){loginUntil=Date.now()+60000;loginFailures=0}status.textContent='Parola yanlış veya geçiş tamamlanamadı. Eski kayıtlar silinmedi.';b.disabled=false}});
}
async function login(){discoveryActive=false;key=data=session=null;deviceMode=false;$('#lock').hidden=true;clear('Çalışma alanı açılıyor…');main.className='auth-screen';try{
 let raw=await readStore();
 if(!raw){await createDeviceVault({pinSalt:null,pinHash:null,packs:[],results:[]});home();return}
 let r=JSON.parse(raw);
 if(r.v===1){migrationScreen(r);return}
 await openDeviceVault(r);initializeBadges();home()
 }catch(e){key=data=null;deviceMode=false;clear('Kayıt açılamadı');main.className='auth-screen';msg('Mevcut kayıtlar değiştirilmedi. '+(e.message||'Tekrar deneyin.'));btn('Tekrar dene',login)}
}
$('#lock').onclick=home;let parentNav=$('#parentNav');if(parentNav)parentNav.onclick=()=>{if(data&&key&&!session&&!data.examActive&&main.className==='workspace')gate()};$('#homeNav').onclick=()=>quizPause?quizPause():home();
function completedResult(p){
 // New records use stable package IDs; older versions stored title and total only.
 return data.results.slice().reverse().find(r=>r.packId===p.id||(!r.packId&&r.title===p.title&&r.total===p.questions.length&&data.packs.filter(x=>x.title===p.title&&x.questions.length===p.questions.length).length===1));
}
function isCompleted(p){return typeof p.completionOverride==='boolean'?p.completionOverride:!!completedResult(p)}
function restoreCompletion(p,previous){if(previous===undefined)delete p.completionOverride;else p.completionOverride=previous}
async function setCompletion(p,value){const previous=p.completionOverride;p.completionOverride=value;try{await save()}catch(e){restoreCompletion(p,previous);throw e}}
async function deletePack(p){const i=data.packs.indexOf(p);if(i<0)throw Error('Test bulunamadı.');data.packs.splice(i,1);try{await save()}catch(e){data.packs.splice(i,0,p);throw e}}
const LEVELS=[[0,'Meraklı Zihin'],[100,'Minik Kâşif'],[250,'Dikkat Ustası'],[500,'Yetenek Kâşifi'],[1000,'Örüntü Ustası'],[1750,'Mantık Ustası'],[2750,'Zihin Ustası'],[4000,'NOVA Uzmanı'],[6000,'NOVA Yıldızı'],[8500,'NOVA Zirvesi']];
const AVATARS=[['rocket','🚀','Roket'],['planet','🪐','Gezegen'],['star','⭐','Yıldız'],['moon','🌙','Ay'],['comet','☄️','Kuyruklu yıldız'],['ufo','🛸','Uzay aracı'],['fox','🦊','Tilki'],['owl','🦉','Baykuş'],['panda','🐼','Panda'],['koala','🐨','Koala'],['penguin','🐧','Penguen'],['butterfly','🦋','Kelebek'],['cat','🐱','Kedi'],['dog','🐶','Köpek'],['lion','🦁','Aslan'],['tiger','🐯','Kaplan'],['dolphin','🐬','Yunus'],['turtle','🐢','Kaplumbağa'],['robot','🤖','Robot'],['bulb','💡','Ampul'],['telescope','🔭','Teleskop'],['puzzle','🧩','Yapboz'],['rainbow','🌈','Gökkuşağı'],['diamond','💎','Elmas'],['raccoon','🦝','Rakun'],['octopus','🐙','Ahtapot'],['chameleon','🦎','Bukalemun'],['whale','🐳','Balina'],['astronaut','🧑‍🚀','Astronot'],['microscope','🔬','Mikroskop'],['dna','🧬','DNA'],['magnet','🧲','Mıknatıs'],['dragon','🐉','Ejderha'],['unicorn','🦄','Tekboynuz'],['dinosaur','🦖','Dinozor'],['eagle','🦅','Kartal'],['galaxy','🌌','Galaksi'],['castle','🏰','Kale'],['bee','🐝','Arı'],['ladybug','🐞','Uğur böceği'],['squirrel','🐿️','Sincap'],['rabbit','🐰','Tavşan'],['shark','🦈','Köpek balığı'],['elephant','🐘','Fil'],['satellite','🛰️','Uydu'],['compass','🧭','Pusula'],['crystal','🔮','Kristal'],['palette','🎨','Palet']];
const AVATAR_GROUPS={animals:['fox','owl','panda','koala','penguin','butterfly','cat','dog','lion','tiger','dolphin','turtle','raccoon','octopus','chameleon','whale','eagle','bee','ladybug','squirrel','rabbit','shark','elephant'],space:['rocket','planet','star','moon','comet','ufo','astronaut','galaxy','satellite','telescope'],science:['robot','bulb','microscope','dna','magnet','compass','puzzle','palette'],fantasy:['dragon','unicorn','dinosaur','castle','crystal','diamond','rainbow']};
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
function totalXP(p=ensureProfile()){return p.entries.reduce((n,e)=>n+entryXP(e),0)+reviewXP(p)+(Number.isFinite(p.tangramXP)?p.tangramXP:0)}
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
function computeBadges(p=ensureProfile()){
 const entries=p.entries,correct=entries.reduce((n,e)=>n+e.best,0),fixed=p.reviewAwards.filter(a=>a.first).length;
 const good=(regex)=>entries.filter(e=>e.total>=10&&regex.test(e.title.toLocaleLowerCase('tr-TR'))).reduce((n,e)=>Math.max(n,Math.floor(100*e.best/e.total)),0);
 const badge=(icon,title,desc,value,group,target=1,tier='bronze')=>({icon,title,desc,earned:Number(value)>=target,group,progress:Math.min(target,Math.max(0,Number(value)||0)),target,tier});
 let out=[];
 for(let [i,t,n] of [['🚩','İlk Adım',1],['🌱','Gelişen Zihin',5],['🔥','Azimli Zihin',10],['🧭','Büyük Kâşif',20],['🚀','NOVA Yolcusu',30],['🌌','Galaksi Kâşifi',50]])out.push(badge(i,t,n+' farklı testi tamamla.',entries.length,'Çalışma ve deneyim',n,n>=30?'gold':n>=10?'silver':'bronze'));
 out.push(badge('🎯','Tam İsabet','Bir testte tüm soruları doğru cevapla.',entries.some(e=>e.perfect),'Başarı'));
 for(let [i,t,n] of [['🥉','Bronz Başarı',50],['🥈','Gümüş Başarı',100],['🥇','Altın Başarı',250],['💎','Elmas Zihin',500],['🏆','NOVA Şampiyonu',1000]])out.push(badge(i,t,n+' doğru (farklı testlerin en iyi sonuçlarının toplamı).'+(t==='NOVA Şampiyonu'&&p.legacyChampion?' (v0.9 hakkın korundu.)':''),t==='NOVA Şampiyonu'&&p.legacyChampion?n:correct,'Başarı',n,n>=500?'diamond':n>=250?'gold':n>=100?'silver':'bronze'));
 for(let [i,t,re] of [['🔷','Şekil Ustası',/şekil|desen|görsel|uzam/],['🧩','Desen Ustası',/desen/],['🔄','Örüntü Ustası',/örüntü|seri tamamlama/],['🪞','Simetri Ustası',/simetri|ayna/],['🧠','Hafıza Ustası',/hafıza|bellek/],['💡','Güçlü Mantık',/mantık|akıl yürütme|örüntü|seri tamamlama/]])out.push(badge(i,t,'İlgili en az 10 soruluk testte %80 başarı.',good(re),'Yetenek alanları',80,'silver'));
 for(let [i,t,n] of [['🌟','Yeni Başlangıç',1],['🔑','Çözüm Avcısı',5],['🛡️','Pes Etmeyen',10],['🎓','Öğrenme Ustası',25]])out.push(badge(i,t,n+' farklı yanlış soruyu düzelt.',fixed,'Öğrenme ve gelişim',n,n>=25?'gold':n>=10?'silver':'bronze'));
 out.push(badge('📈','Kendini Aş','Önceki en iyi test sonucunu geliştir.',p.improved,'Öğrenme ve gelişim'),badge('👑','NOVA Zirvesi','Seviye 10’a ulaş.',levelInfo(totalXP(p)).number,'Öğrenme ve gelişim',10,'diamond'));
 const correctRows=new Map();
 for(let e of events())if(e.mode!=='review'&&e.outcome==='correct')correctRows.set(contentKey(e.key),e);
 for(let r of legacyRows())if(r.correct>0&&!correctRows.has(contentKey(r.key)))correctRows.set(contentKey(r.key),r);
 const distinct=(fn)=>[...correctRows.values()].filter(fn).length;
 const matches=(re)=>distinct(r=>re.test((r.category+' '+(r.subtype||'')).toLocaleLowerCase('tr-TR')));
 const add=(i,t,d,v,n,g='Beceri rozetleri',tier='bronze')=>out.push(badge(i,t,d,v,g,n,tier));
 add('🧩','Desen Dedektifi','10 farklı desen sorusunu doğru çöz.',matches(/desen|mozaik/),10);
 add('🔍','Detay Avcısı','10 farklı görsel dikkat sorusunu doğru çöz.',matches(/dikkat|çizgi takibi|fark bulma|aynı görsel/),10);
 add('🧊','Küp Kâşifi','10 farklı küp veya üç boyutlu yapı sorusunu doğru çöz.',matches(/küp|3 boyut|üç boyut/),10);
 add('🪞','Ayna Kâşifi','10 farklı yansıma veya simetri sorusunu doğru çöz.',matches(/ayna|simetri|yansıma/),10);
 add('🧭','Yön Kâşifi','10 farklı zihinde döndürme sorusunu doğru çöz.',matches(/döndürme|çeyrek tur|yarım tur/),10);
 add('🎨','Renk Dedektifi','10 farklı renk ilişkisi sorusunu doğru çöz.',matches(/renk/),10);
 add('🧠','Hafıza Yıldızı','5 farklı hafıza sorusunu doğru çöz.',distinct(r=>areaForRecord(r)==='memory'),5);
 add('💎','Güçlü Hafıza','20 farklı hafıza sorusunu doğru çöz.',distinct(r=>areaForRecord(r)==='memory'),20,'Beceri rozetleri','gold');
 add('📍','Konum Ustası','5 farklı konum hatırlama sorusunu doğru çöz.',distinct(r=>areaForRecord(r)==='memory'&&/konum|yerini|yerlerini/.test((r.category+' '+r.subtype).toLocaleLowerCase('tr-TR'))),5);
 add('🔐','Şifre Çözücü','10 farklı şifreleme sorusunu doğru çöz.',matches(/şifre|sembol eşleştirme/),10);
 add('⚖️','Denge Ustası','5 farklı denge sorusunu doğru çöz.',matches(/denge|terazi/),5);
 add('🔢','Sayı Kâşifi','10 farklı sayısal mantık sorusunu doğru çöz.',distinct(r=>areaForRecord(r)==='numeric'),10);
 const exams=examResults().slice().sort((a,b)=>a.date-b.date),uniqueExam=new Set(),best=new Map();let improved=false;
 for(let r of exams){let k=examIdentity(r),v=r.correct/r.total;uniqueExam.add(k);if(best.has(k)&&v>best.get(k))improved=true;best.set(k,Math.max(v,best.get(k)||0))}
 add('📝','İlk Sınavım','İlk sınav denemeni tamamla.',exams.length,1,'Sınav başarıları');
 add('🎯','Keskin Nişancı','Bir sınavda en az %90 başarıya ulaş.',Math.max(0,...exams.map(r=>Math.floor(100*r.correct/r.total))),90,'Sınav başarıları','silver');
 add('🏆','Kusursuz Deneme','Bir sınavda tüm soruları doğru çöz.',exams.some(r=>r.correct===r.total),1,'Sınav başarıları','gold');
 add('🌟','Beş Alan Kâşifi','Her bilişsel alanda en az 5 farklı doğru yap.',Math.min(...AREAS.map(a=>distinct(r=>areaForRecord(r)===a[0]))),5,'Sınav başarıları','diamond');
 add('📈','Gelişim Yıldızı','Aynı sorulardan oluşan sınavda önceki en iyi sonucunu geliştir.',improved,1,'Sınav başarıları','silver');
 const corrected=new Set(p.reviewAwards.filter(a=>a.first).map(a=>contentKey(a.key))).size,learned=new Set(p.reviewAwards.filter(a=>a.learned).map(a=>contentKey(a.key))).size;
 add('🔄','İkinci Şans','5 farklı yanlış soruyu düzelt.',corrected,5,'Öğrenme rozetleri');
 add('🛠️','Hata Tamircisi','20 farklı yanlış soruyu düzelt.',corrected,20,'Öğrenme rozetleri','gold');
 add('🌱','Pekiştirme Ustası','10 farklı yanlış soruyu öğrenildi durumuna getir.',learned,10,'Öğrenme rozetleri','silver');
 const days=activityDays().size;
 add('🔥','Kararlı Kâşif','5 farklı günde çalışma yap.',days,5,'Devamlılık');
 add('🗓️','Düzenli Kâşif','15 farklı günde çalışma yap.',days,15,'Devamlılık','silver');
 add('🏅','Deneme Ustası','10 farklı sınav içeriğini tamamla.',uniqueExam.size,10,'Devamlılık','gold');
 add('👑','NOVA Efsanesi','40 farklı rozet kazan.',out.filter(b=>b.earned||Object.hasOwn(p.badgeLedger||{},b.title)).length,40,'Devamlılık','diamond');
 return out
}
const badgeTiers={bronze:'Bronz',silver:'Gümüş',gold:'Altın',diamond:'Elmas'};
function badgesFor(p=ensureProfile()){return computeBadges(p).map(b=>Object.hasOwn(p.badgeLedger||{},b.title)?{...b,earned:true,progress:b.target,earnedAt:p.badgeLedger[b.title]}:{...b,earnedAt:null})}
function initializeBadges(){let p=ensureProfile();if(!p.badgeLedger){p.badgeLedger={};for(let b of computeBadges(p))if(b.earned)p.badgeLedger[b.title]=null}if(!Array.isArray(p.favoriteBadges))p.favoriteBadges=[];return p}
function syncBadges(){let p=ensureProfile(),next={...(p.badgeLedger||{})};for(let b of computeBadges(p))if(b.earned&&!Object.hasOwn(next,b.title))next[b.title]=Date.now();p.badgeLedger=next;return p}
function examIdentity(r){return JSON.stringify((r.answers||r.refs||[]).map(a=>contentKey(a.key)).sort())}
function profileStats(){let attempts=0,total=0,correct=0;
 for(const r of data.results)if(Number.isInteger(r.total)&&r.total>0&&Number.isFinite(r.correct)){attempts++;total+=r.total;correct+=Math.max(0,Math.min(r.total,Math.trunc(r.correct)))}
 return {attempts,total,correct,other:total-correct,rate:total?Math.round(correct/total*100):null}
}
function renderProfile(parent=main,compact=false){
 let p=ensureProfile(),xp=totalXP(p),level=levelInfo(xp),badges=badgesFor(p);
 let box=el('section',null,parent);box.className='profile-card';
 let top=el('div',null,box);top.className='profile-head';
 let avatar=btn((AVATARS.find(a=>a[0]===p.avatar)||AVATARS[0])[1],()=>studentAvatarScreen(compact?home:profileScreen),top);avatar.className='profile-avatar profile-avatar-button';avatar.setAttribute('aria-label','Profil simgemi değiştir');avatar.title='Profil simgemi değiştir';
 let who=el('div',null,top);who.className='profile-who';el('strong',p.name||'NOVA Kâşifi',who);
 el('span','Seviye '+level.number+' · '+level.title,who).className='level-caption';
 let score=el('div',null,top);score.className='profile-xp';el('strong',xp.toLocaleString('tr-TR'),score);el('span','XP',score);
 let track=el('div',null,box);track.className='xp-track';track.setAttribute('role','progressbar');track.setAttribute('aria-label','Seviye ilerlemesi');track.setAttribute('aria-valuemin',0);track.setAttribute('aria-valuemax',100);track.setAttribute('aria-valuenow',Math.round(level.percent));el('span',null,track).style.width=level.percent+'%';
 let detail=el('div',null,box);detail.className='profile-detail';
 el('span',level.next?('Sonraki seviyeye '+(level.next-xp).toLocaleString('tr-TR')+' XP'):'En yüksek seviyedesin!',detail);
 el('span',badges.filter(b=>b.earned).length+' / '+badges.length+' rozet',detail);
 let fav=badges.filter(b=>b.earned&&(p.favoriteBadges||[]).includes(b.title));if(fav.length){let rack=el('div',null,box);rack.className='favorite-rack';for(let b of fav){let item=el('span',b.icon,rack);item.title=b.title;item.setAttribute('aria-label',b.title)}}
 if(compact)btn('Profilim →',profileScreen,box).className='profile-link';else btn('Profil simgemi değiştir',()=>studentAvatarScreen(profileScreen),box).className='profile-link';
 return box
}
function profileScreen(){
 clear('Profilim');main.className='profile-screen';renderProfile();
 let st=profileStats(),stats=el('div');stats.className='profile-stats';
 for(let [label,value] of [['Test denemesi',st.attempts],['Çözülen soru',st.total],['Doğru cevap',st.correct],['Yanlış / boş',st.other],['Başarı oranı',st.rate===null?'—':'%'+st.rate]]){let card=label==='Yanlış / boş'?btn(null,openMistakes,stats):el('div',null,stats);el('strong',String(value),card);el('span',label,card);if(label==='Yanlış / boş'){card.className='wrong-stat';el('span','Soruları incele →',card)}}
 renderLearning();
 el('h2','Rozetler');btn('Favori rozetlerimi seç',favoriteBadgeScreen).className='secondary-button';let group='',grid;
 for(let b of badgesFor()){if(b.group!==group){group=b.group;el('h3',group);grid=el('div');grid.className='badge-grid'}let card=el('div',null,grid);card.className='badge-card '+(b.earned?'earned':'pending');el('span',b.icon,card).className='badge-icon';el('strong',b.title,card);el('span',b.desc,card).className='badge-desc';el('span',badgeTiers[b.tier],card).className='badge-tier tier-'+b.tier;let track=el('div',null,card);track.className='badge-progress';track.setAttribute('role','progressbar');track.setAttribute('aria-valuenow',b.progress);track.setAttribute('aria-valuemin',0);track.setAttribute('aria-valuemax',b.target);el('span',null,track).style.width=(100*(b.earned?1:b.progress/b.target))+'%';el('span',b.earned?'Kazanıldı ✓'+(b.earnedAt?' · '+reviewDate(b.earnedAt):' · tarih kaydı yok'):b.progress+' / '+b.target,card).className='badge-state'}
 el('h2','Puanlar nasıl kazanılır?');
 msg('İlk tamamlanan test +20 XP, en iyi sonuca eklenen her doğru +10 XP, ilk tam doğru sonuç +30 XP. Tekrar çözmek puan kaybettirmez. Hız için ek puan yok. Yanlış sorunun ilk doğru tekrarında +5 XP, en az 24 saat sonra öğrenildi olduğunda +10 XP (her soru için bir kez).');
 if(typeof NovaTangram!=='undefined')msg('Tangram görevini ilk tamamladığında +15 XP. Tekrar tamamlayınca ek XP verilmez.');
 msg('Üst istatistikler tamamlanan normal testleri içerir. Soru geçmişi ve tekrar sonuçları ayrı izlenir; eski sürümde soru ayrıntıları kaydedilmedi.');
 btn('Çalışma alanına dön',home).className='secondary-button'
}
async function setFavoriteBadges(titles){let p=ensureProfile(),available=new Set(badgesFor(p).filter(b=>b.earned).map(b=>b.title));if(!Array.isArray(titles)||titles.length>3||new Set(titles).size!==titles.length||titles.some(t=>!available.has(t)))throw Error('En fazla üç kazanılmış rozet seç.');let previous=data.profile;data.profile={...p,favoriteBadges:titles.slice()};try{await save()}catch(e){data.profile=previous;throw e}}
function favoriteBadgeScreen(){clear('Favori rozetlerim');main.className='profile-screen';msg('Kazandığın rozetlerden en fazla üç tanesini seç. Profilinde görünecek.');let available=badgesFor().filter(b=>b.earned),chosen=new Set((ensureProfile().favoriteBadges||[]).filter(t=>available.some(b=>b.title===t))),grid=el('div');grid.className='badge-grid';let controls=[],status=el('p');status.setAttribute('role','status');function refresh(){status.textContent=chosen.size+' / 3 seçildi';for(let b of controls){let yes=chosen.has(b.dataset.title);b.classList.toggle('chosen',yes);b.setAttribute('aria-pressed',String(yes))}}for(let b of available){let c=btn(null,()=>{if(chosen.has(b.title))chosen.delete(b.title);else if(chosen.size<3)chosen.add(b.title);refresh()},grid);c.className='favorite-choice';c.dataset.title=b.title;el('span',b.icon,c);el('strong',b.title,c);controls.push(c)}if(!available.length)msg('Henüz rozet kazanmadın.');refresh();btn('Favorilerimi kaydet',async()=>{let thaw=freezeMain();lockNav(true);try{await setFavoriteBadges([...chosen]);profileScreen()}catch(e){status.textContent=e.message}finally{thaw();lockNav(false)}});btn('Vazgeç',profileScreen).className='secondary-button'}
function announceBadges(previous,parent=main){let fresh=badgesFor().filter(b=>b.earned&&!previous.includes(b.title));if(!fresh.length)return;let card=el('section',null,parent);card.className='new-badges';el('h2','Yeni rozet kazandın! ✨',card);for(let b of fresh)el('p',b.icon+' '+b.title,card)}
// Student can personalize the built-in icon without the parent PIN.
// Only the avatar field is editable; all learning progress stays intact.
async function editStudentAvatar(avatar){
 if(!AVATARS.some(a=>a[0]===avatar))throw Error('Geçerli bir simge seç.');
 let p=ensureProfile(),previous=data.profile;
 data.profile={...p,avatar};try{await save()}catch(e){data.profile=previous;throw e}
}
function studentAvatarScreen(back=profileScreen){
 clear('Profil simgemi seç');main.className='avatar-screen';
 msg('48 simgeden en sevdiğini seç. İstediğin zaman değiştirebilirsin.');
 let current=ensureProfile().avatar,selected=AVATARS.some(a=>a[0]===current)?current:AVATARS[0][0];
 let panel=el('section');panel.className='avatar-picker-card';
 let preview=el('div',null,panel);preview.className='avatar-preview';
 let icon=el('span','',preview),label=el('strong','',preview);
 let category=makeSelect(panel,'Simge kategorisi',[['','Tüm simgeler (48)'],['animals','Hayvanlar'],['space','Uzay'],['science','Bilim ve keşif'],['fantasy','Hayal dünyası']],'');let choices=el('div',null,panel);choices.className='avatar-choices student-avatar-choices';let buttons=[];
 function highlight(){let a=AVATARS.find(a=>a[0]===selected);icon.textContent=a[1];label.textContent=a[2];buttons.forEach(b=>{let yes=b.dataset.avatar===selected;b.classList.toggle('chosen',yes);b.setAttribute('aria-pressed',String(yes))})}
 for(let [id,emoji,title] of AVATARS){let b=btn(null,()=>{selected=id;highlight()},choices);b.dataset.avatar=id;b.setAttribute('aria-label',title);el('span',emoji,b);el('small',title,b);buttons.push(b)}
 category.onchange=()=>{for(let b of buttons)b.hidden=!!category.value&&!AVATAR_GROUPS[category.value]?.includes(b.dataset.avatar)};highlight();
 let status=el('p','',panel);status.setAttribute('role','status');let busy=false;
 let saveBtn=btn('Simgemi kaydet',async()=>{if(busy)return;busy=true;let thaw=freezeMain();lockNav(true);try{await editStudentAvatar(selected);back()}catch(e){status.textContent='Simgen kaydedilemedi. Tekrar deneyebilirsin.';status.className='muted'}finally{busy=false;thaw();lockNav(false)}},panel);saveBtn.className='student-avatar-save';
 btn('Vazgeç',back,panel).className='secondary-button';
}
async function editProfile(name,avatar){
 let p=ensureProfile(),previous=data.profile;name=String(name).trim().slice(0,40);
 if(!name)throw Error('Profil adı boş olamaz.');
 if(!AVATARS.some(a=>a[0]===avatar))throw Error('Geçerli bir simge seçin.');
 data.profile={...p,name,avatar};try{await save()}catch(e){data.profile=previous;throw e}
}
async function resetProgress(mode){
 const oldProfile=ensureProfile(),oldHistory=history(),oldResults=data.results,oldPacks=data.packs,oldOverrides=oldPacks.map(p=>p.completionOverride),oldEvents=events(),oldDrafts=drafts(),oldPractices=practiceResults(),oldExamResults=data.examResults,oldExamActive=data.examActive,oldTangram=data.tangram;
 if(mode==='points'){data.profile={...oldProfile,entries:[],reviewAwards:[],tangramXP:0,improved:false,legacyChampion:false}}
 else if(mode==='statuses'){data.packs.forEach(p=>p.completionOverride=false)}
 else if(mode==='profile'){data.profile=newProfile();data.questionHistory=[];data.answerEvents=[];data.drafts=[];data.results=[];data.practiceResults=[];data.examResults=[];delete data.examActive;if(data.tangram)data.tangram={...data.tangram,records:[]};data.packs.forEach(p=>p.completionOverride=false)}
 else if(mode==='packs'){data.packs=[]}
 else throw Error('Geçersiz işlem.');
 try{await save();if(mode==='profile'){oldDrafts.forEach(clearMarker);if(oldExamActive)clearExamMarker(oldExamActive)}}catch(e){data.profile=oldProfile;data.questionHistory=oldHistory;data.answerEvents=oldEvents;data.drafts=oldDrafts;data.practiceResults=oldPractices;data.examResults=oldExamResults;data.examActive=oldExamActive;if(oldTangram===undefined)delete data.tangram;else data.tangram=oldTangram;data.results=oldResults;data.packs=oldPacks;oldPacks.forEach((p,i)=>restoreCompletion(p,oldOverrides[i]));throw e}
}
function home(){
 discoveryActive=false;initializeBadges();if(data.examActive){resumeExam();return}session=null;quizPause=quizVisibility=null;clear('Çalışma alanı');main.className='workspace';$('#homeNav').hidden=true;if(parentNav)parentNav.hidden=false;renderProfile(main,true);renderSezgiHome();
 let c=reviewCounts();
 let nav=el('div');nav.className='home-tiles';
 for(let [icon,title,desc,cl,action] of [
 ['📚','Çalışma Alanım',data.packs.filter(p=>!examOnly(p)).length+' soru paketi','tile-blue primary-tile',()=>document.getElementById('pack-browser').scrollIntoView({block:'start',behavior:'smooth'})],
 ['📝','Gerçek Sınav','Sınav koşullarında kendini dene','tile-exam primary-tile',examScreen],
 ...(typeof NovaTangram==='undefined'?[]:[['🧩','Beceri Atölyesi','Günlük tangram görevin','tile-purple',()=>NovaTangram.hub()]]),
 ...(typeof NovaDiscovery==='undefined'?[]:[['🧭','Keşif ve Simülasyon Merkezi','12 etkileşimli atölye','tile-cyan',()=>discoveryHub()]]),
 ['🎯','Akıllı test','Sana özel çalışma','tile-purple',()=>practiceScreen()],
 ['📕','Yanlışlar defteri',(c.needed+c.developing)+' tekrar bekliyor','tile-orange',openMistakes],
 ['🧩','Benzer sorular','Farklı sorularla öğren','tile-cyan',()=>practiceScreen('similar')],
 ['📊','Yetenek haritam','Gelişimini keşfet','tile-green',()=>analysisScreen()],
 ['🏆','Profil ve başarılar','XP ve rozetlerin','tile-gold',profileScreen],
 ['📅','Çalışma takvimim','Çalıştığın günleri keşfet','tile-blue',()=>calendarScreen()],
 ['🧠','Pekiştirme alanları','Tekrarlanan hatalar','tile-purple',()=>errorScreen()]]){
  let b=btn(null,action,nav);b.className='home-tile '+cl;el('span',icon,b).className='tile-icon';el('strong',title,b);el('small',desc,b)
 }
 if(drafts().length){let section=el('section');section.className='draft-panel';el('h2','Kaldığın yerden devam et',section);
  for(let d of drafts().slice().sort((a,b)=>b.created-a.created)){let row=el('div',null,section);row.className='draft-row';let t=el('div',null,row);el('strong',draftTitle(d),t);el('small',(d.i+1)+' / '+d.refs.length+' · '+(d.answered?'Yanıt kaydedildi':'Devam edebilirsin'),t);let b=btn('Devam et ▶',()=>resumeDraft(d),row);b.disabled=!draftRefs(d);let remove=btn('Sil',()=>discardDraft(d),row);remove.className='secondary-button';if(b.disabled)el('small','Kaynak test eksik.',t)}
 }
 let browser=el('section');browser.id='pack-browser';el('h2','Testlerim',browser);
 let items=data.packs.filter(p=>!examOnly(p)).map(p=>({p,result:isCompleted(p)}));let completed=items.filter(x=>x.result).length;
 let summary=el('div',null,browser);summary.className='pack-summary';
 el('span','✓ '+completed+' tamamlandı',summary).className='summary-done';el('span',(items.length-completed)+' çözülmedi',summary).className='summary-new';
 if(!items.length)el('p','Henüz soru paketi yok. Veli panelinden ekleyebilirsin.',browser);
 else{
  let criteria=el('div',null,browser);criteria.className='test-filters';
  let search=input('Test veya konu ara');search.type='search';criteria.append(search);
  let topics=[...new Set(items.map(x=>categoryFor(x.p)))].sort((a,b)=>a.localeCompare(b,'tr'));
  let category=makeSelect(criteria,'Konu',[['','Tüm konular'],...topics.map(x=>[x,x])],'');
  let area=makeSelect(criteria,'Bilişsel alan',[['','Tüm alanlar'],...AREAS.map(a=>[a[0],a[1]]),['unknown','Sınıflandırılmamış']],'');
  let status=makeSelect(criteria,'Durum',[['','Tüm testler'],['new','Çözülmedi'],['done','Tamamlandı'],['draft','Yarım kaldı']],'');
  let list=el('div',null,browser);
  function render(){list.replaceChildren();let term=search.value.toLocaleLowerCase('tr-TR').trim();
   let found=items.filter(({p,result})=>(!term||(p.title+' '+categoryFor(p)).toLocaleLowerCase('tr-TR').includes(term))&&(!category.value||categoryFor(p)===category.value)&&(!area.value||p.questions.some(q=>areaOf(p,q)===area.value))&&(!status.value||status.value==='done'&&result||status.value==='new'&&!result||status.value==='draft'&&drafts().some(d=>d.packId===p.id)));
   if(!found.length){el('p','Bu seçime uygun test yok.',list);return}
   for(let topic of topics){let matching=found.filter(x=>categoryFor(x.p)===topic);if(!matching.length)continue;el('h3',topic,list).className='topic-heading';let cards=el('div',null,list);cards.className='pack-list';for(let {p,result} of matching){let d=drafts().find(d=>d.packId===p.id&&d.mode==='normal');let b=btn(null,()=>start(p),cards);b.className='pack-button '+(d?'pack-draft':result?'pack-done':'pack-new');el('span',p.title,b).className='pack-name';el('span',p.questions.length+' soru · '+[...new Set(p.questions.map(q=>areaOf(p,q)))].map(areaLabel).join(' / '),b).className='pack-meta';el('span',d?'▶ Devam et':result?'✓ Tamamlandı':'Çözülmedi',b).className='pack-status'}}
  }
  search.oninput=category.onchange=area.onchange=status.onchange=render;render()
 }
 btn('🔒 Veli paneli',gate).className='parent-button';
}
let failures=0,until=0;
function pinInput(title){let p=input(title,'password');p.inputMode='numeric';p.maxLength=6;p.autocomplete='off';return p}
function gate(){
 clear('Veli paneli');main.className='auth-screen';msg('Testleri yönetmek ve sonuçları görmek için veli PIN kodunu gir.');
 if(!data.pinHash){setupPin();return}
 let p=pinInput('Veli PIN (6 rakam)');main.append(p);let status=msg('');status.setAttribute('role','status');
 let enter=btn('Veli panelini aç',async()=>{if(Date.now()<until){status.textContent='Bir dakika bekleyin.';return}if(!/^\d{6}$/.test(p.value)){status.textContent='6 rakamlı PIN girin.';return}
 enter.disabled=true;try{const ok=await pinHash(p.value,un(data.pinSalt))===data.pinHash;if(!main.contains(p))return;if(ok){failures=0;admin()}else{if(++failures>=5){until=Date.now()+60000;failures=0}status.textContent='PIN yanlış.'}}catch(e){status.textContent='PIN kontrolü yapılamadı.'}finally{enter.disabled=false}});
 btn('Çalışma alanına dön',home).className='secondary-button';
}
function setupPin(){clear('Veli PIN kurulumu');main.className='auth-screen';msg('Yalnızca ilk kullanımda: Veli paneli için 6 rakamlı bir PIN belirleyin. Çocuk çalışma alanına parolasız girebilir.');pinForm(false)}
function pinForm(change){
 let old=change?pinInput('Mevcut veli PIN'):null;
 let a=pinInput('Yeni veli PIN (6 rakam)'),b=pinInput('Yeni PIN tekrar');if(old)main.append(old);main.append(a);main.append(b);let status=msg('');status.setAttribute('role','status');
 let submit=btn('PIN kaydet',async()=>{
 if(!/^\d{6}$/.test(a.value)||a.value!==b.value){status.textContent='PIN 6 rakam olmalı ve tekrar ile eşleşmeli.';return}
 submit.disabled=true;back.disabled=true;lockNav(true);
 let prevSalt=data.pinSalt,prevHash=data.pinHash;
 try{if(change&&(await pinHash(old.value,un(prevSalt)))!==prevHash)throw Error('Mevcut PIN yanlış.');
 let ps=bytes(16);let ph=await pinHash(a.value,ps);data.pinSalt=b64(ps);data.pinHash=ph;await save();admin('Veli PIN kodu kaydedildi.')}
 catch(e){data.pinSalt=prevSalt;data.pinHash=prevHash;status.textContent=e.message;submit.disabled=false;back.disabled=false}
 finally{lockNav(false)}
 });
 let back=btn('Vazgeç',change?()=>admin():home);back.className='secondary-button';
}
function changePin(){clear('Veli PIN kodunu değiştir');main.className='auth-screen';pinForm(true)}
function validImage(o){return Number.isFinite(o.width)&&o.width>0&&o.width<=4096&&Number.isFinite(o.height)&&o.height>0&&o.height<=4096&&typeof o.src==='string'&&o.src.length<=5000000&&/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(o.src)}
function validateBase(p){if(!p||typeof p.id!=='string'||typeof p.title!=='string'||!Array.isArray(p.questions)||!p.questions.length||p.questions.length>500)throw Error('Geçersiz paket');for(let f of ['topic','category','subtype'])if(p[f]!==undefined&&(typeof p[f]!=='string'||p[f].length>100))throw Error('Paket konu bilgisi geçersiz');for(let [i,q] of p.questions.entries()){let prefix=`${i+1}. soru: `;if(!q||typeof q.prompt!=='string'||!Array.isArray(q.options)||![4,6].includes(q.options.length)||!Number.isInteger(q.answer)||q.answer<0||q.answer>=q.options.length)throw Error(prefix+'Soru veya cevap yapısı geçersiz');for(let field of ['topic','category','subtype','type'])if(q[field]!==undefined&&(typeof q[field]!=='string'||q[field].length>100))throw Error(prefix+'Konu/alt tür metni geçersiz');if(q.difficulty!==undefined&&(!Number.isInteger(q.difficulty)||q.difficulty<1||q.difficulty>5))throw Error(prefix+'Zorluk 1–5 olmalı');if(q.shuffleOptions!==undefined&&typeof q.shuffleOptions!=='boolean')throw Error(prefix+'Şık karıştırma ayarı geçersiz');for(let [j,a] of [q.visual,...q.options].entries()){let loc=prefix+(j===0?'soru görseli':LETTERS[j-1]+' şıkkı');if(typeof a==='string'&&a.trim())continue;if(j===0&&(a==null||a===''))continue;if(!Array.isArray(a)||a.length>40||(j>0&&a.length===0))throw Error(loc+' — görsel dizisi geçersiz');for(let [k,o] of a.entries()){let label=loc+` / öğe ${k+1}: `;if(!o||!Number.isFinite(o.x)||!Number.isFinite(o.y))throw Error(label+'koordinat geçersiz');if(o.shape==='image'){if(!validImage(o))throw Error(label+'resim boyutu veya PNG/JPG/JPEG/WebP Base64 biçimi geçersiz');}else if(!['circle','square','triangle','diamond','line'].includes(o.shape)||!Number.isFinite(o.size))throw Error(label+'şekil türü veya boyutu geçersiz');}}}return p}
function validate(p){
 validateBase(p);
 if(p.area!==undefined&&!validArea(p.area))throw Error('Geçersiz bilişsel alan.');
 if(p.usage!==undefined&&!['study','exam'].includes(p.usage))throw Error('Paket kullanım türü study veya exam olmalı.');
 for(let [i,q] of p.questions.entries()){
  if(q.area!==undefined&&!validArea(q.area))throw Error((i+1)+'. soru: Geçersiz bilişsel alan.');
  if(q.memory!==undefined){
   let m=q.memory;
   const fail=()=>{throw Error((i+1)+'. soru: Hafıza gösterimi geçersiz.')};
   if(!m||typeof m!=='object'||m.instruction!==undefined&&typeof m.instruction!=='string')fail();
   const validateStimulus=v=>{if(!(typeof v==='string'&&v.trim()||Array.isArray(v)&&v.length))fail();validateBase({id:'memory',title:'memory',questions:[{prompt:'',options:['a','b','c','d'],answer:0,visual:v}]})};
   if(m.frames!==undefined){if(m.stimulus!==undefined||!Array.isArray(m.frames)||m.frames.length<2||m.frames.length>12||m.frames.some(f=>!f||!Number.isInteger(f.seconds)||f.seconds<1||f.seconds>60))fail();let total=m.frames.reduce((n,f)=>n+f.seconds,0);if(total>120||m.studySeconds!==undefined&&m.studySeconds!==total)fail();m.frames.forEach(f=>validateStimulus(f.stimulus))}
   else {if(!Number.isInteger(m.studySeconds)||m.studySeconds<1||m.studySeconds>120)fail();validateStimulus(m.stimulus)}
  }
 }
 return p
}
async function verifyImages(p){for(let [i,q] of p.questions.entries())for(let a of questionVisuals(q))if(Array.isArray(a))for(let o of a)if(o.shape==='image'){let im=new Image();im.src=imageSrc(o);try{await im.decode();if(!im.naturalWidth||!im.naturalHeight||im.naturalWidth*im.naturalHeight>16000000)throw Error()}catch(e){throw Error((i+1)+'. soruda bozuk veya çok büyük resim')}}}
function admin(notice=''){
 clear('Veli paneli');main.className='admin';let quick=el('div');quick.className='parent-quick';btn('✦ SEZGİ · Akıllı Koç analizi',sezgiParent,quick);btn('📊 Ayrıntılı gelişim analizi',()=>analysisScreen(true,30),quick);btn('🧠 Tekrarlanan hata analizi',()=>errorScreen(true),quick);btn('📅 Çalışma takvimi',()=>calendarScreen(true),quick);btn('📝 Sınav geçmişi',examHistory,quick);btn('💾 Şifreli yedek indir',backupScreen,quick);btn('↥ Yedek geri yükle',restoreScreen,quick);
 msg('JSON soru paketi yükle · 4 veya 6 şık · PNG/JPG/JPEG/WebP · çalışma, özel sınav ve tek/çok aşamalı görsel hafıza');
 let f=input('JSON','file');main.append(f);f.accept='.json,application/json';
 let status=msg(notice);status.className='admin-notice';status.setAttribute('role','status');
 let busy=false;
 async function action(work,success){
  if(busy)return;busy=true;
  const controls=[...main.querySelectorAll('button,input,select'),$('#lock'),$('#update'),$('#homeNav')];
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
 el('h2','Çalışma ayarları');let settings=el('section');settings.className='admin-profile';let toggle=makeSelect(settings,'Tekrar ve akıllı testlerde şıkları karıştır',[['no','Kapalı'],['yes','Açık']],getShuffleSetting()?'yes':'no');el('p','Yalnızca karıştırmaya uygun olduğu işaretlenmiş sorular ve daha önce hazırlanan doğrulanmış Test 1–5 karıştırılır. Sırası önemli sorular korunur.',settings);btn('Ayarı kaydet',()=>action(()=>changeShuffle(toggle.value==='yes'),'Çalışma ayarları kaydedildi.'),settings);el('h2','Öğrenci profili');
 let profile=ensureProfile(),profileBox=el('section');profileBox.className='admin-profile';
 let nameLabel=el('label','Profil adı',profileBox),name=el('input',null,profileBox);name.type='text';name.id='profileName';nameLabel.htmlFor=name.id;name.maxLength=40;name.value=profile.name;
 let avatarLabel=el('label','Profil simgesi',profileBox),avatar=el('select',null,profileBox);avatar.id='profileAvatar';avatarLabel.htmlFor=avatar.id;
 for(let [id,emoji,title] of AVATARS){let option=el('option',emoji+' '+title,avatar);option.value=id}avatar.value=profile.avatar;
 let choices=el('div',null,profileBox);choices.className='avatar-choices';let buttons=[];
 function highlight(){buttons.forEach(b=>{const chosen=b.dataset.avatar===avatar.value;b.classList.toggle('chosen',chosen);b.setAttribute('aria-pressed',String(chosen))})}
 for(let [id,emoji,title] of AVATARS){let b=btn(emoji,()=>{avatar.value=id;highlight()},choices);b.dataset.avatar=id;b.title=title;b.setAttribute('aria-label',title);buttons.push(b)}avatar.onchange=highlight;highlight();

 btn('Profili kaydet',()=>action(()=>editProfile(name.value,avatar.value),'Profil güncellendi.'),profileBox);
 let stat=profileStats();el('p',totalXP(profile).toLocaleString('tr-TR')+' XP · '+stat.attempts+' deneme · '+badgesFor(profile).filter(b=>b.earned).length+' rozet',profileBox).className='muted';
 if(typeof NovaTangram!=='undefined')NovaTangram.admin(main,action);
 el('h2','Sıfırlama ve temizlik');
 let resets=el('section');resets.className='reset-options';
 for(let [mode,title,description,warning] of [
 ['points','Puanları sıfırla','XP ve seviye sıfırlanır. Kazanılmış rozetler, testler, öğrenme durumları ve sonuçlar korunur.','Puanlar sıfırlansın mı? Eski sonuçlar yeniden XP olarak sayılmayacak.'],
 ['statuses','Çözülme durumlarını sıfırla','Tüm testler mavi olur. Puanlar ve sonuç geçmişi korunur.','Tüm testler çözülmedi olarak işaretlensin mi?'],
 ['profile','Profili tamamen sıfırla','Ad, simge, puanlar, rozetler, tangram ilerlemesi, sonuç ve soru geçmişi, yarım kalan çalışmalar ve çözülme durumları sıfırlanır. Soru paketleri ve PIN korunur.','Profil, yarım kalan çalışmalar ve tüm sonuç geçmişi kalıcı olarak sıfırlansın mı? Soru paketleri silinmez.'],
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
  el('span',p.questions.length+' soru · '+(examOnly(p)?'Özel sınav paketi':done?'✓ Çözüldü':'Çözülmedi'),title).className='manage-state '+(done?'state-done':'state-new');
  let buttons=el('div',null,row);buttons.className='manage-actions';
  if(!examOnly(p))btn(done?'Çözülmedi olarak işaretle':'Çözüldü olarak işaretle',()=>action(()=>setCompletion(p,!done),'Test durumu güncellendi.'),buttons).className=done?'mark-new':'mark-done';
  btn('Testi sil',()=>{if(!busy&&confirm('“'+p.title+'” testi bu cihazdan silinsin mi? Soru paketi kaldırılacak, önceki sonuçlar korunacak.'))action(()=>deletePack(p),'Test silindi.')},buttons).className='delete-pack';
 }
 el('h2','Sonuçlar');
 for(let r of data.results.slice(-30).reverse())msg(`${r.title}: ${r.correct}/${r.total} · ${r.seconds} sn · ${new Date(r.date).toLocaleDateString('tr')}`);
 btn('Şifreli yedek indir',backupScreen);btn('Yedek geri yükle',restoreScreen);
 btn('Veli PIN kodunu değiştir',changePin);btn('Veli panelinden çık',home).className='secondary-button'
}
function backupScreen(){
 clear('Şifreli yedek indir');main.className='auth-screen';msg('Bu yedek dosyasını korumak için ayrı bir parola belirleyin. Bu parola uygulama açılışında istenmez.');
 let a=input('Yedek parolası (en az 8 karakter)','password'),b=input('Yedek parolası tekrar','password');main.append(a);main.append(b);let status=msg('');
 let submit=btn('Yedeği indir',async()=>{if(a.value.length<8||a.value!==b.value){status.textContent='En az 8 karakterli, eşleşen parola girin.';return}
 submit.disabled=true;back.disabled=true;lockNav(true);
 try{let sa=bytes(16),k=await derive(a.value,sa),payload=await sealWith(k,sa,false,backupData());if(payload.length>250000000)throw Error('Yedek 250 MB sınırını aşıyor.');
 let link=document.createElement('a');link.href=URL.createObjectURL(new Blob([payload],{type:'application/json'}));link.download='NOVA-07-yedek-'+new Date().toISOString().slice(0,10)+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);admin('Şifreli yedek hazırlandı.')}
 catch(e){status.textContent='Yedek hazırlanamadı: '+e.message;submit.disabled=false;back.disabled=false}
 finally{lockNav(false)}
 });let back=btn('Vazgeç',()=>admin());back.className='secondary-button';
}
function imageSrc(o){return o.src.replace(/^data:image\/jpg;/,'data:image/jpeg;')}
function pureRaster(a){return Array.isArray(a)&&a.length===1&&a[0].shape==='image'&&validImage(a[0])}
function bounds(arrays){let x0=0,y0=0,x1=320,y1=120;for(let a of arrays){if(!Array.isArray(a)||pureRaster(a))continue;for(let o of a){let w=o.shape==='image'?o.width/2:Math.abs(o.size)+3,h=o.shape==='image'?o.height/2:Math.abs(o.size)+3;x0=Math.min(x0,o.x-w);x1=Math.max(x1,o.x+w);y0=Math.min(y0,o.y-h);y1=Math.max(y1,o.y+h)}}return [x0,y0,x1-x0,y1-y0].join(' ')}
function visual(a,p,box){if(typeof a==='string'){el('span',a,p).className='answer-text';return}if(!Array.isArray(a)||!a.length)return;if(pureRaster(a)){let im=el('img',null,p);im.className='raster';im.alt='';im.src=imageSrc(a[0]);im.draggable=false;return}let ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox',box||bounds([a]));svg.setAttribute('preserveAspectRatio','xMidYMid meet');p.append(svg);for(let o of a){let {x,y,size:s}=o,c=/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(o.color||'')?o.color:'#172b49';if(o.shape==='image'){if(!validImage(o))continue;let im=document.createElementNS(ns,'image');for(let [k,v] of Object.entries({x:x-o.width/2,y:y-o.height/2,width:o.width,height:o.height,href:imageSrc(o),preserveAspectRatio:'xMidYMid meet'}))im.setAttribute(k,v);svg.append(im);continue}let tag=o.shape==='circle'?'circle':o.shape==='square'?'rect':o.shape==='line'?'line':'polygon',e=document.createElementNS(ns,tag);let attrs=tag==='circle'?{cx:x,cy:y,r:s}:tag==='rect'?{x:x-s,y:y-s,width:2*s,height:2*s}:tag==='line'?{x1:x-s,y1:y,x2:x+s,y2:y,stroke:c,'stroke-width':4}:{points:o.shape==='triangle'?`${x},${y-s} ${x-s},${y+s} ${x+s},${y+s}`:`${x},${y-s} ${x+s},${y} ${x},${y+s} ${x-s},${y}`};for(let [k,v] of Object.entries(attrs))e.setAttribute(k,v);e.setAttribute('fill',c);svg.append(e)}}
// Only current/next question images are decoded; the cache is bounded by decoded pixels and count.
function memoryFrames(q){return q.memory?(q.memory.frames||[{seconds:q.memory.studySeconds,stimulus:q.memory.stimulus}]):[]}
function memorySeconds(q){return memoryFrames(q).reduce((n,f)=>n+f.seconds,0)}
function memoryFrameIndex(q,elapsed){let t=0,frames=memoryFrames(q);for(let i=0;i<frames.length;i++){t+=frames[i].seconds*1000;if(elapsed<t)return i}return -1}
function questionVisuals(q){return [q.visual,...memoryFrames(q).map(f=>f.stimulus),...q.options]}
const decodedImages=new Map();let decodedPixels=0;
function cachedDecode(o){let src=imageSrc(o),known=decodedImages.get(src);if(known){decodedImages.delete(src);decodedImages.set(src,known);return known.promise}let im=new Image(),entry={pixels:0,promise:null};im.src=src;entry.promise=im.decode().then(()=>{let pixels=im.naturalWidth*im.naturalHeight;if(!pixels||pixels>16000000)throw Error('Görsel boyutu geçersiz.');if(decodedImages.get(src)===entry){entry.pixels=pixels;decodedPixels+=pixels;while(decodedImages.size>24||decodedPixels>12000000){let [k,v]=decodedImages.entries().next().value;decodedImages.delete(k);decodedPixels-=v.pixels}}return im}).catch(e=>{if(decodedImages.get(src)===entry){decodedImages.delete(src);decodedPixels-=entry.pixels}throw e});decodedImages.set(src,entry);return entry.promise}
let warmGeneration=0,warmHandle=null;
function cancelWarm(){warmGeneration++;if(warmHandle!==null&&typeof cancelIdleCallback==='function')cancelIdleCallback(warmHandle);warmHandle=null}
async function preloadQuestion(q,active=()=>true){if(typeof Image!=='function'||typeof Image.prototype.decode!=='function')return;let seen=new Set();for(let a of questionVisuals(q))if(Array.isArray(a))for(let o of a)if(o.shape==='image'&&!seen.has(o.src)){if(!active())return;seen.add(o.src);await cachedDecode(o)}}
function afterPaint(cb){if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>requestAnimationFrame(cb));else cb()}
function readyQuestion(q,render,done,failed,active){if(typeof Image!=='function'||typeof Image.prototype.decode!=='function'){if(active()){render();afterPaint(()=>{if(active())done()})}return}preloadQuestion(q,active).then(async()=>{if(!active())return;render();let mounted=[...main.querySelectorAll('img')].filter(im=>typeof im.decode==='function');await Promise.all(mounted.map(im=>im.decode()));afterPaint(()=>{if(active())done()})}).catch(e=>{if(active())failed(e)})}
function warmNext(q){cancelWarm();if(!q||typeof requestIdleCallback!=='function')return;let ticket=warmGeneration;warmHandle=requestIdleCallback(()=>{if(ticket!==warmGeneration)return;warmHandle=null;preloadQuestion(q,()=>ticket===warmGeneration).catch(()=>{})})}
function renderMemoryPreview(q,parent){for(let [i,f] of memoryFrames(q).entries()){let preview=el('div',null,parent);preview.className='review-preview';if(memoryFrames(q).length>1)el('small','Gösterim '+(i+1)+' · '+f.seconds+' sn',parent);visual(f.stimulus,preview)}}
const REVIEW_DAY=86400000;
const questionSignatures=new WeakMap();
function questionSignature(q){
 if(questionSignatures.has(q))return questionSignatures.get(q);
 // Fingerprint the actual task, ignoring timing or explanatory-text edits.
 const content=[q.prompt,q.visual??null,q.options,q.answer];if(q.memory)content.push(q.memory.frames?['frames',...q.memory.frames.map(f=>f.stimulus)]:q.memory.stimulus);const s=JSON.stringify(content);let a=2166136261,b=2246822519;
 for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,3266489917)}
 const sig=(a>>>0).toString(16)+'-'+(b>>>0).toString(16)+'-'+s.length;
 questionSignatures.set(q,sig);return sig
}
function categoryFor(p){if(cleanLabel(p.topic))return cleanLabel(p.topic);return typeof p.category==='string'&&p.category.trim()?p.category.trim():p.title.split('·')[0].replace(/\s*[-–:]?\s*(test|deneme)\s*\d+.*$/i,'').trim()||p.title}
function questionRef(p,index){const q=p.questions[index];return {key:JSON.stringify([p.id,index,questionSignature(q)]),packId:p.id,index,title:p.title,category:topicOf(p,q),subtype:typeOf(p,q),area:areaOf(p,q),difficulty:Number.isInteger(q.difficulty)?q.difficulty:null,question:q}}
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
async function recordQuestionAnswer(ref,outcome,elapsed,sessionId,now=Date.now(),pending=null,mode='normal',deferSave=false){
 const p=ensureProfile(),rows=history(),index=rows.findIndex(r=>r.key===ref.key),previous=index<0?null:rows[index],oldAwards=p.reviewAwards.slice();
 let r=previous?{...previous}:{key:ref.key,packId:ref.packId,index:ref.index,title:ref.title,category:ref.category,attempts:0,correct:0,wrong:0,timeout:0,totalMs:0,stage:0,firstCorrectAt:0,firstSession:'',nextReview:0};
 let wasMistake=r.wrong+r.timeout>0,earned=0;
 r.attempts++;r.totalMs+=Math.max(0,Math.min(86400000,elapsed));r.last=now;r.title=ref.title;r.category=ref.category;r.subtype=ref.subtype;r.area=ref.area;
 if(outcome==='correct'){
  r.correct++;
  if(wasMistake&&r.stage===0){r.stage=1;r.firstCorrectAt=now;r.firstSession=sessionId;r.nextReview=now+REVIEW_DAY;earned+=grantReview(p,r.key,'first')}
  else if(wasMistake&&r.stage===1&&now>=r.nextReview&&sessionId!==r.firstSession){r.stage=2;r.nextReview=0;earned+=grantReview(p,r.key,'learned')}
 }else{if(outcome==='timeout')r.timeout++;else r.wrong++;r.stage=0;r.firstCorrectAt=0;r.firstSession='';r.nextReview=0}
 if(index<0)rows.push(r);else rows[index]=r;
 let logs=events(),oldDrafts=drafts().slice(),nextDraft=null;logs.push({key:ref.key,packId:ref.packId,index:ref.index,category:ref.category,subtype:ref.subtype||'Belirtilmemiş',area:ref.area,difficulty:ref.difficulty,outcome,elapsed:Math.max(0,Math.min(86400000,elapsed)),date:now,sessionId,mode,xpEarned:earned});if(pending){nextDraft={...pending,reviewEarned:pending.reviewEarned+earned};data.drafts=[...oldDrafts.filter(d=>d.id!==nextDraft.id),nextDraft]}try{if(!deferSave)await save();return {earned,row:r,draft:nextDraft}}catch(e){logs.pop();data.drafts=oldDrafts;if(index<0)rows.pop();else rows[index]=previous;p.reviewAwards=oldAwards;throw e}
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
 let make=btn('Yanlışlarımdan tekrar testi oluştur',()=>{sync();let n=notebookSettings.limit==='all'?available.length:Number(notebookSettings.limit);let refs=shuffle(available).slice(0,n).map(o=>o.ref);if(refs.length)return startReview(refs,notebookSettings.timed)},filter);make.className='review-create';make.disabled=!available.length;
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
  if(wasWrong){let retry=btn('Tekrar çöz',()=>{sync();if(ref)return startReview([ref],notebookSettings.timed)},card);retry.disabled=!ref;if(ref){let refs=similarRefs(ref);let b=btn('Benzer sorular ('+refs.length+')',()=>startPractice(refs,'similar',false),card);b.className='secondary-button';b.disabled=!refs.length}}
 }
 btn('Profilime dön',profileScreen).className='secondary-button';btn('Çalışma alanına dön',home).className='secondary-button'
}
// v1.1 — metadata, practice selection and analysis without external libraries.
function cleanLabel(x){return typeof x==='string'?x.trim().slice(0,100):''}
function topicOf(p,q){return cleanLabel(q.topic)||cleanLabel(q.category)||cleanLabel(p.topic)||categoryFor(p)}
const KNOWN_TYPES={"6a050711-6dc2394b-32077":"Renkli kare desenleri","c2c1ba05-f32c2263-55544":"Çeyrek parça ve yön","c0651d82-111fa2e6-31645":"Renkli kare desenleri","286abb52-52843b7e-56760":"Çeyrek parça ve yön","95c2c081-4b8d69f3-32309":"Renkli kare desenleri","d93bd8e8-49db2a9e-56836":"Çeyrek parça ve yön","789d771f-efd9932b-31277":"Renkli kare desenleri","1a5e965e-9dfdcea8-53648":"Çeyrek parça ve yön","24ca797c-a7c17266-30889":"Renkli kare desenleri","301e96a6-1d219a90-63828":"Çeyrek parça ve yön","b8541e4-952ee8fc-30493":"Renkli kare desenleri","7cbd64fb-372cfa2f-62844":"Çeyrek parça ve yön","a9825ac3-1d1847f1-87987":"Şekil ve renk eşleştirme","871ebc2d-b92d5eb1-94347":"Şekil sayısı ve renk","4fa32eb0-2b1ca630-89979":"İç ve dış şekil","b2b57036-c813a9ac-67235":"Şekil ve renk eşleştirme","fc7f917e-7a06b24c-68807":"Şekil sayısı ve renk","ab4695ee-6a881f3e-102383":"İç ve dış şekil","92814cdc-6d77bdf6-92219":"Şekil ve renk eşleştirme","7945cc1a-16df661a-71667":"Şekil sayısı ve renk","4ba3913f-2bdb0b61-108031":"İç ve dış şekil","af0186cb-7a58e05f-68027":"Şekil ve renk eşleştirme","cc2717e9-94e7d7bf-78807":"Şekil sayısı ve renk","bb1edaa7-2eb2bb3b-98847":"İç ve dış şekil","d9f411f7-203db3bd-98107":"Şekil ve renk eşleştirme","b0a3a6ac-16c3ed68-73087":"Şekil sayısı ve renk","d17227dd-5fdb3675-92419":"İç ve dış şekil","6c2e0c7-b42f0a61-69871":"Şekil ve renk eşleştirme","6258a57c-492bf0f4-78163":"Şekil sayısı ve renk","d503d86b-2c2af78d-128011":"İç ve dış şekil","a4bbf016-abbdb98e-84895":"Şekil ve renk eşleştirme","d157f8f2-fbee8dce-77319":"Şekil sayısı ve renk","fcd053bf-f82b5dd7-104383":"İç ve dış şekil","a0a038ca-e80d23c-65623":"Şekil ve renk eşleştirme","5bb2e529-8ba4a311-85395":"Şekil sayısı ve renk","4d26e80d-c17e6133-113891":"İç ve dış şekil","481aaa3a-47ec1394-26010":"Ok yönü","77148949-923d7aeb-33646":"Nokta konumu","f9115483-7087e81b-46442":"Kenar sayısı ve renk","93e37a2d-5f8dabc7-19398":"Basamak artışı","92096a3a-43d56664-26022":"Ok yönü","51300b35-d812bebb-33478":"Nokta konumu","32f86cc0-38b6bcac-45906":"Kenar sayısı ve renk","c133262a-be38c5d0-19546":"Basamak artışı","b2f5a6ae-918caeae-38578":"Ok ve nokta birlikte","5216cd96-bb2f08c4-41038":"İki nesnenin konumu","c9a80235-89c2d25b-46162":"Kenar sayısı ve renk","b505b2a4-dbf6c6da-19590":"Basamak artışı","6dcdc1e9-95247643-22986":"Ok yönü","9f23036e-f1d5eb6-31326":"Nokta konumu","322434fd-af07cfc9-50618":"Kenar sayısı ve renk","88e0eb6-eed0b7c8-22290":"Basamak artışı","8626eab9-fc69a453-35426":"Ok ve nokta birlikte","cd490e52-1b926890-38634":"İki nesnenin konumu","1e73f7d2-149db01c-50942":"Kenar sayısı ve renk","561239ba-3c0c058a-22066":"Basamak artışı","7407c380-9672722c-37122":"Ok ve nokta birlikte","a0cf5899-85683bb7-36738":"İki nesnenin konumu","6a242987-f1674e53-51118":"Kenar sayısı ve renk","192ad018-7c97ebee-22338":"Basamak artışı"};
function typeOf(p,q){return cleanLabel(q.subtype)||cleanLabel(q.type)||cleanLabel(p.subtype)||KNOWN_TYPES[questionSignature(q)]||'Belirtilmemiş'}
function skillKey(r){return JSON.stringify([r.category,r.subtype||'Belirtilmemiş'])}
function allRefs(){return data.packs.filter(p=>!examOnly(p)).flatMap(p=>p.questions.map((_,i)=>questionRef(p,i)))}
function events(){if(!Array.isArray(data.answerEvents))data.answerEvents=[];return data.answerEvents}
function legacyRows(){let byKey=new Map();for(let e of events()){let v=byKey.get(e.key)||{n:0,c:0,ms:0};v.n++;v.c+=e.outcome==='correct';v.ms+=e.elapsed;byKey.set(e.key,v)}
 return history().map(r=>{let e=byKey.get(r.key)||{n:0,c:0,ms:0};return {...r,attempts:r.attempts-e.n,correct:r.correct-e.c,totalMs:Math.max(0,r.totalMs-e.ms)}}).filter(r=>r.attempts>0)
}
function periodEvents(days=0){let from=days?Date.now()-days*86400000:0;return events().filter(e=>e.date>=from)}
function skillStats(days=0){
 let map=new Map(),seen=new Set();
 function add(r,score,legacy=false){let k=skillKey(r),v=map.get(k)||{category:r.category,subtype:r.subtype||'Belirtilmemiş',n:0,correct:0,legacy:0};v.n++;v.correct+=score;v.legacy+=legacy?1:0;map.set(k,v)}
 // First observed independent answer in the selected period; repeating the same item
 // or using the wrong-answer review never inflates the skill score.
 for(let e of periodEvents(days)){if(e.mode==='review'||seen.has(contentKey(e.key)))continue;seen.add(contentKey(e.key));let ref=resolveQuestion(e);add(ref||e,e.outcome==='correct'?1:0)}
 if(!days)for(let r of legacyRows()){if(seen.has(contentKey(r.key)))continue;seen.add(contentKey(r.key));let ref=resolveQuestion(r);add(ref||r,r.correct/r.attempts,true)}
 return [...map.values()].map(v=>({...v,rate:v.correct/v.n})).sort((a,b)=>a.rate-b.rate||b.n-a.n||a.category.localeCompare(b.category,'tr'))
}
function topicStats(stats){let map=new Map();for(let s of stats){let v=map.get(s.category)||{category:s.category,n:0,correct:0,legacy:0};v.n+=s.n;v.correct+=s.correct;v.legacy+=s.legacy;map.set(s.category,v)}return [...map.values()].map(v=>({...v,rate:v.correct/v.n})).sort((a,b)=>a.rate-b.rate||b.n-a.n)}
function uniqueRefs(refs){let seen=new Set();return refs.filter(r=>{let sig=questionSignature(r.question);if(seen.has(sig))return false;seen.add(sig);return true})}
function contentKey(key){try{return JSON.parse(key)[2]||key}catch{return key}}
function preferUnseen(refs){let seen=new Set(history().map(r=>contentKey(r.key)));return shuffle(refs).sort((a,b)=>Number(seen.has(contentKey(a.key)))-Number(seen.has(contentKey(b.key))))}
function smartRefs(n,category=''){
 let priorities=priorityTypes(),stats=skillStats(),topics=topicStats(stats),bySkill=new Map(stats.map(s=>[skillKey(s),s])),byTopic=new Map(topics.map(s=>[s.category,s]));
 let groups=[[],[],[]],unknown=[];for(let ref of uniqueRefs(allRefs().filter(r=>!category||r.category===category))){
  let stat=bySkill.get(skillKey(ref));if(!stat||stat.n<3)stat=byTopic.get(ref.category);
  if(priorities.has(skillKey(ref))){groups[0].push(ref);continue}if(!stat||stat.n<3){unknown.push(ref);continue}groups[stat.rate<.60?0:stat.rate<.80?1:2].push(ref)
 }
 groups=groups.map(group=>{let seen=new Set(history().map(r=>contentKey(r.key)));return preferUnseen(group).sort((a,b)=>Number(seen.has(contentKey(a.key)))-Number(seen.has(contentKey(b.key)))||Number(priorities.has(skillKey(b)))-Number(priorities.has(skillKey(a))))});unknown=preferUnseen(unknown);
 let targets=[Math.round(n*.5),Math.round(n*.3),0];targets[2]=n-targets[0]-targets[1];
 let result=[];for(let i=0;i<3;i++)result.push(...groups[i].splice(0,targets[i]));
 let rest=preferUnseen([...unknown,...groups.flat()]);result.push(...rest.slice(0,Math.max(0,n-result.length)));return shuffle(result)
}
function similarRefs(ref,n=10){
 let signature=questionSignature(ref.question),same=allRefs().filter(r=>r.category===ref.category&&questionSignature(r.question)!==signature);
 let exact=ref.subtype&&ref.subtype!=='Belirtilmemiş'?same.filter(r=>r.subtype===ref.subtype):[];
 // If no subtype was provided, fall back explicitly to same topic. Tagged
 // questions never silently claim other subtypes share the same rule.
 return preferUnseen(uniqueRefs(ref.subtype&&ref.subtype!=='Belirtilmemiş'?exact:same)).slice(0,n)
}
function practiceScreen(mode='smart'){
 clear(mode==='similar'?'Benzer soru çalışması':'Akıllı karma test');main.className='practice-screen';
 if(mode==='similar'){
  msg('Zorlandığın sorunun aynısını değil, aynı türden farklı soruları çöz. Alt tür bilgisi yoksa aynı konudan seçim yapılır.');
  let rows=mistakes().map(r=>({r,ref:resolveQuestion(r)})).filter(o=>o.ref);if(!rows.length)msg('Henüz benzer soru çalışması için kayıtlı yanlış yok.');
  let list=el('div');list.className='review-list';for(let {r,ref} of rows){let c=el('article',null,list);c.className='review-item';el('strong',ref.title+' · Soru '+(ref.index+1),c);el('p',ref.category+' / '+ref.subtype,c);let candidates=similarRefs(ref,10);let button=btn(candidates.length+' farklı soruyla çalış',()=>startPractice(candidates,'similar',false),c);button.disabled=!candidates.length;if(!candidates.length)el('p','Bu türde başka soru yok. Yeni paket eklenebilir.',c)}
  return
 }
 msg('Zorlandığın konulardan daha çok, iyi olduğun konulardan da biraz soru seçilir. Yeni sorulara öncelik verilir.');
 let panel=el('section');panel.className='review-filters';
 let cats=[...new Set(allRefs().map(r=>r.category))].sort((a,b)=>a.localeCompare(b,'tr'));
 let category=makeSelect(panel,'Konu',[['','Tüm konular'],...cats.map(c=>[c,c])],'');
 let count=makeSelect(panel,'Soru sayısı',[['10','10 soru'],['20','20 soru'],['30','30 soru']],'10');
 let time=makeSelect(panel,'Süre',[['no','Süresiz'],['yes','Süreli']],'no');
 let detail=el('p','',panel);detail.className='muted';
 let work=btn('Akıllı testi başlat',()=>{let refs=smartRefs(Number(count.value),category.value);if(refs.length)return startPractice(refs,'smart',time.value==='yes')},panel);work.className='review-create';
 function refresh(){let n=uniqueRefs(allRefs().filter(r=>!category.value||r.category===category.value)).length;work.disabled=!n;detail.textContent=Math.min(n,Number(count.value))+' farklı soru kullanılabilir. Yeterli veri yoksa farklı sorulardan keşif seçimi yapılır.'}category.onchange=count.onchange=refresh;refresh();
 renderRecommendations(main,skillStats());
}
function recommendationPlan(stats,source=allRefs(),rows=events()){
 let pool=uniqueRefs(source),priorities=priorityTypes(),out=[],used=new Set(),seen=new Set();
 function add(label,why,refs){let r=preferUnseen(refs.filter(x=>!used.has(questionSignature(x.question)))).slice(0,10);for(let x of r)used.add(questionSignature(x.question));out.push({label,why,refs:r})}
 for(let st of stats.filter(x=>x.n>=3&&x.rate<.8).sort((a,b)=>Number(priorities.has(skillKey(b)))-Number(priorities.has(skillKey(a)))||a.rate-b.rate||b.n-a.n).slice(0,3)){
  let label=st.category+(st.subtype==='Belirtilmemiş'?'':' · '+st.subtype);seen.add(st.category);
  let exact=pool.filter(x=>x.category===st.category&&(st.subtype==='Belirtilmemiş'||x.subtype===st.subtype)),fallback=pool.filter(x=>x.category===st.category);add(label,Math.round(st.rate*100)+'% doğru · '+st.n+' farklı soru'+(exact.length?'':fallback.length?' · aynı konudan çalışma':''),exact.length?exact:fallback)
 }
 const byArea=new Map();let counted=new Set();for(let r of rows){let k=contentKey(r.key);if(r.mode==='review'||counted.has(k))continue;counted.add(k);let a=areaForRecord(r);if(!validArea(a))continue;let v=byArea.get(a)||{a,n:0,c:0};v.n++;v.c+=r.outcome==='correct';byArea.set(a,v)}
 for(let v of [...byArea.values()].filter(x=>x.n>=3&&x.c/x.n<.8).sort((a,b)=>a.c/a.n-b.c/b.n)){if(out.length>=3)break;let refs=pool.filter(x=>x.area===v.a&&!seen.has(x.category));if(!refs.length&&out.length)continue;add(areaLabel(v.a),Math.round(100*v.c/v.n)+'% doğru · '+v.n+' farklı soru',refs)}
 return out
}
function renderRecommendations(parent,stats,rows=events()){
 let box=el('section',null,parent);box.className='analysis-card';el('h2','Sana özel çalışma önerileri',box);let plan=recommendationPlan(stats,allRefs(),rows);
 el('p','Öneriler en az üç farklı sorudan gelen verilere göre hazırlanır. Sonuç bir tanı veya yetenek ölçümü değildir.',box).className='muted';
 if(!plan.length){el('p','Farklı türlerle pratik yapmaya devam et. Veri arttıkça sana uygun öneriler oluşacak.',box);}
 for(let st of plan){let r=el('div',null,box);r.className='personal-recommendation';let info=el('div',null,r);el('strong',st.label,info);el('small',st.why,info);el('small',st.refs.length?st.refs.length+' farklı çalışma sorusu hazır':'Bu alana uygun çalışma paketi henüz yüklenmemiş.',info);if(st.refs.length)btn('Pekiştir',()=>startPractice(st.refs,'smart',false),r);else btn('Yanlışlar defteri',openMistakes,r).className='secondary-button'}
}
function chartLine(parent,title,points,format,limit=null){
 let box=el('section',null,parent);box.className='analysis-card';el('h2',title,box);
 if(!points.length){el('p','Henüz yeterli kayıt yok.',box);return}
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 600 200');svg.setAttribute('role','img');svg.setAttribute('aria-label',title+': '+points.map(p=>p.label+' '+format(p.value)).join(', '));svg.classList.add('line-chart');box.append(svg);
 function shape(tag,attrs,txt){let e=document.createElementNS(ns,tag);for(let [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(txt!==undefined)e.textContent=txt;svg.append(e);return e}
 let max=limit||Math.max(10,Math.ceil(Math.max(...points.map(p=>p.value))/10)*10),x=i=>points.length===1?310:48+i*530/(points.length-1),y=v=>164-140*v/max;
 for(let i=0;i<=4;i++){let v=max*i/4;shape('line',{x1:48,y1:y(v),x2:578,y2:y(v),stroke:'#dce6f0'});shape('text',{x:42,y:y(v)+4,'text-anchor':'end',fill:'#526781','font-size':11},format(Math.round(v)))}
 shape('polyline',{points:points.map((p,i)=>x(i)+','+y(p.value)).join(' '),fill:'none',stroke:'#2765bf','stroke-width':3,'stroke-linejoin':'round'});
 points.forEach((p,i)=>{let c=shape('circle',{cx:x(i),cy:y(p.value),r:4,fill:'#2765bf'});let t=document.createElementNS(ns,'title');t.textContent=p.label+' · '+format(p.value);c.append(t);if(i===0||i===points.length-1||points.length<=6||i%Math.ceil(points.length/5)===0)shape('text',{x:x(i),y:184,'text-anchor':'middle',fill:'#526781','font-size':11},p.label)});
 el('p',points.length===1?'Bir kayıt var: '+format(points[0].value):'İlk: '+format(points[0].value)+' · Son: '+format(points.at(-1).value),box).className='muted';
}
function analysisScreen(parentMode=false,days=0){
 clear(parentMode?'Ayrıntılı gelişim raporu':'Yetenek haritam');main.className='analysis-screen';let filter=el('section');filter.className='analysis-filter';let period=makeSelect(filter,'Dönem',[['7','Son 7 gün'],['30','Son 30 gün'],['90','Son 90 gün'],['0','Tüm zamanlar']],String(days));period.onchange=()=>analysisScreen(parentMode,Number(period.value));
 msg('Bu veriler uygulamadaki çalışmaları gösterir; BİLSEM sonucu veya yetenek tanısı değildir. Hız için puan verilmez.');
 let es=periodEvents(days),stats=skillStats(days),topics=topicStats(stats),old=days?[]:legacyRows(),n=es.length+old.reduce((s,r)=>s+r.attempts,0),c=es.filter(e=>e.outcome==='correct').length+old.reduce((s,r)=>s+r.correct,0),time=es.reduce((s,e)=>s+e.elapsed,0)+old.reduce((s,r)=>s+r.totalMs,0);
 let summary=el('div');summary.className='analytics-summary';for(let [label,v] of [['Cevaplanan',n],['Doğruluk',n?'%'+Math.round(c/n*100):'—'],['Ort. süre',n?Math.round(time/n/1000)+' sn':'—']]){let b=el('div',null,summary);el('strong',String(v),b);el('span',label,b)}
 renderCognitive(main,days,parentMode);if(parentMode&&typeof NovaTangram!=='undefined')NovaTangram.report(main,days);let skill=el('section');skill.className='analysis-card';el('h2','Konu ve soru türleri',skill);el('p','Her dönemde bir sorunun ilk bağımsız cevabı esas alınır. Yanlış tekrarları bu puanı şişirmez. 3 sorudan az veri ön değerlendirmedir.',skill).className='muted';
 if(!stats.length)el('p','Henüz ölçülebilir soru geçmişi yok.',skill);
 for(let s of topics){let group=el('details',null,skill);group.className='skill-group';let heading=el('summary',null,group);renderBar(heading,s.category,s.rate,s.n,s.legacy);for(let t of stats.filter(x=>x.category===s.category))renderBar(group,t.subtype,t.rate,t.n,t.legacy)}
 if(old.length)el('p','v1.0 kayıtları: tarih/ilk cevap ayrıntısı yoksa tüm zamanlarda eski toplam doğruluk tahmini olarak kullanılır. Tarih filtrelerine dahil edilmez.',skill).className='muted';
 let daily=new Map();for(let e of es){let d=new Date(e.date),k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),v=daily.get(k)||{label:d.toLocaleDateString('tr-TR',{day:'numeric',month:'numeric'}),n:0,c:0,ms:0};v.n++;v.c+=e.outcome==='correct';v.ms+=e.elapsed;daily.set(k,v)}
 let daysList=[...daily.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(x=>x[1]);chartLine(main,'Başarı gelişimi',daysList.map(d=>({label:d.label,value:Math.round(100*d.c/d.n)})),x=>'%'+x,100);chartLine(main,'Ortalama cevaplama süresi',daysList.map(d=>({label:d.label,value:Math.round(d.ms/d.n/1000)})),x=>x+' sn');
 let lr=reviewCounts(),learn=el('section');learn.className='analysis-card';el('h2','Öğrenme durumu · tüm zamanlar',learn);let bar=el('div',null,learn);bar.className='learning-donut';bar.setAttribute('role','img');bar.setAttribute('aria-label',lr.needed+' tekrar gerekli, '+lr.developing+' pekiştirilmeli, '+lr.learned+' öğrenildi');let total=lr.total||1;bar.style.background=lr.total?'conic-gradient(#bd4f54 0 '+(lr.needed/total*100)+'%,#d6a13c '+(lr.needed/total*100)+'% '+((lr.needed+lr.developing)/total*100)+'%,#268052 0)':'#e2e9f1';el('strong',String(lr.total),bar);for(let [label,n,state] of [['Tekrar gerekli',lr.needed,0],['Pekiştirilmeli',lr.developing,1],['Öğrenildi',lr.learned,2]])el('span',label+' · '+n,learn).className='review-stage stage-'+state;btn('Yanlış sorular defteri',openMistakes,learn).className='secondary-button';
 let by=new Map();for(let e of es){let v=by.get(e.key)||[];v.push(e);by.set(e.key,v)}let pairs=[...by.values()].filter(v=>v.length>1);let comp=el('section');comp.className='analysis-card';el('h2','İlk ve son cevap karşılaştırması',comp);if(pairs.length){renderBar(comp,'İlk cevap',pairs.filter(v=>v[0].outcome==='correct').length/pairs.length,pairs.length,0);renderBar(comp,'Son cevap',pairs.filter(v=>v.at(-1).outcome==='correct').length/pairs.length,pairs.length,0);el('p','Aynı dönemde en az iki kez yanıtlanan sorular.',comp).className='muted'}else el('p','Karşılaştırma için tekrar çözüm gerekiyor.',comp);
 renderRecommendations(main,stats,es);renderExamTrend(main,days,false);btn('Tekrarlanan hata analizi',()=>errorScreen(parentMode,days)).className='secondary-button';btn('Çalışma takvimim',()=>calendarScreen(parentMode)).className='secondary-button';
 if(parentMode){el('h2','Son tamamlanan testler');for(let r of data.results.filter(r=>!days||r.date>=Date.now()-days*86400000).slice(-30).reverse())msg(r.title+' · '+r.correct+'/'+r.total+' · '+reviewDate(r.date));if(!data.results.length)msg('Henüz tamamlanan normal test yok.');btn('Veli paneline dön',()=>admin()).className='secondary-button'}
}
function renderBar(parent,label,rate,n,legacy,errorRate=false){let row=el('div',null,parent);row.className='skill-bar';let title=el('div',null,row);el('span',label,title);el('strong','%'+Math.round(rate*100),title);let track=el('div',null,row);track.className='skill-track';let fill=el('span',null,track);fill.style.width=(rate*100)+'%';fill.style.background=errorRate?(rate>=.4?'#bd4f54':'#c58a28'):(rate>=.8?'#268052':rate>=.6?'#c58a28':'#bd4f54');el('small',n+' farklı soru'+(n<3?' · az veri':'')+(legacy?' · '+legacy+' eski kayıt':''),row)}
// Durable drafts: immutable question references, never duplicate raster data.
function drafts(){if(!Array.isArray(data.drafts))data.drafts=[];return data.drafts}
function durationFor(q){return Number.isFinite(q.seconds??q.duration)?Math.max(10,Math.min(300,Math.round(q.seconds??q.duration))):(/örüntü|sıradaki/i.test(q.prompt)?35:45)}
function markerKey(d){return 'nova07.timer.'+d.id}
function markElapsed(d,ms){try{localStorage.setItem(markerKey(d),JSON.stringify({i:d.i,elapsed:Math.round(ms)}))}catch{}}
function clearMarker(d){try{localStorage.removeItem(markerKey(d))}catch{}}
function elapsedFor(d){let ms=d.elapsed||0;try{let m=JSON.parse(localStorage.getItem(markerKey(d))||'null');if(m&&m.i===d.i&&Number.isFinite(m.elapsed))ms=Math.max(ms,m.elapsed)}catch{}return Math.max(0,Math.min(86400000,ms))}
function optionsFor(d,ref,index){let q=ref.question,order=d.orders?.[index];if(!Array.isArray(order)||order.length!==q.options.length||new Set(order).size!==q.options.length||order.some(i=>!Number.isInteger(i)||i<0||i>=q.options.length))order=q.options.map((_,i)=>i);return {...q,options:order.map(i=>q.options[i]),answer:order.indexOf(q.answer),order}}
function draftRefs(d){if(!Array.isArray(d.refs)||!d.refs.length)return null;let refs=d.refs.map(resolveQuestion);return refs.every(Boolean)?refs:null}
function draftTitle(d){return d.title||'Yarım kalan çalışma'}
function snapshotRef(r){return {key:r.key,packId:r.packId,index:r.index}}
function lockNav(value){for(let id of ['#homeNav','#update','#lock','#parentNav','#discoveryNav']){let b=$(id);if(b)b.disabled=value}}
function showError(x){msg(x.message||String(x)).className='bad'}
async function replaceDraft(d,remove=false){let previous=drafts().slice();data.drafts=remove?previous.filter(x=>x.id!==d.id):[...previous.filter(x=>x.id!==d.id),d];try{await save()}catch(e){data.drafts=previous;throw e}}
async function discardDraft(d){if(!confirm('Yarım kalan bu çalışmayı silmek istiyor musun? Verilmiş cevapların geçmişi korunur.'))return;lockNav(true);let thaw=freezeMain();try{await replaceDraft(d,true);clearMarker(d);home()}catch(e){showError(e)}finally{thaw();lockNav(false)}}
let launching=false,quizPause=null,quizVisibility=null;
function freezeMain(){let controls=[...main.querySelectorAll('button,input,select')],states=controls.map(b=>b.disabled);controls.forEach(b=>b.disabled=true);return ()=>controls.forEach((b,i)=>b.disabled=states[i])}
async function beginDraft(refs,mode,timed,title,shuffleChoices=false){
 if(launching||!refs.length)return;launching=true;lockNav(true);let thaw=freezeMain();
 try{
  let d={v:1,id:b64(bytes(12)),mode,title,packId:mode==='normal'?refs[0].packId:null,refs:refs.map(snapshotRef),i:0,correct:0,timed,reviewEarned:0,activeMs:0,elapsed:0,answered:null,created:Date.now(),oldLevel:levelInfo(totalXP()).number,oldBadges:badgesFor().filter(b=>b.earned).map(b=>b.title),orders:refs.map(r=>{let a=r.question.options.map((_,i)=>i);return shuffleChoices&&(r.question.shuffleOptions===true||r.question.shuffleOptions===undefined&&!!KNOWN_TYPES[questionSignature(r.question)])?shuffle(a):a})};
  await replaceDraft(d);resumeDraft(d)
 }catch(e){showError(e)}finally{launching=false;thaw();lockNav(false)}
}
function resumeDraft(d){
 let refs=draftRefs(d);if(!refs||!Number.isInteger(d.i)||d.i<0||d.i>=refs.length){msg('Yarım kalan çalışmanın kaynak soruları artık bulunamıyor. Aynı paketleri tekrar yükleyebilirsin.').className='bad';return}
 let p=d.mode==='normal'?data.packs.find(p=>p.id===d.packId):{title:d.title,questions:refs.map(r=>r.question)};
 if(!p||p.questions.length!==refs.length||d.mode==='normal'&&refs.some((r,i)=>r.packId!==p.id||r.index!==i)){msg('Test değişmiş; eski çalışmaya devam edilemiyor.').className='bad';return}
 session={...d,p,refs,draft:d,elapsed:elapsedFor(d)};question()
}
function start(p){if(examOnly(p))return examScreen();let d=drafts().find(x=>x.mode==='normal'&&x.packId===p.id);if(d){resumeDraft(d);return Promise.resolve()}return beginDraft(p.questions.map((_,i)=>questionRef(p,i)),'normal',true,p.title)}
function startReview(refs,timed){return beginDraft(refs,'review',timed,'Yanlışlardan tekrar',getShuffleSetting())}
function startPractice(refs,mode,timed){return beginDraft(refs,mode,timed,mode==='similar'?'Benzer soru çalışması':'Akıllı karma test',getShuffleSetting())}
function getShuffleSetting(){return data.settings?.shuffleReview!==false}
function quizAwards(s,earned){let points=msg(earned?'+'+earned+' XP kazandın!':'Güzel çalışma! Her deneme öğrenmene yardımcı olur.');points.className='earned-xp';
 const level=levelInfo(totalXP());if(level.number>s.oldLevel)msg('Yeni seviye: '+level.number+' · '+level.title+' ✨');
 announceBadges(s.oldBadges)}
async function endQuiz(s){
 quizPause=quizVisibility=null;clear('Çalışma tamamlandı');main.className='result-screen';msg(s.correct+' / '+s.refs.length+' doğru');
 const p=ensureProfile(),oldEntries=p.entries.slice(),oldImproved=p.improved,previous=s.p.completionOverride,oldDrafts=drafts().slice(),oldResults=data.results.slice(),oldPractices=practiceResults().slice();
 let earned=0;
 if(s.mode==='normal'){
  s.p.completionOverride=true;let r={packId:s.p.id,title:s.p.title,correct:s.correct,total:s.refs.length,seconds:Math.round(s.activeMs/1000),date:Date.now(),sessionId:s.id};
  if(!data.results.some(x=>x.sessionId===s.id)){data.results.push(r);earned=addEarning(p,r);r.baseXp=earned}
 }else if(!practiceResults().some(r=>r.sessionId===s.id)){practiceResults().push({sessionId:s.id,mode:s.mode,title:s.p.title,total:s.refs.length,correct:s.correct,seconds:Math.round(s.activeMs/1000),date:Date.now()})}
 data.drafts=oldDrafts.filter(d=>d.id!==s.id);lockNav(true);
 try{await save();clearMarker(s.draft);session=null;quizAwards(s,earned+s.reviewEarned);if(s.mode!=='normal')msg('Sonuçlar soru geçmişine kaydedildi. Normal test puanı ve tamamlanma durumu değişmedi.');if(s.mode==='review')btn('Yanlış sorularıma dön',openMistakes);if(isSezgiTitle(s.title))btn('SEZGİ Koçuma dön',sezgiStudent);btn('Çalışma alanına dön',home)}
 catch(e){data.drafts=oldDrafts;data.results=oldResults;data.practiceResults=oldPractices;p.entries=oldEntries;p.improved=oldImproved;if(s.mode==='normal')restoreCompletion(s.p,previous);msg('Sonuç kaydedilemedi. Yanıtlar korunuyor.');btn('Sonucu yeniden kaydet',()=>endQuiz(s));btn('Daha sonra devam et',home)}
 finally{lockNav(false)}
}
function zoomVisual(q){
 let d=document.createElement('dialog');d.className='zoom-dialog';document.body.append(d);
 let head=el('div',null,d);head.className='zoom-head';el('strong','Görselleri incele',head);btn('Kapat ✕',()=>d.close(),head);
 let body=el('div',null,d);body.className='zoom-body';el('p',q.prompt,body);if(q.visual){let picture=el('div',null,body);picture.className='zoom-picture';visual(q.visual,picture)}
 let grid=el('div',null,body);grid.className='zoom-options';q.options.forEach((a,i)=>{let card=el('div',null,grid);el('strong',LETTERS[i],card);let art=el('div',null,card);visual(a,art,bounds(q.options))});
 d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();return d
}
function question(){
 let s=session,ref=s.refs[s.i],q=optionsFor(s.draft,ref,s.i),studyMs=memorySeconds(q)*1000,duration=durationFor(q)+studyMs/1000,locked=!!s.answered,saved=locked,saving=false,outcome,chosen,elapsed,feedbackText='',zoom=null;
 let base=s.answered?.elapsed??s.elapsed??0,opened=Date.now(),running=false,loading=!locked,prepared=locked;
 clear((s.mode==='normal'?'':'Tekrar · ')+(s.i+1)+' / '+s.refs.length);main.className='quiz';
 let title=main.querySelector('h1');let track=el('div',null,title);track.className='quiz-progress';track.setAttribute('role','progressbar');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax',s.refs.length);track.setAttribute('aria-valuenow',s.i+(locked?1:0));let progress=el('span',null,track);progress.style.width=((s.i+(locked?1:0))/s.refs.length*100)+'%';
 function spent(){return Math.max(0,Math.min(s.timed?duration*1000:86400000,base+(running?Date.now()-opened:0)))}
 let clockTools=s.mode==='normal'?el('div',null,main):null;if(clockTools)clockTools.className='quiz-clock-tools';
 let clock=el('div',s.timed?Math.max(0,Math.ceil((duration*1000-spent())/1000))+' sn':'Süresiz',clockTools||main);clock.className='clock';if(s.timed)clock.setAttribute('role','timer');
 let timerToggle=clockTools&&s.timed?btn('Bu test için süreyi kaldır',removeTestTimer,clockTools):null;if(timerToggle){timerToggle.className='quiz-untimed';timerToggle.disabled=true;timerToggle.setAttribute('aria-label','Bu test için süreyi kaldır')}
 let prompt=msg(q.prompt);prompt.className='prompt';let picture=el('div');picture.className='picture';
 if(q.visual==null||q.visual===''||(Array.isArray(q.visual)&&!q.visual.length))main.classList.add('no-picture');else{picture.onclick=()=>{if(!zoom?.open)zoom=zoomVisual(q)};picture.setAttribute('title','Büyütmek için dokun');picture.setAttribute('role','button');picture.setAttribute('tabindex','0');picture.setAttribute('aria-label','Soru görselini büyüt');picture.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();picture.onclick()}};picture.classList.add('zoomable')}visual(q.visual,picture);
 let grid=el('div');grid.className='grid cols-'+q.options.length;
 let optionBox=bounds(q.options);let opts=q.options.map((a,i)=>{let b=btn(null,()=>finish(i),grid);b.className='option';b.setAttribute('aria-label',LETTERS[i]+' şıkkı'+(typeof a==='string'?': '+a:''));el('span',LETTERS[i],b).className='letter';let content=el('span',null,b);content.className='art';visual(a,content,optionBox);return b});
 let feedback=el('div');feedback.className='feedback';feedback.setAttribute('aria-live','polite');let controls=el('div');controls.className='controls';
 const nextText=s.i===s.refs.length-1?'Sonucu göster':'Sonraki soru';
 const next=btn(nextText,async()=>{
  if(saving||!locked)return;if(!saved){await persist();return}
  if(s.i===s.refs.length-1){await endQuiz(s);return}
  saving=true;next.disabled=exit.disabled=true;lockNav(true);
  let d={...s.draft,i:s.i+1,elapsed:0,answered:null};try{await replaceDraft(d);clearMarker(s.draft);resumeDraft(d)}catch(e){feedback.textContent=feedbackText+' · Sonraki soru kaydedilemedi. Yeniden dene.';next.disabled=exit.disabled=false}
  finally{saving=false;lockNav(false)}
 },controls);next.disabled=!saved;
 const zoomBtn=btn('Büyüt ⤢',()=>{if(!zoom?.open)zoom=zoomVisual(q)},controls);zoomBtn.className='zoom-button';
 const exit=btn('Kaydet ve çık',()=>pause(),controls);
 let studyPhase=null;
 function syncTimeToggle(){if(!timerToggle)return;timerToggle.hidden=!s.timed||loading||!!q.memory&&studyPhase!==-1||locked&&s.i===s.refs.length-1;timerToggle.disabled=saving||!prepared||locked&&!saved}
 async function removeTestTimer(){
  if(s.mode!=='normal'||!s.timed||saving||loading||!prepared||locked&&!saved||q.memory&&studyPhase!==-1)return;
  base=spent();running=false;clearInterval(timer);saving=true;lockNav(true);let thaw=freezeMain();syncTimeToggle();
  try{
   let d={...s.draft,timed:false,elapsed:Math.round(base)};await replaceDraft(d);s.draft=d;s.timed=false;s.elapsed=base;markElapsed(d,base);clock.textContent='Süresiz';clock.classList.remove('urgent');clock.removeAttribute?.('role');
  }catch(e){feedback.textContent=(locked?feedbackText+' · ':'')+'Süre ayarı kaydedilemedi. Tekrar deneyebilirsin.'}
  finally{thaw();saving=false;lockNav(false);syncTimeToggle();if(!locked){opened=Date.now();running=!document.hidden;startTimer()}}
 }
 function updateMemory(){
  if(!q.memory)return;let frame=locked?-1:memoryFrameIndex(q,spent()),showing=frame>=0;if(studyPhase===frame)return;studyPhase=frame;
  prompt.textContent=showing?(q.memory.instruction||'Dikkatlice incele ve aklında tut.'):q.prompt;picture.replaceChildren();picture.onclick=null;picture.onkeydown=null;picture.classList.remove('zoomable');picture.removeAttribute?.('tabindex');picture.removeAttribute?.('role');
  if(showing){visual(memoryFrames(q)[frame].stimulus,picture);main.classList.add('memory-study');main.classList.remove('no-picture');grid.hidden=true;clock.hidden=true;zoomBtn.hidden=true;opts.forEach(b=>b.disabled=true)}
  else{visual(q.visual,picture);main.classList.remove('memory-study');main.classList.toggle('no-picture',q.visual==null||q.visual===''||Array.isArray(q.visual)&&!q.visual.length);grid.hidden=false;clock.hidden=false;zoomBtn.hidden=true;if(!locked)opts.forEach(b=>b.disabled=false)}
  syncTimeToggle();
 }
 
 async function pause(){
  if(saving||loading)return;if(locked&&!saved){feedback.textContent=feedbackText+' · Önce yanıtı kaydetmeyi yeniden dene.';return}
  if(!confirm('Çalışmayı kaydedip çalışma alanına dönülsün mü? Daha sonra devam edebilirsin.'))return;
  base=spent();running=false;clearInterval(timer);if(zoom?.open)zoom.close();saving=true;next.disabled=exit.disabled=true;opts.forEach(b=>b.disabled=true);lockNav(true);
  try{let d={...s.draft,elapsed:base};await replaceDraft(d);clearMarker(d);quizPause=quizVisibility=null;home()}
  catch(e){feedback.textContent='Çalışma kaydedilemedi. Yeniden dene.';if(!locked&&prepared){opened=Date.now();running=true;opts.forEach(b=>b.disabled=false);startTimer()}next.disabled=!saved;exit.disabled=false}
  finally{saving=false;lockNav(false)}
 }
 quizPause=pause;
 function paint(i){
  chosen=i;outcome=i===q.answer?'correct':i===-1?'timeout':'wrong';
  opts.forEach((b,j)=>{b.disabled=true;if(j===q.answer)b.classList.add('right');else if(j===i)b.classList.add('wrong')});
  progress.style.width=((s.i+1)/s.refs.length*100)+'%';track.setAttribute('aria-valuenow',s.i+1);
  if(outcome==='correct'){feedbackText='✓ Doğru!';feedback.classList.add('good')}
  else{let explanation=q.explanation||'Doğru seçeneği incele.';if(q.order.some((x,i)=>x!==i))explanation=explanation.replace(/\b(?:[A-F])\s*(?:şıkkı|seçeneği|şık|seçenek)(?:dir|dır|dur|dür)?/gi,'doğru seçenek');feedbackText=(i===-1?'Süre doldu.':'Yanlış cevap.')+' Doğru seçenek: '+LETTERS[q.answer]+'. '+explanation;feedback.classList.add('bad')}
  feedback.textContent=feedbackText
 }
 async function persist(){
  if(saving||saved)return;saving=true;next.disabled=exit.disabled=true;lockNav(true);syncTimeToggle();feedback.textContent=feedbackText;
  try{
   let pending={...s.draft,correct:s.correct+(outcome==='correct'?1:0),activeMs:s.activeMs+elapsed,elapsed,answered:{chosen,outcome,elapsed}};
   let r=await recordQuestionAnswer(ref,outcome,Math.max(0,elapsed-studyMs),s.id,Date.now(),pending,s.mode);s.draft=r.draft;s.answered=r.draft.answered;s.correct=r.draft.correct;s.activeMs=r.draft.activeMs;s.reviewEarned=r.draft.reviewEarned;saved=true;clearMarker(s.draft);
   if(r.earned)feedback.textContent+=' · +'+r.earned+' öğrenme XP';
   if(r.row.stage===1&&outcome==='correct'&&r.row.wrong+r.row.timeout>0)feedback.textContent+=' · Öğrenme tekrarın kaydedildi.';
   if(r.row.stage===2&&outcome==='correct')feedback.textContent+=' · Öğrenildi ✓';
   next.textContent=nextText
  }catch(e){feedback.textContent=feedbackText+' · Yanıt kaydedilemedi. Yeniden dene.';next.textContent='Kaydı tekrar dene'}
  finally{saving=false;next.disabled=exit.disabled=false;lockNav(false);syncTimeToggle()}
 }
 function finish(i){if(locked||saving||loading||!prepared||q.memory&&spent()<studyMs)return;elapsed=Math.round(spent());base=elapsed;running=false;locked=true;clearInterval(timer);if(zoom?.open)zoom.close();paint(i);syncTimeToggle();return persist()}
 function tick(){if(locked||saving||!running)return;updateMemory();let ms=spent();markElapsed(s.draft,ms);if(s.timed&&(!q.memory||studyPhase===-1)){let remaining=Math.max(0,Math.ceil((duration*1000-ms)/1000));clock.textContent=remaining+' sn';clock.classList.toggle('urgent',remaining<=5);if(!remaining)finish(-1)}}
 function startTimer(){clearInterval(timer);timer=setInterval(tick,200);tick()}
 quizVisibility=(force=false)=>{if(locked||saving||loading||!prepared)return;if(document.hidden||force){base=spent();running=false;markElapsed(s.draft,base)}else if(!running){opened=Date.now();running=true;tick()}};
 if(saved){updateMemory();elapsed=s.answered.elapsed;paint(s.answered.chosen);clock.textContent=s.timed?Math.max(0,Math.ceil((duration*1000-elapsed)/1000))+' sn':'Süresiz';next.disabled=false;syncTimeToggle()}
 else {
  function prepare(){loading=true;prepared=false;running=false;syncTimeToggle();prompt.textContent='Görseller hazırlanıyor…';picture.hidden=grid.hidden=clock.hidden=zoomBtn.hidden=true;exit.disabled=true;opts.forEach(b=>b.disabled=true);feedback.replaceChildren();feedback.textContent='';
   readyQuestion(q,()=>{picture.hidden=false;prompt.textContent=q.prompt;grid.hidden=clock.hidden=false;zoomBtn.hidden=false;studyPhase=null;updateMemory();opts.forEach(b=>b.disabled=true)},()=>{loading=false;prepared=true;opened=Date.now();running=!document.hidden;exit.disabled=false;if(!q.memory||studyPhase===-1)opts.forEach(b=>b.disabled=false);syncTimeToggle();startTimer();warmNext(s.refs[s.i+1]?.question)},()=>{loading=false;exit.disabled=false;syncTimeToggle();feedback.textContent='Görsel hazırlanamadı.';btn('Tekrar dene',prepare,feedback);picture.hidden=grid.hidden=clock.hidden=zoomBtn.hidden=true},()=>session===s);
  }prepare()
 }

}
document.addEventListener('visibilitychange',()=>quizVisibility?.());
window.addEventListener('pagehide',()=>{if(session&&quizVisibility){try{quizVisibility(true);}catch{}}});
// Portable password-encrypted backup, no device key export.
function backupData(){return {...data,drafts:drafts().map(d=>({...d,elapsed:d.answered?d.elapsed:elapsedFor(d)}))}}
function assertBackupState(x){
 checkData(x);if(typeof NovaTangram!=='undefined')NovaTangram.validateState(x.tangram);if(x.profile?.tangramXP!==undefined&&(!Number.isSafeInteger(x.profile.tangramXP)||x.profile.tangramXP<0))throw Error('Tangram XP kaydı geçersiz.');let ids=new Set();for(let p of x.packs){validate(p);if(ids.has(p.id))throw Error('Yedekte tekrar eden paket kimliği.');ids.add(p.id)}
 let nonnegative=v=>Number.isFinite(v)&&v>=0;
 for(let r of x.results)if(!r||typeof r.title!=='string'||!Number.isInteger(r.total)||r.total<=0||!Number.isInteger(r.correct)||r.correct<0||r.correct>r.total||r.baseXp!==undefined&&!nonnegative(r.baseXp))throw Error('Yedek sonuçları geçersiz.');
 if(x.profile!==undefined){let p=x.profile;if(!p||p.v!==1||typeof p.name!=='string'||!Array.isArray(p.entries)||p.entries.some(e=>!e||typeof e.key!=='string'||!Number.isInteger(e.total)||e.total<1||!nonnegative(e.best)||e.best>e.total)||p.reviewAwards!==undefined&&(!Array.isArray(p.reviewAwards)||p.reviewAwards.some(a=>!a||typeof a.key!=='string')))throw Error('Yedek profil verisi geçersiz.')}
 if(x.profile){let p=x.profile;if(p.badgeLedger!==undefined&&(!p.badgeLedger||typeof p.badgeLedger!=='object'||Array.isArray(p.badgeLedger)||Object.keys(p.badgeLedger).length>48||Object.values(p.badgeLedger).some(v=>v!==null&&!nonnegative(v))))throw Error('Yedek rozet geçmişi geçersiz.');if(p.favoriteBadges!==undefined&&(!Array.isArray(p.favoriteBadges)||p.favoriteBadges.length>3||new Set(p.favoriteBadges).size!==p.favoriteBadges.length||p.favoriteBadges.some(v=>typeof v!=='string')))throw Error('Yedek favori rozetleri geçersiz.')}
 if(x.questionHistory!==undefined&&(!Array.isArray(x.questionHistory)||x.questionHistory.some(r=>!r||typeof r.key!=='string'||typeof r.packId!=='string'||!Number.isInteger(r.index)||r.index<0||typeof r.title!=='string'||typeof r.category!=='string'||!Number.isInteger(r.attempts)||r.attempts<1||![r.correct,r.wrong,r.timeout,r.totalMs].every(nonnegative)||r.correct+r.wrong+r.timeout!==r.attempts||![0,1,2].includes(r.stage))))throw Error('Yedek soru geçmişi geçersiz.');
 if(x.answerEvents!==undefined&&(!Array.isArray(x.answerEvents)||x.answerEvents.some(e=>!e||typeof e.key!=='string'||typeof e.category!=='string'||!['normal','review','smart','similar','exam'].includes(e.mode)||!['correct','wrong','timeout'].includes(e.outcome)||!nonnegative(e.elapsed)||!nonnegative(e.date)||e.xpEarned!==undefined&&!nonnegative(e.xpEarned))))throw Error('Yedek analiz kayıtları geçersiz.');
 if(x.practiceResults!==undefined&&(!Array.isArray(x.practiceResults)||x.practiceResults.some(r=>!r||typeof r.sessionId!=='string'||!['review','smart','similar'].includes(r.mode)||typeof r.title!=='string'||!Number.isInteger(r.total)||r.total<=0||!Number.isInteger(r.correct)||r.correct<0||r.correct>r.total||!nonnegative(r.seconds)||!nonnegative(r.date))))throw Error('Yedek çalışma sonuçları geçersiz.');
 if(x.drafts!==undefined&&(!Array.isArray(x.drafts)||new Set(x.drafts.map(d=>d?.id)).size!==x.drafts.length||x.drafts.some(d=>!d||d.v!==1||typeof d.id!=='string'||!['normal','review','smart','similar'].includes(d.mode)||typeof d.title!=='string'||d.timed!==undefined&&typeof d.timed!=='boolean'||!Array.isArray(d.refs)||!d.refs.length||!Number.isInteger(d.i)||d.i<0||d.i>=d.refs.length||!nonnegative(d.correct)||d.correct>d.refs.length||!nonnegative(d.activeMs)||!nonnegative(d.elapsed)||!nonnegative(d.reviewEarned)||!Array.isArray(d.oldBadges)||d.refs.some(r=>!r||typeof r.key!=='string'||typeof r.packId!=='string'||!Number.isInteger(r.index)||r.index<0)||d.answered!=null&&(!Number.isInteger(d.answered.chosen)||d.answered.chosen< -1||d.answered.chosen>5||!nonnegative(d.answered.elapsed)))))throw Error('Yarım kalan çalışma kayıtları geçersiz.');
 let validRef=r=>r&&typeof r.key==='string'&&typeof r.packId==='string'&&Number.isInteger(r.index)&&r.index>=0;
 let validAnswer=a=>validRef(a)&&['correct','wrong','timeout'].includes(a.outcome)&&Number.isInteger(a.original)&&a.original>=-1&&a.original<=5&&nonnegative(a.elapsed)&&nonnegative(a.date);
 let validOrders=(orders,n)=>Array.isArray(orders)&&orders.length===n&&orders.every(o=>Array.isArray(o)&&[4,6].includes(o.length)&&new Set(o).size===o.length&&o.every(i=>Number.isInteger(i)&&i>=0&&i<o.length));
 if(x.examResults!==undefined&&(!Array.isArray(x.examResults)||x.examResults.some(r=>!r||typeof r.sessionId!=='string'||typeof r.title!=='string'||!Number.isInteger(r.total)||r.total<1||![r.correct,r.wrong,r.blank].every(n=>Number.isInteger(n)&&n>=0)||r.correct+r.wrong+r.blank!==r.total||!nonnegative(r.seconds)||!nonnegative(r.date)||!Array.isArray(r.answers)||r.answers.length!==r.total||!r.answers.every(validAnswer)||!validOrders(r.orders,r.total))))throw Error('Yedek sınav sonuçları geçersiz.');
 if(x.examActive!==undefined){let d=x.examActive;if(!d||d.v!==1||typeof d.id!=='string'||typeof d.title!=='string'||!Array.isArray(d.refs)||!d.refs.length||!d.refs.every(validRef)||!Number.isInteger(d.i)||d.i<0||d.i>d.refs.length||!Array.isArray(d.answers)||d.answers.length!==d.i||!d.answers.every(validAnswer)||!validOrders(d.orders,d.refs.length)||![d.started,d.opened,d.deadline].every(nonnegative)||d.deadline<d.opened)throw Error('Yedek sınav oturumu geçersiz.')}
 return x
}
async function decryptBackup(raw,password){
 let r=JSON.parse(raw);if(r.v!==1||typeof r.salt!=='string'||typeof r.iv!=='string'||typeof r.cipher!=='string'||un(r.salt).length!==16||un(r.iv).length!==12)throw Error('Bu dosya taşınabilir NOVA-07 yedeği değil.');
 let k=await derive(password,un(r.salt)),plain;try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:un(r.iv)},k,un(r.cipher))}catch{throw Error('Yedek parolası yanlış veya dosya bozulmuş.')}
 return assertBackupState(JSON.parse(dec.decode(plain)))
}
async function restoreBackup(next){
 let prev=data;let replacement={...next,pinSalt:prev.pinSalt,pinHash:prev.pinHash};data=replacement;initializeBadges();
 try{await save()}catch(e){data=prev;throw e}
 for(let d of prev.drafts||[])clearMarker(d);for(let d of replacement.drafts||[])clearMarker(d);if(prev.examActive&&prev.examActive.id!==replacement.examActive?.id)clearExamMarker(prev.examActive)
}
function restoreScreen(){
 clear('Şifreli yedeği geri yükle');main.className='auth-screen';msg('Yedek dosyası ve ayrı yedek parolası gerekiyor. Bu işlem bu cihazdaki test, profil ve geçmişi dosyadaki kayıtlarla değiştirir. Mevcut veli PIN kodu korunur. Önce güncel verilerin yedeğini alabilirsin.');
 let file=input('Yedek JSON','file');file.accept='.json,application/json';main.append(file);let p=input('Yedek parolası','password');main.append(p);let status=msg('');status.setAttribute('role','status');
 let start=btn('Yedeği kontrol et ve geri yükle',async()=>{let f=file.files[0];if(!f||!p.value){status.textContent='Dosya ve parola gerekli.';return}if(f.size>250000000){status.textContent='Yedek dosyası 250 MB sınırını aşıyor.';return}
  start.disabled=back.disabled=true;lockNav(true);status.textContent='Yedek kontrol ediliyor…';
  try{let next=await decryptBackup(await f.text(),p.value);for(let pack of next.packs)await verifyImages(pack);
   if(!confirm(next.packs.length+' soru paketi ve '+next.results.length+' test sonucu geri yüklenecek. Bu cihazdaki mevcut kayıtlar değiştirilsin mi?')){status.textContent='İşlem iptal edildi. Kayıtlar değişmedi.';return}
   await restoreBackup(next);admin('Yedek başarıyla geri yüklendi. Mevcut veli PIN kodu korundu.')
  }catch(e){status.textContent='Geri yükleme yapılamadı: '+e.message+'. Mevcut veriler korunuyor.'}
  finally{start.disabled=back.disabled=false;lockNav(false)}
 });let back=btn('Vazgeç',()=>admin());back.className='secondary-button'
}
async function changeShuffle(value){let prev=data.settings;data.settings={...prev,shuffleReview:value};try{await save()}catch(e){data.settings=prev;throw e}}
// Extra analysis: wrong selections and timeouts are separate; identical content is one question.
function errorStats(days=0){
 let items=new Map(),groups=new Map();
 function item(r){let k=contentKey(r.key),v=items.get(k);if(!v){let ref=resolveQuestion(r)||r;v={key:k,ref,keys:[],attempts:0,wrong:0,timeout:0,active:false,relapses:0,hadCorrect:false};items.set(k,v)}if(!v.keys.includes(r.key))v.keys.push(r.key);return v}
 let es=periodEvents(days);
 if(!days){for(let r of history()){let v=item(r);v.attempts+=r.attempts;v.wrong+=r.wrong;v.timeout+=r.timeout;v.active ||= r.wrong>0&&r.stage!==2}}
 else for(let e of es){let v=item(e);v.attempts++;v.wrong+=e.outcome==='wrong';v.timeout+=e.outcome==='timeout'}
 // Only ordered v1.1 event records establish a wrong answer after a correct answer.
 let prior=new Set(),from=days?Date.now()-days*86400000:0;
 for(let e of events().slice().sort((a,b)=>a.date-b.date)){let k=contentKey(e.key);if(e.outcome==='correct')prior.add(k);else if(e.outcome==='wrong'&&prior.has(k)&&e.date>=from&&items.has(k))items.get(k).relapses++}
 let active=new Set(history().filter(r=>r.wrong>0&&r.stage!==2).map(r=>contentKey(r.key)));
 for(let v of items.values()){
  if(days)v.active=v.wrong>0&&active.has(v.key);
  let k=skillKey(v.ref),g=groups.get(k)||{category:v.ref.category,subtype:v.ref.subtype||'Belirtilmemiş',n:0,wrongDistinct:0,activeDistinct:0,wrong:0,timeout:0,repeat:0,relapses:0};
  g.n++;g.wrongDistinct+=v.wrong>0?1:0;g.activeDistinct+=v.active?1:0;g.wrong+=v.wrong;g.timeout+=v.timeout;g.repeat+=v.wrong>=2?1:0;g.relapses+=v.relapses;groups.set(k,g)
 }
 let list=[...groups.values()].map(g=>({...g,rate:g.wrongDistinct/g.n,priority:g.n>=3&&g.activeDistinct>=2&&g.activeDistinct/g.n>=.4})).sort((a,b)=>Number(b.priority)-Number(a.priority)||b.activeDistinct-a.activeDistinct||b.rate-a.rate||b.wrong-a.wrong);
 return {groups:list,items:[...items.values()].sort((a,b)=>Number(b.active)-Number(a.active)||b.wrong-a.wrong),repeated:[...items.values()].filter(v=>v.wrong>=2).sort((a,b)=>Number(b.active)-Number(a.active)||b.wrong-a.wrong)}
}
function priorityTypes(){return new Set(errorStats().groups.filter(g=>g.priority).map(skillKey))}
function errorScreen(parentMode=false,days=0){
 clear(parentMode?'Tekrarlanan hata analizi':'Birlikte pekiştirelim');main.className='analysis-screen error-screen';
 let filter=el('section');filter.className='analysis-filter';let period=makeSelect(filter,'Dönem',[['7','Son 7 gün'],['30','Son 30 gün'],['0','Tüm zamanlar']],String(days));period.onchange=()=>errorScreen(parentMode,Number(period.value));
 let e=errorStats(days),all=e.items;
 let summary=el('div');summary.className='analytics-summary';
 for(let [label,n] of [['Birden çok kez yanlış',e.repeated.length],['Süre dolması',all.reduce((s,v)=>s+v.timeout,0)],['Doğru sonrası yanlış',all.reduce((s,v)=>s+v.relapses,0)]]){let b=el('div',null,summary);el('strong',String(n),b);el('span',label,b)}
 msg('Hata yapmak öğrenmenin parçası. Benzer sorularla pratik yaparak çözüm yollarını pekiştirebilirsin.');
 let box=el('section');box.className='analysis-card';el('h2','Soru türlerine göre çalışma alanları',box);
 let groups=e.groups.filter(g=>g.wrong||g.timeout),bank=allRefs();
 if(!groups.length)el('p','Henüz hata kaydı yok.',box);
 for(let g of groups){
  let row=el('div',null,box);row.className='error-type';
  renderBar(row,g.category+(g.subtype==='Belirtilmemiş'?' · Genel':' · '+g.subtype),g.rate,g.n,0,true);
  el('p',g.wrongDistinct+'/'+g.n+' farklı soruda yanlış · '+g.wrong+' yanlış cevap · '+g.timeout+' süre dolması',row).className='muted';
  if(g.priority)el('span','Öncelikli çalışma alanı',row).className='error-priority';else if(g.n<3)el('span','Daha fazla soru ile değerlendirelim',row).className='muted';
  if(parentMode)el('p',g.repeat+' tekrarlanan soru · '+g.relapses+' doğru sonrası yanlış · '+g.activeDistinct+' pekiştirme bekleyen farklı soru',row).className='muted';
  let refs=preferUnseen(uniqueRefs(bank.filter(r=>r.category===g.category&&r.subtype===g.subtype))).slice(0,10);
  if(g.wrong){let b=btn('Bu türle çalış ('+refs.length+')',()=>startPractice(refs,'smart',false),row);b.disabled=!refs.length}
 }
 let repeat=el('section');repeat.className='analysis-card';el('h2','Birden çok kez yanlış yapılan sorular',repeat);
 if(!e.repeated.length)el('p','Şimdilik tekrarlanan yanlış yok.',repeat);
 for(let v of e.repeated){let r=history().find(r=>v.keys.includes(r.key)&&r.wrong>0&&r.stage!==2)||history().find(r=>v.keys.includes(r.key)),ref=v.keys.map(k=>history().find(r=>r.key===k)).filter(Boolean).map(resolveQuestion).find(Boolean);let row=el('div',null,repeat);row.className='error-type';
  el('strong',(r?.title||v.ref.title||v.ref.category)+' · Soru '+((r?.index??v.ref.index??0)+1),row);
  el('p',v.wrong+' yanlış · '+(v.active?(v.wrong>=3?'Öncelikli tekrar':'Pekiştirme gerekli'):'Öğrenildi / tekrar gerekmiyor'),row);
  let b=btn('Tekrar çöz',()=>startReview([ref],false),row);b.disabled=!ref;
 }
 el('p',days?'Tarih filtresi v1.1 cevap olaylarına dayanır.':'Eski soru toplamları tüm zamanlarda dahildir; doğru sonrası yanlış yalnızca sırası kayıtlı cevaplardan sayılır.',main).className='muted';
 if(parentMode)btn('Veli paneline dön',()=>admin()).className='secondary-button'
}
// Calendar: completed tests + independent answer activity. A result with a matching
// v1.1 session is counted only once; older totals belong to their completion day.
function practiceResults(){if(!Array.isArray(data.practiceResults))data.practiceResults=[];return data.practiceResults}
function localDay(t){if(t===null||t===undefined||t==='')return '';let d=new Date(t);if(!Number.isFinite(d.getTime()))return '';return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function dayDate(key){let [y,m,d]=key.split('-').map(Number);return new Date(y,m-1,d)}
function activityDays(){
 let map=new Map(),sessionIds=new Set();
 function day(t){let key=localDay(t);if(!key)return null;let v=map.get(key)||{key,answers:0,correct:0,wrong:0,timeout:0,ms:0,xp:0,xpMissing:false,legacy:false,completed:[],modes:new Set(),fallbackCount:0};map.set(key,v);return v}
 for(let e of events()){let d=day(e.date);if(!d)continue;if(e.sessionId)sessionIds.add(e.sessionId);d.answers++;d.correct+=e.outcome==='correct';d.wrong+=e.outcome==='wrong';d.timeout+=e.outcome==='timeout';d.ms+=e.elapsed;d.modes.add(e.mode);if(Number.isFinite(e.xpEarned))d.xp+=e.xpEarned;else d.xpMissing=true}
 for(let r of [...data.results.map(r=>({...r,mode:'normal'})),...practiceResults(),...examResults()]){
  let d=day(r.date);if(!d)continue;d.completed.push(r);d.modes.add(r.mode);
  if(!r.sessionId||!sessionIds.has(r.sessionId)){d.answers+=r.total;d.correct+=r.correct;d.fallbackCount+=r.total-r.correct;d.ms+=Math.max(0,Number(r.seconds)||0)*1000;d.legacy=true}
  if(r.mode==='normal'){if(Number.isFinite(r.baseXp))d.xp+=r.baseXp;else d.xpMissing=true}
 }
 if(data.tangram)for(let r of data.tangram.records.filter(r=>r.completedAt)){let d=day(r.completedAt);if(!d)continue;d.completed.push({title:'Tangram · '+r.title,mode:'tangram',seconds:Math.round(r.activeMs/1000)});d.modes.add('tangram');d.ms+=r.activeMs;d.xp+=r.xp}
 return map
}
function minutesText(ms){let s=Math.round(ms/1000);return s<60?s+' sn':Math.floor(s/60)+' dk '+s%60+' sn'}
function calendarScreen(parentMode=false,year=new Date().getFullYear(),month=new Date().getMonth(),selected=''){
 clear('Çalışma takvimim');main.className='calendar-screen';let days=activityDays(),today=localDay(Date.now()),first=new Date(year,month,1);year=first.getFullYear();month=first.getMonth();let prefix=localDay(first).slice(0,7),rows=[...days.values()].filter(x=>x.key.startsWith(prefix));
 let chosen=selected||today;if(!chosen.startsWith(prefix))chosen=prefix+'-01';
 let top=el('section');top.className='calendar-card';let nav=el('div',null,top);nav.className='calendar-nav';
 let prev=btn('‹',()=>calendarScreen(parentMode,year,month-1),nav);prev.setAttribute('aria-label','Önceki ay');
 el('h2',first.toLocaleDateString('tr-TR',{month:'long',year:'numeric'}),nav);
 let next=btn('›',()=>calendarScreen(parentMode,year,month+1),nav);next.setAttribute('aria-label','Sonraki ay');
 let grid=el('div',null,top);grid.className='calendar-grid';for(let name of ['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'])el('span',name,grid).className='calendar-weekday';
 let offset=(first.getDay()+6)%7;for(let i=0;i<offset;i++)el('span','',grid);
 let n=new Date(year,month+1,0).getDate();
 for(let i=1;i<=n;i++){let key=localDay(new Date(year,month,i)),a=days.get(key),normal=a?.completed.some(r=>r.mode==='normal'),b=btn(null,()=>calendarScreen(parentMode,year,month,key),grid);b.className='calendar-day '+(normal?'calendar-done':a?'calendar-activity':'calendar-empty')+(key===today?' calendar-today':'')+(key===chosen?' calendar-selected':'');el('strong',String(i),b);if(a)el('span',normal?'✓':'•',b);b.setAttribute('aria-label',dayDate(key).toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'})+(normal?', test tamamlandı':a?', çalışma kaydı var':', çalışma kaydı yok'));b.setAttribute('aria-pressed',String(key===chosen))}
 let legend=el('div',null,top);legend.className='calendar-legend';for(let [s,c] of [['✓ Normal test tamamlandı','calendar-done'],['• Diğer çalışma / yarım test','calendar-activity'],['Çalışma kaydı yok','calendar-empty']])el('span',s,legend).className=c;
 let monthly=el('div');monthly.className='analytics-summary calendar-monthly';for(let [label,v] of [['Çalışılan gün',rows.length],['Bitirilen çalışma',rows.reduce((n,d)=>n+d.completed.length,0)],['Cevaplanan soru',rows.reduce((n,d)=>n+d.answers,0)],['Aktif süre',minutesText(rows.reduce((n,d)=>n+d.ms,0))]]){let box=el('div',null,monthly);el('strong',String(v),box);el('span',label,box)}
 if(rows.some(d=>d.legacy))el('p','Eski testlerde toplam soru ve süre bitiş gününe yazılır. Önceki sürümlerde tarihli olmayan tekrar çalışmaları takvimde gösterilemez.',main).className='muted';
 let detail=el('section');detail.className='analysis-card';el('h2',dayDate(chosen).toLocaleDateString('tr-TR',{weekday:'long',day:'numeric',month:'long',year:'numeric'}),detail);
 let a=days.get(chosen);
 if(!a)el('p','Bu gün için çalışma kaydı yok.',detail);
 else{
  let stats=el('div',null,detail);stats.className='analytics-summary';for(let [label,v] of [['Biten çalışma',a.completed.length],['Cevaplanan',a.answers],['Doğru',a.correct],['Başarı',a.answers?'%'+Math.round(a.correct/a.answers*100):'—'],['Aktif süre',minutesText(a.ms)],['Kayıtlı XP',a.xpMissing?(a.xp?'+'+a.xp+'*':'—'):'+'+a.xp]]){let b=el('div',null,stats);el('strong',String(v),b);el('span',label,b)}
  if(parentMode)el('p',a.wrong+' kayıtlı yanlış · '+a.timeout+' süre dolması'+(a.fallbackCount?' · '+a.fallbackCount+' eski yanlış/boş (ayrım bilinmiyor)':''),detail);
  if(a.xpMissing)el('p','* Eski cevaplarda veya testlerde günlük XP ayrıntısı eksik; yalnızca kayıtlı XP gösterilir.',detail).className='muted';
  for(let r of a.completed)el('p','✓ '+r.title+' · '+(r.mode==='tangram'?'Tamamlandı · '+r.seconds+' sn':r.correct+'/'+r.total+' doğru'),detail);
  if(!a.completed.length)el('p','Cevap etkinliği kaydedildi; bu gün tamamlanan çalışma yok.',detail).className='muted'
 }
 if(parentMode)btn('Veli paneline dön',()=>admin()).className='secondary-button'
}

// v1.2 — preparation simulation; not an official assessment or IQ measure.
const AREAS=[
 ['visual','Görsel Algı ve Mantık','#3979ca',30],
 ['spatial','Uzamsal Düşünme','#25895b',30],
 ['memory','Bellek ve Dikkat','#8753b8',20],
 ['numeric','Şifreleme ve Sayısal Mantık','#a87518',15],
 ['verbal','Sözel Muhakeme','#b6567b',5]
];
function areaLabel(id){return AREAS.find(a=>a[0]===id)?.[1]||'Sınıflandırılmamış'}
function validArea(x){return AREAS.some(a=>a[0]===x)}
function inferArea(category='',subtype=''){
 let t=(category+' '+subtype).toLocaleLowerCase('tr-TR');
 if(/hafıza|bellek|hatırlama|görsel dikkat|labirent|çizgi takibi|görsel fark/.test(t))return 'memory';
 if(/şifre|kodlama|sayısal|sayı örüntüsü|sayı dizisi|terazi|aritmetik|denge/.test(t))return 'numeric';
 if(/sözel|kelime|metin|cümle|eş anlam|zıt anlam|kavram ilişkisi|hikâye/.test(t))return 'verbal';
 if(/küp|uzam|perspektif|kuşbaşı|kuşbakışı|yansıma|simetri|katlama|döndürme|benzeme|parça birleştirme|tangram/.test(t))return 'spatial';
 if(/kurallı şekil|desen|örüntü|matris|seri tamamlama|gölge|analoji|benzeşim|gruplama|şekil ve renk|şekil sayısı|iç ve dış şekil|görsel algı|görsel mantık|sınıflama/.test(t))return 'visual';
 return 'unknown'
}
function areaOf(p,q){return validArea(q.area)?q.area:validArea(p.area)?p.area:q.memory?'memory':inferArea(topicOf(p,q),typeOf(p,q))}
function areaForRecord(r){return validArea(r.area)?r.area:resolveQuestion(r)?.area||inferArea(r.category,r.subtype)}
function examOnly(p){return p.usage==='exam'}
function examResults(){if(!Array.isArray(data.examResults))data.examResults=[];return data.examResults}
function examRefs(){return uniqueRefs(data.packs.filter(p=>!examOnly(p)).flatMap(p=>p.questions.map((_,i)=>questionRef(p,i))))}
function examTargets(n){let exact=AREAS.map(a=>n*a[3]/100),out=exact.map(Math.floor);let order=exact.map((x,i)=>[x-out[i],i]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]);let left=n-out.reduce((a,b)=>a+b,0);for(let i=0;i<left;i++)out[order[i][1]]++;return out}
function examPlan(n){
 let bank=preferUnseen(examRefs()),targets=examTargets(n),selected=[],available=AREAS.map(a=>bank.filter(r=>r.area===a[0]).length);
 AREAS.forEach((a,i)=>selected.push(...bank.filter(r=>r.area===a[0]).slice(0,targets[i])));
 let used=new Set(selected.map(r=>r.key));selected.push(...bank.filter(r=>!used.has(r.key)).slice(0,Math.max(0,n-selected.length)));
 return {refs:shuffle(selected),targets,available}
}
function examScreen(){
 if(data.examActive){resumeExam();return}
 clear('Gerçek Sınav Modu');main.className='exam-setup';
 let hero=el('section');hero.className='exam-hero';el('span','✦  NOVA Sınav Simülatörü',hero);el('h2','Hazır mısın?',hero);el('p','Bu çalışma MEB’in gerçek sınavı değil; sınav koşullarına alışmak için bir denemedir.',hero);
 let p=el('section');p.className='analysis-card';el('h2','Karma sınav',p);el('p','Çalışma bankasındaki benzersiz sorulardan, mümkünse daha önce çözülmemiş olanlar seçilir.',p);
 let count=makeSelect(p,'Soru sayısı',[20,30,40,60].map(n=>[String(n),n+' soru']),'20'), detail=el('div',null,p),button=btn('Karma sınavı hazırla',()=>{let plan=examPlan(Number(count.value));examInstructions(plan.refs,'Karma Sınav · '+count.value+' soru')},p);
 function refresh(){detail.replaceChildren();let n=Number(count.value),plan=examPlan(n);AREAS.forEach((a,i)=>{let row=el('div',null,detail);row.className='exam-area-row';el('span',a[1],row);el('strong',plan.targets[i]+' hedef / '+plan.available[i]+' mevcut',row)});let shortages=plan.targets.some((t,i)=>t>plan.available[i]);if(shortages)el('p','Bazı alanlarda soru eksik. Kalan sorular diğer alanlardan seçilir; sınav öncesinde gerçek dağılım gösterilir.',detail).className='muted';button.disabled=plan.refs.length<n;if(button.disabled)el('p','Bu deneme için '+n+' farklı soru gerekli; mevcut '+plan.refs.length+'.',detail).className='muted'}
 count.onchange=refresh;refresh();
 let regular=data.packs.filter(p=>!examOnly(p));if(regular.length){let bank=el('section');bank.className='analysis-card';el('h2','Bir testi sınav koşullarında çöz',bank);let pick=makeSelect(bank,'Test',regular.map(p=>[p.id,p.title+' · '+p.questions.length+' soru']),regular[0].id);btn('Testi sınav olarak hazırla',()=>{let p=regular.find(p=>p.id===pick.value);if(p)examInstructions(p.questions.map((_,i)=>questionRef(p,i)),p.title+' · Sınav',p.id)},bank)}
 el('h2','Özel sınav paketleri');let special=data.packs.filter(examOnly);if(!special.length)msg('Veli panelinden usage: exam etiketli özel deneme paketi yüklenebilir.');
 for(let pack of special){let refs=pack.questions.map((_,i)=>questionRef(pack,i));let row=el('section');row.className='special-exam';el('strong',pack.title,row);el('p',refs.length+' soru · '+(examResults().some(r=>r.packId===pack.id)?'Daha önce çözüldü':'Yeni deneme'),row);btn('Sınava hazırlan',()=>examInstructions(refs,pack.title,pack.id),row)}
 btn('Sınav geçmişim',examHistory).className='secondary-button';btn('Deneme gelişimim',examTrendScreen).className='secondary-button';
}
function examInstructions(refs,title,packId=null){
 if(!refs.length)return;
 clear('Sınav yönergesi');main.className='exam-setup';el('h2',title);msg(refs.length+' soru. Her sorunun ayrı süresi var; ilk bölümde sayaç gizli, son 10 saniyede görünür. Cevaba dokunduğunda ya da süre dolduğunda sonraki soruya geçersin. Geri dönüş ve duraklatma yok. Doğru cevaplar sınav sonunda gösterilir.');
 msg('Hafıza sorularında önce görsel veya metin gösterilir; kaybolduktan sonra cevap süresi başlar. Uygulamadan ayrılırsan açık sorunun süresi işlemeye devam eder.');
 let card=el('section');card.className='analysis-card';el('h2','Bu denemenin dağılımı',card);for(let a of [...AREAS,['unknown','Sınıflandırılmamış']]){let n=refs.filter(r=>r.area===a[0]).length;let row=el('div',null,card);row.className='exam-area-row';el('span',a[1],row);el('strong',n+' soru',row)}msg('Toplam azami süre: '+minutesText(refs.reduce((sum,r)=>sum+(durationFor(r.question)+memorySeconds(r.question))*1000,0)));
 btn('Sınavı başlat',()=>beginExam(refs,title,packId));btn('Vazgeç',examScreen).className='secondary-button';
}
function examQuestionDuration(q){return (durationFor(q)+memorySeconds(q))*1000}
function examTimerKey(d){return 'nova07.exam.timer.'+d.id}
function clearExamMarker(d){try{localStorage.removeItem(examTimerKey(d))}catch{}}
function restoreExamMarker(d,q){if(d.opened>0)return;try{let m=JSON.parse(localStorage.getItem(examTimerKey(d))||'null');if(m&&m.i===d.i&&Number.isFinite(m.opened)&&m.opened>=d.started&&m.opened<=Date.now()&&m.deadline===m.opened+examQuestionDuration(q)){d.opened=m.opened;d.deadline=m.deadline}}catch{}}
function startExamClock(d,q){let opened=Date.now(),deadline=opened+examQuestionDuration(q);localStorage.setItem(examTimerKey(d),JSON.stringify({i:d.i,opened,deadline}));d.opened=opened;d.deadline=deadline}
let examView=null;
function examOrder(r){let q=r.question,a=q.options.map((_,i)=>i);return getShuffleSetting()&&(q.shuffleOptions===true||q.shuffleOptions===undefined&&!!KNOWN_TYPES[questionSignature(q)])?shuffle(a):a}
let examBusy=false;
async function beginExam(refs,title,packId=null){
 if(examBusy||data.examActive||!refs.length)return;examBusy=true;lockNav(true);let thaw=freezeMain();
 let now=Date.now(),d={v:1,id:b64(bytes(12)),title,packId,refs:refs.map(snapshotRef),orders:refs.map(examOrder),i:0,answers:[],started:now,opened:0,deadline:0,oldBadges:badgesFor().filter(b=>b.earned).map(b=>b.title)};
 data.examActive=d;let ok=false;try{await save();ok=true}catch(e){delete data.examActive;showError(e)}finally{examBusy=false;thaw();lockNav(false)}if(ok)resumeExam()
}
function resumeExam(){
 let d=data.examActive;if(!d)return examScreen();let refs=draftRefs(d);
 if(!refs){clear('Sınav kaydı');msg('Kaynak sorular bulunamadı. Bu deneme devam ettirilemiyor.');btn('Denemeyi iptal et',cancelExam);return}
 if(d.i===refs.length){finishExam(d,refs);return}
 let ref=refs[d.i],q=optionsFor(d,ref,d.i),study=memorySeconds(q)*1000;restoreExamMarker(d,q);let ticket={};examView=ticket;
 session={mode:'exam',id:d.id};quizVisibility=null;clear('Sınav · '+(d.i+1)+' / '+refs.length);main.className='quiz exam-quiz';$('#homeNav').hidden=true;
 let title=main.querySelector('h1'),track=el('div',null,title);track.className='quiz-progress';el('span',null,track).style.width=(d.i/refs.length*100)+'%';
 let clock=el('div','');clock.className='clock';clock.setAttribute('role','timer');
 let prompt=msg('');prompt.className='prompt';let picture=el('div');picture.className='picture';let grid=el('div');grid.className='grid cols-'+q.options.length;let feedback=el('div');feedback.className='feedback exam-feedback';let controls=el('div');controls.className='controls';let cancel=btn('Sınavı sonlandır',cancelExam,controls);cancel.className='secondary-button';
 let phase='',opts=[],locked=false,pending=null,prepared=false;
 function renderPhase(next){
  if(phase===next)return;phase=next;picture.replaceChildren();grid.replaceChildren();opts=[];
  if(phase.startsWith('study:')){let frame=Number(phase.split(':')[1]);prompt.textContent=q.memory.instruction||'Dikkatlice incele ve aklında tut.';visual(memoryFrames(q)[frame].stimulus,picture);main.classList.add('memory-study');main.classList.remove('no-picture');grid.hidden=true;clock.hidden=true;return}
  main.classList.remove('memory-study');prompt.textContent=q.prompt;grid.hidden=false;
  if(q.visual&&(!Array.isArray(q.visual)||q.visual.length)){visual(q.visual,picture);main.classList.remove('no-picture')}else main.classList.add('no-picture');
  const box=bounds(q.options);opts=q.options.map((a,i)=>{let b=btn(null,()=>commit(i),grid);b.className='option';b.setAttribute('aria-label',LETTERS[i]+' şıkkı'+(typeof a==='string'?': '+a:''));el('span',LETTERS[i],b).className='letter';let art=el('span',null,b);art.className='art';visual(a,art,box);return b})
 }
 async function commit(i){
  if(locked||!prepared||data.examActive!==d)return;let now=Date.now();if(now>=d.deadline)i=-1;if(i>=0&&now<d.opened+study)return;locked=true;clearInterval(timer);opts.forEach(b=>b.disabled=true);cancel.disabled=true;lockNav(true);
  let elapsed=Math.max(0,Math.min(durationFor(q)*1000,now-d.opened-study));let row={...snapshotRef(ref),area:ref.area,category:ref.category,subtype:ref.subtype,chosen:i,original:i<0?-1:q.order[i],correct:q.answer,outcome:i<0?'timeout':i===q.answer?'correct':'wrong',elapsed,date:Math.min(now,d.deadline)};
  let next={...d,i:d.i+1,answers:[...d.answers,row],opened:now,deadline:now+(refs[d.i+1]?examQuestionDuration(refs[d.i+1].question):0)};
  pending=next;await persistExamAnswer()
 }
 async function persistExamAnswer(){
  if(examBusy||!pending||data.examActive!==d)return;examBusy=true;lockNav(true);cancel.disabled=true;feedback.replaceChildren();feedback.textContent='Kaydediliyor…';
  // Preserve the selected answer and elapsed time if storage temporarily fails.
  let next={...pending,opened:0,deadline:0};data.examActive=next;let ok=false;
  try{await save();ok=true}
  catch(e){data.examActive=d;feedback.textContent='Kayıt yapılamadı. Yanıtı yeniden kaydet.';let retry=btn('Yeniden kaydet',persistExamAnswer,feedback);retry.className='secondary-button';cancel.disabled=false}
  finally{examBusy=false;lockNav(false)}
  if(ok){if(next.i===refs.length)await finishExam(next,refs);else resumeExam()}
 }
 function phaseAt(ms){let frame=memoryFrameIndex(q,ms);return frame>=0?'study:'+frame:'answer'}
 function tick(){if(locked||!prepared||data.examActive!==d||examView!==ticket)return;let now=Date.now();if(now>=d.deadline){commit(-1);return}renderPhase(phaseAt(now-d.opened));let left=Math.ceil((d.deadline-now)/1000);clock.hidden=phase.startsWith('study:')||left>10;clock.textContent=clock.hidden?'':left+' sn';clock.classList.toggle('urgent',!clock.hidden)}
 function prepare(){prepared=false;phase='';prompt.textContent='Görseller hazırlanıyor…';picture.hidden=grid.hidden=clock.hidden=true;feedback.replaceChildren();feedback.textContent='';let active=()=>data.examActive===d&&examView===ticket;
  readyQuestion(q,()=>{picture.hidden=false;renderPhase(phaseAt(d.opened?Math.max(0,Date.now()-d.opened):0));opts.forEach(b=>b.disabled=true)},()=>{try{if(!d.opened)startExamClock(d,q);prepared=true;opts.forEach(b=>b.disabled=false);timer=setInterval(tick,100);tick();warmNext(refs[d.i+1]?.question)}catch(e){failed()}},failed,active);
  function failed(){prepared=false;picture.hidden=grid.hidden=clock.hidden=true;feedback.textContent='Görsel veya zamanlayıcı hazırlanamadı. Süre başlatılmadı.';btn('Tekrar dene',prepare,feedback)}
 }
 quizPause=cancelExam;quizVisibility=()=>{if(!document.hidden)tick()};prepare();
}
async function cancelExam(){
 if(examBusy||!data.examActive)return;
 if(!confirm('Sınavı bitirmeden çıkılsın mı? Bu denemenin yanıtları analizlere aktarılmaz.'))return;
 let old=data.examActive;examBusy=true;clearInterval(timer);lockNav(true);delete data.examActive;
 let failure=null;try{await save();clearExamMarker(old);examView=null;session=null;quizPause=quizVisibility=null;home()}catch(e){data.examActive=old;failure=e}finally{examBusy=false;lockNav(false)}if(failure){resumeExam();showError(failure)}
}
async function finishExam(d,refs){
 if(examBusy)return;examBusy=true;quizPause=quizVisibility=null;clear('Sınav tamamlandı');main.className='result-screen';$('#homeNav').hidden=true;lockNav(true);
 let beforeBadges=d.oldBadges||badgesFor().filter(b=>b.earned).map(b=>b.title);let oldHistory=data.questionHistory,oldEvents=data.answerEvents,oldProfile=data.profile,oldResults=data.examResults,oldActive=data.examActive;
 // Clone only mutable progress, not image-heavy packages; one durable commit.
 data.questionHistory=history().map(x=>({...x}));data.answerEvents=events().slice();data.profile={...ensureProfile(),reviewAwards:ensureProfile().reviewAwards.map(x=>({...x}))};data.examResults=examResults().slice();
 try{
  if(!examResults().some(r=>r.sessionId===d.id)){
   for(let i=0;i<d.answers.length;i++){let a=d.answers[i];await recordQuestionAnswer(refs[i],a.outcome,a.elapsed,d.id,a.date,null,'exam',true)}
   examResults().push({sessionId:d.id,mode:'exam',packId:d.packId,title:d.title,total:d.answers.length,correct:d.answers.filter(a=>a.outcome==='correct').length,wrong:d.answers.filter(a=>a.outcome==='wrong').length,blank:d.answers.filter(a=>a.outcome==='timeout').length,seconds:Math.round(d.answers.reduce((s,a)=>s+a.elapsed,0)/1000),date:Date.now(),answers:d.answers,orders:d.orders})
  }
  delete data.examActive;await save();clearExamMarker(d);examView=null;session=null;examResultScreen(examResults().find(r=>r.sessionId===d.id),beforeBadges)
 }catch(e){data.questionHistory=oldHistory;data.answerEvents=oldEvents;data.profile=oldProfile;data.examResults=oldResults;data.examActive=oldActive;msg('Sonuç kaydedilemedi. Yanıtlar korundu.');btn('Sonucu tekrar kaydet',()=>finishExam(d,refs))}
 finally{examBusy=false;lockNav(false)}
}
function examReportStats(r){
 let groups=new Map();for(let a of r.answers){let category=a.category||'Belirtilmemiş',subtype=a.subtype||'Belirtilmemiş',key=JSON.stringify([category,subtype]),v=groups.get(key)||{category,subtype,n:0,correct:0,wrong:0,blank:0,ms:0};v.n++;v.correct+=a.outcome==='correct';v.wrong+=a.outcome==='wrong';v.blank+=a.outcome==='timeout';v.ms+=a.elapsed;groups.set(key,v)}
 return [...groups.values()].map(v=>({...v,rate:v.correct/v.n,legacy:0})).sort((a,b)=>a.rate-b.rate||b.n-a.n)
}
function examComparison(r){let key=examIdentity(r),older=examResults().filter(x=>x.sessionId!==r.sessionId&&x.date<=r.date&&examIdentity(x)===key),i=examResults().findIndex(x=>x.sessionId===r.sessionId);older=older.filter(x=>x.date<r.date||examResults().findIndex(y=>y.sessionId===x.sessionId)<i).sort((a,b)=>a.date-b.date);let last=older.at(-1);return last?{last,delta:Math.round(100*r.correct/r.total)-Math.round(100*last.correct/last.total),best:Math.max(...older.map(x=>Math.round(100*x.correct/x.total)))}:null}
function renderExamTrend(parent,days=0,details=true){let rows=examResults().slice().sort((a,b)=>a.date-b.date).filter(r=>!days||r.date>=Date.now()-days*86400000).slice(-12);
 let box=el('section',null,parent);box.className='analysis-card';el('h2','Denemeler arası gelişim',box);el('p','Son '+rows.length+' tamamlanan sınav gösterilir. Farklı içeriklerin zorlukları aynı olmayabilir; yalnızca aynı içerik doğrudan karşılaştırılır.',box).className='muted';
 if(!rows.length){el('p','Henüz tamamlanan sınav yok.',box);return}
 let labels=rows.map((r,i)=>'D'+(i+1));
 chartLine(box,'Deneme başarı oranı',rows.map((r,i)=>({label:labels[i],value:Math.round(r.correct/r.total*100)})),x=>'%'+x,100);
 chartLine(box,'Ortalama cevap süresi',rows.map((r,i)=>({label:labels[i],value:Math.round(r.answers.reduce((n,a)=>n+a.elapsed,0)/r.total/1000)})),x=>x+' sn');
 if(details){let list=el('div',null,box);list.className='exam-trend-list';rows.forEach((r,i)=>{let line=el('div',null,list);line.className='exam-trend-row';let text=el('div',null,line);el('strong',labels[i]+' · '+r.title,text);el('small',reviewDate(r.date)+' · '+r.correct+'/'+r.total+' doğru · '+r.wrong+' yanlış · '+r.blank+' boş',text);btn('İncele',()=>examResultScreen(r),line)})}else btn('Tüm deneme grafikleri',examTrendScreen,box).className='secondary-button'
}
function examTrendScreen(){clear('Deneme gelişimim');main.className='analysis-screen';renderExamTrend(main);btn('Sınav geçmişim',examHistory).className='secondary-button';btn('Çalışma alanına dön',home).className='secondary-button'}
function renderDetailedExamReport(r,parent=main){
 let card=el('section',null,parent);card.className='analysis-card';el('h2','Ayrıntılı sınav raporu',card);
 for(let [out,label] of [['correct','Doğru cevaplar'],['wrong','Yanlış cevaplar'],['timeout','Süresi dolan sorular']]){let rows=r.answers.filter(a=>a.outcome===out);let row=el('div',null,card);row.className='exam-area-row';el('span',label,row);el('strong',rows.length+' soru · '+(rows.length?Math.round(rows.reduce((n,a)=>n+a.elapsed,0)/rows.length/1000)+' sn ort.':'—'),row)}
 el('small','Hafıza gösterimi cevap süresine eklenmez. Genel süre ortalamasına boş sorular da dahildir; süre tek başına başarı ölçütü değildir.',card).className='muted';
 let comp=examComparison(r);if(comp){let p=el('div',null,card);p.className='exam-comparison';el('strong','Aynı içerikle karşılaştırma',p);el('p','Önceki: %'+Math.round(100*comp.last.correct/comp.last.total)+' · Şimdi: %'+Math.round(100*r.correct/r.total)+' · '+(comp.delta>0?'+':'')+comp.delta+' yüzde puan',p);el('small','Önceki en iyi: %'+comp.best,p)}else el('p','Bu içerikle önceki tamamlanmış deneme yok.',card).className='muted';
 let types=examReportStats(r),section=el('section',null,parent);section.className='analysis-card';el('h2','Soru türlerine göre sonuçlar',section);
 for(let s of types){let row=el('div',null,section);row.className='exam-type-row';el('strong',s.category+(s.subtype==='Belirtilmemiş'?'':' · '+s.subtype),row);let line=el('div',null,row);line.className='exam-type-counts';el('span',s.correct+' doğru',line).className='stat-correct';el('span',s.wrong+' yanlış',line).className='stat-wrong';el('span',s.blank+' boş',line);el('span',Math.round(s.ms/s.n/1000)+' sn ort.',line);let track=el('div',null,row);track.className='skill-track';el('span',null,track).style.width=(100*s.correct/s.n)+'%'}
 renderRecommendations(parent,types,r.answers);let wrong=r.answers.filter(a=>a.outcome!=='correct').map(resolveQuestion).filter(Boolean);if(wrong.length)btn('Bu denemenin yanlış ve boşlarını tekrar çöz',()=>startReview(uniqueRefs(wrong),false),parent).className='secondary-button';
}
function examHistory(){
 clear('Sınav geçmişim');main.className='exam-setup';btn('Deneme gelişim grafikleri',examTrendScreen).className='secondary-button';let rows=examResults().slice().reverse();if(!rows.length)msg('Henüz tamamlanan sınav yok.');
 for(let r of rows){let card=el('section');card.className='special-exam';el('strong',r.title,card);el('p',reviewDate(r.date)+' · '+r.correct+'/'+r.total+' doğru · '+r.blank+' boş',card);btn('Sonucu incele',()=>examResultScreen(r),card)}
 btn('Sınav moduna dön',examScreen).className='secondary-button'
}
function examResultScreen(r,previousBadges=null){
 clear('Sınav sonuçlarım');main.className='result-screen';msg(r.title+' · '+reviewDate(r.date));if(previousBadges)announceBadges(previousBadges);let g=el('div');g.className='analytics-summary';for(let [label,v] of [['Doğru',r.correct],['Yanlış',r.wrong],['Boş',r.blank],['Başarı','%'+Math.round(100*r.correct/r.total)],['Ort. cevap süresi',Math.round(r.seconds/r.total)+' sn']]){let c=el('div',null,g);el('strong',String(v),c);el('span',label,c)}
 let card=el('section');card.className='analysis-card';el('h2','Bilişsel alan performansı',card);for(let a of [...AREAS,['unknown','Sınıflandırılmamış']]){let rows=r.answers.filter(x=>x.area===a[0]);if(rows.length)renderBar(card,a[1],rows.filter(x=>x.outcome==='correct').length/rows.length,rows.length,0);else el('p',a[1]+': soru yok',card).className='muted'}
 renderDetailedExamReport(r);
 msg('Yanlış ve süresi dolan sorular yanlış defterine aktarıldı. Bu deneme normal test tamamlanma durumunu değiştirmez.');
 el('h2','Soru çözümleri');
 r.answers.forEach((a,i)=>{let ref=resolveQuestion(a),details=el('details');details.className='exam-solution';details.open=a.outcome!=='correct';el('summary','Soru '+(i+1)+' · '+(a.outcome==='timeout'?'Boş':a.outcome==='correct'?'Doğru':'Yanlış')+' · '+reviewTime(a.elapsed),details);let box=el('article',null,details);box.className='review-item';function fill(){if(box.children.length)return;if(ref){let q=ref.question;el('p',q.prompt,box);if(q.memory)renderMemoryPreview(q,box);if(q.visual){let preview=el('div',null,box);preview.className='review-preview';visual(q.visual,preview)}let grid=el('div',null,box);grid.className='exam-answer-grid';let order=r.orders[i]||q.options.map((_,j)=>j);order.forEach((orig,j)=>{let opt=el('div',null,grid);opt.className='exam-answer '+(orig===q.answer?'exam-correct':orig===a.original?'exam-wrong':'');el('strong',LETTERS[j],opt);let art=el('div',null,opt);visual(q.options[orig],art,bounds(q.options))});let explanation=q.explanation||'Doğru seçeneğin görselini incele.';if(order.some((x,j)=>x!==j))explanation=explanation.replace(/\b(?:[A-F])\s*(?:şıkkı|seçeneği|şık|seçenek)(?:dir|dır|dur|dür)?/gi,'doğru seçenek');el('p',explanation,box);if(a.outcome!=='correct')btn('Tekrar çöz',()=>startReview([ref],false),box)}else el('p','Kaynak soru paketi kaldırılmış. Sonuç kaydı korunuyor.',box)}if(details.open)fill();else details.addEventListener('toggle',()=>{if(details.open)fill()})});
 btn('Sınav geçmişim',examHistory);btn('Ana sayfaya dön',home).className='secondary-button'
}
function renderCognitive(parent,days,parentMode=false){
 if(parentMode)return renderParentRadar(parent,days);
 let box=el('section',null,parent);box.className='analysis-card';el('h2','Beş bilişsel alan',box);let seen=new Set(),rows=new Map(AREAS.map(a=>[a[0],{n:0,c:0}]));
 for(let e of periodEvents(days)){if(e.mode==='review'||seen.has(contentKey(e.key)))continue;seen.add(contentKey(e.key));let v=rows.get(areaForRecord(e));if(v){v.n++;v.c+=e.outcome==='correct'}}
 if(!days)for(let r of legacyRows()){let k=contentKey(r.key);if(seen.has(k))continue;seen.add(k);let v=rows.get(areaForRecord(r));if(v){v.n++;v.c+=r.correct/r.attempts}}
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 360 240');svg.setAttribute('role','img');svg.setAttribute('aria-label','Bilişsel alan grafiği; eksik veri eksenleri boş');svg.classList.add('cognitive-radar');box.append(svg);
 const pt=(i,r)=>[180+76*r*Math.sin(i*2*Math.PI/5),120-76*r*Math.cos(i*2*Math.PI/5)];function shape(tag,attrs,text){let e=document.createElementNS(ns,tag);for(let [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;svg.append(e)}
 for(let r of [.25,.5,.75,1])shape('polygon',{points:AREAS.map((_,i)=>pt(i,r).join(',')).join(' '),fill:'none',stroke:'#c8d4e3'});
 let vals=AREAS.map(a=>rows.get(a[0]));AREAS.forEach((a,i)=>{let [x,y]=pt(i,1),[lx,ly]=pt(i,1.34);shape('line',{x1:180,y1:120,x2:x,y2:y,stroke:'#c8d4e3'});shape('text',{x:lx,y:ly,'text-anchor':'middle',fill:'#344d68','font-size':10},['Görsel','Uzamsal','Bellek','Sayısal','Sözel'][i]);let v=vals[i];if(v.n){let [cx,cy]=pt(i,v.c/v.n);shape('circle',{cx,cy,r:4,fill:a[2]})}});
 if(vals.every(v=>v.n))shape('polygon',{points:vals.map((v,i)=>pt(i,v.c/v.n).join(',')).join(' '),fill:'#3979ca30',stroke:'#3979ca','stroke-width':2});
 AREAS.forEach((a,i)=>{let v=vals[i];if(v.n)renderBar(box,a[1],v.c/v.n,v.n,0);else el('p',a[1]+' · henüz veri yok',box).className='muted'});el('p','İlk bağımsız yanıtlar kullanılır; eski toplamlarda tahmini oran kullanılır. Üç sorudan az veri sınırlıdır; eksik alan sıfır puan sayılmaz. Bu grafik zekâ ölçümü değildir.',box).className='muted'
}

function radarStats(from=0,to=Infinity,withLegacy=false){
 let vals=AREAS.map(a=>({area:a[0],n:0,c:0})),seen=new Set();
 for(let e of events().slice().sort((a,b)=>a.date-b.date)){if(e.date<from||e.date>=to||e.mode==='review'||seen.has(contentKey(e.key)))continue;let v=vals.find(v=>v.area===areaForRecord(e));if(v){seen.add(contentKey(e.key));v.n++;v.c+=e.outcome==='correct'}}
 if(withLegacy)for(let r of legacyRows()){let k=contentKey(r.key),v=vals.find(v=>v.area===areaForRecord(r));if(v&&!seen.has(k)){seen.add(k);v.n++;v.c+=r.correct/r.attempts}}return vals
}
function renderParentRadar(parent,days){
 let box=el('section',null,parent);box.className='analysis-card parent-radar';el('h2','Bilişsel gelişim haritası',box);
 let now=Date.now()+1,span=days*86400000,vals=radarStats(days?now-span:0,now,!days),prev=days?radarStats(now-2*span,now-span):null;
 el('p',days?'Son '+days+' gün ile önceki '+days+' gün · ilk bağımsız yanıtlar.':'Tüm zamanlar · tarihli ilk bağımsız yanıtlar ve mevcut eski toplam tahminleri.',box).className='muted';
 let ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 400 300');svg.setAttribute('class','cognitive-radar');svg.setAttribute('role','img');svg.setAttribute('aria-label','Beş alan; karşılaştırılabilir veri olan eksenler işaretli');box.append(svg);
 const pt=(i,r)=>[200+96*r*Math.sin(i*2*Math.PI/5),145-96*r*Math.cos(i*2*Math.PI/5)];
 function shape(tag,attrs,txt){let e=document.createElementNS(ns,tag);for(let [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(txt!==undefined)e.textContent=txt;svg.append(e)}
 for(let r of [.2,.4,.6,.8,1])shape('polygon',{points:AREAS.map((_,i)=>pt(i,r).join(',')).join(' '),fill:'none',stroke:'#d1dceb'});
 for(let i=0;i<5;i++){let [x,y]=pt(i,1),[lx,ly]=pt(i,1.48);shape('line',{x1:200,y1:145,x2:x,y2:y,stroke:'#d1dceb'});shape('text',{x:lx,y:ly+7,'text-anchor':'middle','font-size':12,fill:'#344d68'},['Görsel','Uzamsal','Bellek','Sayısal','Sözel'][i])}
 function plot(rows,color,dash){if(!rows)return;let ready=rows.map(v=>v.n>=3);if(ready.every(Boolean))shape('polygon',{points:rows.map((v,i)=>pt(i,v.c/v.n).join(',')).join(' '),fill:color+'20',stroke:color,'stroke-width':2.2,'stroke-dasharray':dash});else for(let i=0;i<5;i++){let j=(i+1)%5;if(ready[i]&&ready[j]){let [x1,y1]=pt(i,rows[i].c/rows[i].n),[x2,y2]=pt(j,rows[j].c/rows[j].n);shape('line',{x1,y1,x2,y2,stroke:color,'stroke-width':2,'stroke-dasharray':dash})}}rows.forEach((v,i)=>{if(ready[i]){let [cx,cy]=pt(i,v.c/v.n);shape('circle',{cx,cy,r:4,fill:color,stroke:'white','stroke-width':1})}})}
 plot(prev,'#9b79d2','5 4');plot(vals,'#3979ca','none');
 let legend=el('div',null,box);legend.className='radar-legend';el('span','● Güncel dönem',legend);if(prev)el('span','● Önceki dönem',legend);
 for(let i=0;i<5;i++){let a=AREAS[i],v=vals[i],q=prev?.[i],row=el('div',null,box);row.className='radar-row';el('strong',a[1],row);let detail=el('span',v.n>=3?'%'+Math.round(100*v.c/v.n)+' · '+v.n+' farklı soru':v.n+' soru · yetersiz veri',row);if(q&&q.n>=3&&v.n>=3){let n=Math.round(100*v.c/v.n)-Math.round(100*q.c/q.n);el('small','Önceki %'+Math.round(100*q.c/q.n)+' ('+q.n+') · '+(n>0?'+':'')+n+' yüzde puan',row)}else if(prev)el('small','Önceki dönem: '+(q.n>=3?'%'+Math.round(100*q.c/q.n):'yetersiz veri')+' · '+q.n+' soru',row)}
 let valid=vals.filter(v=>v.n>=3).sort((a,b)=>b.c/b.n-a.c/a.n);if(valid.length){let top=valid[0],low=valid.at(-1);el('p','Desteklenen veri içinde en yüksek doğruluk: '+areaLabel(top.area)+'.',box);if(valid.length>1&&low.c/low.n<.8)el('p','Pekiştirme önerisi: '+areaLabel(low.area)+'.',box)}else el('p','Karşılaştırma için her alanda en az üç farklı soru gerekir.',box);
 el('p','Eksik veri sıfır kabul edilmez. Farklı soru içerikleri ve zorluklar eşdeğer olmayabilir; grafik zekâ puanı veya sınav sonucu tahmini değildir.',box).className='muted';
}
// SEZGİ · local, explainable coaching; uses existing encrypted work records.
// No new vault schema: daily work uses the existing smart draft/results format.
const SEZGI_PREFIX='SEZGİ · Günlük çalışma · ';
const isSezgiTitle=t=>typeof t==='string'&&/^SEZGİ · Günlük çalışma · \d{4}-\d{2}-\d{2}$/.test(t);
const sezgiTitle=(day=localDay(Date.now()))=>SEZGI_PREFIX+day;
function sezgiStats(days=30){
 const rows=periodEvents(days).slice().sort((a,b)=>a.date-b.date),seen=new Set(),map=new Map();
 for(let e of rows){
  if(e.mode==='review'||seen.has(contentKey(e.key)))continue;
  seen.add(contentKey(e.key));let k=skillKey(e),v=map.get(k)||{category:e.category,subtype:e.subtype||'Belirtilmemiş',n:0,correct:0,wrong:0,timeout:0,ms:0};
  v.n++;v.correct+=e.outcome==='correct';v.wrong+=e.outcome==='wrong';v.timeout+=e.outcome==='timeout';v.ms+=Math.max(0,e.elapsed||0);map.set(k,v);
 }
 return [...map.values()].map(v=>({...v,rate:v.correct/v.n,average:v.ms/v.n})).sort((a,b)=>a.rate-b.rate||b.n-a.n||skillKey(a).localeCompare(skillKey(b),'tr'));
}
function sezgiLabel(s){return s.category+(s.subtype&&s.subtype!=='Belirtilmemiş'?' · '+s.subtype:'')}
function sezgiPlan(){
 const stats=sezgiStats(),byType=new Map(stats.map(v=>[skillKey(v),v])),priority=priorityTypes(),seen=new Set([...history(),...events()].map(r=>contentKey(r.key)));
 const refs=uniqueRefs(allRefs()),groups={focus:[],explore:[],maintain:[]};
 for(let r of refs){
  let st=byType.get(skillKey(r)),kind=st?.n>=3&&st.rate<.8||priority.has(skillKey(r))?'focus':!st||st.n<3?'explore':'maintain';
  let wanted=st?.n>=5?(st.rate<.6?2:st.rate>=.85?4:3):null;
  // Prefer fresh items; only use explicitly tagged difficulties, never guess.
  let rank=wanted===null?0:r.difficulty===null?1.5:Math.abs(r.difficulty-wanted);
  groups[kind].push({r,kind,st,seen:seen.has(contentKey(r.key)),rank,priority:priority.has(skillKey(r))});
 }
 const compare=(a,b)=>Number(a.seen)-Number(b.seen)||Number(b.priority)-Number(a.priority)||(a.st?.rate??.75)-(b.st?.rate??.75)||a.rank-b.rank||a.r.key.localeCompare(b.r.key);
 for(let g of Object.values(groups))g.sort(compare);
 let chosen=[],counts=new Map();
 function take(group,n){
  for(let i=0;i<n&&group.length&&chosen.length<10;i++){
   // Spread a short session over multiple types, without replacing unseen with seen.
   let first=group[0],idx=group.findIndex(x=>x.seen===first.seen&&(counts.get(skillKey(x.r))||0)<2);
   if(idx<0)idx=0;let [x]=group.splice(idx,1);chosen.push(x);let k=skillKey(x.r);counts.set(k,(counts.get(k)||0)+1)
  }
 }
 take(groups.focus,5);take(groups.explore,3);take(groups.maintain,2);
 let remaining=Object.values(groups).flat().sort(compare);take(remaining,10-chosen.length);
 let summary=new Map();
 for(let x of chosen){let k=skillKey(x.r),v=summary.get(k)||{label:sezgiLabel(x.r),count:0,kind:x.kind,stat:x.st};v.count++;summary.set(k,v)}
 return {refs:chosen.map(x=>x.r),summary:[...summary.values()],stats,fresh:chosen.filter(x=>!x.seen).length};
}
function sezgiDaily(){
 let today=localDay(Date.now()),title=sezgiTitle(today);
 // A previous day's interrupted coach exercise can be finished first.
 let completed=practiceResults().find(r=>r.mode==='smart'&&r.title===title);
 let draft=drafts().filter(d=>d.mode==='smart'&&isSezgiTitle(d.title)&&draftRefs(d)).sort((a,b)=>a.created-b.created)[0];
 return {today,title,completed,draft,plan:completed||draft?null:sezgiPlan()};
}
function sezgiTangram(){
 if(typeof NovaTangram==='undefined')return null;
 let s=NovaTangram.get(data),today=localDay(Date.now()),done=s.records.filter(r=>r.completedAt&&localDay(r.completedAt)===today).length;
 return {done,next:NovaTangram.available(s,today),loaded:s.packs.length>0,limit:s.limit}
}
function sezgiStart(){
 let d=sezgiDaily();
 if(d.draft)return resumeDraft(d.draft);
 if(d.completed||!d.plan?.refs.length)return sezgiStudent();
 return beginDraft(d.plan.refs,'smart',false,d.title,getShuffleSetting())
}
function renderSezgiHome(){
 let s=sezgiDaily(),t=sezgiTangram(),box=el('section');box.className='sezgi-hero';
 let badge=el('div','✦  SEZGİ · AKILLI KOÇ',box);badge.className='sezgi-kicker';
 let row=el('div',null,box);row.className='sezgi-hero-row';let info=el('div',null,row);
 el('h2',s.draft?'Çalışmamıza devam edelim!':s.completed?'Bugünkü çalışman tamam!':'Bugün birlikte keşfedelim!',info);
 let note=s.draft?'Yarım kalan günlük çalışman hazır.':s.completed?'İstersen tangram atölyesine uğrayabilirsin.':s.plan?.refs.length?s.plan.refs.length+' soruluk küçük bir çalışma seni bekliyor.':'Soru paketleri eklendiğinde sana özel çalışma hazırlayacağım.';
 el('p',note,info);
 btn('Koçuma git →',sezgiStudent,row).className='sezgi-primary';
 let tags=el('div',null,box);tags.className='sezgi-chips';el('span','◷ '+(s.completed?'Tamamlandı':s.draft?'Devam edebilirsin':'Süresiz çalışma'),tags);if(t?.next)el('span','🧩 Tangram hazır',tags);else if(t?.done)el('span','🧩 Tangram tamamlandı',tags);el('span','Cihazda çalışır',tags);
}
function sezgiStudent(){
 clear('SEZGİ · Akıllı Koç');main.className='sezgi-screen';
 let d=sezgiDaily(),t=sezgiTangram(),hero=el('section');hero.className='sezgi-hero';
 el('div','✦  BUGÜNKÜ KEŞFİN',hero).className='sezgi-kicker';
 el('h2',d.completed?'Harika, bugünkü çalışmanı bitirdin!':d.draft?'Kaldığımız yerden devam edelim!':'Her gün küçük bir adım',hero);
 el('p','Acele etmene gerek yok. Düşün, dene, öğren.',hero);
 let card=el('section');card.className='sezgi-card';el('h2','1 · Günlük soru çalışmam',card);
 if(d.draft){el('p',(d.draft.i+Number(!!d.draft.answered))+' / '+d.draft.refs.length+' cevap kaydedildi.',card);btn('Devam et ▶',sezgiStart,card).className='sezgi-primary'}
 else if(d.completed){el('p','✓ Tamamlandı · '+d.completed.total+' soru. Bugün de emek verdin!',card).className='sezgi-success'}
 else if(d.plan.refs.length){
  el('p',d.plan.refs.length+' farklı soru · Süre baskısı yok',card);
  let list=el('div',null,card);list.className='sezgi-task-grid';
  for(let item of d.plan.summary){let tile=el('div',null,list);tile.className='sezgi-task';el('strong',item.count+' soru',tile);el('span',item.label,tile);el('small',item.kind==='focus'?'Biraz pekiştirelim':item.kind==='explore'?'Yeni şeyler keşfedelim':'Bildiğini tazeleyelim',tile)}
  btn('Günlük çalışmaya başla ▶',sezgiStart,card).className='sezgi-primary';
 }else el('p','Henüz çalışma sorusu yok. Veli panelinden çalışma paketi eklenebilir.',card);
 if(t){let c=el('section');c.className='sezgi-card';el('h2','2 · Tangram atölyem',c);el('p',t.next?'🧩 '+t.next.t.title+' · '+(t.next.r?'Yarım kalan görevin':'Bugünkü görev hazır'):t.done?'✓ Bugünkü tangram çalışman tamamlandı.':t.loaded?'Şu anda yeni görev yok.':'Henüz tangram paketi yok.',c);if(t.loaded)btn('Tangram atölyesine git →',()=>NovaTangram.hub(),c).className='secondary-button'}
 let tip=el('section');tip.className='sezgi-card sezgi-tip';el('h2','💡 Küçük ipucu',tip);el('p','Şekillerde önce değişmeyeni bul. Sonra renk, yön ve sayıyı tek tek kontrol et.',tip);
 btn('Çalışma alanına dön',home).className='secondary-button'
}
function sezgiParent(){
 clear('SEZGİ · Veli analizi');main.className='sezgi-screen';
 let d=sezgiDaily(),stats=sezgiStats(),n=stats.reduce((a,v)=>a+v.n,0),correct=stats.reduce((a,v)=>a+v.correct,0),types=stats.filter(s=>s.n>=3),hero=el('section');hero.className='sezgi-hero';
 el('div','✦  SEZGİ · AÇIKLANABİLİR ÖĞRENME MOTORU',hero).className='sezgi-kicker';el('h2','Çalışma verilerinden öneriye',hero);el('p','Son 30 gün · Yerel, kural tabanlı analiz · İnternet veya AI aboneliği gerektirmez.',hero);
 let kpis=el('div');kpis.className='sezgi-kpis';
 for(let [label,val] of [['Bağımsız farklı soru',n],['Doğruluk',n?'%'+Math.round(100*correct/n):'—'],['Yeterli veri olan tür',types.length]]){let c=el('div',null,kpis);el('strong',String(val),c);el('span',label,c)}
 let plan=el('section');plan.className='sezgi-card';el('h2','Günlük plan ve seçim gerekçesi',plan);
 if(d.completed)el('p','Bugünkü çalışma tamamlandı · '+d.completed.total+' soru.',plan);
 else if(d.draft)el('p','Günlük çalışma kaydedildi. Öğrenci kaldığı yerden sürdürebilir.',plan);
 else if(d.plan.refs.length){
  el('p',d.plan.refs.length+' soru · '+d.plan.fresh+' tanesi daha önce görülmemiş · Süresiz çalışma.',plan);
  for(let item of d.plan.summary){let row=el('div',null,plan);row.className='sezgi-reason';el('strong',item.count+' soru · '+item.label,row);
   el('small',item.kind==='focus'?(item.stat?.n>=3&&item.stat.rate<.8?'Son 30 günde %'+Math.round(item.stat.rate*100)+' doğruluk ('+item.stat.n+' farklı soru).':'Tekrarlanan hata geçmişi nedeniyle pekiştirme.'):item.kind==='maintain'?'Kazanımı canlı tutmak için.':'Az veri var; keşif ve dengeli soru çeşitliliği için.',row)}
 }else el('p','Henüz çalışma bankası yok; özel sınav paketleri bu plana dahil edilmez.',plan);
 let table=el('section');table.className='sezgi-card';el('h2','Soru türü analizi · 30 gün',table);
 el('p','Aynı içerik bir kez sayılır; yanlış tekrar modu hariç ilk bağımsız cevap kullanılır. En az 3 farklı soru olmadan güçlü/zayıf yorumu yapılmaz.',table).className='muted';
 if(!stats.length)el('p','Henüz tarihli bağımsız cevap kaydı yok. Öneriler yeni çalışmalarla kişiselleşecek.',table);
 for(let st of stats){let row=el('div',null,table);row.className='sezgi-type';el('strong',sezgiLabel(st),row);let meta=el('div',null,row);meta.className='sezgi-type-meta';el('span',st.n+' soru · '+st.correct+' doğru · '+st.wrong+' yanlış · '+st.timeout+' süre dolumu',meta);el('span','Ort. '+Math.round(st.average/1000)+' sn',meta);
  if(st.n>=3){let label=st.rate<.8?'Pekiştirme önerilir':'Kazanımı koru';el('small',label+' · %'+Math.round(st.rate*100),row).className=st.rate<.8?'sezgi-focus':'sezgi-success';let track=el('div',null,row);track.className='sezgi-track';el('span',null,track).style.width=Math.round(st.rate*100)+'%'}
  else el('small','Henüz yeterli veri yok.',row).className='muted';
 }
 let guidance=el('section');guidance.className='sezgi-card';el('h2','Koçun çalışma yaklaşımı',guidance);
 el('p','Öncelik: pekiştirme, yeni tür keşfi ve kazanımı koruma. Uygun soru varsa yaklaşık 5/3/2 dağılımı; eksik türlerde diğer çalışma soruları kullanılır. Yeterli veri ve zorluk etiketi varsa soruların seviyesi seçime yardımcı olur. Hız için ek puan yok.',guidance);
 el('p','Bu ölçümler alıştırma performansıdır; zekâ puanı, tanı veya BİLSEM başarı tahmini değildir. Süreler soru türü ve güçlüğüne göre değişir.',guidance).className='muted';
 btn('Bilişsel gelişim haritası',()=>analysisScreen(true,30)).className='secondary-button';btn('Veli paneline dön',admin).className='secondary-button'
}

if(typeof NovaTangram!=='undefined')NovaTangram.init({main,el,btn,clear,home,select:makeSelect,data:()=>data,save,day:()=>localDay(Date.now()),dateDay:localDay,lock:lockNav,profile:ensureProfile,error:showError,begin:(exit,visibility)=>{session={mode:'tangram'};quizPause=exit;quizVisibility=visibility},end:()=>{session=null;quizPause=quizVisibility=null}});
if(typeof NovaWorkshops!=='undefined')NovaWorkshops.init({main,el,btn,clear,home});
if(typeof NovaSpatial!=='undefined')NovaSpatial.init({main,el,btn,clear,home});
function discoveryHub(){discoveryActive=false;NovaDiscovery.hub()}
if(typeof NovaAttention!=='undefined')NovaAttention.init({main,el,btn,clear});
if(typeof NovaSudoku!=='undefined')NovaSudoku.init({main,el,btn,clear});
if(typeof NovaDiscovery!=='undefined')NovaDiscovery.init({main,el,btn,clear,open:fn=>{discoveryActive=true;fn()}});
const discoveryNav=$('#discoveryNav');if(discoveryNav)discoveryNav.onclick=()=>{if(data&&key&&!session&&!data.examActive)discoveryHub()};
const updateButton=$('#update'), updateStatus=$('#updateStatus');
if('serviceWorker' in navigator){let reg;const hadController=!!navigator.serviceWorker.controller;let changed=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadController){changed=true;updateStatus.textContent='Yeni sürüm hazır. Güncelle düğmesine dokunun.';}});navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>{reg=r;return r.update()}).catch(()=>{updateStatus.textContent='Güncelleme kontrolü yapılamadı.'});updateButton.onclick=async()=>{if(!navigator.onLine){updateStatus.textContent='İnternet bağlantısı gerekli.';return}if(session){updateStatus.textContent='Önce çalışmanı kaydedip çık.';return;}try{if(reg)await reg.update();location.replace('./?refresh='+Date.now())}catch(e){updateStatus.textContent='Güncelleme başarısız: '+e.message}}}else updateButton.hidden=true;login();