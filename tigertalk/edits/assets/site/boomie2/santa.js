// Emotion pacing is synthesized in kokoro/text.js; keep the speaker's pitch stable.
// David's shared offline voice for conversation, stories and word reading.
import {readClip, voiceOutput} from './voice-audio.js?v=3634';
import {compactSilence} from './speech-timing.js?v=3634';
import {createVoiceWorker} from './kokoro/android.js?v=3634';
const path=file=>new URL('./kokoro/'+file,import.meta.url);
const profile={
  neutral:[1,.94], happy:[1,1], surprised:[1,.98],
  sad:[1,.88], whisper:[1,.65], laugh:[1,.98]
};
const aborted=()=>new DOMException('Stopped','AbortError');
const failed=()=>new Error('David’s voice paused. Tap to try again.');
const cache=new Map();
let index, engine, active, serial=0, context, retryAfter=0, idle;
const recordings=new Map();
let recordingBytes=0;
async function recorded(text,clip){
 if(recordings.has(text))return recordings.get(text);
 const promise=fetch(path('clips/'+clip.file)).then(async r=>{if(!r.ok)throw failed();return readClip(await r.arrayBuffer());});
 recordings.set(text,promise);
 try{const pcm=await promise;recordingBytes+=pcm.byteLength;while(recordings.size>24||recordingBytes>12*1024*1024){const first=recordings.keys().next().value;if(first===text)break;const old=recordings.get(first);recordings.delete(first);old.then(p=>recordingBytes=Math.max(0,recordingBytes-p.byteLength)).catch(()=>{});}return pcm;}catch(e){recordings.delete(text);throw e;}
}
export async function preloadSanta(text){const lookup=await clipList();const clip=lookup[text];if(clip)await recorded(text,clip);}

function clipList(){
  return index??=fetch(path('clips/index.json')).then(r=>{
    if(!r.ok)throw failed();return r.json();
  }).catch(()=>{index=null;return {}});
}
function discard(task){
  if(!task || engine!==task)return;
  engine=null;
  clearTimeout(task.timer);
  task.worker?.terminate();
  task.reject(aborted());
}
function idleLater(){
  clearTimeout(idle);
  if(!document.hidden && window.BoomieTurns?.chat)return;
  idle=setTimeout(()=>{if(!active && (document.hidden || !window.BoomieTurns?.chat))discard(engine)},document.hidden?30000:300000);
}
export function releaseSanta(){
  if(active)return;
  clearTimeout(idle);
  discard(engine);
}
export function prepareSanta(){
  idleLater();
  if(engine)return engine.ready;
  if(Date.now()<retryAfter)return Promise.reject(failed());
  clipList();
  const task=engine={};
  task.ready=new Promise((resolve,reject)=>{
    task.reject=reject;
    const fail=()=>{
      if(engine!==task)return;
      retryAfter=Date.now()+30000;
      reject(failed());discard(task);
      if(active?.live)active.done(failed());
    };
    try{
      const worker=task.worker=createVoiceWorker(path('speech.js?v=3634'));
      task.timer=setTimeout(fail,41000);
      worker.onerror=fail;
      worker.onmessageerror=fail;
      worker.onmessage=({data:d})=>{
        if(engine!==task)return;
        if(d.type==='render-android' || d.type==='use-web')return;
        if(d.type==='ready'){clearTimeout(task.timer);task.loaded=true;resolve(worker);return;}
        if(!task.loaded||d.type==='error'&&d.id==null){fail();return;}
        if(!active||active.id!==d.id||!active.live)return;
        if(d.type==='error'){active.done(failed());return;}
        active.receive(d);
      };
    }catch{fail()}
  });
  return task.ready;
}
export function stopSanta(){active?.done(aborted())}
export function stopAll(){stopSanta()}
function pushReplay(key,parts){
  if(!parts.length||parts.reduce((n,x)=>n+x.length,0)>24000*14)return;
  cache.set(key,parts);if(cache.size>6)cache.delete(cache.keys().next().value);
}
async function play(job,text,mood,rate,onStart,valid){
  if(!context || context.state==='closed')context=window.BoomieUI?.outputContext?.()||new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
  const ctx=context, id=job.id;
  const key=mood+'\n'+text;
  const parts=[], nodes=new Set(), controller=new AbortController();
  let timer, bus, detach, clock=0, ended=false, closed=false;
  const current=()=>active===job&&!closed&&valid()&&!document.hidden;
  return new Promise((resolve,reject)=>{
    const timeout=ms=>{clearTimeout(timer);timer=setTimeout(()=>{
      if(job.live){discard(engine);retryAfter=Date.now()+30000;}
      job.done(failed());
    },ms)};
    job.done=error=>{
      if(closed)return;
      closed=true; clearTimeout(timer); controller.abort();
      if(job.live)try{engine?.worker?.postMessage({type:'stop',id})}catch{}
      for(const n of nodes){n.onended=null;try{n.stop()}catch{}n.disconnect()}
      nodes.clear();detach?.();bus?.disconnect();
      if(active===job){active=null;window.TigerMouth?.clearNative();}
      idleLater();
      if(error)reject(error);else resolve();
    };
    function checkEnd(){
      if(!ended||closed||nodes.size)return;
      job.done(job.spoken?null:failed());
    }
    function packet(raw){
      if(!current())throw aborted();
      if(!(raw instanceof Float32Array) || !raw.length || raw.length>24000*30)throw failed();
      let peak=0;
      for(const v of raw)peak=Math.max(peak,Math.abs(v));
      if(!Number.isFinite(peak)||peak<.001)throw failed();
      const [pitch,gain]=profile[mood];
      // Filter original 24 kHz samples; Web Audio handles device resampling.
      const pcm=voiceOutput(24000,'neutral',true)(compactSilence(raw),true);
      const buffer=ctx.createBuffer(1,pcm.length,24000);
      buffer.copyToChannel(pcm,0);
      const node=ctx.createBufferSource();
      node.playbackRate.value=rate*pitch;
      node.buffer=buffer;node.connect(bus);bus.gain.value=gain;
      const at=clock>ctx.currentTime?clock:ctx.currentTime+.015;
      clock=at+buffer.duration/node.playbackRate.value;
      nodes.add(node);
      node.onended=()=>{nodes.delete(node);node.disconnect();checkEnd()};
      node.start(at);
      if(!job.spoken){
        job.spoken=true;
        detach=window.TigerMouth?.observe?.(bus,ctx);
        window.dispatchEvent(new CustomEvent('david-line',{detail:text}));
        onStart?.();
      }
    }
    function complete(){
      job.live=false;ended=true;
      if(parts.length)pushReplay(key,parts);
      timeout(4200+1000*Math.max(0,clock-ctx.currentTime));checkEnd();
    }
    job.receive=d=>{
      try{
        if(d.type==='audio'){packet(d.pcm);parts.push(d.pcm);timeout(45000+Math.max(0,clock-ctx.currentTime)*1000)}
        else if(d.type==='end')complete();
      }catch(e){job.done(e)}
    };
    async function init(){
      timeout(5000);
      await ctx.resume();
      if(!current())throw aborted();
      bus=ctx.createGain();bus.connect(ctx.destination);
      const cached=cache.get(key);
      if(cached){for(const a of cached)packet(a);complete();return}
      const lookup=await clipList();
      if(!current())throw aborted();
      const clip=Object.hasOwn(lookup,text)?lookup[text]:null;
      if(clip && (clip.story || clip.mood===mood || mood==='neutral'&&clip.mood==='happy')){
        try{
          const pcm=await recorded(text,clip);
          if(!current())throw aborted();
          packet(pcm);parts.push(pcm);complete();return;
        }catch(error){if(clip.story||job.spoken||!current())throw error}
      }
      timeout(43000);
      const worker=await prepareSanta();
      if(!current())throw aborted();
      job.live=true;timeout(45000);
      const spoken=mood==='laugh'&&!/\b(?:h[aei][, !-]*){2,}/i.test(text)?'Ha, ha, ha! '+text:text;
      worker.postMessage({type:'speak',id,text:spoken,mood});
    }
    init().catch(job.done);
  });
}
export async function speakSanta(text,epoch,mood,rate,onStart,valid){
  stopSanta();
  if(!valid()||document.hidden)throw aborted();
  if(!Object.hasOwn(profile,mood))mood='neutral';
  const job=active={id:++serial};
  try{
    await play(job,text,mood,rate,onStart,valid);
  }catch(error){
    if(active===job)active=null;
    if(!valid()||document.hidden||error.name==='AbortError'||serial!==job.id)throw aborted();
    // Keep the same voice if synthesis fails. A retry can reopen this engine;
    // switching to an older narrator would change David's voice mid-book.
    releaseSanta();
    throw failed();
  }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopSanta();idleLater()}});
window.addEventListener('pagehide',()=>{stopSanta();releaseSanta();cache.clear();recordings.clear();recordingBytes=0});
