// Conservative text cues, not a claim to know the child's feelings.
// Only a short, dependent follow-up inherits the last child's cue.
const normalize = text => String(text || '').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
export function topicRequest(text) {
 const s=String(text||'').trim();
 const m=s.match(/^(?:(?:please|david)[, ]+)?(?:let['’]?s (?:talk|chat|learn)(?: more)? about|(?:can|could) (?:we|you) (?:talk|chat|tell me|teach me) about|(?:tell|teach) me (?:more )?about|what (?:is|are))\s+(.+?)[.!?。！？]*$/i);
 return m ? m[1].replace(/[.!?。！？]+$/,'').trim().slice(0,120) : '';
}
export function emotionalCue(text,history=[]) {
 let s=normalize(text);
 if (/^(?:yes|yeah|still|a little|a bit|very|really|it does|i do|me too)[.!? ]*$/.test(s)) {
  const previous=history.filter(x=>x.role==='user').at(-1)?.content;
  if(previous)s=normalize(previous);
 }
 // Scope negation to the feeling phrase, never delete a later contrasting clause.
 const denied=/\b(?:not|never|no longer|don't feel|do not feel|isn't|aren't|wasn't)\s+(?:(?:very|really|so|at all|feeling)\s+)*(?:sad|scared|afraid|worried|angry|upset|lonely|tired|sleepy|happy|excited|hurt|hurting)\b/g;
 s=s.replace(/\b(?:not|never|no longer|don't feel|do not feel)\s+(?:(?:very|really|so|feeling)\s+)*happy\b/g,'unhappy');
 s=s.replace(denied,' ').replace(/不(?:再)?(?:害怕|难过|伤心|生气|开心|高兴|累)/g,' ');
 const question=!!topicRequest(s) && !/\b(?:i|my|me|we|our)\b|我/.test(s);
 if(question)return {mood:'neutral',tone:'excited',intent:'explain',intensity:.25};
 if(/\b(?:whisper|speak softly|be quiet|keep it quiet|quiet please|stop talking|hush)\b|^(?:stop|quiet)[.! ]*$|小声|安静/.test(s) && !/\b(?:don't|do not|stop) whisper\b/.test(s))return {mood:'whisper',tone:'gentle',intent:'quiet',intensity:.2};
 if(/\b(?:sad|upset|unhappy|lonely|scared|afraid|worried|nervous|angry|frustrated|crying|miss my|can't do it|cannot do it|too hard|nobody likes me|hurt|hurting|pain|bleeding|sick)\b|伤心|难过|不开心|害怕|担心|生气|哭|受伤|疼/.test(s))return {mood:'sad',tone:'gentle',intent:'comfort',intensity:.35};
 if(/\b(?:tired|sleepy|bedtime|take your time|try one small|try again|let's look together|i'll show you)\b|困|累|慢慢/.test(s))return {mood:'neutral',tone:'gentle',intent:'support',intensity:.2};
 if(/\b(?:i did it|we did it|i won|i finished|i made|i built|i solved|i'm happy|i am happy|excited|yay|hooray|well done|great job|proud of you)\b|做到了|开心|高兴|成功/.test(s))return {mood:'happy',tone:'excited',intent:'celebrate',intensity:.75};
 if(/\b(?:wow|whoa|guess what|surprise|amazing)\b|哇|惊喜/.test(s))return {mood:'surprised',tone:'excited',intent:'wonder',intensity:.55};
 return {mood:'neutral',tone:'excited',intent:'answer',intensity:.25};
}
export function responseDirection(text,history=[]) {
 const cue=emotionalCue(text,history);
 if(cue.intent==='comfort')return 'Respond calmly to the feeling she expressed, then offer one small helpful step. Do not celebrate, tease, or claim you can see her. ';
 if(cue.intent==='support')return 'Be patient and encouraging; suggest one small step without exaggerated praise. ';
 if(cue.intent==='quiet')return 'Use a short, calm reply. ';
 if(cue.intent==='celebrate')return 'Briefly celebrate the specific achievement she described. ';
 return '';
}
