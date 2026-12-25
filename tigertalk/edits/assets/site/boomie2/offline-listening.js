'use strict';
window.BoomieListening = {
 create({onState, onStatus, onPartial, onResult, onError, onLevel=()=>{}, onQuiet=()=>{}, pauseMode}) {
  let model, loading, current, inputLease, activityAt=0;
  // Reuse only the measured background level while this conversation is
  // active. A pause, a route change or leaving the app clears it.
  let roomFloor=0;
  
  const bridge=window.BoomieAndroid, native=typeof bridge?.startPcm==='function';
  const script=()=>window.Vosk?Promise.resolve():new Promise((resolve,reject)=>{
   const s=document.createElement('script');s.src=new URL('../eboom/vosk.js',location.href).href;
   s.onload=resolve;s.onerror=()=>{s.remove();reject(Error('The bundled listening files could not open. Reopen David and retry.'));};document.head.append(s);
  });
  function prepare(){
   if(model?.ready)return Promise.resolve(model);
   if(loading)return loading;
   loading=script().then(()=>new Promise((resolve,reject)=>{
    const candidate=new Vosk.Model(new URL('../eboom/speech-model.tar.gz',location.href).href,0);
    let settled=false;const deadline=setTimeout(()=>failLoad(Error('Listening setup stopped. Trying again.')),90000);
    function failLoad(error){if(settled)return;settled=true;clearTimeout(deadline);candidate.worker?.terminate();reject(error);}
    function workerFailed(error){
      if(!settled){failLoad(error);return;}
      if(model!==candidate)return;
      model=undefined;loading=null;candidate.worker?.terminate();
      if(current)fail(current,error);
    }
    candidate.worker?.addEventListener('error',e=>workerFailed(Error(e.message||'Offline listening stopped.')));
    candidate.on('status',m=>{if(!settled&&current?.opened&&!current.recognizer)onStatus('Preparing offline listening…');});
    candidate.on('error',m=>workerFailed(Error(m.error||'Offline listening could not load.')));
    candidate.on('load',m=>{if(settled)return;if(!m.result){failLoad(Error('The offline speech model could not load.'));return;}settled=true;clearTimeout(deadline);model=candidate;resolve(model);});
   })).catch(e=>{loading=null;throw e;});return loading;
  }
  function releaseInput(t){
   if(t.processor){t.processor.onaudioprocess=null;t.processor.disconnect();}
   t.source?.disconnect();
   if(t.stream){for(const track of t.stream.getAudioTracks()){track.enabled=false;track.removeEventListener('ended',t.trackEnded);}}
   t.processor=t.source=t.stream=t.context=null;
  }
  function stop(){
   const t=current;
   current=null;
   if(t){
    if(!t.delivered)window.BoomieChat?.discardDraft?.();
    clearInterval(t.monitor);clearTimeout(t.deadline);clearTimeout(t.drainTimer);
    if(native)try{bridge.stopPcm(t.id);}catch{}
    releaseInput(t);
    if(!t.opened && !native)release();
    t.queue.length=0;
    clearTimeout(t.commandTimer);try{t.commandRecognizer?.remove();}catch{}
    try{t.recognizer?.remove();}catch{}
   }
   if(t?.opened){onState(false);onLevel(0);}
  }
  function fail(t,error){
   if(current!==t)return;
   stop();onError(error instanceof Error?error:Error(String(error)));
  }
  function beginFinish(t){
   t.finishing=true;onStatus('Finishing your message…');
   clearTimeout(t.deadline);
   t.deadline=setTimeout(()=>fail(t,Error('Listening timed out.')),t.recognizer?10000:90000);
  }
  function endCapture(t){
   if(current!==t||t.ended)return;
   if(!t.opened){fail(t,Error('Microphone closed before audio started.'));return;}
   if(!t.finishing)beginFinish(t);
   clearTimeout(t.drainTimer);
   t.ended=true;
   pump(t);
  }
  function finish(){
   const t=current;
   if(!t||t.finishing)return;
   if(!t.opened){fail(t,Error('Microphone stopped.'));return;}
   beginFinish(t);
   if(native && bridge.finishPcm){
    // Drain Android's final packets, but retain the captured words if its
    // end notification goes missing. A cancelled turn owns no future input.
    t.drainTimer=setTimeout(()=>{
     if(current!==t||t.ended)return;
     try{bridge.stopPcm(t.id);}catch{}
     endCapture(t);
    },650);
    try{bridge.finishPcm(t.id);return;}catch{}
   }
   if(native)try{bridge.stopPcm(t.id);}catch{}else releaseInput(t);
   endCapture(t);
  }
  function pump(t){
   if(current!==t||!t.recognizer||t.inFlight||t.finalSent)return;
   const frame=t.queue.shift();
   try{
    if(frame){
     t.queuedSamples-=frame.samples.length;
     t.inFlight=true;t.recognizer.acceptWaveformFloat(frame.samples,t.rate);
    }else if(t.ended && !t.padded && t.quietSamples<t.rate*.32){
     // Finish the decoder's right-context window when the speaker taps Done mid-word.
     t.padded=true;
     t.inFlight=true;
     t.recognizer.acceptWaveformFloat(new Float32Array(Math.ceil(t.rate*.32)-t.quietSamples),t.rate);
    }else if(t.ended){
     t.finalSent=true;t.recognizer.retrieveFinalResult();
    }
   }catch(e){fail(t,e);}
  }
  function finishTranscript(t,text){
   const deliver=(value,words)=>{if(current===t){t.delivered=true;stop();onResult(value,words);}};
   // Unknown-only hypotheses are never a child's answer. Retain mixed
   // unknowns in guided activities so they cannot pass a phrase check.
   if(!text.replace(/\[unk\]/gi,'').trim()){deliver('',[]);return;}
   const normal=()=>deliver(text,t.words);
   const fun=window.BoomieFun;
   if(!fun || !t.commandFrames?.length || fun.match(text) || !/^[a-z]+(?: [a-z]+)? for me$/i.test(text) || /\b(?:not|dont|never|no)\b/.test(text)){
    normal();return;
   }
   try{
    const rec=t.commandRecognizer=new t.model.KaldiRecognizer(t.rate,JSON.stringify([...fun.forMeGrammar,'[unk]']));
    rec.setWords(true);
    const parts=[],words=[];let finalizing=false;
    const receive=message=>{
     if(current!==t)return;
     const data=message.result||{};
     if(data.text){parts.push(data.text);words.push(...(data.result||[]));}
     if(!finalizing){finalizing=true;rec.retrieveFinalResult();return;}
     // The decoder sometimes labels the first ~100 ms of microphone onset as noise.
     const onset=words[0];
     const hasOnset=onset?.word==='[unk]' && onset.start<.03 && onset.end<.13;
     const clean=hasOnset?words.slice(1):words;
     const candidate=hasOnset?clean.map(w=>w.word).join(' '):parts.join(' ').trim(),verb=clean[0];
     if(/ for me$/.test(candidate) && fun.match(candidate) && verb?.conf>=.70)deliver(candidate,clean);
     else normal();
    };
    rec.on('partialresult',receive);rec.on('result',receive);rec.on('error',normal);
    t.commandTimer=setTimeout(normal,650);
    const audio=new Float32Array(t.commandLength+Math.round(t.rate*.36));
    let off=0;for(const frame of t.commandFrames){audio.set(frame,off);off+=frame.length;}
    rec.acceptWaveformFloat(audio,t.rate);
   }catch{normal();}
  }
  function attachRecognizer(t){
   if(current!==t||!t.opened||!t.model||t.recognizer)return;
   const rec=t.recognizer=new t.model.KaldiRecognizer(t.rate,t.vocabulary?JSON.stringify(t.vocabulary):undefined);
   rec.setWords(true);
   function received(message,isSegment){
    if(current!==t)return;
    if(isSegment){
     const value=message.result?.text?.trim();
     if(value){
      t.segments.push(value);
      const details=message.result?.result;
      if(Array.isArray(details))t.words.push(...details);
     }
     t.partial='';
    }else{t.partial=message.result?.partial||'';}
    const text=[...t.segments,t.partial].filter(Boolean).join(' ');
    if(text!==t.text){t.text=text;if(text)activityAt=performance.now();onPartial(text);}
    if(t.finalSent&&isSegment){finishTranscript(t,text);return;}
    // Start only the voice files on capable phones after speech has been
    // both detected and recognized. Do not pass partial text to generation.
    if(!t.warmingVoice && !t.warmed && !t.finishing && text && t.signal?.foreground>=t.rate*.22){
     t.warmingVoice=true;
     window.BoomieChat?.warmVoice?.();
    }
    t.inFlight=false;pump(t);
   }
   rec.on('partialresult',m=>received(m,false));
   rec.on('result',m=>received(m,true));
   rec.on('error',m=>fail(t,Error(m.error||'Speech recognition stopped. Trying again.')));
   if(!t.finishing)onStatus('Listening…');
   pump(t);
  }
  function opened(t,rate){
   if(current!==t||t.opened)return;
   t.opened=true;t.rate=rate;t.openTime=t.lastAudio=performance.now();
   t.quietSamples=0;
   onState(true);onPartial('');
   onStatus(t.model?'Listening…':'Preparing offline listening…');
   attachRecognizer(t);
  }
  // Work in 20 ms slices even when Android batches 125 ms of audio.
  // Decoder punctuation, screen time and packet arrival time do not count as
  // silence. Learn stationary background sound separately from syllables.
  function pitched(f){
   // Look for a repeating vowel in a quiet block. Subsample to about 8 kHz
   // for this check only. Recognition still gets the full-rate waveform.
   const x=f.wave, stride=f.stride;
   for(let lag=Math.ceil(f.block*.09);lag<=f.block*.48;lag+=stride){
    let xy=0,xx=0,yy=0;
    for(let i=lag;i<x.length;i+=stride){
     const a=x[i],b=x[i-lag];xy+=a*b;xx+=a*a;yy+=b*b;
    }
    if(xy>0 && xy*xy>.32*xx*yy)return true;
   }
   return false;
  }
  function windowLevel(t,f,rms){
   const history=f.history;
   const block={rms,voice:rms>.00012 && pitched(f),at:++f.index*f.block};
   history.push(block);if(history.length>100)history.shift();
   // A rolling lower quintile tolerates syllables and intermittent room
   // noise. Re-evaluate onset against the first quiet samples, so a word
   // starting in the first packet does not become the noise reference.
   if(f.index===1 || f.index%5===0){
    const levels=history.map(x=>x.rms).sort((a,b)=>a-b);
    const floor=levels[Math.floor(levels.length*.2)];
    // A room change must not turn the first packet of a louder fan into
    // speech. Reuse only the part of the prior floor close to this one.
    const initial=history.length<10 && roomFloor;
    f.noise=Math.max(.00005,initial?Math.max(.85*floor,Math.min(1.1*floor,roomFloor)):floor);
    if(history.length>=10)roomFloor=f.noise;
   }
   let run=0,peak=0,hasPitch=false;
   for(const h of history){
    if(h.rms<=Math.max(.00012,f.noise*(h.voice?1.38:1.95))){
     run=0;peak=0;hasPitch=false;continue;
    }
    run++;peak=Math.max(peak,h.rms);hasPitch||=h.voice;
    // Ignore isolated clinks. Hold a possible new syllable for a few
    // frames before deciding, then count its onset as well.
    if(run<(hasPitch?3:5) || h.at<=f.lastSpeech)continue;
    f.foreground+=Math.min(run*f.block,h.at-f.lastSpeech);
    f.lastSpeech=h.at;f.speechPeak=Math.max(f.speechPeak,peak);activityAt=performance.now();
   }
   f.run=run;
   t.quietSamples=f.lastSpeech?block.at-f.lastSpeech:0;
   if(t.drafted && f.lastSpeech===block.at){
    t.drafted=false;window.BoomieChat?.discardDraft?.();
   }
  }
  function capture(t,samples){
   if(current!==t||t.ended)return;
   const now=performance.now();
   t.lastAudio=now;
   if(!t.signal){
    const k=Math.tan(Math.PI*90/t.rate), b=1/(1+Math.SQRT2*k+k*k);
    t.signal={b,a1:2*(k*k-1)*b,a2:(1-Math.SQRT2*k+k*k)*b,
     z1:0,z2:0,peak:0,gain:1,noise:0,history:[],index:0,lastSpeech:0,
     block:Math.round(t.rate*.02),stride:Math.max(1,Math.round(t.rate/8000)),
     count:0,energy:0,run:0,foreground:0,speechPeak:0};
    t.signal.wave=new Float32Array(t.signal.block);
   }
   const f=t.signal;
   let rawEnergy=0,peak=0;
   for(let i=0;i<samples.length;i++){
    const x=samples[i];
    // Measure speech above low-frequency rumble for endpoint detection.
    const y=f.b*x+f.z1;
    f.z1=-2*f.b*x-f.a1*y+f.z2;
    f.z2=f.b*x-f.a2*y;
    f.wave[f.count]=y;f.energy+=y*y;
    if(++f.count===f.block){
      windowLevel(t,f,Math.sqrt(f.energy/f.block));
      f.count=f.energy=0;
    }
    rawEnergy+=x*x;peak=Math.max(peak,Math.abs(x));
   }
   const seconds=samples.length/t.rate;
   const level=Math.sqrt(rawEnergy/Math.max(1,samples.length));
   // Lift a faint first word immediately, using the packet peak to avoid
   // clipping. Hold the level through consonants and short pauses.
   f.peak=Math.max(peak,f.peak*Math.exp(-seconds/1.2));
   const target=Math.max(1,Math.min(16,.025/Math.max(f.peak,.001)));
   if(target>1){
    const begin=f.gain===1?target:Math.min(f.gain,target);
    for(let i=0;i<samples.length;i++)samples[i]*=begin+(target-begin)*(i+1)/samples.length;
   }
   f.gain=target;
   onLevel(level);
   if(t.queuedSamples+samples.length>t.rate*30){
    fail(t,Error('Speech recognition could not keep up with the microphone. Trying again.'));
    return;
   }
   if(!t.vocabulary && window.BoomieTurns?.chat){
    if(!t.commandFrames){t.commandFrames=[];t.commandLength=0;}
    t.commandFrames.push(samples);t.commandLength+=samples.length;
    while(t.commandFrames.length && t.commandLength>t.rate*6)t.commandLength-=t.commandFrames.shift().length;
   }
   t.queue.push({samples});t.queuedSamples+=samples.length;pump(t);
  }
  function closeLease(){
   const lease=inputLease;inputLease=null;
   lease?.stream?.getTracks().forEach(track=>track.stop());
   lease?.context?.close().catch(()=>{});
  }
  function release(){
   roomFloor=0;
   if(current)stop();
   closeLease();
  }
  async function resumeInput(ctx) {
   if(ctx.state==='running')return;
   let timer;
   try {
    await Promise.race([ctx.resume(),new Promise((_,reject)=>{
     timer=setTimeout(()=>reject(Error('Tap to enable microphone audio.')),2500);
    })]);
   }finally{clearTimeout(timer);}
  }
  function authorize(){
   if(native)return Promise.resolve();
   if(inputLease){
    const lease=inputLease;
    if(!lease.stream)return lease.ready;
    if(lease.stream.getAudioTracks().some(t=>t.readyState==='live') && lease.context.state!=='closed')return resumeInput(lease.context);
    closeLease();
   }
   if(!navigator.mediaDevices?.getUserMedia)return Promise.reject(Error('Open David in a secure browser with microphone access.'));
   // Use the device rate throughout capture and pass that actual rate to Vosk.
   const ctx=new (window.AudioContext||window.webkitAudioContext)();
   const lease={context:ctx};inputLease=lease;
   void ctx.resume().catch(()=>{});
   lease.ready=navigator.mediaDevices.getUserMedia({
    audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1},video:false
   }).then(async stream=>{
    if(inputLease!==lease){stream.getTracks().forEach(t=>t.stop());throw Error('Microphone paused.');}
    lease.stream=stream;
    await resumeInput(ctx);
    if(inputLease===lease)stream.getAudioTracks().forEach(t=>t.enabled=false);
   }).catch(error=>{if(inputLease===lease)closeLease();throw error;});
   return lease.ready;
  }
  async function openBrowser(t){
   await authorize();if(current!==t)return;
   const {context:ctx,stream}=inputLease;t.stream=stream;t.context=ctx;
   const track=stream.getAudioTracks()[0];
   if(!track || track.readyState==='ended')throw Error('Microphone disconnected. Please reconnect it.');
   track.enabled=true;
   t.source=ctx.createMediaStreamSource(stream);
   t.processor=ctx.createScriptProcessor(4096,1,1);
   t.processor.onaudioprocess=e=>{
    if(!t.finishing)capture(t,new Float32Array(e.inputBuffer.getChannelData(0)));
   };
   t.trackEnded=()=>{if(current!==t)return;closeLease();if(!t.finishing)fail(t,Error('Microphone disconnected. Reconnect it and tap to retry.'));};
   track.addEventListener('ended',t.trackEnded);
   t.source.connect(t.processor);t.processor.connect(ctx.destination);opened(t,ctx.sampleRate);
  }
  function pauseReached(t){
   const f=t.signal;
   if(!t.recognizer || !f || t.queuedSamples>=t.rate*.35)return false;
   const words=t.text.replace(/\[unk\]/gi,'').trim();
   // Give short utterances and final-only decoders more room. Elapsed
   // wall time, a decoder segment or a noise-only stream cannot end a turn.
   const brief=!/\s/.test(words) || f.foreground<t.rate*.30;
   const faint=f.speechPeak<Math.max(.0025,2.4*f.noise);
   const pause=brief || faint ? 1.40 : 1.20;
   if(!f.lastSpeech || t.quietSamples<t.rate*pause)return false;
   // Wait for the next packet on a possible onset. A single unvoiced
   // 20 ms spike at every packet boundary must not hold the mic forever.
   if(f.run && (f.run>1 || f.history.at(-1).voice || t.quietSamples<t.rate*(pause+.20)))return false;
   return f.foreground>=t.rate*(words ? .06 : .08);
  }
  function start(vocabulary){
   if(current)return;
   const t=current={id:(window.boomieMicSequence=(window.boomieMicSequence||Date.now()%1000000000)+1),vocabulary,opened:false,queue:[],queuedSamples:0,segments:[],words:[],partial:'',text:'',inFlight:false,ended:false,finishing:false,finalSent:false};
   t.openBy=performance.now()+30000;
   onStatus('Opening the microphone…');
   try{
    if(native)bridge.startPcm(t.id);else openBrowser(t).catch(e=>fail(t,e));
    if(current!==t)return;
    prepare().then(model=>{if(current===t){t.model=model;attachRecognizer(t);}}).catch(e=>fail(t,e));
    if(t.finishing)return;
    t.monitor=setInterval(()=>{
     if(current!==t||t.finishing)return;
     if(!t.opened){
       if(performance.now()>t.openBy)fail(t, Error('Microphone access timed out.'));
       return;
     }
     const now=performance.now();
     if(now-t.lastAudio>12000){fail(t,Error('Microphone opened but audio stopped arriving. Trying again.'));return;}
     // Start the local engines in the child's thinking pause. Never submit
     // partial words, and require a pause in captured audio.
     if(!t.warmed && t.text && t.quietSamples>=.25*t.rate && window.BoomieTurns?.chat){
      t.warmed=true;
      onQuiet();
     }
     if(pauseMode() && pauseReached(t)){finish();return;}
     if(!t.drafted && t.text && t.quietSamples>=.65*t.rate && !t.signal?.run &&
        t.queuedSamples<.18*t.rate && window.BoomieTurns?.chat){
       t.drafted=window.BoomieChat?.draftLocal?.(t.text);
     }
    },40);
    // Do not force-submit a child's words just because a timer expired.
    // The open and missing-packet watchdogs still handle hardware failure.
   }catch(e){fail(t,e);}
  }
  window.addEventListener('boomie-pcm',({detail:d})=>{
   const t=current;if(!native||!t||d.session!==t.id||t.ended)return;
   try{
    if(d.type==='ready'){opened(t,d.rate||16000);return;}
    if(d.type==='error'){fail(t,Error(d.text));return;}
    if(d.type==='end'){endCapture(t);return;}
    if(d.type!=='audio')return;
    const bytes=atob(d.audio),samples=new Float32Array(bytes.length>>>1);
    for(let i=0;i<samples.length;i++){
     const v=bytes.charCodeAt(i*2)|(bytes.charCodeAt(i*2+1)<<8);
     samples[i]=(v>=32768?v-65536:v)/32768;
    }
    capture(t,samples);
    if(current===t)bridge.ackPcm(t.id,d.frame);
   }catch(e){fail(t,e);}
  });
  return {prepare,authorize,release,start,stop,finish,get active(){return !!current;},get activityAt(){return activityAt;}};
 }
};
