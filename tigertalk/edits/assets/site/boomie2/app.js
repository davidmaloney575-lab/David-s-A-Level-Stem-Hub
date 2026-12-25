'use strict';
const D=window.EBOOM,$=id=>document.getElementById(id),canvas=$('stage'),front=canvas.getContext('2d');
const sceneBuffer=document.createElement('canvas');
// Keep one camera in 960 x 600 logical units. The backing pixel density
// is set once per session, independent of speech, load or graphics mode.
const paintWidth=640, pixelScale=paintWidth/960;
sceneBuffer.width=paintWidth;
sceneBuffer.height=480;
let ctx=sceneBuffer.getContext('2d');
// A lost compositor must never expose an oversized app icon.
canvas.style.setProperty('background','#e6ede4 url("../eboom/classroom-v2.png") center / cover no-repeat','important');
for(const action of window.BoomieFun.actions)D.clips[action.clip]??={text:action.text};
D.clips['fast-hello'].text="Hello, I'm David. Emily, what would you like to do today?";
const labels={yawn:'Yawn',stretch:'Stretch',wake:'Wake up',bed:'Get out of bed',wash:'Wash my face',teeth:'Brush my teeth',hair:'Comb my hair',clothes:'Get dressed',socks:'Put on socks',shoes:'Put on shoes',breakfast:'Eat breakfast',water:'Drink water',bag:'Pack my bag',school:'Go to school',walk:'Walk',run:'Run',jump:'Jump',wave:'Wave',hands:'Wash my hands',lunch:'Eat lunch',read:'Read a book',write:'Write',play:'Play',clean:'Tidy up',dinner:'Eat dinner',bath:'Have a bath',pajamas:'Put on pajamas',sleep:'Go to sleep',breathe:'Breathe',heart:'Heartbeat'};
for(const a of D.actions.filter(a=>a.word))labels[a.id]=a.word[0].toUpperCase()+a.word.slice(1);
let selected=D.actions.find(a=>a.id==='stir_0')||D.actions.find(a=>a.id==='push_0'),group='cooking',level=0,playing=null,playToken=0,mouth=0,actionStart=performance.now(),performing=true,motionReduced=matchMedia('(prefers-reduced-motion: reduce)').matches,recording=false,model=null,recognizer=null,micStream=null,micContext=null,processor=null,micSource=null,turns=0,lastReply=[];
let introMode=true,practiceAttempts=0;
function supportPractice(){pendingPraise=null;practiceAttempts++;const ids=window.BoomieSupport.recorded(practiceAttempts,D.cores[selected.id][level]);return speak(ids);}
let pendingPraise=null,streamMouth=null;
function praiseStudent(kind='effort',speakNow=false,text=''){pendingPraise=window.BoomiePraise?.for(text,kind)||{id:'praise-effort-0'};if(speakNow)return speak([]);}

let funAction=null,funUntil=0,funTimer,funStart=0;
function stopFun(){funAction=null;funUntil=0;canvas.dataset.funAction='';clearTimeout(funTimer);document.querySelectorAll('[data-fun]').forEach(b=>b.setAttribute('aria-pressed','false'));$('funStatus').textContent='Pick a move!';}
function performFun(id){endCelebration();const a=window.BoomieFun.actions.find(a=>a.id===id);if(!a)return;stopFun();funAction=a;window.Boomie3D?.prepareAction?.(id);introMode=false;funStart=performance.now();const duration=Math.max(a.duration,window.Boomie3D?.actionDuration?.(id)||0);funUntil=funStart+duration;delete canvas.dataset.actionLatencyMs;canvas.dataset.funAction=a.id;$('funStatus').textContent=a.label+' · '+a.zh;canvas.setAttribute('aria-label','David performs '+a.label);document.querySelectorAll('[data-fun="'+id+'"]').forEach(button=>button.setAttribute('aria-pressed','true'));funTimer=setTimeout(stopFun,duration);}

const celebrations=window.BoomieCelebrations.create();
let successfulAnswers=0,starPower=0,celebrationUntil=0,celebrationMove='cheer',celebrationTimer;
function endCelebration(){window.BoomieSounds?.stopDance();celebrationUntil=0;$('celebration').hidden=true;clearTimeout(celebrationTimer);}
function noteAnswer(value){endCelebration();if(!celebrations.note(value))return;successfulAnswers=celebrations.state.answers;$('discoveryCount').textContent=successfulAnswers+(successfulAnswers===1?' idea shared':' ideas shared');canvas.dataset.studentAnswers=String(successfulAnswers);canvas.dataset.nextCelebration=String(celebrations.state.next);}
function showCelebration(){
 if(funAction)return 0;
 const reward=celebrations.take({busy:recording||!!playing||!!window.BoomieChat?.busy||['thinking','listening','warming'].includes(characterState)||document.hidden,gentle:motionReduced});
 if(!reward)return 0;
 starPower+=10;
 $('starTotal').textContent=starPower+' star power';
 $('celebrationText').textContent='Good job sharing your ideas, Emily!';
 canvas.dataset.celebrationCount=String(Number(canvas.dataset.celebrationCount||0)+1);
 // Hands-free conversation must keep listening on every fifth answer too.
 // Highlight the on-screen star without playing a jingle into the microphone.
 if(window.BoomieTurns.chat && $('voiceToggle')?.getAttribute('aria-pressed')==='true'){
  canvas.dataset.celebrationAction='star';
  const badge=$('starBadge');
  badge?.classList.add('star-burst');
  setTimeout(()=>badge?.classList.remove('star-burst'),1500);
  return 0;
 }
 celebrationMove=reward.action;celebrationUntil=performance.now()+reward.duration;
 window.BoomieSounds?.dance(reward.action,reward.duration,motionReduced);
 $('celebration').hidden=false;$('celebration').classList.toggle('gentle',motionReduced);
 $('celebration').setAttribute('aria-label','Hooray for sharing your ideas! Ten star power.');
 canvas.dataset.celebrationAction=reward.action;
 celebrationTimer=setTimeout(endCelebration,reward.duration);return reward.duration;
}
$('closeCelebration').onclick=()=>{endCelebration();replyFinished()};

let recent=[];try{recent=JSON.parse(sessionStorage.getItem('eboom-recent')||'[]')}catch{}
const pools={};function getPool(action,level,intent){const key=[action,level,intent].join(':');if(!pools[key]){const p=D.intents[intent],core=D.cores[action][level];pools[key]=p.prefixes.flatMap((prefix,i)=>p.suffixes.map((suffix,j)=>({id:key+':'+i+':'+j,clips:[prefix,core,suffix]})))}return pools[key]}
function pick(items,key){let available=items.filter(x=>!recent.includes(typeof x==='string'?key+x:x.id));if(!available.length)available=items;let item=available[Math.floor(Math.random()*available.length)];recent.push(typeof item==='string'?key+item:item.id);recent=recent.slice(-180);try{sessionStorage.setItem('eboom-recent',JSON.stringify(recent))}catch{}return item}
let shownWords=8,wordQuery='';
const topicNames={cooking:'🥣 Little kitchen',waterlab:'🫧 Science lab',garden:'🌱 Garden explorers',engineering:'🧱 Build & test',artmusic:'🎨 Art & music',mathlab:'🔢 Play with maths',technology:'💡 Tools & ideas',steam:'🔬 Discover · make · play',morning:'☀️ Good morning!',day:'🌿 A busy little day',night:'🌙 A cosy goodnight',body:'🫧 My body'};
function actionButtons(){const box=$('actions');box.replaceChildren();const words=D.actions.filter(a=>(wordQuery?((a.word||labels[a.id]).toLowerCase().includes(wordQuery)||a.zh.includes(wordQuery)):a.group===group)&&(!a.word||a.id.endsWith('_0')));for(const a of words.slice(0,shownWords)){const b=document.createElement('button');b.className='action'+((a.id===selected.id||(a.word&&a.word===selected.word))?' active':'');b.setAttribute('aria-pressed',String(a.id===selected.id||(a.word&&a.word===selected.word)));const e=document.createElement('span');e.className='emoji';e.textContent=a.emoji;b.append(e,document.createTextNode(labels[a.id]));b.onclick=()=>choose(a,!document.body.classList.contains('building'));box.append(b)}if(!words.length){const empty=document.createElement('p');empty.textContent='No words found. Try another word. · 换个词试试';box.append(empty)}$('moreWords').hidden=words.length<=shownWords;$('counter').textContent=words.length+' words';$('topicSelect').value=group;}
$('topicSelect').onchange=()=>{group=$('topicSelect').value;wordQuery='';$('wordSearch').value='';shownWords=8;choose(D.actions.find(a=>a.group===group),false)};
$('wordSearch').oninput=()=>{wordQuery=$('wordSearch').value.trim().toLowerCase();shownWords=8;actionButtons()};$('moreWords').onclick=()=>{shownWords+=8;actionButtons()};

function choose(a,say=false){endCelebration();introMode=false;stopFun();stopSpeech();selected=a;practiceAttempts=0;group=a.group;actionStart=performance.now();performing=true;$('word').textContent=labels[a.id];$('gloss').textContent='';$('modelSentence').textContent='“'+a.models[level]+'”';$('sceneLabel').textContent=topicNames[group]||'Let’s discover!';$('activityQuestion').textContent=a.inquiry||'What do you notice?';$('activitySafety').textContent=a.safety||'';canvas.setAttribute('aria-label','David demonstrates: '+labels[a.id]);$('heard').textContent='Watch, listen, then tell me.';const cx=$('contexts');cx.replaceChildren();if(a.word)for(const c of D.actions.filter(c=>c.word===a.word)){let b=document.createElement('button');b.textContent=c.context;b.className=c.id===a.id?'selected':'';b.setAttribute('aria-pressed',String(c.id===a.id));b.onclick=()=>choose(c,true);cx.append(b)}actionButtons();window.dispatchEvent(new CustomEvent('boomie-action',{detail:{action:a}}));if(say)respond('prompt')}
for(const b of document.querySelectorAll('#groups button'))b.onclick=()=>{group=b.dataset.group;choose(D.actions.find(a=>a.group===group),true)};
let outputContext;
let lastAudioStart=0;
function audioOutput(){
 const Context=window.AudioContext||window.webkitAudioContext;
 if(!outputContext || outputContext.state==='closed')outputContext=new Context({latencyHint:'interactive'});
 return outputContext;
}
function unlockOutput(){try{const ctx=audioOutput();if(ctx.state!=='running')ctx.resume().catch(()=>{});}catch{}}
for(const event of ['pointerup','touchend','click','keydown'])window.addEventListener(event,unlockOutput,{capture:true,passive:true});
function stopSpeech(){
 playToken++;
 if(playing){const node=playing;playing=null;try{node.stop();}catch{}}
 mouth=0;
 $('listen').textContent=document.body.classList.contains('building')?'▶ Watch & listen':'Talk to David';
}
async function speak(ids,{display=true,throwOnError=false,rate=1}={}){
 if(display&&pendingPraise){ids=[...ids,pendingPraise.id];pendingPraise=null;}
 if(recording)await stopMic();
 stopSpeech();const token=playToken;lastReply=ids;
 const text=window.EmilyEdition.address(ids.map(id=>D.clips[id]?.text).filter(Boolean).join(' '));
 if(display)$('speech').textContent=text;
 try{
  if(text && token===playToken){
    const job=window.TigerVoice.line(text,rate);
    playing=job;
    try{await job.finished;}finally{if(playing===job)playing=null;}
  }
 }catch(error){
  if(token===playToken){$('micStatus').textContent=error.message;window.BoomieTurns.label('Tap Hear again to retry the voice.');}
  if(throwOnError)throw error;
 }finally{if(token===playToken){setCharacter('idle');showCelebration();}}
}
function respond(intent){if(pendingPraise&&['match','expand'].includes(intent))praiseStudent('correct');if(introMode)choose(selected,false);const key=[selected.id,level,intent].join(':');const pool=getPool(selected.id,level,intent);const r=pick(pool,key);speak(r.clips);turns++}
function general(key){if(pendingPraise&&key==='pain')praiseStudent('gentle');const id=pick(D.general[key],key);speak([id])}
function normal(s){return s.toLowerCase().replace(/[’']/g,'').replace(/[^a-z\s]/g,' ').replace(/\s+/g,' ').trim()}
function phrase(s,p){return (' '+s+' ').includes(' '+p+' ')}
function submit(value,spoken=false){if(!document.body.classList.contains('building')){if(window.BoomieChat)window.BoomieChat.send(value,spoken);else $('heard').textContent='Opening conversation… Please try again in a moment.';return}if(window.BoomieSupport.needsHelp(value)||window.BoomieSupport.standaloneHelp(value)){supportPractice();return}praiseStudent('effort',false,value);let s=normal(value);if(!s){pendingPraise=null;supportPractice();return}noteAnswer(value);if(/\b(hurt|hurts|pain|bleeding|cant breathe|cannot breathe)\b/.test(s)){general('pain');return}if(/\b(bye|goodbye)\b/.test(s)){general('bye');return}if(/\b(repeat|again|slower)\b/.test(s)){respond('repeat');return}if(/\b(help|dont know|do not know|what does|how do|chinese)\b/.test(s)){supportPractice();return}if(['no','no thanks','not now','stop','i dont want to','i do not want to'].includes(s)){stopSpeech();performing=false;general('no');return}if(['yes','yes please','okay','ok','ready','lets go'].includes(s)){general('yes');return}for(const mood of ['happy','sad','tired'])if(phrase(s,'i am '+mood)||phrase(s,'im '+mood)||phrase(s,'i feel '+mood)){general(mood);return}
 const hits=D.actions.flatMap(a=>a.aliases.filter(p=>phrase(s,p)).map(p=>({a,p}))).sort((a,b)=>(b.p.length+(b.a.id===selected.id?.5:0))-(a.p.length+(a.a.id===selected.id?.5:0)));let hit=hits[0];if(!hit&&spoken){const close=window.BoomieMatch.find(s,selected,D.actions);if(close)hit={a:close,p:s}}if(hit){if(/\b(dont|do not|not|never)\b/.test(s)){supportPractice();return}if(hit.a.word&&hit.a.word===selected.word)hit.a=selected;const other=hit.a.id!==selected.id;if(other)choose(hit.a,false);const n=s.split(' ').length;practiceAttempts=0;respond(n<3?'expand':'match');return}if(/\b(hello|hi|hey)\b/.test(s)){general('hello');return}supportPractice()}
$('answerForm').onsubmit=e=>{e.preventDefault();let val=$('answer').value;submit(val);$('answer').value=''};
$('listen').onclick=()=>{if(playing)stopSpeech();else if(introMode)general('start');else respond('prompt')};$('again').onclick=()=>lastReply.length?speak(lastReply):respond('repeat');$('help').onclick=()=>introMode?general('start'):speak([D.cores[selected.id][level]]);$('next').onclick=()=>{if(introMode){choose(selected,true);return}const same=D.actions.filter(a=>a.group===group&&(!a.word||a.id.endsWith('_0')));choose(same[(same.indexOf(selected)+1)%same.length],true)};
$('settingsToggle').onclick=()=>{$('settings').hidden=!$('settings').hidden;if(!$('settings').hidden){$('settings').scrollIntoView({behavior:'smooth',block:'nearest'});navigator.storage?.estimate().then(e=>{$('storageNote').textContent='Browser storage: '+Math.round((e.quota||0)/1048576)+' MB allowed; '+Math.round((e.usage||0)/1048576)+' MB used. The offline pack includes the offline voice and speech recognition. Keep extra space for model working storage.'}).catch(()=>{})}};$('level').onchange=()=>{level=+$('level').value;$('modelSentence').textContent='“'+selected.models[level]+'”'};$('chinese').onchange=()=>$('gloss').hidden=!$('chinese').checked;
$('motionToggle').setAttribute('aria-pressed',String(motionReduced));$('motionToggle').onclick=()=>{motionReduced=!motionReduced;$('motionToggle').setAttribute('aria-pressed',String(motionReduced))};$('stats').textContent=D.actions.length+' activity contexts · 3 language levels. David speaks each line on this device.';
const listening=window.BoomieListening.create({
 onState:on=>{recording=on;window.dispatchEvent(new CustomEvent('boomie-recording',{detail:{active:on}}));setCharacter(on?'listening':'idle');if(window.BoomieChat?.enabled)$('listen').textContent=on?'Pause':'Talk with David';$('mic').textContent=on?'Pause':'Talk with David';$('mic').classList.toggle('recording',on);},
 onStatus:text=>{ $('micStatus').textContent=text; window.BoomieTurns.label(text); },
 onPartial:text=>{
  // Show only this turn’s live hypothesis. Keep the microphone controls in view.
  const words=String(text||'').replace(/\[unk\]/gi,' ').replace(/\s+/g,' ').trim();
  const excerpt=words.length>36?'…'+words.slice(-33).replace(/^\S*\s/,''):words;
  const label=words?'Hearing “'+excerpt+'”':'Listening…';
  if($('voiceState')?.textContent!==label)window.BoomieTurns.label(label);
 },
 onLevel:level=>{const bar=$('voiceBar');if(bar)bar.style.setProperty('--input-level',Math.min(100,Math.round(level*850))+'%');},
 onResult:text=>{window.BoomieTurns.receive(text);},
 onQuiet:()=>window.BoomieChat?.warm?.(),
 onError:error=>window.BoomieTurns.fault(error),
 pauseMode:()=>true
});
function stopMic(){listening.stop();return Promise.resolve();}
function prepareListening(){return listening.prepare();}
function finishListening(){listening.finish();}
function startListening(vocabulary){if(!window.BoomieTurns?.expectsSpeech())return;endCelebration();stopSpeech();return listening.start(vocabulary);}
$('mic').onclick=()=>window.BoomieTurns.toggle();


// Local drawing helpers for the classroom and action props.
function ellipse(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
function round(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
function line(x1,y1,x2,y2,color,width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
function text(s,x,y,size=28,color='#5d8985'){ctx.font=`700 ${size}px Trebuchet MS`;ctx.textAlign='center';ctx.fillStyle=color;ctx.fillText(s,x,y)}
const classroomImage=new Image();
classroomImage.onload=()=>{canvas.dataset.classroom='storybook-2d';};
classroomImage.src=new URL('../eboom/classroom-v2.png',location.href).href;

let characterState='idle',characterTone='excited',lastDraw=0;
function setCharacter(state,tone=characterTone){if(['speaking','listening','thinking'].includes(state))window.BoomieSounds?.stopDance();if(['thinking','listening'].includes(state))introMode=false;characterState=state;characterTone=tone;$('characterState').textContent=({idle:'Ready for your ideas',warming:'Waking up…',thinking:'Thinking',listening:'All ears!',speaking:tone==='gentle'?'Here with you':'Full of ideas!'})[state]||'Ready';}
function replyFinished(){
 const delay=funAction ? Math.max(0,funUntil-performance.now()) : showCelebration();
 // Leave a short buffer for the phone speaker's tail before opening the mic.
 if(window.BoomieTurns.chat)window.BoomieTurns.listen(delay+155);
}
let frameTime=0;
// Compose out of sight. Only complete room + tiger frames may replace the
// displayed image. Keep one animation callback and a single reusable buffer.
let drawTicket=0, retryAt=0, misses=0, holdAllowed=false;
function requestDraw(){
 if(!drawTicket && !document.hidden)drawTicket=requestAnimationFrame(draw);
}
function resumeDrawing(){
 if(drawTicket)cancelAnimationFrame(drawTicket);
 drawTicket=retryAt=0;
 resetRoom();
 if(document.hidden){
  stopFun();
  // Release the extra backing surface while Android may reclaim memory.
  roomLayer.width=roomLayer.height=1;
  return;
 }
 requestDraw();
}
document.addEventListener('visibilitychange',resumeDrawing);
window.addEventListener('pageshow',resumeDrawing);
window.addEventListener('resize',()=>{lastDraw=0;requestDraw();});
for(const target of [canvas,sceneBuffer]){
 target.addEventListener('contextlost',()=>{lastDraw=0;});
 target.addEventListener('contextrestored',resumeDrawing);
}
// Keep the classroom and contact shadow at their final pixel size. The
// local body occupies a known tile. Between body changes only the mouth
// moves. Restore and publish just that region with integer pixel bounds.
const roomLayer=document.createElement('canvas');
const roomPen=roomLayer.getContext('2d');
let talkView=null;
function resetRoom(){
 talkView=null;
 holdAllowed=false;
 lastDraw=0;
}
roomLayer.addEventListener('contextlost',resetRoom);
roomLayer.addEventListener('contextrestored',resetRoom);
function groundShadow(x){
 const contact=ctx.createRadialGradient(x,506,5,x,506,124);
 contact.addColorStop(0,'#2d5b5f45');
 contact.addColorStop(1,'#2d5b5f00');
 ellipse(x+10,508,132,23,contact);
}
function cacheRoom(){
 if(!roomPen || roomPen.isContextLost?.() || !ctx.getTransform)return false;
 if(talkView && roomLayer.height===sceneBuffer.height)return true;
 talkView=null;
 if(frameCamera(true)===false)return false;
 groundShadow(480);
 const m=ctx.getTransform();
 roomLayer.width=sceneBuffer.width;
 roomLayer.height=sceneBuffer.height;
 roomPen.drawImage(sceneBuffer,0,0);
 if(roomPen.isContextLost?.())return false;
 function region(x,y,w,h){
  const l=Math.max(0,Math.floor(m.a*x+m.e)-3);
  const t=Math.max(0,Math.floor(m.d*y+m.f)-3);
  const r=Math.min(roomLayer.width,Math.ceil(m.a*(x+w)+m.e)+3);
  const b=Math.min(roomLayer.height,Math.ceil(m.d*(y+h)+m.f)+3);
  return [l,t,r-l,b-t];
 }
 // Covers every conversation pose and the portrait fallback with room
 // to spare. All other moves use the full scene. Check new poses against
 // full repaints with tests/stage-equality.py when replacing the sheets.
 talkView={camera:m,body:region(260,89,440,466),mouth:region(380,185,200,135)};
 return true;
}
function paintTalk(ms,actor,area){
 ctx.save();
 try{
  ctx.setTransform(1,0,0,1,0,0);
  if(area){
   ctx.drawImage(roomLayer,...area,...area);
   if(area===talkView.mouth){
    ctx.beginPath();
    ctx.rect(...area);
    ctx.clip();
   }
  }else ctx.drawImage(roomLayer,0,0);
  ctx.setTransform(talkView.camera);
  if(canvas.dataset.room!=='classroom')canvas.dataset.room='classroom';
  // The renderer samples the current audio envelope once for this frame.
  return actor.draw(ctx,{ms,action:characterState==='thinking'?'thinking':'idle',
   state:characterState,tone:characterTone,gentle:motionReduced,serial:actionStart});
 }finally{ctx.restore();}
}
function publishFrame(actor,area){
 if(ctx.isContextLost?.()||front.isContextLost?.())return false;
 if(canvas.width!==sceneBuffer.width)canvas.width=sceneBuffer.width;
 if(canvas.height!==sceneBuffer.height)canvas.height=sceneBuffer.height;
 if(area)front.drawImage(sceneBuffer,...area,...area);
 else front.drawImage(sceneBuffer,0,0);
 actor.presented();
 return true;
}
function draw(ms){
 drawTicket=0;
 try {
  if(document.hidden || document.body.classList.contains('panel-open') || ms<retryAt)return;
  const actor=window.Boomie3D;
  if(!actor?.ready || !classroomImage.complete || !front || !ctx || ctx.isContextLost?.() || front.isContextLost?.())return;
  if(ms-lastDraw<(motionReduced?64:32))return;
  const width=canvas.clientWidth, height=canvas.clientHeight;
  if(!width || !height)return;
  const inRoom=!!window.BoomieRoomStudio?.active;
  const pixels=inRoom ? 480 : Math.max(1,Math.min(1365,Math.round(paintWidth*height/width)));
  const plain=!inRoom && !document.body.classList.contains('building') &&
    !window.BoomieRooms?.selected && !(introMode && ms-actionStart<2450) &&
    !(funAction && ms<funUntil) && ms>=celebrationUntil;
  const partial=plain && actor.light && holdAllowed && lastDraw && !misses &&
    talkView && sceneBuffer.height===pixels && canvas.height===pixels && canvas.width===paintWidth;
  const repeated=partial && actor.samePose(ms,characterState,motionReduced);
  if(repeated && characterState!=='speaking')return;
  holdAllowed=false;
  lastDraw=ms;
  if(sceneBuffer.height!==pixels)sceneBuffer.height=pixels;
  const cached=plain && cacheRoom();
  const area=cached && partial ? (repeated?talkView.mouth:talkView.body) : null;
  const painted=cached ? paintTalk(ms,actor,area) : paintScene(ms,inRoom);
  if(painted && publishFrame(actor,area)){
   misses=0;
   holdAllowed=cached && actor.light && canvas.dataset.renderer==='local-frames';
   return;
  }
  recoverDrawing(ms);
 }catch(error){
  if(!misses)console.warn('Restoring the classroom frame.',error);
  recoverDrawing(ms);
 }finally{requestDraw();}
}
function recoverDrawing(ms){
 // A thrown prop or renderer may leave nested transforms, clips, or opacity
 // behind. Reset only the scratch surface. Never erase the last good display.
 misses++;
 retryAt=ms+Math.min(500,misses*50);
 try{
  sceneBuffer.width=paintWidth;
  const actor=window.Boomie3D;
  if(!actor || !front || !ctx || ctx.isContextLost?.() || front.isContextLost?.())return;
  if(canvas.dataset.frameRendered && misses<3)return;
  // A scratch-layer failure must not replace the scene with the old
  // flat-colour, differently scaled stand-in. Use the exact same camera.
  if(window.BoomieRoomStudio?.active)return;
  const chatting=!document.body.classList.contains('building');
  const roomName=frameCamera(chatting);
  if(roomName===false)return;
  if(actor.local(ctx,{ms,action:'idle',state:characterState,gentle:motionReduced}))publishFrame(actor);
 }catch{ /* A lost context is retried on restoration. */ }
}
function frameCamera(chatting){
 const width=960, height=sceneBuffer.height/pixelScale;
 ctx.setTransform(pixelScale,0,0,pixelScale,0,0);
 const roomName=(document.body.classList.contains('building')&&window.BoomieRooms?.rooms[selected.group]?selected.group:null)||window.BoomieRooms?.selected;
 if(roomName){
  const img=window.BoomieRooms.load(roomName);
  if(img && !img.complete)return false;
 }
 if(!roomName || !window.BoomieRooms.draw(ctx,roomName,width,height)){
  if(chatting && classroomImage.naturalWidth && classroomImage.naturalHeight){
    const scale=Math.max(width/classroomImage.naturalWidth,height/classroomImage.naturalHeight);
    const w=scale*classroomImage.naturalWidth,h=scale*classroomImage.naturalHeight;
    ctx.drawImage(classroomImage,(width-w)/2,(height-h)/2,w,h);
  }else window.BoomieRooms.drawFullRoom(ctx,classroomImage,width,height);

 }
 canvas.dataset.room=roomName||'classroom';
 const fit=Math.min((chatting&&!roomName?1.45:1)*width/960,height/600);
 const stageY=(height-600*fit)*(chatting && !roomName ? 0.73 : 0.5);
 ctx.translate((width-960*fit)/2,stageY);
 ctx.scale(fit,fit);
 return roomName;
}
function paintScene(ms,inRoom){
 frameTime=ms/1000;let t=(ms-actionStart)/1000;const chatting=!document.body.classList.contains('building'),fun=funAction&&ms<funUntil?funAction:null;let a=chatting?(introMode&&t<2.45?'wave':'idle'):introMode?'wave':performing?(selected.word||selected.id):'idle';if(fun){a=fun.id;if(!canvas.dataset.actionLatencyMs)canvas.dataset.actionLatencyMs=Math.max(0,ms-funStart).toFixed(1);}if(!fun&&ms<celebrationUntil)a='celebrate';const f=1;let phase=t*f,wiggle=Math.sin(phase*5),slow=Math.sin(phase*2);try{mouth=window.TigerMouth?.pose()?.open||0;}catch{mouth=0;}
 ctx.setTransform(pixelScale,0,0,pixelScale,0,0);
 if(inRoom)return window.BoomieRoomStudio.paint(ctx,ms,mouth,motionReduced,characterState,characterTone);
 if(frameCamera(chatting)===false)return false;
 if(['bed','sleep','wake'].includes(a)){round(260,438,350,50,17,'#c1ad91');round(264,388,340,62,20,'#faf8e8');round(268,388,99,49,20,'#f1d79c');round(365,397,233,53,15,'#b4cdcf');line(273,470,273,510,'#aa967e',15);line(596,470,596,510,'#aa967e',15)}
 let x=480,y=326,rot=0,sx=1,sy=1,armL={x:-145,y:34},armR={x:145,y:34},leg=0,eyes=1;
 if(['walk','school','run'].includes(a)){let speed=a==='run'?10:5;leg=Math.sin(phase*speed);y-=Math.abs(leg)*(a==='run'?23:8);x+=Math.sin(phase*1.1)*65;armL.y=32+leg*35;armR.y=32-leg*35}
 if(a==='jump'){let j=Math.max(0,Math.sin(phase*4));y-=j*100;armL.y=-30-j*80;armR.y=-30-j*80;sy=1-.04*Math.cos(phase*4)}
 if(a==='stretch'){let v=(Math.sin(phase*1.8)+1)/2;armL={x:-110,y:30-v*215};armR={x:110,y:30-v*215};sy=1+v*.07;eyes=.7;rot=Math.sin(phase*1.8)*.04}
 if(a==='yawn'){eyes=.3;armR={x:24,y:31};sy=1+Math.sin(phase*1.7)*.025}
 if(a==='wave'){armR={x:125+wiggle*20,y:-115};rot=slow*.025}
 if(a==='sleep'){rot=-Math.PI/2;x=450;y=352;eyes=.05;armL={x:-65,y:28};armR={x:60,y:40}}
 if(a==='wake'){let v=Math.min(1,t/3);rot=-Math.PI/2*(1-v);y=352-26*v;eyes=.2+.8*v;armR={x:100,y:-100*v}}
 if(a==='bed'){let v=Math.min(1,t/3);rot=-Math.PI/2*(1-v);x=450+100*v;y=352-26*v;armR={x:110,y:24}}
 if(['teeth','wash','hair','water','breakfast','lunch','dinner'].includes(a)){armR={x:a==='hair'?18:35,y:a==='hair'?-156+wiggle*8:-10+wiggle*10}}
 if(a==='hands'){armL={x:-12+wiggle*7,y:40};armR={x:12-wiggle*7,y:38}}
 if(['read','write','play','bag','clean'].includes(a)){armL={x:-62,y:52+slow*9};armR={x:62,y:52-slow*9}}
 if(['clothes','pajamas'].includes(a)){armL={x:-120,y:-65-slow*50};armR={x:120,y:-65-slow*50}}
 if(['shoes','socks'].includes(a)){rot=.11*Math.sin(phase*2);armR={x:70,y:130};y+=12}
 if(a==='breathe'){let b=Math.sin(phase*1.5);sx=1+.05*b;sy=1+.025*b;armL={x:-133,y:40};armR={x:133,y:40};text(b>0?'Breathe in…':'Breathe out…',480,70,24);let rr=55+10*b;ctx.strokeStyle='#bedbdb';ctx.lineWidth=4;ctx.beginPath();ctx.arc(740,370,rr,0,Math.PI*2);ctx.stroke()}
 if(a==='heart'){let pulse=1+.13*Math.pow(Math.max(0,Math.sin(phase*7)),6);ctx.save();ctx.translate(739,363);ctx.scale(pulse,pulse);ctx.fillStyle='#e89596';ctx.beginPath();ctx.moveTo(0,30);ctx.bezierCurveTo(-85,-20,-37,-70,0,-34);ctx.bezierCurveTo(37,-70,85,-20,0,30);ctx.fill();ctx.restore();text('Heart · beat, beat',740,440,20);armR={x:145,y:-25}}
 if(['push','pull'].includes(a)){armL={x:-120,y:10};armR={x:120+slow*20,y:15};rot=slow*.06}
 if(['mix','pour','fill','count','sort','fold','build','measure','balance','look','roll','spin','bend'].includes(a)){armL={x:-65,y:55+slow*12};armR={x:65,y:55-slow*12}}
 if(a==='blow'){eyes=.8;armR={x:105,y:12}}
 if(a==='celebrate'&&!motionReduced){const beat=phase*7;leg=Math.sin(beat);y-=Math.abs(Math.sin(beat))*33;rot=Math.sin(beat)*.12;armL={x:-130-12*Math.sin(beat),y:-87+30*Math.sin(beat)};armR={x:130+12*Math.sin(beat),y:-87-30*Math.sin(beat)};sx=1+.035*Math.sin(beat);sy=1-.035*Math.sin(beat);}
 // Conversational acting responds to listening, thinking, speech and comfort.
 if(chatting&&!introMode&&!fun){y=330+Math.sin(phase*2)*2;sx=sy=1.12;rot=Math.sin(phase*.8)*.018;armL={x:-140,y:38};armR={x:140,y:38};
  if(characterState==='listening'){rot=-.045;armR={x:135,y:-60};eyes=1.05;}
  if(characterState==='thinking'){rot=.035;armR={x:67,y:26};armL={x:-134,y:45};}
  if(characterState==='speaking'){const bounce=characterTone==='gentle'?.35:1;y-=Math.abs(Math.sin(phase*6))*5*bounce;rot=Math.sin(phase*4)*.027*bounce;armL={x:-137,y:12+Math.sin(phase*4)*19*bounce};armR={x:137,y:-5-Math.sin(phase*4+.7)*25*bounce};}
 }
 if(fun){const pose=window.BoomieFun.pose(fun.id,(ms-funStart)/1000,motionReduced);({x,y,rot,sx,sy,armL,armR,leg,eyes}=pose);}
 if(window.Boomie3D?.ready){x=480;y=326;rot=0;sx=sy=1;}
 // Stable soft ground shadow.
 groundShadow(x);
 const rendered3D=window.Boomie3D?.draw(ctx,{ms,action:fun?fun.id:characterState==='thinking'?'thinking':a==='celebrate'?celebrationMove:a,state:characterState,tone:characterTone,mouth,gentle:motionReduced,serial:a==='celebrate'?celebrationUntil:fun?funStart:actionStart});if(!rendered3D)return false;ctx.save();ctx.translate(x,y);ctx.rotate(rot);ctx.scale(sx,sy);
 // Props follow either the original illustrated rig or Meshy's actual hand bones.
 const projectedHands=rendered3D?window.Boomie3D.hands():null;
 let hx=projectedHands?projectedHands.right.x-x:armR.x,hy=projectedHands?projectedHands.right.y-y:armR.y;
 if(a==='teeth'){line(hx-6,hy+12,hx-40,hy-7,'#f0d06c',9);round(hx-48,hy-17,22,12,3,'#f7faf2');for(let i=0;i<4;i++)ellipse(hx-28+i*8,hy+5,4,4,'#f6fbf4')}
 if(a==='hair'){line(hx,hy+12,hx-20,hy-12,'#d9a56c',12);for(let i=0;i<5;i++)line(hx-25+i*5,hy-12,hx-25+i*5,hy-25,'#a17d61',3)}
 if(['wash','hands','bath'].includes(a)){for(let i=0;i<9;i++){const bx=Math.sin(i*7+phase)*90,by=70-((phase*30+i*21)%155);ctx.strokeStyle='#c4edf4';ctx.lineWidth=2;ctx.beginPath();ctx.arc(bx,by,5+i%4*2,0,7);ctx.stroke()}if(a==='bath'){round(-155,70,310,92,40,'#f8f7e9');round(-162,64,324,19,9,'#fefdf6');for(let i=0;i<16;i++)ellipse(-142+i*19,64+Math.sin(i)*7,15,11,'#e3f3ec')}}
 if(a==='water'){round(hx-18,hy-8,38,47,7,'#d9efef');round(hx-14,hy+10,30,25,5,'#8dd0e4')}
 if(['breakfast','lunch','dinner'].includes(a)){ellipse(-7,103,77,22,'#ead4a7');ellipse(-7,98,70,15,'#fff5d5');for(let i=0;i<9;i++)ellipse(-50+i*11,95+Math.sin(i*4)*8,5,4,'#e0ab6b');line(hx-10,hy+12,hx-28,hy+37,'#c0ad85',6);ellipse(hx-28,hy+37,11,7,'#d4c4a4')}
 if(a==='read'){ctx.fillStyle='#f3b56e';ctx.beginPath();ctx.moveTo(-83,24);ctx.lineTo(0,38);ctx.lineTo(83,24);ctx.lineTo(83,112);ctx.lineTo(0,126);ctx.lineTo(-83,112);ctx.closePath();ctx.fill();line(0,41,0,121,'#cb9657',3);for(let side of [-1,1])for(let i=0;i<4;i++)line(side*14,56+i*13,side*66,47+i*13,'#fff2ce',3)}
 if(a==='write'){round(-80,70,160,70,6,'#fff7dd');line(0,97,hx,hy-20,'#eebc55',9);for(let i=0;i<3;i++)line(-50,91+i*12,-20+wiggle*5,91+i*12,'#8bb2ac',2)}
 if(['bag','school'].includes(a)){round(-92,35,65,95,18,'#edba73');round(-83,80,47,34,8,'#d89e5d');line(-77,34,-68,20,'#b98a5e',9)}
 if(['socks','shoes'].includes(a)){for(let s of [-1,1]){if(a==='socks')round(s*53-24,122,48,41,13,'#f3d48b');else{round(s*53-32,137,64,28,13,'#f2b179');for(let i=0;i<3;i++)line(s*53-13+i*10,139,s*53-10+i*10,149,'#fff0d1',3)}}}
 if(a==='play'){ellipse(0,104+slow*9,42,42,'#edc46c');line(-30,77+slow*9,30,131+slow*9,'#fff2ce',4);line(30,77+slow*9,-30,131+slow*9,'#fff2ce',4)}
 if(a==='clean'){round(-80,86,160,60,10,'#d8ba91');round(20+slow*35,52-slow*15,30,30,5,'#e7a979');round(-45,65,26,26,5,'#b4cdac')}
 ctx.restore();
 if(!chatting&&!introMode&&selected.inquiry&&!window.BoomieSteamProps?.supports(selected))drawDiscoveryBench(selected,phase,slow);
 if(!chatting&&!introMode&&performing)window.BoomieSteamProps?.draw(ctx,{action:selected,word:selected.word,phase,hands:window.Boomie3D?.hands(),gentle:motionReduced});
 // A small workbench brings the same word into visible STEAM contexts.
 if(!chatting&&selected.word&&performing&&!introMode&&!selected.inquiry&&!window.BoomieSteamProps?.supports(selected)){
 const cx=746,cy=407,w=selected.word,ix=+selected.id.split('_')[1];
 round(635,478,240,13,6,'#c8b18f');line(655,490,655,522,'#c8b18f',10);line(855,490,855,522,'#c8b18f',10);
 if(['float','sink','pour','fill','mix'].includes(w)){round(653,368,198,109,13,'#d7ebdf');round(658,404,188,68,8,'#a3d5dd');line(653,368,653,476,'#92bab9',4);line(851,368,851,476,'#92bab9',4);
 if(w==='float'){let yy=413+slow*4;if(ix===1){ellipse(cx,yy,30,9,'#8bb77c');line(cx-23,yy,cx+25,yy,'#608f67',2)}else if(ix===2){ellipse(cx,yy,31,19,'#f5d56c');ellipse(cx+17,yy-20,17,17,'#f5d56c');round(cx+29,yy-23,17,9,3,'#e9a15d')}else{ctx.fillStyle='#deae77';ctx.beginPath();ctx.moveTo(cx-45,yy);ctx.lineTo(cx+45,yy);ctx.lineTo(cx+24,yy+23);ctx.lineTo(cx-24,yy+23);ctx.fill();line(cx,yy,cx,yy-50,'#af976f',4);ctx.fillStyle='#faf3d9';ctx.beginPath();ctx.moveTo(cx+4,yy-50);ctx.lineTo(cx+4,yy-4);ctx.lineTo(cx+40,yy-4);ctx.fill()}}
 if(w==='sink'){const drop=(phase%3)/3;ellipse(cx,383+drop*73,ix===2?14:25,ix===2?6:17,ix===2?'#c7a16b':'#9ca5a1')}
 if(['pour','fill'].includes(w)){ctx.save();ctx.translate(790,330);ctx.rotate(-.5);round(-23,-30,46,48,5,'#e4af79');ctx.restore();line(766,338,735,418,'#8ac9dd',7)}
 if(w==='mix'){let gx=cx+Math.sin(phase*3)*47;line(gx,365,gx-12,446,'#bf9d75',8);for(let i=0;i<5;i++)ellipse(cx+Math.sin(i+phase)*55,438+i*3,13,3,i%2?'#86c0a8':'#91c7d6')}
 }
 else if(w==='push'||w==='pull'){let pos=cx+slow*45;if(ix===1&&w==='push'){round(710,302,83,172,6,'#c0d4bf');ellipse(777,397,5,5,'#e5b36c')}else if(ix===1&&w==='pull'){ctx.save();ctx.translate(cx,385);ctx.rotate(Math.PI);ctx.strokeStyle='#dd9b88';ctx.lineWidth=22;ctx.beginPath();ctx.arc(0,0,36,0,Math.PI);ctx.stroke();ctx.restore();round(cx+15+slow*14,443,17,28,6,'#9ba9af')}else if(ix===2&&w==='pull'){round(676,285,150,182,5,'#ead3ac');line(751,291,751,463,'#fff5dc',4);round(676,285,55+slow*16,182,4,'#bbd1c2')}else{round(pos-45,418,90,34,10,'#e3a66c');ellipse(pos-25,456,13,13,'#60878a');ellipse(pos+25,456,13,13,'#60878a');if(ix===2){ellipse(pos-3,389,28,24,'#adc8dc');line(pos-3,413,pos+36,421,'#a7bbbf',4)}if(w==='pull')line(pos-44,425,pos-110,387,'#bdad8a',3);else{line(pos-95,433,pos-55,433,'#74a6a8',7);line(pos-64,425,pos-55,433,'#74a6a8',5);line(pos-64,441,pos-55,433,'#74a6a8',5)}}}
 else if(w==='roll'){if(ix===1){ellipse(cx,440,75,20,'#e7ca9d');let xx=cx+slow*50;round(xx-11,392,22,65,10,'#bca27e')}else{line(651,388,844,475,'#c1ad8a',10);let q=(phase*.45)%1;let xx=655+q*175,yy=365+q*80;ellipse(xx,yy,25,25,ix===2?'#c3a477':'#eec36b');ctx.save();ctx.translate(xx,yy);ctx.rotate(phase*4);line(-20,0,20,0,'#fff0c5',4);line(0,-20,0,20,'#fff0c5',4);ctx.restore()}}
 else if(w==='blow'&&ix===1){round(cx-80,383,160,90,5,'#faf1dd');for(let i=0;i<6;i++){ctx.strokeStyle=['#a7c9d6','#e6b389','#acc79f'][i%3];ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(cx-30,428);ctx.quadraticCurveTo(cx+slow*40,403+i*6,cx+30+Math.sin(i*3)*37,390+i*12);ctx.stroke()}}
 else if(w==='blow'&&ix===2){line(cx-50,474,cx-50,405,'#c5ad84',5);ctx.strokeStyle='#c5ad84';ctx.lineWidth=5;ctx.beginPath();ctx.arc(cx-50,390,17,0,7);ctx.stroke();for(let i=0;i<5;i++){ctx.strokeStyle='#a7cdd8';ctx.lineWidth=3;ctx.beginPath();ctx.arc(cx-10+i*22,390-Math.sin(phase+i)*12-i*13,12+i*3,0,7);ctx.stroke()}}
 else if(w==='spin'&&ix===1){ctx.save();ctx.translate(cx+slow*10,424);ctx.rotate(Math.sin(phase*9)*.08);ctx.fillStyle='#e7b77c';ctx.beginPath();ctx.moveTo(-45,0);ctx.lineTo(45,0);ctx.lineTo(0,48);ctx.closePath();ctx.fill();line(0,-27,0,0,'#acc8b9',9);ctx.restore()}
 else if(['spin','blow'].includes(w)){line(cx,386,cx,474,'#b69f7b',6);ctx.save();ctx.translate(cx,380);ctx.rotate(phase*3);for(let i=0;i<4;i++){ctx.rotate(Math.PI/2);ctx.fillStyle=['#e7a283','#b1ceb0','#a5cddd','#e7c776'][i];ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(47,-10);ctx.lineTo(38,38);ctx.closePath();ctx.fill()}ellipse(0,0,7,7,'#fff1ce');ctx.restore();if(w==='blow'){for(let i=0;i<3;i++)line(605+(phase*40)%50,340+i*18,640+(phase*40)%50,340+i*18,'#afccce',3)}}
 else if(w==='stretch'){if(ix===0)text('Stretch your arms!',cx,412,19);else{const len=50+(slow+1)*25;ctx.strokeStyle=ix===1?'#d8ba91':'#dca26f';ctx.lineWidth=ix===1?25:8;ctx.beginPath();ctx.ellipse(cx,415,len,14,0,0,7);ctx.stroke();ellipse(cx-len,415,12,15,'#63bdcf');ellipse(cx+len,415,12,15,'#63bdcf')}}
 else if(w==='bend'){ctx.strokeStyle=ix===2?'#8cad7b':'#d7bd96';ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(cx-65,461);ctx.quadraticCurveTo(cx+slow*60,332,cx+65,461);ctx.stroke()}
 else if(w==='grow'){round(cx-35,437,70,39,8,'#d3ae85');const gh=35+((phase*.12)%1)*105;line(cx,437,cx,437-gh,'#7ea277',6);ellipse(cx-19,443-gh,24,11,'#a9c891');ellipse(cx+19,424-gh,24,11,'#8bb984')}
 else if(w==='balance'){if(ix===2){line(cx,383,cx,469,'#b6a481',9);let tilt=slow*.08;ctx.save();ctx.translate(cx,390);ctx.rotate(tilt);line(-85,0,85,0,'#8caeaa',6);for(let s of [-1,1]){line(s*70,0,s*70,45,'#b9b8a0',2);ellipse(s*70,47,33,7,'#a7c6bb');round(s*70-13,23,26,23,4,'#dfb985')}ctx.restore()}else{round(cx-55,450,110,24,4,'#b4cebc');round(cx-36+slow*8,411,73,36,4,'#ebc48c');round(cx-17+slow*13,377,35,32,4,'#a9cbd7')}}
 else if(w==='fold'){ctx.save();ctx.translate(cx,425);ctx.scale(.8+.2*Math.abs(slow),1);ctx.fillStyle='#b5ced3';ctx.beginPath();ctx.moveTo(-65,-40);ctx.lineTo(65,-40);ctx.lineTo(65,42);ctx.lineTo(-65,42);ctx.fill();ctx.fillStyle='#dfe9de';ctx.beginPath();ctx.moveTo(-65,-40);ctx.lineTo(65,42);ctx.lineTo(-65,42);ctx.fill();ctx.restore()}
 else if(w==='look'){ellipse(cx,407,49,49,'#d9e7cf');for(let i=0;i<7;i++)line(cx-28,387+i*7,cx+28,387+i*7,'#91ae87',2);ctx.strokeStyle='#b6a178';ctx.lineWidth=8;ctx.beginPath();ctx.arc(cx+15+slow*18,399,36,0,7);ctx.stroke();line(cx+42+slow*18,428,cx+65+slow*18,454,'#b6a178',12)}
 else if(w==='build'&&ix===1){round(cx-77,427,29,51,4,'#c5b995');round(cx+48,427,29,51,4,'#c5b995');ctx.strokeStyle='#a7c5c4';ctx.lineWidth=12;ctx.beginPath();ctx.moveTo(cx-84,420);ctx.quadraticCurveTo(cx,365,cx+84,420);ctx.stroke();round(cx-12,374,24,24,4,'#e7b57e')}
 else if(w==='build'&&ix===2){round(cx-64,404,128,70,7,'#cbbd96');ctx.fillStyle='#abc5ae';ctx.beginPath();ctx.moveTo(cx-80,406);ctx.lineTo(cx,345);ctx.lineTo(cx+80,406);ctx.closePath();ctx.fill();round(cx-23,426,46,48,20,'#f5efd9');text('🐻',cx,466,27)}
 else if(w==='measure'&&ix===1){round(cx-38,357,76,119,10,'#dbeae1');round(cx-33,412,66,58,7,'#a2d0dd');for(let i=0;i<5;i++)line(cx+14,375+i*18,cx+31,375+i*18,'#82a49e',3)}
 else if(w==='measure'&&ix===2){ellipse(cx+19,464,66,10,'#b8c4b0');line(cx-30,387,cx-30,463,'#baa47d',8);line(cx-36,480,cx+90,480,'#dfbe87',9);for(let i=0;i<8;i++)line(cx-30+i*16,477,cx-30+i*16,485,'#f6efdb',2)}
 else if(w==='count'&&ix===1){text('👏',cx,419,62);text('1     2     3',cx,467,24)}
 else if(w==='count'&&ix===2){for(let i=0;i<5;i++){ellipse(cx-55+i*27,435+(i%2)*17,8,12,'#bc9b70');text(String(i+1),cx-55+i*27,410,15)}}
 else if(w==='sort'&&ix===0){for(let i=0;i<6;i++){let xx=cx-60+(i%3)*55,yy=401+Math.floor(i/3)*46;if(i<3)ellipse(xx,yy,16,16,'#a9c8b6');else round(xx-16,yy-16,32,32,3,'#e5b482')}}
 else if(w==='sort'&&ix===2){for(let i=0;i<3;i++){ellipse(cx-65+i*29,425,15,13,'#9daaa0');ellipse(cx+35+i*20,425,14,14,'#ece1c4')}text('hard         soft',cx,465,17)}
 else if(w==='look'&&ix===2){for(let i=0;i<4;i++)ellipse(cx-45+i*29,403+Math.sin(i*4)*16,32,19,'#faf7eb')}
 else{const colors=['#e5b680','#aecab7','#a3c8d6'];let number=w==='count'?3:6;for(let i=0;i<number;i++){let bx=cx-75+(i%3)*54,by=450-Math.floor(i/3)*43;if(w==='build'){bx=cx-(i%2)*36;by=449-i*25}if(w==='sort'){bx=cx-70+(i%3)*65;by=450-Math.floor(i/3)*35}round(bx,by,32,28,5,colors[i%3]);if(w==='count')text(String(i+1),bx+16,by-10,19)}if(w==='measure'){line(cx-100,328,cx-100,476,'#d2aa72',14);for(let i=0;i<8;i++)line(cx-101,335+i*18,cx-90,335+i*18,'#fff2cd',3)}}
 text(selected.context,cx,285,22);
 }
 if(a==='celebrate'){for(let i=0;i<12;i++){const angle=i/12*Math.PI*2+phase*.3,rr=160+(motionReduced?0:Math.sin(phase*3+i)*24);drawStar(ctx,480+Math.cos(angle)*rr,320+Math.sin(angle)*rr*.8,6+i%3*3,i%2?'#f7ce75':'#fff1aa');}}
 if(a==='sleep')text('z  z  Z',x+140,198+Math.sin(phase)*9,32,'#8e9fb1');
 return true;}
choose(selected);introMode=true;$('modelSentence').textContent='“Hello, David!”';$('word').textContent='Meet David!';$('gloss').textContent='大卫';$('sceneLabel').textContent='👋 Hello, Emily!';$('contexts').replaceChildren();$('listen').textContent='Talk to David';$('heard').textContent='Wait for “Listening…” and say hello to David.';canvas.setAttribute('aria-label','David, the TigerTalk tiger with a red neckerchief, waves hello.');requestDraw();

window.BoomieUI={
 outputContext:audioOutput, unlockOutput, authorizeMic:listening.authorize, releaseMic:listening.release,
 current:()=>selected,noteAnswer,beginTurn(){introMode=false;},
 fun:performFun,wave(){performFun('wave');funUntil=performance.now()+2100;clearTimeout(funTimer);funTimer=setTimeout(stopFun,2100);},stopFun,finishListening,
 speakLines:(ids,options)=>speak(ids,options),praise:praiseStudent,streamMouth:value=>{streamMouth=value},
 get funAction(){return funAction?.id||null},
 select:(a,say=false)=>choose(a,say),
 playModel:(lev=level)=>speak([D.cores[selected.id][lev]]),
 meet(){introMode=true;actionStart=performance.now();setCharacter('speaking');return speak(['fast-hello'],{throwOnError:true}).finally(()=>{if(!playing&&characterState==='speaking')setCharacter('idle');});},
 prepareListening,get listening(){return listening.active;},get speechActivityAt(){return listening.activityAt||0;},
 startListening,character:setCharacter,handsFree:on=>{if(!on)window.BoomieTurns.suspend();},replyFinished,stopListening:stopMic,
 context:()=>({level}),
 stop(){endCelebration();stopSpeech();},
 animate(text){const s=normal(text);const a=D.actions.find(a=>a.aliases.some(p=>phrase(s,p)));if(a){selected=a;introMode=false;group=a.group;actionStart=performance.now();performing=true;$('word').textContent=labels[a.id];$('gloss').textContent='';}},
 prepared(value){const enabled=window.BoomieChat.enabled;window.BoomieChat.enabled=false;submit(value);window.BoomieChat.enabled=enabled;},

};

function drawDiscoveryBench(a,phase,slow){
 const bx=752,by=424,w=a.word;ctx.save();
 function poly(points,color){ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill()}
 poly([[633,467],[836,467],[877,487],[654,487]],'#edc897');poly([[654,487],[877,487],[877,501],[654,501]],'#bd8b5f');poly([[836,467],[877,487],[877,501],[836,481]],'#a47653');line(665,501,665,543,'#b18259',10);line(862,501,862,543,'#956c49',10);
 const shadow=ctx.createRadialGradient(bx,466,2,bx,466,88);shadow.addColorStop(0,'#35556135');shadow.addColorStop(1,'#35556100');ellipse(bx,466,92,15,shadow);
 const bowl=()=>{const g=ctx.createLinearGradient(bx-72,0,bx+68,0);g.addColorStop(0,'#55989d');g.addColorStop(.35,'#c5eae4');g.addColorStop(.6,'#92cec9');g.addColorStop(1,'#3d7d86');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(bx-72,406);ctx.bezierCurveTo(bx-68,482,bx+68,482,bx+72,406);ctx.closePath();ctx.fill();ellipse(bx,406,73,20,'#eff5e5');ellipse(bx,408,64,14,'#e5c789');ellipse(bx-20,433,7,16,'#f6fff542')};
 if(a.group==='cooking'){if(['ingredient','recipe'].includes(w)){round(bx-59,349,118,111,10,'#fff8e8');for(let i=0;i<4;i++){ellipse(bx-35,374+i*19,4,4,'#6fa69b');line(bx-19,374+i*19,bx+37,374+i*19,'#b6c9b5',3)}text(w==='recipe'?'RECIPE':'INGREDIENTS',bx,334,16,'#537c77')}
 else if(['melt','freeze','dissolve','full','empty','equal','half'].includes(w)){for(let k=0;k<2;k++){const xx=bx-42+k*85;round(xx-28,372,56,91,9,'#cde3e3');if(w!=='empty'){const height=w==='full'?73:38+k*15;round(xx-22,457-height,44,height,5,'#8dcfdd')}if(w==='melt'||w==='freeze')round(xx-13,410+(w==='melt'?slow*4:0),26,25,5,'#d7f6fa');if(w==='dissolve')for(let j=0;j<7;j++)ellipse(xx+Math.sin(j+phase)*17,442-j*5,1.8,1.8,'#fff9db')}if(w==='half'){ellipse(bx,388,39,26,'#e7b06b');line(bx,363,bx,414,'#fff0ca',4)}}
 else{bowl();const angle=phase*(w==='whisk'?5:2);if(['stir','whisk','mash','knead','scoop','sprinkle','spread','squeeze','rinse','slice','peel'].includes(w)){const xx=bx+Math.sin(angle)*30;line(xx+12,350,xx-9,423,'#b48d61',9);ellipse(xx-9,423,13,7,'#ddbd86')}if(w==='sprinkle')for(let i=0;i<8;i++)ellipse(bx+Math.sin(i*2)*32,354+((phase*35+i*9)%48),2,2,'#ac8154');if(w==='lumpy')for(let i=0;i<5;i++)ellipse(bx-40+i*20,408+Math.sin(i)*6,7,5,'#c9a36f')}
 }
 else if(a.group==='garden'){round(bx-47,411,94,60,10,'#ba7d56');ellipse(bx,411,49,13,'#73503e');line(bx,413,bx,342,'#69974e',7);for(const side of [-1,1]){ctx.save();ctx.translate(bx+side*19,369);ctx.rotate(side*-.4);ellipse(0,0,26,12,'#87b55d');ctx.restore()}if(w==='root'){line(bx,419,bx,455,'#f4dca0',3);for(let k=-1;k<2;k++)line(bx,436,bx+k*21,458,'#f4dca0',2)}if(w==='seed'){ellipse(bx+58,447,10,7,'#d7b57d')} }
 else if(a.group==='artmusic'){if(['rhythm','beat','loud','quiet'].includes(w)){round(bx-50,393,100,66,15,'#dc9c64');ellipse(bx,394,50,16,'#fff2d1');line(bx-60,352+slow*12,bx-15,391,'#a67d58',7);line(bx+52,350-slow*12,bx+16,391,'#a67d58',7)}else{poly([[bx-80,361],[bx+53,361],[bx+79,461],[bx-57,461]],'#fff6e0');for(let i=0;i<5;i++)ellipse(bx-38+i*20,396+Math.sin(i*3)*18,12,12,['#e6a07b','#77bfc0','#e8c65d'][i%3]);line(bx+65,345,bx+26,423,'#c2995e',9)}}
 else if(a.group==='waterlab'){if(['magnet','attract'].includes(w)){ctx.strokeStyle='#d98474';ctx.lineWidth=24;ctx.beginPath();ctx.arc(bx,401,35,0,Math.PI);ctx.stroke();round(bx-47,376,24,27,4,'#b0cdd3');round(bx+23,376,24,27,4,'#b0cdd3');ellipse(bx,459+slow*5,26,7,'#9daeb4')}else if(['shadow','light'].includes(w)){poly([[bx-92,359],[bx+27,404],[bx+27,456]],'#ffe59b7a');round(bx-104,351,53,25,7,'#829ea1');round(bx+18,390,29,71,4,'#6c9b8c')}else{round(bx-66,369,132,94,10,'#c4e1e1');round(bx-60,405,120,52,7,'#8ac9d9');for(let i=0;i<5;i++){ctx.strokeStyle='#ecfcff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(bx-40+i*20,438-((phase*15+i*9)%45),5,0,7);ctx.stroke()}}}
 else if(a.group==='engineering'){for(let i=0;i<3;i++){const xx=bx-62+i*45;round(xx,421-(i===1?35:0),37,43,5,['#79b9bd','#e0ae72','#a5bf86'][i]);poly([[xx,421-(i===1?35:0)],[xx+10,413-(i===1?35:0)],[xx+47,413-(i===1?35:0)],[xx+37,421-(i===1?35:0)]],'#c8dfbf')}if(['ramp','wheel','axle'].includes(w)){line(bx-77,384,bx+79,455,'#ba9b72',12);const q=(phase*.28)%1;ellipse(bx-68+q*135,366+q*62,18,18,'#699fab');ellipse(bx-68+q*135,366+q*62,6,6,'#e8d7a7')}if(w==='bridge')line(bx-65,402,bx+72,402,'#d2ba88',14)}
 else{for(let i=0;i<6;i++)round(bx-66+(i%3)*45,440-Math.floor(i/3)*35,32,30,5,['#e2b276','#92b9ac','#85b9d0'][i%3]);if(['sequence','code','predict','observe','improve'].includes(w))text('→  →  ↗',bx,360,27,'#5c8d8d');if(['length','compare','estimate'].includes(w)){line(bx-80,360,bx+80,360,'#deb46b',13);for(let i=0;i<9;i++)line(bx-74+i*18,355,bx-74+i*18,366,'#fff4d5',2)}}
 text(a.context,bx,304,17,'#356b6c');ctx.restore();
}

window.addEventListener('boomie-sentence-answer',e=>noteAnswer(e.detail.sentence));

function drawStar(c,x,y,r,color){c.save();c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.47:r;c[i?"lineTo":"moveTo"](x+Math.cos(a)*rr,y+Math.sin(a)*rr);}c.closePath();c.fillStyle=color;c.fill();c.restore();}

