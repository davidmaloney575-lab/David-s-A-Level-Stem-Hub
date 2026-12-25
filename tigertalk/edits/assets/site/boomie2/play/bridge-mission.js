(() => {
'use strict';
/* The riverbanks and pieces share one coordinate system so the child can see which piece reaches. */
function drawBridge(canvas, mascot, scene) {
  const width = 640, height = 342;
  const box = canvas.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const scale = Math.min(2, window.devicePixelRatio || 1);
  const pixelWidth = Math.round(box.width * scale), pixelHeight = Math.round(box.height * scale);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth; canvas.height = pixelHeight;
  }
  const c = canvas.getContext('2d');
  const fit = Math.min(canvas.height / height, canvas.width / 504);
  c.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  c.fillStyle = '#91c9ae'; c.fillRect(0,0,width,height);
  c.setTransform(fit,0,0,fit,(canvas.width-width*fit)/2,(canvas.height-height*fit)/2);
  c.lineCap = 'round'; c.lineJoin = 'round';
  function shape(outline, fill, stroke, lineWidth = 3) {
    const path = new Path2D(outline);
    if (fill) { c.fillStyle = fill; c.fill(path); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lineWidth; c.stroke(path); }
  }
  function oval(x,y,rx,ry,color) {
    c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); c.fillStyle=color; c.fill();
  }
  const sky = c.createLinearGradient(0,0,0,235);
  sky.addColorStop(0,'#92ddec'); sky.addColorStop(1,'#fff2c8');
  c.fillStyle=sky; c.fillRect(0,0,width,height);
  oval(489,61,32,32,'#fff0a0');
  for(const [x,y,size] of [[87,45,.85],[313,58,.67],[569,91,.6]]) {
    c.save(); c.translate(x,y);c.scale(size,size);
    shape('M-47 9 Q-54 -2 -42 -6 Q-35 -18 -20 -13 Q-5 -40 15 -17 Q34 -22 39 -7 Q60 -7 54 8 Q35 15 -47 9Z','#fff9e6'); c.restore();
  }
  shape('M0 166 Q85 65 166 138 Q242 52 321 140 Q427 57 515 135 Q599 93 640 128 L640 242 L0 242Z','#a3ccba');
  shape('M0 176 Q90 130 170 159 Q245 107 324 168 Q434 115 494 150 Q582 119 640 145 L640 242 L0 242Z','#75b7a1');
  shape('M0 191 Q120 165 258 185 Q325 193 381 179 Q494 166 640 183 L640 342 L0 342Z','#66cbd0');
  shape('M0 183 Q135 150 248 186 C283 198 231 209 209 235 Q162 279 189 342 L0 342Z','#d6a469','#906c48',3);
  shape('M0 174 Q138 140 248 177 Q277 186 250 198 Q202 215 189 237 Q153 269 173 290 Q100 268 0 293Z','#acd678','#658c55',3);
  shape('M640 177 Q500 146 398 178 Q357 189 385 211 Q420 236 438 260 Q471 298 429 342 L640 342Z','#d6a469','#906c48',3);
  shape('M640 168 Q504 139 398 169 Q353 181 377 198 Q419 228 442 252 Q466 275 456 289 Q558 263 640 280Z','#acd678','#658c55',3);
  function tree(x,y,s) {
    c.save(); c.translate(x,y); c.scale(s,s);
    shape('M-6 0 L-7 -52 L6 -55 L7 0Z','#b78450','#796244');
    shape('M-7 -91 Q8 -112 24 -90 Q39 -89 39 -77 Q53 -59 35 -48 Q25 -34 9 -42 Q-8 -28 -21 -43 Q-44 -42 -43 -58 Q-53 -77 -32 -83 Q-27 -102 -7 -91Z','#5caa79','#52856a');
    oval(-15,-78,10,4,'#8cc590');c.restore();
  }
  tree(22,185,.96);tree(64,166,.64);tree(607,174,.88);
  for(const [x,y] of [[86,201],[42,265],[550,214],[483,190],[603,260],[130,187]]) {
    shape('M'+(x-6)+' '+y+' q1 -7 5 -10 m1 10 q3 -9 7 -8',null,'#79a352',2);
  }
  for(const [x,y] of [[252,250],[337,219],[292,289],[367,309],[223,328],[330,190]]) {
    shape('M'+x+' '+y+' q10 5 23 0 m6 0 q5 2 9 0',null,'#c4eeeb',3);
  }
  shape('M526 183 L526 121',null,'#715941',4);
  shape('M527 122 Q543 117 557 125 L548 135 Q538 130 527 135Z','#ef8c60','#965c49',2);
  const progress = scene.progress;
  const isRope = scene.rope;
  if (isRope) {
    // Yesterday's plank is still in place. Today the rope can pull the toy cart along it.
    shape('M194 216 H425 L428 230 H192Z','#e6b475','#795b42',3);
    for(const x of [207,249,295,337,382])shape('M'+x+' 220 l18 3',null,'#c99560',2);
  }
  if (scene.piece) {
    const span=scene.piece==='long'?231:116;
    const start=isRope?168:194, end=isRope?(scene.piece==='long'?scene.cart-12:273):start+span;
    c.save();c.translate(-83*(1-progress),-24*Math.sin(Math.PI*progress));
    if(isRope){
      shape('M'+start+' 189 Q'+((start+end)/2)+' '+(205+scene.slack)+' '+end+' 203',null,'#754d39',10);
      shape('M'+start+' 188 Q'+((start+end)/2)+' '+(203+scene.slack)+' '+end+' 202',null,'#ebaf68',5);
    }else{
      shape('M'+start+' 216 L'+end+' 216 L'+(end+3)+' 230 L'+(start-2)+' 230Z','#e7b879','#7c5b40',3);
      shape('M'+(start+10)+' 221 Q'+((start+end)/2)+' 218 '+(end-11)+' 222',null,'#c59159',2);
      oval(start+10,226,2,1.5,'#805f49');oval(end-8,226,2,1.5,'#805f49');
    }
    c.restore();
  }
  if(isRope){
    c.save();c.translate(scene.cart,203);
    shape('M-15 -13 H19 L15 6 H-14Z','#ed8260','#8c5544',3);
    shape('M-9 -13 L-5 -27 L7 -27 L12 -13Z','#e9bc6e','#957742',2);
    oval(-9,10,5,5,'#586167');oval(11,10,5,5,'#586167');c.restore();
  }
  const heroX=scene.x;
  oval(heroX,221,30,5,'rgba(72,89,60,.18)');
  const pose=mascot?.[scene.motion || 'idle'];
  const fallback=mascot?.idle;
  const image=pose?.image?.complete && pose.image.naturalWidth?pose:
    fallback?.image?.complete && fallback.image.naturalWidth?fallback:null;
  if(image){
    const {image:sheet,frames,crop}=image;
    const frame=image===pose?Math.min(frames-1,Math.max(0,scene.frame||0)):0;
    const sw=sheet.naturalWidth/6,sh=sheet.naturalHeight*6/frames;
    // The same camera crops as the classroom keep David's feet on the
    // bridge and his size unchanged between idle, walking and waving.
    const scale=103/414;
    c.drawImage(sheet,(frame%6)*sw,Math.floor(frame/6)*sh,sw,sh,
      heroX+(crop[0]-480)*scale,219+(crop[1]-520)*scale-scene.bob,
      crop[2]*scale,crop[3]*scale);
    canvas.dataset.character='David';
    canvas.dataset.motionSheet=image.name;
    canvas.dataset.motionFrame=String(frame);
  }
}

function bridgeWord(value, words) {
  const text = String(value || '').toLowerCase().replace(/[^a-z' ]/g,' ').replace(/\s+/g,' ').trim();
  if (!text || /\[unk\]/i.test(value) || /\b(?:no|not|don't|dont|isn't|isnt|never)\b/.test(text)) return null;
  const variants = { long:['long','longer','longest','lon','lawng'],short:['short','shorter','shortest','shor'],cross:['cross','crossing','across','go','walk'],wait:['wait','stay','stop'],push:['push','pushing'],pull:['pull','pulling'],wave:['wave','waving'],dance:['dance','dancing'] };
  const tokens=text.split(' ');
  const matches=words.filter(word=>variants[word].some(form=>tokens.includes(form)));
  return matches.length===1 ? matches[0] : null;
}
function bridgeDayStamp(date=new Date()) {
  return date.getFullYear()*10000+(date.getMonth()+1)*100+date.getDate();
}

const turns = window.BoomieTurns;
const progressKey = () => {
  const profile=window.BoomieBooks.reviewProfile();
  return 'boomie.bridge-mission.v1' + (profile==='guest-device'?'':'.'+profile);
};
const byId = id => document.getElementById(id);
const frameBase=new URL('../frames/',document.currentScript.src);
const atlas={};
function loadMascot(){
  for(const [name,frames] of [['idle',48],['wave',36],['walk',24],['dance',60]]){
    if(atlas[name])continue;
    const image=new Image();image.decoding='async';
    atlas[name]={name,image,frames,crop:['idle','wave'].includes(name)?[288,93,384,438]:[195,81,570,491]};
    image.addEventListener('load',paint);
    image.src=new URL(name+'.webp?v=3634',frameBase).href;
  }
}
const phrases = {
  long:['long','longer','the long one','use the long one','the long plank','the long rope'],
  short:['short','shorter','the short one','use the short one','the short plank','the short rope'],
  cross:['cross','cross the bridge','go across','walk across'], wait:['wait','stay here','wait here'],
  pull:['pull','pull the cart','pull it'], push:['push','push the cart','push it'],
  wave:['wave','give a wave','wave hello'], dance:['dance','do a dance']
};
let dialog, canvas, statusObserver, phase, review, stage, returnTo, award, anim, tick, serial=0;
function readProgress(){try {return JSON.parse(localStorage.getItem(progressKey())) || {};} catch {return {};}}
function save(data){try {localStorage.setItem(progressKey(),JSON.stringify(data));} catch {}}
function due(){const p=readProgress();return !!p.built && p.built<bridgeDayStamp() && !p.reviewed;}
function menuLabel(){return due()?'Bridge mission · The long rope':'Fix David’s Bridge';}
function simpleMotion(){return byId('motionToggle')?.getAttribute('aria-pressed')==='true' || matchMedia('(prefers-reduced-motion: reduce)').matches;}
function paint(){if(dialog?.open)drawBridge(canvas,atlas,stage);}
function stopAnimation(){cancelAnimationFrame(tick);anim=null;}
function animate(duration,frame,done) {
  stopAnimation();
  const start=performance.now(), id=++serial;
  if(simpleMotion())duration=0;
  function step(now){
    if(id!==serial || !dialog.open)return;
    const t=duration?Math.min(1,(now-start)/duration):1;
    frame(t);paint();
    if(t<1)tick=requestAnimationFrame(step);
    else {anim=null;done?.();}
  }
  anim=()=>{cancelAnimationFrame(tick);frame(1);paint();anim=null;done?.();};
  step(start);
}
function button(label,onClick,word) {
  const b=document.createElement('button');b.type='button';b.onclick=onClick;
  if(word==='long'||word==='short'){
    const icon=document.createElement('span');icon.className='bridge-choice-icon '+(review?'rope ':'plank ')+word;icon.setAttribute('aria-hidden','true');b.append(icon);
  }
  b.append(document.createTextNode(label));return b;
}
const $m = name => dialog.querySelector('[data-m="'+name+'"]');
function inspectStatus(){
  if(!dialog?.open)return;
  const toggle=byId('voiceToggle'),mic=$m('mic');
  mic.hidden=!toggle || toggle.hidden || phase==='moving';
  if(!mic.hidden){
    mic.textContent=toggle.textContent;
    mic.setAttribute('aria-label',toggle.getAttribute('aria-label')||toggle.textContent);
    mic.setAttribute('aria-pressed',toggle.getAttribute('aria-pressed'));
  }
  $m('status').textContent=byId('voiceState')?.textContent || 'Say or tap a choice.';
}
function init(){
  if(dialog)return;
  dialog=document.createElement('dialog');dialog.id='bridgeMission';dialog.setAttribute('aria-labelledby','bridgeMissionTitle');
  dialog.innerHTML='<div class="bridge-top"><h2 id="bridgeMissionTitle"></h2><button type="button" data-m="exit" aria-label="Leave mission">×</button></div><div class="bridge-body"><canvas role="img" data-m="scene"></canvas><div class="bridge-copy"><p class="bridge-prompt" data-m="prompt" aria-live="polite"></p><p class="bridge-hint" data-m="hint"></p></div><div class="bridge-choices" data-m="choices"></div></div><div class="bridge-foot"><p class="bridge-status" data-m="status" role="status"></p><button type="button" data-m="hear">Hear again</button><button type="button" data-m="mic"></button></div>';
  document.body.append(dialog); canvas=$m('scene');
  $m('exit').onclick=leave;
  dialog.addEventListener('cancel',e=>{e.preventDefault();leave();});
  $m('hear').onclick=()=>{if(phase!=='moving')ask(lastPrompt);};
  $m('mic').onclick=()=>turns.toggle();
  statusObserver=new MutationObserver(inspectStatus);
  if(byId('voiceState'))statusObserver.observe(byId('voiceState'),{subtree:true,characterData:true,childList:true});
  if(byId('voiceToggle'))statusObserver.observe(byId('voiceToggle'),{attributes:true,attributeFilter:['aria-pressed']});
  new ResizeObserver(paint).observe(canvas);

  document.addEventListener('visibilitychange',()=>{if(document.hidden && dialog.open && anim)anim();});
}
function leave(){
  if(!dialog?.open)return;
  ++serial;stopAnimation();turns.clear();dialog.close();
  const go=returnTo;returnTo=null;award=null;go?.();
}
let lastPrompt='', misses=0;
function words(){
  if(phase==='piece')return ['short','long'];
  if(phase==='action')return review?['pull','push']:['cross','wait'];
  if(phase==='celebrate')return ['wave','dance'];
  return [];
}
function ask(message){
  if(!dialog.open || phase==='moving')return;
  lastPrompt=message;
  if(phase==='done'){
    turns.prompt(message,answer=>{if(/\b(again|replay)\b/i.test(answer))restart(false);else if(/\b(done|back|finish)\b/i.test(answer))leave();},{literal:t=>/again/i.test(t),vocabulary:window.BoomieLessons.choiceVocabulary(['again','done','back'])});
    return;
  }
  const options=words();
  const groups=options.map(w=>phrases[w]);
  turns.prompt(message,answer=>{
    if(!dialog.open)return;
    if(/\b(help|hint)\b|don.t know/i.test(answer)){coach();return;}
    const word=bridgeWord(answer,options);
    if(word){select(word);return;}
    if(/\b(no|not|never|don't)\b|\[unk\]/i.test(answer) || options.filter(w=>phrases[w].includes(String(answer).toLowerCase())).length>1){coach();return;}
    const mentioned=String(answer).toLowerCase().split(/[^a-z]+/);
    if(options.every(w=>mentioned.includes(w))){coach();return;}
    turns.choices(answer,groups,i=>select(options[i]),coach);
  },{vocabulary:window.BoomieLessons.choiceVocabulary(groups)});
}
function coach(){
  misses++;
  const help = phase==='piece'?(misses===1?'Look at the gap. Which one reaches?':'Tap the long one.'):phase==='action'?(review?'Pull the cart toward David.':'The bridge is ready. Tap “cross”!'):'Wave or dance? You choose!';
  $m('hint').textContent=help;ask(help);
}
function present(next,prompt,hint,choices,spoken=prompt){
  phase=next;misses=0;
  $m('prompt').textContent=prompt;$m('hint').textContent=hint;
  $m('choices').replaceChildren(...choices.map(w=>button(w[0].toUpperCase()+w.slice(1),()=>select(w),w)));
  $m('hear').disabled=false;
  canvas.setAttribute('aria-label',stage.alt);
  paint();ask(spoken);inspectStatus();
}
function checkpoint(next){const p=readProgress();p[review?'ropeStep':'step']=next;save(p);}
function piecePrompt(retry=false){
  const item=review?'rope':'plank';
  stage.alt=retry?'The short '+item+' stops before the far side.':review?'David needs a rope to reach the cart across the river.':'David stands beside a gap in the bridge.';
  const question='Which '+item+' will reach?';
  const start=review?'My cart is across the river. Can you help me bring it back?':'Oh! My bridge is broken. I want to reach the flag!';
  present('piece',retry?'It stops here! Which one reaches?':question,retry?'Look at the gap. Try the other one.':(review?'Help David bring the cart home.':'Help David reach the flag.'),review?['long','short']:['short','long'],retry?'Look! It is too short. Which one will reach?':start+' '+question+' Long or short?');
}
function actionPrompt(retry=false){
  stage.alt=review?'A long rope connects David to the cart.':'The long plank reaches both riverbanks.';
  if(review)present('action',retry?'The rope went slack. What now?':'How can we bring the cart here?','Try “pull” or “push.”',['pull','push'],retry?'Push makes the rope go slack. What else can we try?':'The long rope reaches! Should we pull or push?');
  else present('action',retry?'David is waiting. Ready to go?':'The plank reaches! What now?','Tap Cross or Wait.',['wait','cross'],retry?'I can wait. Tap Cross when you’re ready.':'The long plank reaches! Should I wait or cross the bridge?');
}
function celebration(){
  stage.alt=review?'The cart is next to David.':'David stands safely beside the flag.';
  present('celebrate',review?'The cart is home!':'We reached the flag!','How shall we celebrate?',['wave','dance'],(review?'You pulled the cart home!':'You helped me cross the river!')+' Shall we wave or dance?');
}
function select(word){
  if(!dialog.open || !words().includes(word))return;
  const old=phase;phase='moving';turns.clear();$m('choices').replaceChildren();$m('hear').disabled=true;
  if(old==='piece'){
    stage.piece=word;
    animate(610,t=>stage.progress=t,()=>{
      if(word==='short'){window.BoomieSounds?.play('hint');piecePrompt(true);}
      else{checkpoint('action');window.BoomieSounds?.play('correct');actionPrompt();}
    });
  }else if(old==='action'){
    if(word==='wait'){actionPrompt(true);return;}
    if(word==='push'){animate(500,t=>stage.slack=12*Math.sin(t*Math.PI),()=>actionPrompt(true));return;}
    animate(1350,t=>{
      if(review)stage.cart=428-218*t;
      else {stage.x=144+348*t;stage.bob=Math.abs(Math.sin(5*Math.PI*t))*5;stage.motion=t===1?'idle':'walk';stage.frame=t===1?0:Math.floor(t*1350/1033*24)%24;}
    },()=>{checkpoint('celebrate');celebration();});
  }else{
    window.BoomieSounds?.play('finish');
    animate(word==='wave'?2100:2400,t=>{
      stage.motion=word;stage.frame=Math.min((word==='wave'?36:60)-1,Math.floor(t*(word==='wave'?36:60)));
      stage.bob=word==='dance'?Math.abs(Math.sin(t*Math.PI*4))*8:0;
    },finish);
  }
}
function finish(){
  stage.frame=0;stage.motion='idle';stage.bob=0;phase='done';
  const p=readProgress();
  if(review){p.reviewed=bridgeDayStamp();delete p.ropeStep;}
  else {if (!p.built) p.built = bridgeDayStamp();delete p.step;}
  save(p);award?.(review?'mission:bridge:rope':'mission:bridge:plank','You helped David!');paint();
  $m('prompt').textContent=review?'The long rope brought the cart home.':'The long plank made a bridge.';
  $m('hint').textContent=review?'You used “long” in a new way.':'Find something long near you!';
  $m('choices').replaceChildren(button('Play again',()=>restart(false)),button('Done',leave));
  $m('hear').disabled=false;ask($m('prompt').textContent+' '+$m('hint').textContent+' Tap Play again or Done.');
}
function restart(resume=true){
  ++serial;stopAnimation();turns.clear();
  if(resume)review=due();
  const p=readProgress(), next=resume?p[review?'ropeStep':'step']:null;
  stage={rope:review,piece:null,progress:1,x:144,bob:0,frame:0,motion:'idle',cart:428,slack:0,alt:''};
  byId('bridgeMissionTitle').textContent=review?'The Long Rope':'Fix David’s Bridge';
  if(next==='action'||next==='celebrate')stage.piece='long';
  if(next==='celebrate'){if(review)stage.cart=210;else stage.x=492;celebration();}
  else if(next==='action')actionPrompt();
  else piecePrompt();
}
function openMission(onReturn,onAward){
  init();if(dialog.open)return;loadMascot();
  returnTo=onReturn;award=onAward;
  turns.clear();dialog.showModal();restart();
}
window.BoomieBridge={open:openMission,menuLabel,get active(){return !!dialog?.open;}};

})();
