// Compact only accidental stalls over 650 ms. Preserve normal sentence and
// emotional phrase pauses (180–360 ms), including the worker’s authored gaps.
// The voice stays at its original 24 kHz; Web Audio resamples for the device.
export function compactSilence(pcm, rate=24000) {
  const step=Math.round(rate*.01), minimum=Math.round(rate*.65), keep=Math.round(rate*.24);
  const pieces=[];let from=0,start=-1;
  function finish(end){
    if(start>=0 && end-start>=minimum){
      const left=start===0?0:end===pcm.length?Math.round(rate*.02):Math.floor(keep/2);
      const right=end===pcm.length?0:start===0?Math.round(rate*.02):keep-left;
      pieces.push(pcm.subarray(from,start+left));from=Math.max(start+left,end-right);
    }
    start=-1;
  }
  for(let at=0;at<pcm.length;at+=step){
    const end=Math.min(pcm.length,at+step);let energy=0,peak=0;
    for(let i=at;i<end;i++){const x=pcm[i];energy+=x*x;peak=Math.max(peak,Math.abs(x));}
    if(peak<.0008 && Math.sqrt(energy/(end-at))<.0002){if(start<0)start=at;}
    else finish(at);
  }
  finish(pcm.length);
  if(!pieces.length)return pcm;
  pieces.push(pcm.subarray(from));
  const result=new Float32Array(pieces.reduce((n,p)=>n+p.length,0));let at=0;
  for(const p of pieces){result.set(p,at);at+=p.length;}
  return result;
}
