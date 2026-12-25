import {stripTags} from './emotion.js?v=3634';
import {cleanReply,speechChunks,wantsTwo} from './conversation.js?v=3634';

export const clarification = "I didn't quite understand. Can you say it another way?";
// Keep whole turns. Taking the last 150 characters used to cut off subjects,
// negations and the beginnings of questions before the model saw them.
export function recentHistory(history) {
  const pairs=[];
  for(let i=history.length-2;i>=0 && pairs.length<6;i-=2){
    const user=history[i],reply=history[i+1];
    if(user?.role!=='user'||reply?.role!=='assistant')break;
    if(String(user.content).length>600||String(reply.content).length>600)break;
    pairs.unshift({role:'user',content:String(user.content)},{role:'assistant',content:String(reply.content)});
  }
  return pairs;
}

export function plainReply(raw) {
  return cleanReply(stripTags(raw)).replace(/^["“]([\s\S]*)["”]$/,'$1').trim();
}

// These are rejection checks, not a claim to parse all English grammar.
// Reject an incomplete or obviously damaged reply instead of reading it out.
export function usableReply(raw) {
  const text=plainReply(raw);
  const sentences=speechChunks(text,true,Infinity);
  if(!/[a-z]/i.test(text)||text.length>420||sentences.length>2||!/[.!?]["”’']?$/.test(text))return '';
  if(/(?:^|[.!?]\s+)(?:assistant|user|child|system|david|emily|reply|answer|corrected(?: text| reply)?|review|mood|tone)\s*:|<\||\|>|[{}]|\b(?:system prompt|language model|as an ai)\b/i.test(text))return '';
  if(/\b(?:you|we|they)\s+(?:has|is|was)\b|\bI\s+(?:has|is|are)\b|\b(?:he|she|it)\s+(?:have|are)\b|\bwhat\s+is\s+their\s+names\b|\bwhat did you colou?r it\b/i.test(text))return '';
  if(/(?:^|[.!?]\s+)(?:my|your|the|a|an|his|her|our|their)\s+(?:dog|cat|tiger|boat|toy|rabbit|kite|teddy|dinosaur|bird|car|tower)\s+(?:are|have|were)\b/i.test(text))return '';
  if(/\b(\w+)(?:\s+\1){2,}\b/i.test(text))return '';
  if(sentences.some(s=>/\b(?:a|an|the|and|or|because|with|to|from|your|my|their|our)\s*[.!?]$/i.test(s)))return '';
  if(sentences.some(s=>/^(?:the|a|an|my|your|our|their|his|her)\s+(?:\w+\s+){1,3}(?:is|are|was|were)[.!?]$/i.test(s)))return '';
  const keys=sentences.map(s=>s.toLowerCase().replace(/[^a-z0-9]/g,''));
  if(new Set(keys).size!==keys.length)return '';
  return text;
}

export async function generateReviewedReply(engine,messages,isCurrent,timing={}) {
  const sentenceLimit=wantsTwo(messages.at(-1)?.content||'')?2:1;
  const acknowledgment=/^(?:that(?:’s|'s| is)(?: so| really| very)? (?:fun|cool|nice|great|interesting|scary|sad|a good question)|that sounds(?: really| very| so)? (?:fun|cool|nice|great|interesting|tough|hard|scary)|i understand|i(?:’m|'m| am) sorry to hear that)[.!]$/i;
  async function collect(input,earlyStop=false){
    if(!isCurrent())return '';
    let raw='';
    const stream=await engine.chat.completions.create({messages:input,stream:true,max_tokens:80});
    for await(const part of stream){
      if(!isCurrent())return '';
      const token=part.choices?.[0]?.delta?.content||'';
      if(!token)continue;
      if(timing.firstTokenMs===null)timing.firstTokenMs=performance.now()-timing.started;
      raw+=token;
      if(earlyStop && /[.!?]\s*$/.test(raw)){
        const parts=speechChunks(plainReply(raw),false,Infinity);
        const limit=sentenceLimit===1&&acknowledgment.test(parts[0]||'')?2:sentenceLimit;
        if(parts.length>=limit)return parts.slice(0,limit).join(' ');
      }
    }
    return plainReply(raw);
  }
  const raw=await collect(messages,true);
  if(!isCurrent())return '';
  const draft=plainReply(raw);
  if(!/[a-z]/i.test(draft))return clarification;
  // Exactly one model request. Local checks never launch an editing pass.
  return usableReply(draft) || clarification;
}
