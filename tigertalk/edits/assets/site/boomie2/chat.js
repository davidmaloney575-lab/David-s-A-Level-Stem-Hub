import {createIdleCheckIn} from './idle-check-in.js?v=3634';
import {readyClips,familiarReply,simpleLines} from './quick-replies.js?v=3634';
import {speakSanta,prepareSanta,preloadSanta,releaseSanta,stopAll as stopVoice} from './santa.js?v=3634';
import {getEmotion,stripTags} from './emotion.js?v=3634';
import {nativeConversationWorker} from './native-conversation.js';
import {createCPUEngine} from './cpu-client.js?v=3634';
import {praiseFor} from './praise.js?v=3634-speed-voice';
import {toneFor,promptFor,descriptionReply,groundedReply} from './conversation.js?v=3634';
import {generateReviewedReply,recentHistory} from './reply-quality.js?v=3634';
window.BoomiePraise={for:praiseFor};
const bundled=Boolean(window.BoomieAndroid)||new URLSearchParams(location.search).has('bundled');const workerURL=name=>{const u=new URL('./'+name,import.meta.url);if(bundled)u.searchParams.set('bundled','1');return u};
const $=id=>document.getElementById(id),UI=window.BoomieUI;
let greetingPlayed=false;
const activitiesOnly=new URLSearchParams(location.search).has('activities');
function modelNotice(){
 const message='For more free talk, reopen TigerTalk and choose the previous APK.';
 $('chatStatus').textContent=message;
 window.BoomieTurns.label(message);
 $('speech').textContent=message;
}
function voiceNotice(error){
  const panel=$('voiceSetup'),retry=$('voiceSetupRetry');
  panel.hidden=false;
  $('voiceSetupProgress').hidden=true;
  $('voiceSetupLabel').textContent=error;
  retry.textContent='Retry voice';
  retry.hidden=false;
  retry.onclick=()=>{
    panel.hidden=true;if(lastText)repeat(lastText);else window.BoomieTurns.voiceReady();
  };
}
function clearNotice(){if(!$('voiceSetupRetry').hidden)$('voiceSetup').hidden=true;}
function reportAudio(error,mine){
 if(mine!==epoch)return;
 const message=error.message||'David’s voice could not start.';
 $('chatStatus').dataset.voiceError=message;
 voiceNotice(message);
}
let lineSerial=0;
let preparePromise,pendingTurn='',lastQuickReply=null,lastGenerated=null,helpAttempts=0;

const metrics=window.BoomiePerformance={last:null};
let helloIndex=0;
function quickMatch(value){const a=window.BoomieFun.match(value);if(a)return {ids:[a.clip],action:a.id};const t=String(value).toLowerCase().replace(/[’']/g,'').replace(/[.!?,]/g,'').replace(/\s+/g,' ').trim();const phrases=[[/^(?:(?:david|hey david) )?(?:whats my name|what is my name|who am i|do you (?:know|remember) my name|can you (?:say|tell me) my name|say my name)(?: david)?$/,'fast-learner-name','wave'],[/^(hi|hello|hey)( (?:david|boomie))?$/,'fast-hello','wave'],[/^(whats your name|what is your name|who are you)$/,'fast-name','wave'],[/^(thanks|thank you|thanks (?:david|boomie)|thank you (?:david|boomie))$/,'fast-thanks','wave'],[/^(bye|goodbye|bye bye)( (?:david|boomie))?$/,'fast-bye','wave'],[/^(stop|stop please|be quiet|quiet please)$/,'fast-stop',null],[/^(how are you|how are you (?:david|boomie))$/,'fast-well','jump']];for(const [re,id,action] of phrases)if(re.test(t))return {ids:[id==='fast-hello'?'emily-hello-'+(helloIndex++%2):id],action};if(/^(again|say it again|repeat|repeat that|one more time)$/.test(t)&&lastQuickReply)return lastQuickReply;return null;}
async function quickReply(value,match){
 cancel();UI.beginTurn();
 const mine=epoch,start=performance.now();
 busy=true;
 let playbackFailed=false;
 try{
  await UI.stopListening();
  if(mine!==epoch)return;
  const text=match.line||window.EmilyEdition.address(match.ids.map(id=>window.EBOOM.clips[id]?.text).filter(Boolean).join(' '));
  if(!text){await askAgain(mine);return;}
  noteUser(value);$('speech').textContent=text;lastText=text;
  lastQuickReply={...match,line:text,mood:match.mood||getEmotion('',value,text)};
  lastGenerated=null;
  history.push({role:'user',content:String(value)},{role:'assistant',content:text});
  history=history.slice(-16);
  if(match.action)UI.fun(match.action);
  status('David is talking…');
  metrics.last={path:'local',started:start,textMs:performance.now()-start};
  await speakChunk(text,mine,1,undefined,lastQuickReply.mood);
 }catch(e){
  playbackFailed=true;reportAudio(e,mine);
 }finally{
  if(mine===epoch){
   busy=false;UI.character('idle');
   status(playbackFailed?'Tap Hear again to hear David again.':'Your turn.');
   finishReply();
  }
 }
}
let engine,worker,loaded=false,loading=false,history=[],serial=Promise.resolve(),epoch=Number(window.BoomieAndroid?.newSpeechEpoch?.()||0),lastText='',preferConversation=true,modelLabel='Conversation',busy=false;
const idleCheckIn=createIdleCheckIn({
 allowed:()=>!document.hidden && window.BoomieTurns?.chat && !window.BoomieTurns.muted &&
   !busy && !document.body.classList.contains('panel-open') && !document.body.classList.contains('building'),
 activityAt:()=>UI.speechActivityAt||0,
 async checkIn(){
   const mine=epoch,text='Hello, are you still there?';
   busy=true;
   try{
    await UI.stopListening();
    if(mine!==epoch||document.hidden||!window.BoomieTurns.chat||window.BoomieTurns.muted)return;
    lastText=text;lastGenerated=null;lastQuickReply={line:text,action:'wave',mood:'happy'};
    $('speech').textContent=text;
    if(UI.wave)UI.wave();else UI.fun('wave');
    await speakChunk(text,mine,1,undefined,'happy');
   }catch(error){if(error.name!=='AbortError')reportAudio(error,mine);}
   finally{if(mine===epoch){busy=false;UI.character('idle');finishReply();}}
 }
});
function finishReply(){UI.replyFinished();idleCheckIn.wait();}
document.addEventListener('input',()=>idleCheckIn.activity());
document.addEventListener('keydown',()=>idleCheckIn.activity());
document.addEventListener('visibilitychange',()=>{if(document.hidden)idleCheckIn.cancel();});
window.addEventListener('pagehide',()=>idleCheckIn.cancel());
const startup=document.createElement('section');startup.className='conversation-readiness';startup.setAttribute('aria-label','Conversation readiness');document.querySelector('.learning-modes').after(startup);startup.append($('chatStatus'),$('chatProgress'));
const status=t=>{if(!UI.listening)$('chatStatus').textContent=t;if(window.BoomieTurns.chat && t==='David is talking…')window.BoomieTurns.label('David is speaking');};
function mode(on){window.BoomieChat.enabled=on;document.body.classList.toggle('conversation-mode',on);$('practiceMode').setAttribute('aria-pressed',String(!on));$('prepareChat').setAttribute('aria-pressed',String(on));$('prepareChat').textContent=loaded?'Conversation':'Prepare conversation';$('modeLabel').textContent=on?'Your ideas. Our next adventure.':'Pick a word. Watch David try it!';if(on){if(!UI.listening)UI.character('idle');$('sceneLabel').textContent='Home classroom · Free talk';$('listen').textContent='Talk to David';}}
function noteUser(text){
 if(!window.BoomieSupport.needsHelp(text) && !window.BoomieSupport.standaloneHelp(text)) UI.noteAnswer?.(text);
}
async function speakChunk(text,mine,rate=1,onStart,mood=getEmotion('','',text),free=true){
  if(mine!==epoch||!text||document.hidden)return;
  clearNotice();
  if(!readyClips.has(text))status('Loading David…');
  try {
    const began=()=>{
      if(mine!==epoch)return;
      const m=metrics.last;
      if(m&&!m.audioMs)m.audioMs=performance.now()-m.started;
      UI.character('speaking',toneFor(text));
      status('David is talking…');
      onStart?.();
    };
    const spoken=stripTags(text);
    if(!spoken)return;
    // Every page, word and conversation turn uses David's current voice.
    await speakSanta(spoken,mine,mood,rate,began,()=>mine===epoch&&!document.hidden);
  } catch(error) {
    if(mine===epoch&&error.name!=="AbortError"){reportAudio(error,mine);throw error;}
  }
}
// If local generation failed, use a bundled spoken retry and then return
// the microphone. A failed or cancelled request must not replay later.
async function askAgain(mine){
 if(mine!==epoch || document.hidden || !window.BoomieTurns.chat)return;
 lastText=simpleLines.againplease;
 lastGenerated=null;lastQuickReply={line:lastText,mood:'neutral'};
 $('speech').textContent=lastText;
 try{await speakChunk(lastText,mine,1,undefined,'neutral');}catch{}
}
async function timed(promise){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('Conversation setup timed out. Tap Start conversation to retry.')),120000))])}finally{clearTimeout(timer)}}
// The native model may finish opening after the child has already moved on.
// Keep the engine available, but never give it control over a newer answer.
function prepare(){
 if(activitiesOnly){modelNotice();return Promise.resolve();}
 if(loaded)return Promise.resolve();
 if(loading)return preparePromise;
 return preparePromise=prepareOnce();
}
async function prepareOnce(){
 const started=epoch;
 const ownsUI=()=>window.BoomieTurns.chat&&!UI.listening&&
   (Boolean(pendingTurn)||(started===epoch&&!busy));
 loading=true;
 $('prepareChat').disabled=true;
 $('chatProgress').hidden=false;
 $('chatStatus').classList.remove('mode-error');
 if(ownsUI())status('Loading David…');
 try{
  worker=nativeConversationWorker();
  if(!worker)throw Error('The native conversation engine is unavailable.');
  engine=await timed(createCPUEngine(worker,p=>{
    if(ownsUI())status(String(p.text||'Loading David…').replace(/(?:Loading|Preparing|Opening) Boomie/gi,'Loading David'));
    $('chatProgress').value=p.progress||0;
  }));
  loaded=true;
  $('prepareChat').textContent='Conversation';
  $('engineInfo').textContent='Conversation is ready';
  $('handsFree').disabled=false;
  try{window.BoomieAndroid?.qwenPrepared?.()}catch{}
  window.dispatchEvent(new CustomEvent('boomie-mode-ready'));
  if(pendingTurn&&window.BoomieTurns.chat){
   const value=pendingTurn;
   pendingTurn='';
   send(value,false,true);
  }else if(ownsUI())status('Ready for your ideas.');
 }catch(e){
  worker?.terminate();engine=null;loaded=false;
  if(ownsUI()){
   if(pendingTurn){
    const mine=epoch;
    pendingTurn='';
    await askAgain(mine);
    if(mine!==epoch)return;
   }
   busy=false;UI.character('idle');
   status('Setup paused. '+(e.message||'Please retry.'));
   $('chatStatus').classList.add('mode-error');
   finishReply();
  }
 }finally{
  loading=false;$('chatProgress').hidden=true;$('prepareChat').disabled=false;
 }
}
// The microphone still owns the turn until its final transcript arrives.
let pendingDraft=null;
function discardDraft(){
 if(!pendingDraft)return;
 pendingDraft.cancelled=true;pendingDraft=null;
 engine?.interruptGenerate();
}
function draftLocal(value){
 const text=value.trim();
 if(!loaded||!window.BoomieAndroid||busy||document.hidden||!UI.listening||
    !window.BoomieTurns.chat||!text||needsAdult(text)||descriptionReply(text)||
    /^(say|repeat|again)\b/i.test(text)||window.BoomieFun.match(text))return false;
 // Repeated partial transcripts are common on a long pause. Reuse the
 // pending draft and avoid running the conversation model for exact local replies.
 if(pendingDraft?.text===text)return true;
 discardDraft();
 if(readyClips.has(familiarReply(text,history)))return false;
 const ticket=pendingDraft={text,started:performance.now(),firstTokenMs:null};
 ticket.reply=answer(text,epoch,ticket).catch(()=>'');
 return true;
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)discardDraft()});
function cancel(){
  idleCheckIn.cancel();
  discardDraft();
  epoch=Math.max(epoch+1,Number(window.BoomieAndroid?.newSpeechEpoch?.()||0));
  ++lineSerial;stopVoice(epoch);pendingTurn='';busy=false;
  UI.stopFun();engine?.interruptGenerate();UI.stop();UI.character('idle');
}
async function playCharacterLine(text, mine=epoch, readingRate=1, story=false, onStart, free=false, mood) {
 idleCheckIn.cancel();
 window.BoomieSounds?.stopDance();
 if(typeof text!=='string' || !text.trim() || mine!==epoch)return;
 text=window.EmilyEdition.address(text);
 const own=++lineSerial;
 if(!story && text.length<=220)return speakChunk(text,mine,typeof readingRate==='function'?readingRate():readingRate,onStart,mood,free&&!story);
 const chunks=window.TigerVoice.phrases(text,story);
 for(const [at,chunk] of chunks.entries()) {
  if(mine!==epoch||own!==lineSerial)return;
  const rate=typeof readingRate==='function'?readingRate():readingRate;
  await speakChunk(chunk.trim(),mine,rate,at===0?onStart:undefined,mood,free&&!story);
 }
}
async function repeat(text){if(lastQuickReply){
 const match=lastQuickReply;cancel();const mine=epoch;busy=true;
 try{await UI.stopListening();if(mine!==epoch)return;if(match.action && match.ids?.[0]?.startsWith('fun-'))UI.fun(match.action);UI.character('speaking');if(match.line)await speakChunk(match.line,mine,1,undefined,match.mood);else await UI.speakLines(match.ids,{throwOnError:true});}
 catch(e){if(mine===epoch)status('Tap Hear again to retry the voice.');}
 finally{if(mine===epoch){busy=false;UI.character('idle');finishReply();}}return;
 }cancel();const mine=epoch;const tone=toneFor(text);busy=true;try{await UI.stopListening();if(mine!==epoch)return;await playCharacterLine(lastGenerated?.text||text,mine,1,!!lastGenerated?.lesson,undefined,!lastGenerated?.lesson,lastGenerated?.mood)}catch{status('Audio stopped. Tap Hear again to retry.')}finally{if(mine===epoch){busy=false;UI.character('idle');finishReply();}}}
const needsAdult=value=>/\b(hurts?|bleeding|cannot breathe|cant breathe|kill myself)\b|受伤|流血|无法呼吸|自杀/i.test(String(value).replace(/[’']/g,''));

function prepareSpeech(){
 if(!document.hidden&&window.BoomieTurns?.chat)return prepareSanta().catch(()=>{});
 return Promise.resolve();
}
async function answer(text,mine,timing){
 prepareSpeech();
 const context=recentHistory(history);
 const messages=[{role:'system',content:promptFor(UI.context(),text,context)},
   ...context,{role:'user',content:text}];
 return generateReviewedReply(engine,messages,()=>mine===epoch&&!timing.cancelled,timing);
}

async function run(value,mine,prepared){
 if(mine!==epoch)return;
 const text=String(value).trim().slice(0,600);if(!text)return;
 busy=true;lastQuickReply=null;
 const tone=toneFor(text);
 try{
  await UI.stopListening();if(mine!==epoch)return;
  noteUser(text);
  status('David is thinking…');UI.character('thinking',tone);
  const timing=metrics.last={path:'generated',started:performance.now(),firstTokenMs:null,textMs:null,audioMs:null};
  const raw=needsAdult(text)?'Please tell your teacher or another trusted grown-up now. They can help you.':
    descriptionReply(text)||(prepared && await prepared.reply)||await answer(text,mine,timing);
  if(mine!==epoch)return;
  const result=window.EmilyEdition.reply(groundedReply(raw,text,history).slice(0,600));
  if(!result)throw Error('No reply was generated.');
  const mood=getEmotion(prepared?.raw||timing.raw||'',text,result,recentHistory(history));
  delete timing.raw;timing.mood=mood;
  timing.textMs=performance.now()-timing.started;
  lastGenerated={text:result,mood};lastText=result;
  $('speech').textContent=result;
  history.push({role:'user',content:text},{role:'assistant',content:result});
  history=history.slice(-16);
  $('engineInfo').textContent='Ready for your next idea.';
  try{
   await speakChunk(result,mine,1,undefined,mood);
   if(mine===epoch)status('Your turn.');
  }catch(e){
   if(mine===epoch)status('Your reply is here. Tap Hear again to retry the voice.');
  }
 }catch(e){
  if(mine!==epoch)return;
  stopVoice(epoch);worker?.terminate();engine=null;loaded=false;
  await askAgain(mine);
  if(mine===epoch)status('Your turn.');
 }finally{
  if(mine===epoch){busy=false;UI.character('idle',tone);finishReply();}
 }
}
function send(value,spoken=false,resubmitting=false){if(typeof value!=='string')return;value=value.trim().slice(0,600);if(!value)return;idleCheckIn.reset();UI.stopListening();if(lastText && /^(?:again|say it again|repeat|repeat that|one more time)[.!?]*$/i.test(value)){
 void repeat(lastText);return;
}
const say=value.match(/^(?:please )?(?:say|repeat after me)\s+(.+)/i);
if(say && !needsAdult(value) && !/^(?:my name|it again)[.!?]*$/i.test(say[1])){
 cancel();const turn=epoch;const line=stripTags(say[1]);
 lastText=line;lastQuickReply=null;lastGenerated={text:line,mood:getEmotion('',value,line)};$('speech').textContent=line;
 busy=true;status('Loading David…');
 playCharacterLine(line,turn,1,false,()=>{if(turn===epoch)status('David is talking…');},true,lastGenerated.mood)
 .then(()=>{if(turn===epoch)status('Your turn.');},err=>{if(turn===epoch)status(err.message);})
 .finally(()=>{if(turn===epoch){busy=false;UI.character('idle');finishReply();}});return;
}
const urgent=needsAdult(value);
const cached=urgent?'':familiarReply(value,history);
const action=urgent?null:window.BoomieFun.match(value);
const match=urgent?null:cached&&readyClips.has(cached)?{line:cached,action:action?.id}:quickMatch(value);
if(match){
  const chosen=match.line?{...match,mood:getEmotion('',value,match.line)}:match;
  void quickReply(value,chosen);return;
 }
const prepared=spoken && pendingDraft?.text===value && !urgent ? pendingDraft:null;
if(prepared)pendingDraft=null;
else cancel();
lastQuickReply=null;busy=true;
if(!loaded&&!descriptionReply(value)&&!urgent){
 if(activitiesOnly){busy=false;window.BoomieTurns.mute(true);modelNotice();return;}
 pendingTurn=value;UI.character('thinking',toneFor(value));
 status('Message saved. Loading David…');prepare();
 // Keep startup sequential on smaller phones to limit peak allocation.
 if(navigator.deviceMemory>4)prepareSpeech();
 return;
}
const mine=epoch;
serial=serial.catch(()=>{}).then(()=>run(value,mine,prepared));
}
function startClassroom(){
 idleCheckIn.reset();
 cancel();history=[];lastQuickReply=null;lastGenerated=null;lastText='';
 $('speech').textContent='Your turn, Emily.';
 window.BoomieTurns.talk();
}
async function greetOnce(){
 if(greetingPlayed)return;
 greetingPlayed=true;
 const received=epoch;
 const text=simpleLines.hello;
 lastText=text;lastQuickReply={line:text,action:'wave',mood:'happy'};$('speech').textContent=text;
 // The offline decoder can take several seconds on a cold phone. Load
 // its local files while the recorded greeting plays. This never requests
 // microphone access, and a failed warmup can be retried on a real turn.
 function prepareDecoder(){
  if(!window.BoomieAndroid || activitiesOnly || received!==epoch ||
     document.hidden || !window.BoomieTurns?.chat)return;
  Promise.resolve().then(()=>UI.prepareListening?.()).catch(()=>{});
  prepareSpeech();prepare();
 }
 try{busy=true;window.BoomieTurns.label('Listen to David.');await playCharacterLine(text,received,1,false,prepareDecoder,true,'happy');}
 catch(error){if(epoch===received)status('Tap Hear again to hear the greeting.');}
 finally{if(epoch===received){busy=false;UI.character('idle');status('Your turn.');finishReply();}}
}
// During a real voice turn, the speech worker can open its local files
// without receiving any of the child's words. Leave smaller devices on the
// sequential path in warm() so recognition and both engines never load together.
function warmVoice(){
 if(!window.BoomieAndroid || activitiesOnly || busy || document.hidden ||
    !UI.listening || !window.BoomieTurns?.chat)return;
 prepareSpeech();
}
function warm(){
 if(activitiesOnly || document.hidden || busy || !window.BoomieTurns?.chat || !UI.listening)return;
 // Warm the smaller model alongside the independent native voice.
 prepareSpeech();prepare();
}
window.BoomieChat={enabled:true,preloadStory(text){return Promise.all(window.TigerVoice.phrases(text,true).map(t=>preloadSanta(window.EmilyEdition.address(t.trim()))));},draftLocal,discardDraft,warm,warmVoice,startClassroom,playCharacterLine,narrate(text){if(typeof text!=='string'||!text.trim())return;lastQuickReply=null;text=window.EmilyEdition.address(text);lastGenerated={text,lesson:true};lastText=text;return repeat(text);},send,cancel,rememberAction(a){lastText=a.text;lastQuickReply={ids:[a.clip],action:a.id};},enable(){mode(true)},pause(){cancel();releaseSanta();busy=false;mode(false)},get turn(){return epoch},get ready(){return loaded},get busy(){return busy}};
$('prepareChat').onclick=()=>{preferConversation=true;prepare()};$('practiceMode').onclick=()=>{$('sentenceMode').click()};$('stopChat').onclick=()=>{cancel();busy=false;UI.stopListening();window.BoomieTurns.mute(true);};
$('resetChat').onclick=startClassroom;
const previousListen=$('listen').onclick;
$('listen').onclick=()=>{
 if(!window.BoomieChat.enabled){previousListen();return;}
 window.BoomieTurns.toggle();
};
const previousAgain=$('again').onclick;
$('again').onclick=()=>{if(window.BoomieChat.enabled){if(lastText)repeat(lastText);}else previousAgain();};
$('starters').addEventListener('click',e=>{const b=e.target.closest('button[data-prompt]');if(b)send(b.dataset.prompt)});
mode(window.BoomieTurns.chat);if(!bundled)navigator.serviceWorker?.register('sw.js',{scope:'./'}).catch(()=>{});else navigator.serviceWorker?.getRegistrations().then(all=>Promise.all(all.map(r=>r.unregister()))).catch(()=>{});
for(const id of ['actions','groups','next','help'])$(id).addEventListener('click',()=>{cancel();if(document.body.classList.contains('building')){preferConversation=false;mode(false)}},true);
if(!new URLSearchParams(location.search).has('preview')){
  async function enterClassroom(){
    await window.davidFirstFrame;
    if(document.hidden){document.addEventListener('visibilitychange',launch,{once:true});return;}
    if(document.body.classList.contains('panel-open')){window.BoomieTurns.voiceReady();return;}
    startClassroom();
    const startedAt=epoch;
    if(epoch===startedAt&&!document.hidden&&!document.body.classList.contains('panel-open'))await greetOnce();
    window.BoomieTurns.voiceReady();
  }
  function launch(){
    if(document.hidden){document.addEventListener('visibilitychange',launch,{once:true});return;}
    enterClassroom().catch(error=>voiceNotice(error.message||'Voice startup paused.'));
  }
  if(window.davidFirstFrame)launch();
  else document.addEventListener('DOMContentLoaded',launch,{once:true});
}
$('voiceToggle').onclick=()=>window.BoomieTurns.toggle();
