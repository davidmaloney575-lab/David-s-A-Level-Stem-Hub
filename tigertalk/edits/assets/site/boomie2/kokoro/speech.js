/* TigerTalk Free Talk. All speech data and runtime files are bundled with the app.
 * The signed application contains a single US-English voice, am_santa.
 */
'use strict';
importScripts('./text.js?v=3634');
const here = name => new URL(name, self.location.href).href;
const sampleRate = 24000;
const MODEL_BYTES = 92361116;
async function fetchFile(name, kind='arrayBuffer'){
 const response = await fetch(here(name), {cache:'force-cache'});
 if(!response.ok)throw Error('Cannot load voice asset: '+name);
 return response[kind]();
}
async function readModel(){
 // Keep each Android asset stream small and avoid building a second full buffer.
 const bytes=new Uint8Array(MODEL_BYTES);
 let offset=0;
 for(let i=0;i<12;i++){
  const part= new Uint8Array(await fetchFile('model-'+String(i).padStart(2,'0')+'.bin'));
  bytes.set(part,offset);
  offset+=part.length;
 }
 if(offset!==MODEL_BYTES)throw Error('Model bundle incomplete');
 return bytes;
}
function trim(wav,gap){
 let first=0,after=wav.length;
 while(first<after && Math.abs(wav[first])<.003)first++;
 while(after>first && Math.abs(wav[after-1])<.003)after--;
 if(after<=first)throw Error('Empty voice output');
 first=Math.max(0,first-Math.round(.012*sampleRate));
 after=Math.min(wav.length,after+Math.round(.02*sampleRate));
 const chunk=new Float32Array(after-first);
 chunk.set(wav.subarray(first,after));
 for(let i=0;i<Math.min(120,(after-first)>>1);i++){
  chunk[i]*=i/120;
  chunk[after-first-1-i]*=i/120;
 }
 return chunk;
}
async function webVoice(){
 const ort=await import('./ort.js');
 ort.env.logLevel='error';
 ort.env.wasm.numThreads=1;
 ort.env.wasm.proxy=false;
 // This also works if the Android asset loader serves Wasm as octet-stream.
 const [model,binary,speaker,tokens]=await Promise.all([
  readModel(), fetchFile('ort.wasm'), fetchFile('am_santa.bin'),fetchFile('tokenizer.json','json')
 ]);
 ort.env.wasm.wasmBinary=new Uint8Array(binary);
 const voice = new Float32Array(speaker);
 if(voice.length!==510*256)throw Error('Voice bundle incomplete');
 const session=await ort.InferenceSession.create(model,{
  executionProviders:['wasm'],executionMode:'sequential',graphOptimizationLevel:'all',
  enableCpuMemArena:false,enableMemPattern:false,logSeverityLevel:3
 });
 delete ort.env.wasm.wasmBinary;
 const {split}=SantaText.create(await fetchFile('us.txt','text'));
 const vocab=tokens.model.vocab;
 async function render({phones,speed,gap}){
  const ids=Array.from(phones,ch=>vocab[ch]).filter(Number.isInteger);
  if(!ids.length||ids.length>510)throw Error('Unsupported speech input');
  const start=(ids.length-1)*256;
  const feeds={
   input_ids:new ort.Tensor('int64',BigInt64Array.from([0,...ids,0],BigInt),[1,ids.length+2]),
   style:new ort.Tensor('float32',voice.subarray(start,start+256),[1,256]),
   speed:new ort.Tensor('float32',Float32Array.of(speed),[1])
  };
  let out;
  try{
   out=await session.run(feeds);
   return trim(out.waveform.data,gap);
  }finally{
   out?.waveform?.dispose();
   Object.values(feeds).forEach(t=>t.dispose());
  }
 }
 return {render,split};
}
let seq=0, waiting;
function callAndroid(tokens=[],speed=1){
 return new Promise((resolve,reject)=>{
   if(waiting)waiting.reject(Error('Superseded'));
   waiting={seq:++seq,resolve,reject};
   postMessage({type:'render-android',tokens,speed,seq});
 });
}
async function load(){
 if(!new URL(self.location.href).searchParams.has('android'))return webVoice();
 let web;
 function fallback(){
   if(!web){
     postMessage({type:'use-web'});
     web=webVoice();
   }
   return web;
 }
 try{
  const [,lexicon,tokens]=await Promise.all([callAndroid(),fetchFile('us.txt','text'),fetchFile('tokenizer.json','json')]);
  const {split}=SantaText.create(lexicon);
  const vocab=tokens.model.vocab;
  return {split,async render(part){
    if(!web){
      const before=current;
      try{
        const ids=Array.from(part.phones,ch=>vocab[ch]).filter(Number.isInteger);
        if(!ids.length)throw Error('No phonemes');
        const bytes=atob(await callAndroid(ids,part.speed));
        if(!bytes.length||bytes.length%2)throw Error('Bad PCM');
        const a=new Float32Array(bytes.length/2);
        for(let j=0;j<a.length;j++){
          const x=bytes.charCodeAt(j*2)+(bytes.charCodeAt(j*2+1)<<8);
          a[j]=(x>=32768?x-65536:x)/32768;
        }
        return trim(a,part.gap);
      }catch(e){if(current!==before)throw e}
    }
    return (await fallback()).render(part);
  }};
 }catch{return fallback()}
}
let current=null;
const boot=load().then(value=>{
 postMessage({type:'ready'});
 return value;
},error=>{
 postMessage({type:'error',reason:'init',message:String(error.message||'Could not load speech').slice(0,180)});
 return null;
});
async function speak(job){
 const voice=await boot;
 if(!voice||current!==job)return;
 const {id,text,mood}=job;
 try{
  const parts=voice.split(text,mood);
  if(!parts.length)throw Error('No words');
  for(const part of parts){
   if(current!==job)return;
   const pcm=await voice.render(part);
   // WASM inference is synchronous. Let a queued stop or new turn supersede it.
   await new Promise(resolve=>setTimeout(resolve,0));
   if(current!==job)return;
   postMessage({type:'audio',pcm,id},[pcm.buffer]);
  }
  postMessage({type:'end',id});
 }catch(error){
  if(current===job)postMessage({type:'error',reason:'render',id});
 }finally{
  if(current===job)current=null;
 }
}
self.onmessage=({data})=>{
 if(data?.type==='android-result'){
  if(!waiting||data.seq!==waiting.seq)return;
  const promise=waiting;waiting=null;
  if(data.ok)promise.resolve(data.result);else promise.reject(Error('Native voice unavailable'));
  return;
 }
 if(data?.type==='stop'){
  if(current?.id===data.id)current=null;
 }else if(data?.type==='speak'){
  current={id:data.id,text:data.text,mood:data.mood};
  speak(current);
 }
};
