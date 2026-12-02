/* Aprendiendo español como un Nordvik Marin — app (vanilla JS, sin dependencias) */
(() => {
'use strict';
const $ = (s, r=document) => r.querySelector(s);
const el = (tag, attrs={}, ...kids) => { const e=document.createElement(tag);
  for (const [k,v] of Object.entries(attrs)) { if (k==='class') e.className=v; else if (k==='html') e.innerHTML=v; else if (k.startsWith('on')) e.addEventListener(k.slice(2),v); else if (v!==false && v!=null) e.setAttribute(k,v===true?'':v); }
  for (const k of kids.flat()) if (k!=null && k!==false) e.append(k.nodeType?k:document.createTextNode(k)); return e; };
const shuffle = a => { a=[...a]; for (let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
const pick = a => a[Math.floor(Math.random()*a.length)];
const norm = s => s.toLowerCase().replace(/[¿?¡!.,;:«»“”"]/g,'').replace(/\s+/g,' ').trim();
const today = () => { const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const dayDiff = (a,b) => Math.round((new Date(b)-new Date(a))/86400000);
const addDays = (d,n) => { const x=new Date(d); x.setDate(x.getDate()+n); return x.toISOString().slice(0,10); };

// ---------- Estado ----------
const KEY='nordvikmarin.v1';
const DEF = { onboarded:false, profile:'nordvik', ui:'nn', learn:'es', goal:1, palette:'nordic', track:0, vol:0.35, slowRate:0.7,
  big:false, captions:true, reduce:false, courses:{}, days:[], todayN:{d:'',n:0} };
let S = Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY)||'{}'));
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const C = () => (S.courses[S.learn] ||= { done:{}, srs:{} });
const t = (k, vars) => { let s = (UI[S.ui]||UI.es)[k] ?? UI.en[k] ?? k; if (vars) for (const [a,b] of Object.entries(vars)) s=s.replaceAll('{'+a+'}',b); return s; };
const L = o => o ? (o[S.ui] ?? o.en ?? o.es) : '';
let D = null; // curso
const P = id => D.phrases[id];
const T = id => P(id)[S.learn];   // texto en idioma meta
const Src = id => P(id)[S.ui];    // traducción en idioma de la interfaz
const allLessons = () => D.units.flatMap(u => u.lessons.map(l => ({...l, unit:u})));

function applyLook(){ document.documentElement.dataset.pal=S.palette; document.documentElement.classList.toggle('big',S.big);
  document.documentElement.classList.toggle('reduce',S.reduce); document.documentElement.lang = S.ui==='nn'?'nn':S.ui;
  const m=$('meta[name=theme-color]'); if(m) m.content=getComputedStyle(document.documentElement).getPropertyValue('--primary').trim(); }

// ---------- Audio ----------
let actx=null; const AC = () => { if(!actx){ try{ actx=new (window.AudioContext||window.webkitAudioContext)(); }catch(e){} } if(actx&&actx.state==='suspended') actx.resume(); return actx; };
const voice = new Audio(); voice.preload='auto'; window.__voice=voice;
let lastPlayed = '';
function say(id, lang=S.learn, slow=false){
  const src=`audio/${lang}/${id}.mp3`;
  try { voice.pause(); voice.src=src; voice.playbackRate = slow?S.slowRate:1; voice.preservesPitch=true; voice.webkitPreservesPitch=true;
    duck(true); const p=voice.play(); lastPlayed=src; if(p) p.catch(()=>duck(false)); } catch(e){}
}
voice.addEventListener('ended',()=>duck(false)); voice.addEventListener('pause',()=>duck(false));
window.__lastPlayed = () => lastPlayed;
// Música en bucle sin cortes (Web Audio)
const TRACKS=['music/pista1-fiordo-en-calma.mp3','music/pista2-biblioteca-del-vikingo.mp3'];
const buffers={}; let musicSrc=null, musicGain=null, musicTrack=-1, ducked=false;
async function loadTrack(i){ if(buffers[i]) return buffers[i]; const ab=await (await fetch(TRACKS[i])).arrayBuffer(); buffers[i]=await new Promise((res,rej)=>AC().decodeAudioData(ab,res,rej)); return buffers[i]; }
async function startMusic(){
  const ctx=AC(); if(!ctx) return; const want=S.track;
  if (want===musicTrack && musicSrc) { setVol(); return; }
  if (musicSrc){ const old=musicSrc, og=musicGain; og.gain.setTargetAtTime(0,ctx.currentTime,0.4); setTimeout(()=>{try{old.stop()}catch(e){}},2000); musicSrc=null; }
  musicTrack=want; if (want<0) return;
  try{ const buf=await loadTrack(want); if (S.track!==want) return;
    const src=ctx.createBufferSource(); src.buffer=buf; src.loop=true; const g=ctx.createGain(); g.gain.value=0; src.connect(g).connect(ctx.destination); src.start();
    musicSrc=src; musicGain=g; setVol(true); window.__musicPlaying=want; }catch(e){ console.warn('music',e); }
}
function setVol(fade){ if(!musicGain) return; const v=S.vol*(ducked?0.35:1); musicGain.gain.setTargetAtTime(v,actx.currentTime,fade?0.8:0.15); }
function duck(on){ ducked=on; setVol(); }
function sfx(kind){ const ctx=AC(); if(!ctx) return; const now=ctx.currentTime;
  const notes = kind==='ok'?[[76,0],[83,0.09]] : kind==='done'?[[72,0],[76,0.12],[79,0.24],[84,0.36]] : kind==='tap'?[[88,0]] : [[64,0],[62,0.12]];
  for (const [m,dt] of notes){ const o=ctx.createOscillator(), g=ctx.createGain(); o.type='triangle'; o.frequency.value=440*2**((m-69)/12);
    const vol = kind==='tap'?0.04:kind==='soft'?0.06:0.12; g.gain.setValueAtTime(0,now+dt); g.gain.linearRampToValueAtTime(vol,now+dt+0.01); g.gain.exponentialRampToValueAtTime(0.0001,now+dt+0.6);
    o.connect(g).connect(ctx.destination); o.start(now+dt); o.stop(now+dt+0.7); } }
document.addEventListener('pointerdown',()=>{ AC(); if(S.onboarded && musicTrack!==S.track) startMusic(); },{capture:true});

// ---------- Mascotas ----------
const bear = el('div',{class:'bear hidden',id:'bear'}, el('div',{class:'bubble'}), el('img',{alt:'',src:'img/bear-happy.webp'}));
let bearTimer=null;
function bearSay(text, mood='happy', ms=3800){
  bear.querySelector('.bubble').textContent=text; bear.querySelector('img').src=`img/bear-${mood}.webp`;
  bear.classList.remove('hidden','pop'); void bear.offsetWidth; bear.classList.add('pop','talk');
  clearTimeout(bearTimer); if (ms) bearTimer=setTimeout(()=>bear.classList.remove('talk'), ms);
}
function bearIdle(show){ bear.classList.toggle('hidden',!show); bear.classList.remove('talk'); bear.querySelector('img').src='img/bear-happy.webp'; }
bear.addEventListener('click',()=>{ sfx('tap'); const msgs=t('bearHello'); bearSay(pick(msgs),'happy'); });

// Vikingo corrector
function vikingCorrect({answerId, explain, extra}){
  return new Promise(res => {
    const mood = pick(['explain','think']);
    const sheet = el('div',{class:'viking-sheet',role:'dialog','aria-live':'polite'},
      el('img',{class:'viking-img',src:`img/viking-${mood}.webp`,alt:''}),
      el('div',{class:'vk-title'}, pick(t('vikingTitle'))),
      explain ? el('div',{class:'vk-explain'}, explain) : null,
      el('div',{class:'vk-answer'},
        el('button',{class:'play mini',onclick:()=>say(answerId),'aria-label':t('play')},'🔊'),
        el('div',{}, el('div',{class:'vk-t'}, T(answerId)), el('div',{class:'vk-s'}, Src(answerId)))),
      noteFor(answerId) ? el('div',{class:'vk-note'}, '💡 ', noteFor(answerId)) : null,
      extra ? el('div',{class:'vk-later'}, extra) : null,
      el('button',{class:'btn primary wide',onclick:()=>{ sheet.classList.add('out'); setTimeout(()=>{sheet.remove(); res();},250);} }, t('gotIt')));
    document.body.append(sheet); sfx('soft'); setTimeout(()=>say(answerId),350);
  });
}
const noteFor = id => (S.learn==='es' && P(id).note) ? (P(id).note[S.ui] || null) : null;

// ---------- Navegación ----------
const app = $('#app');
let screen='home', inLesson=false;
function go(name, arg, push=true){ if(push) history.pushState({name,arg},''); render(name,arg); }
window.addEventListener('popstate', e => {
  if (inLesson) { history.pushState({name:'lesson'},''); confirmLeave(); return; }
  const st=e.state||{name:'home'}; render(st.name, st.arg);
});
function render(name,arg){ screen=name; inLesson=false; document.body.dataset.screen=name; app.innerHTML=''; window.scrollTo(0,0); applyLook();
  bearIdle(['home','review','phrases','can'].includes(name));
  ({home:Home, onboarding:Onboarding, lesson:LessonScreen, review:Review, phrases:Phrasebook, can:CanWall, settings:Settings, credits:Credits}[name]||Home)(arg); }
function modal(text, okLabel, cancelLabel){ return new Promise(res=>{ const m=el('div',{class:'modal-bg'}, el('div',{class:'modal'}, el('p',{},text),
  el('div',{class:'row'}, el('button',{class:'btn ghost',onclick:()=>{m.remove();res(false);}},cancelLabel), el('button',{class:'btn primary',onclick:()=>{m.remove();res(true);}},okLabel)))); document.body.append(m); }); }
async function confirmLeave(){ if ($('.modal-bg')) return; const ok=await modal(t('leaveQ'),t('leave'),t('stay')); if(ok){ inLesson=false; history.replaceState({name:'home'},''); render('home'); } }

const nav = () => el('nav',{class:'tabbar'}, ...[['home','🧭','path'],['review','🔁','review'],['phrases','📖','phrases'],['can','🏅','ican'],['settings','⚙️','settings']]
  .map(([n,i,k]) => el('button',{class: screen===n?'on':'', onclick:()=>{ sfx('tap'); go(n);} }, el('span',{class:'ic'},i), el('span',{},t(k)))));

// ---------- Onboarding ----------
function Onboarding(step=0){
  const wrap = el('div',{class:'onb'});
  const steps = [
    () => [ el('img',{class:'logo-big',src:'img/viking-logo.webp',alt:'Logo'}), el('h1',{class:'title'},t('appName')), el('p',{class:'sub'},t('welcome')),
      el('div',{class:'lang-quick'}, ...['es','nn','en'].map(l=>el('button',{class:'chip'+(S.ui===l?' on':''),onclick:()=>{S.ui=l;save();Onboarding(0);}}, FLAG[l]+' '+LANGNAME[l][l]))),
      el('button',{class:'btn primary wide',onclick:()=>Onboarding(1)}, t('start')) ],
    () => [ el('h2',{},t('whoAreYou')), el('div',{class:'profiles'}, ...['marin','nordvik'].map(p => el('button',{class:'profile'+(S.profile===p?' on':''), onclick:()=>{
        S.profile=p; if(p==='nordvik'){ S.ui= S.ui==='es'?'nn':S.ui; S.learn='es'; } else { S.ui='es'; S.learn = S.learn==='es'?'nn':S.learn; } save(); Onboarding(1);} },
        el('img',{src:`img/avatar-${p}.webp`,alt:''}), el('b',{}, p==='marin'?'Marin':'Nordvik'), el('small',{}, t(p+'Desc'))))),
      el('button',{class:'btn primary wide',onclick:()=>Onboarding(2)}, t('next')) ],
    () => [ el('h2',{},t('iSpeak')), el('div',{class:'opts'}, ...['es','nn','en'].map(l=>el('button',{class:'opt'+(S.ui===l?' on':''),onclick:()=>{S.ui=l; if(S.learn===l) S.learn=l==='es'?'nn':'es'; save(); Onboarding(2);}}, FLAG[l]+'  '+LANGNAME[S.ui][l]))),
      el('h2',{},t('iLearn')), el('div',{class:'opts'}, ...['es','nn','en'].map(l=>el('button',{class:'opt'+(S.learn===l?' on':''),disabled:l===S.ui,onclick:()=>{S.learn=l;save();Onboarding(2);}}, FLAG[l]+'  '+LANGNAME[S.ui][l]))),
      S.learn==='nn' ? el('p',{class:'note'},'ℹ️ '+t('nnVoice')) : null,
      el('button',{class:'btn primary wide',onclick:()=>Onboarding(3)}, t('next')) ],
    () => [ el('h2',{},t('goalQ')), el('div',{class:'opts'}, ...[1,2,3].map(g=>el('button',{class:'opt'+(S.goal===g?' on':''),onclick:()=>{S.goal=g;save();Onboarding(3);}}, ['🌱','🌿','🌳'][g-1]+'  '+t('goal'+g)))),
      el('button',{class:'btn primary wide',onclick:()=>Onboarding(4)}, t('next')) ],
    () => [ el('h2',{},t('palQ')), palettePicker(()=>Onboarding(4)),
      el('button',{class:'btn primary wide',onclick:()=>{ S.onboarded=true; save(); startMusic(); history.replaceState({name:'home'},''); render('home'); setTimeout(()=>bearSay(pick(t('bearHello'))),500);} }, t('letsgo')) ],
  ];
  app.innerHTML=''; applyLook(); bearIdle(false);
  wrap.append(el('div',{class:'dots'}, ...steps.map((_,i)=>el('i',{class:i===step?'on':''}))), ...steps[step]().filter(Boolean));
  app.append(wrap);
}
function palettePicker(after){ return el('div',{class:'palettes'}, ...[['nordic','palNordic',['#ffffff','#d62f3a','#1e4fa3']],['rosa','palRosa',['#fde8ee','#e86a92','#6b7b3a']]].map(([id,k,cols]) =>
  el('button',{class:'pal'+(S.palette===id?' on':''),onclick:()=>{S.palette=id;save();applyLook();after&&after();}}, el('div',{class:'sw'}, ...cols.map(c=>el('i',{style:`background:${c}`}))), el('span',{},t(k))))); }

// ---------- Progreso / racha ----------
function markPracticed(){ const d=today(); if(!S.days.includes(d)) S.days.push(d); if(S.todayN.d!==d) S.todayN={d,n:0}; S.todayN.n++; save(); }
function streak(){ let n=0, d=today(); const set=new Set(S.days); if(!set.has(d)) d=addDays(d,-1); while(set.has(d)){ n++; d=addDays(d,-1);} return n; }
const todayCount = () => S.todayN.d===today()? S.todayN.n : 0;
function lessonState(l){ const ls=allLessons(); const i=ls.findIndex(x=>x.id===l.id); if (C().done[l.id]) return 'done'; if (i===0 || C().done[ls[i-1].id]) return 'open'; return 'locked'; }
function learnedIds(){ return allLessons().filter(l=>C().done[l.id]).flatMap(l=>l.teach); }

// ---------- Inicio / camino ----------
function Home(){
  const st=streak(), tc=todayCount(), pct=Math.min(1,tc/S.goal);
  const head = el('header',{class:'top'},
    el('img',{class:'avatar',src:`img/avatar-${S.profile}.webp`,alt:''}),
    el('div',{class:'top-mid'}, el('div',{class:'app-mini'},'Nordvik Marin'), el('div',{class:'learning'}, FLAG[S.learn]+' '+t('learning')+': '+LANGNAME[S.ui][S.learn])),
    el('div',{class:'streak',title:t('days',{n:st})}, '🔥 ', st));
  const goal = el('div',{class:'goal card'}, el('div',{class:'ring',style:`--p:${pct}`}, el('span',{}, `${Math.min(tc,S.goal)}/${S.goal}`)),
    el('div',{}, el('b',{}, pct>=1?t('goalDone'):t('todayGoal')), el('div',{class:'muted'}, st===1?t('day1'):t('days',{n:st}))));
  const path = el('div',{class:'path'});
  let firstOpen=null;
  D.units.forEach((u,ui) => {
    const done=u.lessons.filter(l=>C().done[l.id]).length;
    path.append(el('div',{class:'unit-head'}, el('span',{class:'u-ic'},u.icon), el('div',{}, el('small',{},t('unit')+' '+(ui+1)), el('h3',{},L(u.title))), el('span',{class:'u-prog'},`${done}/${u.lessons.length}`)));
    u.lessons.forEach((l,li) => { const s=lessonState({id:l.id}); if(s==='open'&&!firstOpen) firstOpen=l.id;
      path.append(el('button',{class:`node ${s} ${li%2?'r':'l'}`+(s==='open'&&firstOpen===l.id?' current':''), 'data-lesson':l.id,
        onclick:()=>{ sfx('tap'); if(s==='locked'){ bearSay(t('locked'),'happy'); return;} go('lesson',{id:l.id}); } },
        el('span',{class:'dot'}, s==='done'?'✓':s==='locked'?'🔒':u.icon), el('span',{class:'lbl'}, L(l.title)))); });
  });
  app.append(head, goal, path, nav());
  if (S.days.length && st===0 && !Home.greeted){ Home.greeted=true; setTimeout(()=>bearSay(t('welcomeBack')),600); }
  const cur=$('.node.current'); if(cur && !Home.scrolled){ Home.scrolled=true; setTimeout(()=>cur.scrollIntoView({block:'center',behavior:'smooth'}),200); }
}

// ---------- Generador de ejercicios (independiente del par de idiomas) ----------
const words = s => s.split(/\s+/).map(w=>w.replace(/^[¿¡«“"]+|[?!.,;:»”"]+$/g,'')).filter(Boolean);
function vocabOf(id,lang){ const v=P(id).vocab; return v && v[lang] || null; }
function distractors(id, pool, n, field=T){ const mine=norm(field(id)); const seen=new Set([mine]); const out=[];
  for (const x of shuffle(pool)) { if (x===id) continue; const k=norm(field(x)); if (seen.has(k)) continue; seen.add(k); out.push(x); if(out.length>=n) break; } return out; }
function makeEx(type, id, pool){
  switch(type){
    case 'listen': return {type, id, opts: shuffle([id,...distractors(id,pool,2)])};
    case 'meaning': return {type, id, opts: shuffle([id,...distractors(id,pool,2,Src)])};
    case 'lmeaning': return {type, id, opts: shuffle([id,...distractors(id,pool,2,Src)])};
    case 'build': case 'lbuild': {
      const ws=words(T(id)); const mine=new Set(ws.map(norm));
      const extra=shuffle([...new Set(pool.filter(x=>x!==id).flatMap(x=>words(T(x))))].filter(w=>!mine.has(norm(w)))).slice(0, ws.length>5?3:2);
      return {type, id, tiles: shuffle([...ws,...extra])}; }
    case 'fill': { const v=vocabOf(id,S.learn); if(!v) return makeEx('meaning',id,pool);
      const others=[...new Set(pool.filter(x=>x!==id).map(x=>vocabOf(x,S.learn)).filter(w=>w && norm(w)!==norm(v)))];
      if (others.length<2) return makeEx('meaning',id,pool);
      return {type, id, word:v, opts: shuffle([v,...shuffle(others).slice(0,2)])}; }
  }
}
function buildLesson(lesson){
  const unit=D.units.find(u=>u.lessons.some(l=>l.id===lesson.id));
  const pool=[...new Set([...unit.lessons.flatMap(l=>l.teach), ...lesson.teach])];
  const teach=lesson.teach; const seq=[];
  const rot=['listen','meaning','build','fill','lbuild','lmeaning'];
  let r=0;
  for (let i=0;i<teach.length;i+=2){
    const grp=teach.slice(i,i+2);
    grp.forEach(id=>seq.push({type:'intro',id}));
    grp.forEach(id=>seq.push(makeEx(rot[(r++)%rot.length],id,pool)));
  }
  // emparejar
  let pairs=teach.filter(id=>vocabOf(id,S.learn)&&vocabOf(id,S.ui)).map(id=>({id,a:vocabOf(id,S.learn),b:vocabOf(id,S.ui)}));
  if (pairs.length<3) pairs=teach.filter(id=>words(T(id)).length<=4).map(id=>({id,a:T(id),b:Src(id)}));
  { const sa=new Set(), sb=new Set(); pairs=shuffle(pairs).filter(x=>{ const ka=norm(x.a), kb=norm(x.b); if(sa.has(ka)||sb.has(kb)) return false; sa.add(ka); sb.add(kb); return true; }); }
  if (pairs.length>=3) seq.push({type:'match', pairs: pairs.slice(0,5)});
  // segunda vuelta mezclada
  const second=['build','fill','lmeaning','lbuild','meaning'];
  shuffle(teach).slice(0,4).forEach((id,i)=>seq.push(makeEx(second[(i+r)%second.length],id,pool)));
  if (lesson.dlg && lesson.dlg.length){ const sw = S.profile==='marin' ? {soynoruega:'soychile', soychile:'soynoruega'} : {};
    seq.push({type:'dialogue', lines: lesson.dlg.map(l=>l.map(x=>sw[x]||x)), icon: unit.icon}); }
  return seq;
}
function buildReview(){
  const learned=[...new Set(learnedIds())]; const srs=C().srs; const d=today();
  const scored=learned.map(id=>{ const s=srs[id]||{box:0,due:d,wrong:0}; return {id, due:s.due<=d, w:(s.wrong||0)*2+(5-(s.box||0))}; })
    .sort((a,b)=>(b.due-a.due)||(b.w-a.w));
  const ids=scored.slice(0,8).map(x=>x.id); if(!ids.length) return [];
  const pool=learned.length>=4?learned:[...learned,...D.units[0].lessons[0].teach];
  const types=['meaning','listen','build','fill','lmeaning','lbuild'];
  return shuffle(ids).map((id,i)=>makeEx(types[i%types.length],id,pool));
}
function dueCount(){ const d=today(); return [...new Set(learnedIds())].filter(id=>{const s=C().srs[id]; return !s || s.due<=d || s.wrong>0;}).length; }
function srsUpdate(id, ok){ const s=C().srs[id] ||= {box:0,due:today(),wrong:0}; const iv=[0,1,2,4,7,15];
  if (ok){ s.box=Math.min(5,s.box+1); if(s.wrong>0) s.wrong--; } else { s.box=Math.max(0,s.box-1); s.wrong=(s.wrong||0)+1; }
  s.due=addDays(today(), iv[s.box]); }

// ---------- Pantalla de lección ----------
function LessonScreen(arg){ runSession({ lesson: allLessons().find(l=>l.id===arg.id) }); }
function Review(){
  const n=dueCount();
  app.append(el('header',{class:'top simple'}, el('h2',{},t('reviewTitle'))),
    el('div',{class:'card center'}, el('img',{class:'hero',src:'img/bear-medal.webp',alt:''}), el('p',{},t('reviewDesc')),
      learnedIds().length ? [el('p',{class:'big-num'}, t('reviewN',{n:Math.max(n,Math.min(8,learnedIds().length))})), el('button',{class:'btn primary wide',onclick:()=>{ const seq=buildReview(); history.pushState({name:'review'},''); runSession({review:true, seq}); }}, t('reviewStart'))]
        : el('p',{class:'muted'},t('reviewEmpty'))), nav());
}
function runSession({lesson, review, seq}){
  inLesson=true; screen='lesson'; document.body.dataset.screen='lesson'; bearIdle(false);
  const queue = seq || buildLesson(lesson); const total=queue.length; let doneN=0, streakOk=0; const retried=new Set(); const firstTry={};
  app.innerHTML='';
  const bar=el('div',{class:'pbar'}, el('i',{}));
  const top=el('div',{class:'lesson-top'}, el('button',{class:'x','aria-label':t('leave'),onclick:()=>confirmLeave()},'✕'), bar);
  const stage=el('div',{class:'stage'}); const foot=el('div',{class:'foot'});
  app.append(top, stage, foot);
  if (lesson){ const tip = D.tips[S.learn] && (D.tips[S.learn][lesson.id] || (D.tips[S.learn][lesson.unit.id] && !lesson.unit.lessons.indexOf(lesson.unit.lessons.find(x=>x.id===lesson.id)) ? D.tips[S.learn][lesson.unit.id] : null));
    if (tip && tip[S.ui]) queue.unshift({type:'tip', text: tip[S.ui], title:L(lesson.title)}); }
  const setBar=()=>bar.firstChild.style.width=(100*doneN/Math.max(1,queue.length))+'%';
  async function next(){
    setBar(); if(!queue.length) return finish();
    const ex=queue.shift(); window.__ex=ex; stage.innerHTML=''; foot.innerHTML=''; stage.className='stage enter';
    const r = await EX[ex.type](ex, stage, foot);
    if (ex.id && ex.type!=='intro' && ex.type!=='tip'){ if(!(ex.id in firstTry)) firstTry[ex.id]=r!==false; srsUpdate(ex.id, r!==false); save(); }
    if (r===false){ streakOk=0; if(!retried.has(ex.id)){ retried.add(ex.id); queue.push(remake(ex)); } }
    else if (ex.type!=='intro' && ex.type!=='tip'){ streakOk++; if (streakOk===3 || streakOk===7) bearSay(t('bearStreak'),'happy',2600); }
    doneN++; next();
  }
  function remake(ex){ const pool=review?learnedIds():[...new Set(D.units.find(u=>u.lessons.some(l=>l.id===lesson.id)).lessons.flatMap(l=>l.teach))];
    const alt={listen:'meaning',meaning:'listen',build:'lbuild',lbuild:'build',fill:'build',lmeaning:'listen'}[ex.type]||ex.type; return makeEx(alt,ex.id,pool); }
  function finish(){
    inLesson=false; markPracticed(); sfx('done');
    const isNewDone = lesson && !C().done[lesson.id];
    if (lesson){ C().done[lesson.id]={d:today(), n:(C().done[lesson.id]?.n||0)+1}; save(); }
    const unit = lesson && lesson.unit; const unitDone = unit && isNewDone && unit.lessons.every(l=>C().done[l.id]);
    stage.innerHTML=''; foot.innerHTML=''; top.remove();
    const canTxt = lesson ? L(lesson.can) : t('reviewDone');
    stage.append(el('div',{class:'result'},
      el('div',{class:'confetti'}), el('h1',{}, review?t('reviewTitle'):t('lessonDone')),
      el('div',{class:'can-card'}, el('span',{class:'can-ic'}, lesson?unit.icon:'🧠'), el('p',{},canTxt)),
      lesson ? el('p',{class:'muted'}, t('newPhrasesN',{n:lesson.teach.length})) : null,
      unitDone ? el('div',{class:'badge-new'}, el('img',{src:'img/bear-medal.webp',alt:''}), el('div',{}, el('small',{},t('unitDone')), el('b',{}, L(unit.can).replace('{L}',LANGL[S.ui][S.learn])))) : null));
    foot.append(el('button',{class:'btn primary wide',onclick:()=>{ history.replaceState({name:'home'},''); render('home'); }}, t('cont')));
    setTimeout(()=>bearSay(pick(t('bearProud')),'celebrate',0),400);
  }
  next();
}

// ---------- Tipos de ejercicio ----------
const audioBtns = id => el('div',{class:'abtns'}, el('button',{class:'play',onclick:()=>say(id),'aria-label':t('play')},'🔊'), el('button',{class:'play slow',onclick:()=>say(id,S.learn,true),'aria-label':t('slow')},'🐢'));
const heading = k => el('div',{class:'ex-h'}, t(k));
function feedbackOk(foot, id, withAudio=true){ return new Promise(res=>{ sfx('ok'); if(withAudio && id) setTimeout(()=>say(id),150);
  foot.innerHTML=''; foot.append(el('div',{class:'fb ok'}, el('b',{},'✓ '+pick(t('good'))), id? el('div',{class:'fb-t'},T(id)) : null, el('button',{class:'btn primary wide',onclick:()=>res(true)}, t('cont')))); }); }
const EX = {
  tip(ex, st, foot){ return new Promise(res=>{ st.append(el('div',{class:'tipcard'}, el('img',{src:'img/viking-explain.webp',alt:''}), el('div',{}, el('small',{},'💡 '+t('tip')+' · '+ex.title), el('p',{},ex.text))));
    foot.append(el('button',{class:'btn primary wide',onclick:()=>res(true)}, t('letsgo'))); }); },
  intro(ex, st, foot){ return new Promise(res=>{ const id=ex.id;
    st.append(heading('newPhrase'), el('div',{class:'intro card'}, el('div',{class:'big-t'},T(id)), audioBtns(id), el('div',{class:'src'},Src(id)),
      noteFor(id)? el('div',{class:'note'},'💡 '+noteFor(id)):null));
    setTimeout(()=>say(id),300); foot.append(el('button',{class:'btn primary wide',onclick:()=>res(true)}, t('cont'))); }); },
  choice(ex, st, foot, {head, prompt, label, autoplay}){ return new Promise(res=>{ const id=ex.id;
    st.append(heading(head), prompt);
    if (autoplay) setTimeout(()=>say(id),300);
    const list=el('div',{class:'choices'}); st.append(list);
    ex.opts.forEach(o => list.append(el('button',{class:'choice',onclick:async e=>{
      list.querySelectorAll('button').forEach(b=>b.disabled=true);
      if (o===id){ e.currentTarget.classList.add('right'); res(await feedbackOk(foot,id,!autoplay)); }
      else { e.currentTarget.classList.add('soft-wrong'); await vikingCorrect({answerId:id, extra:t('vikingLater')}); res(false); } }}, label(o)))); }); },
  listen(ex,st,foot){ return EX.choice(ex,st,foot,{head:'listenChoose', prompt: el('div',{class:'listen-hero'}, audioBtns(ex.id)), label:o=>T(o), autoplay:true}); },
  meaning(ex,st,foot){ return EX.choice(ex,st,foot,{head:'meaning', prompt: el('div',{class:'card prompt'}, el('div',{class:'big-t'},T(ex.id)), audioBtns(ex.id)), label:o=>Src(o), autoplay:true}); },
  lmeaning(ex,st,foot){ const cap = S.captions ? el('button',{class:'linkbtn',onclick:e=>{e.currentTarget.replaceWith(el('div',{class:'caption'},T(ex.id)));}}, '💬 '+t('showText')) : null;
    return EX.choice(ex,st,foot,{head:'listenMeaning', prompt: el('div',{class:'listen-hero'}, audioBtns(ex.id), cap), label:o=>Src(o), autoplay:true}); },
  build(ex, st, foot){ return new Promise(res=>{ const id=ex.id, listen=ex.type==='lbuild';
    st.append(heading(listen?'listenBuild':'build'));
    if (listen){ st.append(el('div',{class:'listen-hero'}, audioBtns(id), S.captions? el('div',{class:'caption soft'}, Src(id)) : null)); setTimeout(()=>say(id),300); }
    else st.append(el('div',{class:'card prompt'}, el('div',{class:'src big'}, Src(id))));
    const ans=el('div',{class:'answer-line'}), bank=el('div',{class:'bank'}); st.append(ans,bank);
    const chosen=[];
    const checkBtn=el('button',{class:'btn primary wide',disabled:true,onclick:async()=>{
      const got=norm(chosen.map(i=>ex.tiles[i]).join(' ')), want=norm(words(T(id)).join(' '));
      bank.querySelectorAll('button').forEach(b=>b.disabled=true); ans.querySelectorAll('button').forEach(b=>b.disabled=true); checkBtn.disabled=true;
      if (got===want) res(await feedbackOk(foot,id,!listen));
      else { ans.classList.add('soft-wrong'); await vikingCorrect({answerId:id, explain:t('orderExplain'), extra:t('vikingLater')}); res(false); } }}, t('check'));
    const draw=()=>{ ans.innerHTML=''; bank.innerHTML='';
      chosen.forEach((ti,k)=>ans.append(el('button',{class:'tile',onclick:()=>{chosen.splice(k,1);sfx('tap');draw();}}, ex.tiles[ti])));
      ex.tiles.forEach((w,i)=>bank.append(el('button',{class:'tile'+(chosen.includes(i)?' used':''),disabled:chosen.includes(i),onclick:()=>{chosen.push(i);sfx('tap');draw();}}, w)));
      checkBtn.disabled=!chosen.length; };
    draw(); foot.append(checkBtn); }); },
  lbuild(ex,st,foot){ return EX.build(ex,st,foot); },
  fill(ex, st, foot){ return new Promise(res=>{ const id=ex.id; const ws=T(id).split(/(\s+)/);
    let done=false; const sent=el('div',{class:'big-t fill'}, ...ws.map(w=>{ if(done || norm(w)!==norm(ex.word)) return w; done=true;
      const m=w.match(/^([¿¡«“"]*)(.*?)([?!.,;:»”"]*)$/); return [m[1], el('span',{class:'blank'},'____'), m[3]]; }).flat());
    st.append(heading('fill'), el('div',{class:'card prompt'}, sent, el('div',{class:'src'},Src(id))));
    const list=el('div',{class:'choices row3'}); st.append(list);
    ex.opts.forEach(o=>list.append(el('button',{class:'choice',onclick:async e=>{ list.querySelectorAll('button').forEach(b=>b.disabled=true);
      $('.blank',sent).textContent=o;
      if (norm(o)===norm(ex.word)){ e.currentTarget.classList.add('right'); $('.blank',sent).classList.add('ok'); res(await feedbackOk(foot,id)); }
      else { e.currentTarget.classList.add('soft-wrong'); await vikingCorrect({answerId:id, extra:t('vikingLater')}); res(false); } }}, o))); }); },
  match(ex, st, foot){ return new Promise(res=>{ st.append(heading('match'));
    const grid=el('div',{class:'match'}); st.append(grid); let sel=null, left=ex.pairs.length, miss=0;
    const A=shuffle(ex.pairs), B=shuffle(ex.pairs);
    const colA=el('div',{class:'col'}), colB=el('div',{class:'col'}); grid.append(colA,colB);
    const mk=(p,side)=>el('button',{class:'mt','data-id':p.id,'data-side':side,onclick:e=>{ const b=e.currentTarget; if(side==='a') say(p.id);
      if(!sel || sel.dataset.side===side){ grid.querySelectorAll('.sel').forEach(x=>x.classList.remove('sel')); b.classList.add('sel'); sel=b; return; }
      if (sel.dataset.id===p.id){ [sel,b].forEach(x=>{x.classList.remove('sel');x.classList.add('paired');x.disabled=true;}); sfx('ok'); sel=null; if(--left===0) setTimeout(async()=>res(await feedbackOk(foot,null,false)),300); }
      else { miss++; [sel,b].forEach(x=>{x.classList.add('shake'); setTimeout(()=>x.classList.remove('shake','sel'),450);}); sel=null; sfx('soft'); if(miss===1) toastViking(t('matchTry')); } }}, side==='a'?p.a:p.b);
    A.forEach(p=>colA.append(mk(p,'a'))); B.forEach(p=>colB.append(mk(p,'b'))); }); },
  dialogue(ex, st, foot){ return new Promise(async res=>{ st.append(heading('dialogue'));
    const chat=el('div',{class:'chat'}); st.append(chat); let prev=null, allOk=true;
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const bubble=(id,me)=>{ const b=el('div',{class:'msg '+(me?'me':'them')}, (me? el('img',{class:'who',src:`img/avatar-${S.profile}.webp`,alt:''}) : el('span',{class:'who emo'}, ex.icon||'🙂')),
      el('div',{class:'txt'}, el('div',{},T(id)), el('button',{class:'mini-play',onclick:()=>say(id)},'🔊'), el('div',{class:'tr hidden'},Src(id))));
      b.querySelector('.txt').addEventListener('click',e=>{ if(e.target.tagName!=='BUTTON') b.querySelector('.tr').classList.toggle('hidden'); });
      chat.append(b); b.scrollIntoView({block:'end',behavior:'smooth'}); return b; };
    const durOf = id => 900+T(id).length*55;
    for (const line of ex.lines){
      if (line[0]==='o'){ bubble(line[1],false); say(line[1]); prev=line[1]; await wait(durOf(line[1])); continue; }
      const [_, right, ...wrong] = line;
      await new Promise(done=>{ foot.innerHTML=''; const opts=shuffle([right,...wrong]);
        const box=el('div',{class:'dlg-opts'}, el('div',{class:'ex-h small'},t('yourTurn')));
        opts.forEach(o=>box.append(el('button',{class:'choice',onclick:async e=>{
          if (o===right){ box.remove(); sfx('ok'); bubble(right,true); say(right); prev=right; await wait(durOf(right)); done(); }
          else { allOk=false; e.currentTarget.disabled=true; e.currentTarget.classList.add('soft-wrong');
            const ex2 = prev ? t('dlgExplain',{q:T(prev),t:Src(prev)}) : t('dlgExplainStart');
            await vikingCorrect({answerId:right, explain:ex2}); } }}, T(o))));
        box.append(el('button',{class:'linkbtn',onclick:e=>{ box.querySelectorAll('.choice').forEach((b,i)=>b.append(el('small',{class:'tr'},Src(opts[i])))); e.currentTarget.remove(); }}, '💬 '+t('hint')));
        foot.append(box); });
    }
    foot.innerHTML=''; res(await feedbackOk(foot,null,false)); }); },
};
function toastViking(text){ const tv=el('div',{class:'toast-viking'}, el('img',{src:'img/viking-encourage.webp',alt:''}), el('span',{},text)); document.body.append(tv); setTimeout(()=>tv.remove(),2200); }

// ---------- Libro de frases ----------
function Phrasebook(){
  app.append(el('header',{class:'top simple'}, el('h2',{},t('phrases'))));
  const done=allLessons().filter(l=>C().done[l.id]);
  if (!done.length) app.append(el('div',{class:'card center'}, el('img',{class:'hero',src:'img/viking-logo.webp',alt:''}), el('p',{},t('phrasesEmpty'))));
  D.units.forEach(u=>{ const ls=u.lessons.filter(l=>C().done[l.id]); if(!ls.length) return;
    app.append(el('h3',{class:'sec'}, u.icon+' '+L(u.title)));
    const list=el('div',{class:'card list'});
    ls.flatMap(l=>l.teach).forEach(id=>list.append(el('div',{class:'pb-row'}, el('button',{class:'play mini',onclick:()=>say(id)},'🔊'),
      el('div',{}, el('div',{class:'pb-t'},T(id)), el('div',{class:'pb-s'},Src(id))), el('button',{class:'play mini ghost',onclick:()=>say(id,S.learn,true),'aria-label':t('slow')},'🐢'))));
    app.append(list); });
  app.append(nav());
}
// ---------- Muro «Puedo» ----------
function CanWall(){
  app.append(el('header',{class:'top simple'}, el('h2',{},t('canTitle')), el('p',{class:'muted'},t('canSub'))));
  D.units.forEach(u=>{ const all=u.lessons.every(l=>C().done[l.id]);
    app.append(el('div',{class:'badge'+(all?' got':'')}, el('div',{class:'b-ic'},u.icon), el('div',{}, el('b',{}, L(u.can).replace('{L}',LANGL[S.ui][S.learn])), all? el('small',{},'🏅 ✓') : el('small',{},t('canLocked')))));
    const list=el('div',{class:'cans'});
    u.lessons.forEach(l=>{ const ok=C().done[l.id]; list.append(el('div',{class:'can'+(ok?' got':'')}, el('span',{}, ok?'✓':'○'), el('span',{}, L(l.can)))); });
    app.append(list); });
  app.append(nav());
}
// ---------- Ajustes ----------
function Settings(){
  const row=(label,ctrl)=>el('div',{class:'set-row'}, el('span',{},label), ctrl);
  const toggle=(k)=>el('button',{class:'switch'+(S[k]?' on':''),role:'switch','aria-checked':S[k]?'true':'false',onclick:()=>{S[k]=!S[k];save();render('settings');}}, el('i'));
  const sel=(val,opts,onch)=>{ const s=el('select',{onchange:e=>onch(e.target.value)}, ...opts.map(([v,lab])=>el('option',{value:v,selected:String(v)===String(val)},lab))); return s; };
  app.append(el('header',{class:'top simple'}, el('h2',{},t('settings'))),
    el('h3',{class:'sec'},t('profile')),
    el('div',{class:'profiles small'}, ...['marin','nordvik'].map(p=>el('button',{class:'profile'+(S.profile===p?' on':''),onclick:()=>{S.profile=p;save();render('settings');}}, el('img',{src:`img/avatar-${p}.webp`,alt:''}), el('b',{},p==='marin'?'Marin':'Nordvik')))),
    el('h3',{class:'sec'},t('languages')),
    el('div',{class:'card'},
      row(t('iSpeak'), sel(S.ui,['es','nn','en'].map(l=>[l,FLAG[l]+' '+LANGNAME[S.ui][l]]), v=>{ S.ui=v; if(S.learn===v) S.learn=v==='es'?'nn':'es'; save(); render('settings'); })),
      row(t('iLearn'), sel(S.learn,['es','nn','en'].filter(l=>l!==S.ui).map(l=>[l,FLAG[l]+' '+LANGNAME[S.ui][l]]), v=>{ S.learn=v; save(); render('settings'); })),
      S.learn==='nn'? el('p',{class:'note'},'ℹ️ '+t('nnVoice')):null),
    el('h3',{class:'sec'},t('palette')), palettePicker(()=>render('settings')),
    el('h3',{class:'sec'},t('music')),
    el('div',{class:'card'},
      el('div',{class:'tracks'}, ...[[0,'🎵 '+t('track1')],[1,'🎶 '+t('track2')],[-1,'🔇 '+t('noMusic')]].map(([v,lab])=>el('button',{class:'opt'+(S.track===v?' on':''),'data-track':v,onclick:()=>{S.track=v;save();startMusic();render('settings');}},lab))),
      row(t('volume'), el('input',{type:'range',min:0,max:1,step:0.05,value:S.vol,oninput:e=>{S.vol=+e.target.value;save();setVol();}}))),
    el('h3',{class:'sec'},t('accessibility')),
    el('div',{class:'card'}, row(t('bigText'),toggle('big')), row(t('captions'),toggle('captions')), row(t('reduceMotion'),toggle('reduce')),
      row(t('voiceSpeed'), sel(S.slowRate,[[0.6,'60 %'],[0.7,'70 %'],[0.8,'80 %']], v=>{S.slowRate=+v;save();}))),
    el('div',{class:'card links'}, el('button',{class:'btn ghost wide',onclick:()=>go('credits')}, 'ℹ️ '+t('credits')),
      el('button',{class:'btn ghost wide danger',onclick:async()=>{ if(await modal(t('resetQ'),t('yes'),t('no'))){ const keep={ui:S.ui,palette:S.palette}; S=Object.assign({},DEF,keep); save(); render('onboarding');} }}, t('reset'))),
    el('p',{class:'ver muted'},'Beta 0.1.1'), nav());
}
function Credits(){
  app.append(el('header',{class:'top simple'}, el('button',{class:'x',onclick:()=>history.back()},'←'), el('h2',{},t('credits'))),
    el('div',{class:'card credits', html: CREDITS[S.ui]||CREDITS.en}));
}
const CREDITS = {
 es:`<p><b>Aprendiendo español como un Nordvik Marin</b> · beta 0.1.1</p><p>Contenido: frases de situaciones reales, revisadas para ser aptas para todas las edades.</p><p>Voces: voces neuronales de Microsoft (Dalia y Jorge, es-MX; Pernille y Finn, nb-NO; Ava y Andrew, en-US), pregeneradas. La voz noruega pronuncia en bokmål.</p><p>Música: «Fiordo en calma» y «La biblioteca del vikingo», compuestas por código para esta app.</p><p>Ilustraciones: vikingo, oso polar y avatares creados para esta app.</p>`,
 nn:`<p><b>Aprendiendo español como un Nordvik Marin</b> · beta 0.1.1</p><p>Innhald: setningar frå verkelege situasjonar, kontrollerte for å passe for alle aldrar.</p><p>Stemmer: nevrale stemmer frå Microsoft (Dalia og Jorge, es-MX; Pernille og Finn, nb-NO; Ava og Andrew, en-US). Den norske stemma har bokmålsuttale.</p><p>Musikk: «Roleg fjord» og «Vikingbiblioteket», laga med kode for denne appen.</p><p>Illustrasjonar: vikingen, isbjørnen og avatarane er laga for denne appen.</p>`,
 en:`<p><b>Aprendiendo español como un Nordvik Marin</b> · beta 0.1.1</p><p>Content: sentences from real situations, checked to be suitable for all ages.</p><p>Voices: Microsoft neural voices (Dalia and Jorge, es-MX; Pernille and Finn, nb-NO; Ava and Andrew, en-US), pre-generated. The Norwegian voice uses Bokmål pronunciation.</p><p>Music: “Calm fjord” and “The viking’s library”, composed with code for this app.</p><p>Illustrations: viking, polar bear and avatars made for this app.</p>`};

// ---------- Arranque ----------
async function boot(){
  applyLook(); document.body.append(bear);
  D = await (await fetch('data/course.json')).json();
  history.replaceState({name:S.onboarded?'home':'onboarding'},'');
  if (!S.onboarded) Onboarding(0); else render('home');
  if ('serviceWorker' in navigator && !window.__NATIVO__ && location.protocol.startsWith('http') && !/localhost|127\.0\.0\.1/.test(location.hostname)) {
    const bp = (()=>{ const p=location.pathname; if(p.endsWith('/index.html')) return p.slice(0,-10); if(p.endsWith('/')) return p; return p.replace(/[^/]+$/, ''); })() || '/';
    navigator.serviceWorker.register(bp+'sw.js',{scope:bp}).catch(()=>{});
  }
}
window.__app = { get S(){return S;}, get D(){return D;}, startMusic, say, bearSay, build:id=>buildLesson(allLessons().find(l=>l.id===id)), setPair:(ui,learn)=>{S.ui=ui;S.learn=learn;save();} };
boot();
})();
