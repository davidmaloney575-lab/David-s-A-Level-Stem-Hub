import {emotionalCue,topicRequest} from './language-cues.js?v=3634';
// Speech cues belong to the renderer. Keep them out of captions and chat history.
const danger = /\b(?:hurt(?:ing|s)?|pain(?:ful)?|blood|bleed(?:ing|s)?|unsafe|danger|sick|injur(?:y|ed)|die[sd]?|dead|dying|kill(?:ing)?|(?:hit|bit|pushed|kicked) me|i(?: am|'?m) lost|i need help|can(?:not|'?t) breathe|trouble breathing|trusted (?:adult|grown-up))\b|受伤|生病|疼|流血|危险|不能呼吸|死/i;
const comfort = /\b(?:sad(?:ness)?|upset|unhappy|lonely|scared|scary|frightened|afraid|worried|worry|nervous|anxious|angry|mad|cry(?:ing)?|cried|tears|miss (?:my|mom|mum|dad)|lost my|bull(?:y|ied|ying)|bad dream|nightmare|not happy|feel bad|not okay|nobody likes|mean to me|terrified|missing my|wanna cry|want to cry)\b|伤心|难过|不开心|害怕|不舒服|担心|哭|生气|想妈妈|想爸爸/i;
const quiet = /\b(?:whisper(?:ing|ed)?|speak (?:softly|quietly)|quiet voice|hush|sh+h+)\b|小声|轻声|悄悄/i;
const laugh = /\b(?:please (?:laugh|giggle)|(?:can|will|could|would) you (?:please )?(?:laugh|giggle)|(?:let'?s|we can) (?:laugh|giggle)|(?:laugh|giggle) (?:with me|please|for me)|(?:make|do) (?:a |your )?(?:laugh|giggle)|make (?:a |your )?(?:laughing|giggling) sound)\b|^(?:laugh|giggle)[!,.? ]*$|笑一个|笑一下|一起笑/i;
const negative = /\b(?:don'?t|do not|no|stop|never|can'?t|cannot|not)\b/i;
const celebrate = /\b(?:i|we) (?:just |finally |really |already |can |could |have )*(?:won|did it|made it|made|built|finished|learned|learnt|drew|painted|solved|scored|got (?:it|a|my)|passed|am proud|am happy|feel happy)\b|\b(?:i'm happy|hooray|yay|great job|well done|you did it|congratulations|so proud|so happy|excited)\b|成功|做到了|赢了|太棒了|开心|高兴/i;
const wonder = /\b(?:wow|whoa|oh my|amazing|surprise|guess what|can you believe|no way)\b|哇|惊喜|猜猜/i;
const normalize = v => typeof v === 'string' ? v.trim().replace(/[’‘]/g,"'") : '';
function hint(child) {
  if (danger.test(child)) return 'neutral';
  if (comfort.test(child)) return 'sad';
  if (quiet.test(child) && !negative.test(child)) return 'whisper';
  if (laugh.test(child) && !negative.test(child) && !/\b(?:laugh|giggle) at\b|别笑|不要笑/i.test(child)) return 'laugh';
  if (celebrate.test(child) && !negative.test(child)) return 'happy';
  if (wonder.test(child)) return 'surprised';
  return 'neutral';
}

export function emotionPrompt(userText) {
  // Small models may copy full examples or answer once for every listed tone.
  // Offer two suitable choices and let the model pick as it writes the reply.
  const child = normalize(userText);
  if (danger.test(child)) {
    // The app has its own fixed adult-help response. Also keep the prompt
    // gentle in case a partial transcript reaches generation before that guard.
    if (/\b(?:i|me|my|we|us|our)\b|我/i.test(child) && !/\bi need help\b/i.test(child))
      return ' Start your reply with <neutral> or <sad> then gently tell the child to ask a trusted adult for help.';
    return ' Start with <neutral> or <sad>. Answer gently, without jokes.';
  }
  const request = hint(child);
  const options = request === 'sad' ? '<sad> or <neutral>' :
    request === 'whisper' ? '<whisper> or <neutral>' :
    request === 'surprised' ? '<surprised> or <happy>' :
    request === 'happy' || request === 'laugh' ? '<happy> or <surprised>' :
    '<neutral> or <happy>';
  if (request === 'sad' || request === 'whisper')
    return ' Start your reply with '+options+' then a space and your answer. No other tags.';
  return ' Start your reply with one fitting tone tag, '+options+'.'+
    (request === 'laugh' ? ' Add [laugh] once.' : '')+
    ' Then give your answer. No more tags.';
}

export function stripTags(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,' ')
    .replace(/&lt;/gi,'<').replace(/&gt;/gi,'>')
    .replace(/<think\b[^>]*>[\s\S]*?(?:<\/think>|$)/gi,' ')
    // LFM sometimes closes a tone tag instead of writing the final period.
    // A partial sentence with no closing marker stays incomplete.
    .replace(/([\p{L}\p{N}])\s*<\/(?:happy|sad|surprised|neutral|whisper)(?:[>\]]|(?=\s*\[laugh\]|$))(?!\s*[.,!?。！？])/giu,'$1. ')
    .replace(/\n\s*(?:your answer is|the answer should be|voice tag:|mood:|tag:)\s+[^\n]+/gi,' ')
    .replace(/<[^>]*(?:>|$)|\[[^\]]*(?:\]|$)|\{[^}]*(?:\}|$)/g,' ')
    .replace(/\((?:laugh(?:ing|s)?|giggle(?:s)?|whisper(?:s)?|happy|sad|neutral|surprised|angry|fear)\)/gi,' ')
    .replace(/\*(?:laughs?|giggles?|shouts?|whispers?|sighs?|smiles?)\*/gi,' ')
    .replace(/^(?:happy|sad|angry|surprised|neutral|whisper|fear|laugh)>\s*/i,'')
    .replace(/[*_`#<>\[\]{}]+/g,' ')
    .replace(/\s+([.,!?。！？])/gu,'$1')
    .replace(/\s+/g,' ').trim()
    .replace(/^(?:David|Assistant|Reply|Answer):\s*/i,'')
    .replace(/^(?:(?:mood|tone|voice|emotion)\s*:\s*)?(?:happy|sad|angry|surprised|neutral|whisper|fear|laugh)\s*[:>\-]\s*/i,'');
}

export function getEmotion(raw, child, clean, history = []) {
 const cue=emotionalCue(child,history), answer=normalize(clean || stripTags(raw));
 if(cue.intent==='comfort')return 'sad';
 if(cue.intent==='quiet')return 'whisper';
 if(cue.intent==='support')return 'neutral';
 const text=normalize(child);
 if(laugh.test(text) && !negative.test(text) && !/\b(?:laugh|giggle) at\b/.test(text))return 'laugh';
 if(cue.mood!=='neutral')return cue.mood;
 if(topicRequest(child))return 'neutral';
 // Do not let reply words (e.g. "You are not scared now") override the child's meaning.
 const replyCue=emotionalCue(answer);
 return replyCue.intent==='celebrate'?'happy':replyCue.intent==='wonder'?'surprised':'neutral';
}
