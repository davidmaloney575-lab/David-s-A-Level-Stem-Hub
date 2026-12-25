// Compatibility for existing lesson and standalone-reader entry points.
// They share the same engine and cancellation state as Free Talk.
import {speakSanta,prepareSanta,releaseSanta,stopAll} from './santa.js?v=3634';
export const prepareVoice=prepareSanta;
export const releaseNarrator=releaseSanta;
export const stopVoice=stopAll;
export function speakDavid(text,epoch,mood='neutral',rate=1,onStart,valid=()=>!document.hidden){
  return speakSanta(text,epoch,mood,rate,onStart,valid);
}
