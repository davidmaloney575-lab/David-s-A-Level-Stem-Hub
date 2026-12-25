import {emotionalCue,topicRequest,responseDirection} from './language-cues.js?v=3634';
export function cleanReply(text) {
  if (typeof text !== 'string') return '';
  return text.replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, '')
    .replace(/<[^>]*>/g, '').replace(/^(?:David|Assistant):\s*/i, '')
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\*+/g, '').replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
}

// Keep tiny interjections with the sentence after them, so “Wow!” is not a
// separate synthesis job followed by an awkward pause.
export function speechChunks(text, final = false, limit = 3) {
  const clean = cleanReply(text), parts = [];
  let end = 0;
  const re = /[.!?。！？]+(?:["”’']?)(?=\s|$)/g;
  for (const match of clean.matchAll(re)) {
    const stop = match.index + match[0].length;
    const part = clean.slice(end, stop).trim();
    if (/\b(?:Mr|Mrs|Ms|Dr|Prof|St|e\.g|i\.e)\.$/i.test(part) || /^\d+\.$/.test(part)) continue;
    if (part.split(/\s+/).length < 3 && !/[?？]/.test(part)) continue;
    parts.push(part); end = stop;
    if (parts.length === limit) return parts;
  }
  if (final && clean.slice(end).trim()) parts.push(clean.slice(end).trim());
  return parts.slice(0, limit);
}

export function toneFor(text) {
  if (/^(?:let[’']s (?:look together|build it together|do one word|try one small change)|you have the beginning in place|take your time|i[’']ll show you|i didn[’']t catch|listen to my idea|here[’']s a clue|your turn when you[’']re ready)/i.test(text.trim())) return 'gentle';
  return /\b(?:sad|scared|afraid|hurt|pain|cry|crying|lonely|worried|died|dead|bleeding|tired|sleepy)\b|^(?:stop|quiet)(?: please)?[.!]?$|\b(?:be quiet|keep it quiet)\b|难过|害怕|受伤|哭|累|安静/i.test(text) ? 'gentle' : 'excited';
}

export function promptFor(context, userText = '', history = []) {
  const previous=history.at(-1)?.content || '';
  let task='Answer her latest message.';
  const topic=topicRequest(userText);
  if(topic)task='Describe the requested topic directly: what it is and one useful detail. Do not merely agree to talk, repeat the invitation, or ask what she wants to know.';
  else if(previous && /^(?:why(?: is that| not)?|how come)[?!., ]*$/i.test(userText.trim()))
    task='Explain the reason for your previous answer.';
  else if(/^(?:no[ ,]|actually\b|i (?:meant|said|mean)\b|not\b)/i.test(userText.trim()))
    task='Accept her correction and use the corrected detail.';
  else if(previous && /[?？]["”’']?$/.test(previous) && !/^(?:what|why|how|who|where|when|can|do|is|are)\b/i.test(userText.trim()))
    task='She is answering your last question. Respond to her answer.';
  const story=/\b(?:tell|make up|write)\b.*\bstory\b|讲个?故事/i.test(userText);
  // Keep the common system prefix stable so the native prompt cache can reuse
  // it across ordinary answers, corrections and follow-up questions.
  return 'You are David, a friendly tiger talking with Emily. '+
    'Use correct, natural English and simple everyday words. Answer questions directly, or respond to one specific detail she shared. Do not reply with only praise. Speak as David; use you for Emily’s experiences. '+
    'You can hear her but cannot see her. Never ask for private information. Use natural contractions and punctuation for spoken English. Reply only with the words you will say. Do not include labels or acting directions. '+
    task+' '+responseDirection(userText,history)+(story?'Tell a tiny story in two short, complete sentences. ':wantsTwo(userText)?
      'Use at most two short, complete sentences to answer all parts. ':
      'Use one useful, short, complete sentence, not just an acknowledgment. Do not add a follow-up question unless you need her to clarify. ');

}

export function wantsTwo(text) {
  if(topicRequest(text))return true;
  // Leave room for reassurance and a practical next step on emotional turns.
  if(/\b(?:sad|scared|afraid|worried|worrying|lonely|hurt|hurts|bleeding|stranger|private|address)\b|\b(?:cannot|can['’]?t) find my (?:mum|mummy|mom|mommy|dad|daddy|parent)\b/i.test(text))return true;
  return /\b(?:story|stories|poem|pretend|imagine|steps|two (?:things|examples|reasons|ideas|facts|questions|sentences)|and (?:why|how|what|where|when|who))\b|故事|假装|两个/i.test(text);
}

export function descriptionReply(text) {
  const turn = text.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^(?:(?:david|boomie) )?(?:what (?:can|do) you see|(?:can|do) you see (?:it|me|that|this|my .+|the .+)|what am i (?:holding|wearing|pointing at)|what colou?r is (?:it|this|that))$/.test(turn))
    return 'I can hear you! Can you describe it to me?';
  if (/^(?:hey )?(?:look(?: (?:at )?(?:it|this|that|me|over there|here|what i (?:made|drew)|my (?:picture|drawing|painting|screen)))?|i (?:can )?see something|(?:what is|whats) (?:this|that))$/.test(turn))
    return 'Tell me what you see!';
  if (/\b(?:stop (?:talking about|mentioning)|there (?:is no|isnt a)|i (?:never|didnt) (?:say|mention))\b.*\b(?:dots?|spots?|circles?)\b/.test(turn))
    return 'Thanks for telling me. What would you like to talk about?';
  return '';
}

// Check the whole response before display, voice, replay or history.
export function groundedReply(draft, child, history = []) {
  const pretend = /\b(?:pretend|imagine|make up|tell (?:me |us )?(?:a |another )?story|write (?:me )?a (?:story|poem))\b/i;
  const followUp = /^(?:and\b|yes\b|no\b|it\b|they\b|that\b|the same\b|why\b|what (?:about|if|is it)\b|tell me more\b)/i.test(child.trim());
  const context = [child];
  if (followUp || /\b(?:it|that|them|those)\b/i.test(child)) context.push(...history.filter(turn=>turn.role==='user').slice(-1).map(turn=>turn.content));
  const topic=context.join(' ');
  if (pretend.test(topic)) return draft;
  const sees = /\b(?:I (?:can see|see|saw|spotted|noticed)|I(?:’|')m looking at) (?:a |an |your |the |that (?!you (?:said|mentioned|told))|this |it (?:now|here|there)|you (?:are |holding|wearing|have ))/i;
  const dot = /\b(?:dots?|polka[ -]?dots?|specks?)\b|\bred\b(?:[\s,\-]+\w+){0,2}[\s,\-]+(?:circles?|marks?|spots?|points?)\b/i;
  const childMentionedShape = /\b(?:dots?|dotted|polka|specks?|circles?|spots?|marks?|points?|pointillism|morse|punctuation)\b/i.test(topic);
  const inventedDot = dot.test(draft) && (!childMentionedShape || (/\bred\b/i.test(draft) && !/\bred\b/i.test(topic)));
  if (!sees.test(draft) && !inventedDot) return draft;
  return 'Tell me a little more. I’m listening!';
}

