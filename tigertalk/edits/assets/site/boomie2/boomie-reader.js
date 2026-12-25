import {speakDavid,stopVoice,prepareVoice} from './character-voice.js?v=3634';
import {stripTags} from './emotion.js?v=3634';
const el=id=>document.getElementById(id),read=el('read'),stop=el('stop'),status=el('readStatus'),input=el('readText');
let epoch=0;
function reset(){
 epoch=Math.max(epoch+1,Number(window.BoomieAndroid?.newSpeechEpoch?.()||0));
 stopVoice(epoch);read.disabled=false;stop.disabled=true;status.textContent='';
}
read.onclick=async()=>{
 reset();const turn=epoch,text=stripTags(input.value);
 if(!text){input.focus();return;}
 read.disabled=true;stop.disabled=false;status.textContent='Loading David…';
 const valid=()=>turn===epoch&&!document.hidden;
 try{
  await speakDavid(text,turn,el('feeling').value,1,()=>{if(valid())status.textContent='Reading aloud…';},valid,false);
  if(valid())status.textContent='';
 }catch(e){if(valid())status.textContent='Tap Read aloud to try again.';}
 finally{if(valid()){read.disabled=false;stop.disabled=true;}}
};
stop.onclick=reset;
el('feeling').onchange=reset;
document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()});
prepareVoice().catch(()=>{});
