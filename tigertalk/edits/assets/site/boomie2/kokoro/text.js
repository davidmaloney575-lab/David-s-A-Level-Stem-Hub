/** American English pronunciation for short TigerTalk replies. Also used offline
 * to render the starter clips so their pace and pronunciations match the worker. */
(() => {
'use strict';
const tones = {
 happy: [1.04, .20], sad: [.93, .32], neutral: [1, .22],
 surprised: [1.01, .27], whisper: [.94, .30], laugh: [1.04, .22]
};
const digits='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const tens='zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
function spell(n) {
 if(n<20) return digits[n];
 for(const [scale,word] of [[1000,'thousand'],[100,'hundred'],[10,'']])
  if(n>=scale) return (word ? spell(Math.floor(n/scale))+' '+word : tens[Math.floor(n/10)]) + (n%scale ? ' '+spell(n%scale) : '');
}
function numbers(n) {
 if(n.length>6 || (n[0]==='0' && n.length>1)) return Array.from(n,d=>digits[Number(d)]).join(' ');
 return spell(Number(n));
}
function normalize(text) {
 return String(text).normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
  .replace(/<[^>]*>|\[[^\]]*\]/g,' ').replace(/[‘’]/g,"'").replace(/…|\.{2,}|[—–;:]/g,',')
  .replace(/[。]/g,'.').replace(/，/g,',').replace(/！/g,'!').replace(/？/g,'?')
  .replace(/\b(dr|mr|mrs|ms|prof)\./gi,(_,s)=>({dr:'doctor',mr:'mister',mrs:'missus',ms:'miz',prof:'professor'}[s.toLowerCase()]))
  .replace(/&(?!\w+;)/g,' and ').replace(/%/g,' percent ').replace(/\+/g,' plus ').replace(/=/g,' equals ')
  .replace(/(\d),(?=\d{3}\b)/g,'$1').replace(/(\d)\.(\d+)/g,(_,s,d)=>s+' point '+Array.from(d,c=>digits[Number(c)]).join(' '))
  .replace(/\d+/g,n=>' '+numbers(n)+' ').replace(/\s+/g,' ').trim();
}
// An infrequent name or new word can fall outside the lexicon. Try common
// letter combinations before resorting to single-letter sounds.
const rules={tion:'ʃən',sion:'ʒən',tch:'ʧ',igh:'I',dge:'ʤ',air:'ɛɹ',ear:'ɪɹ',ough:'ʌf',ch:'ʧ',sh:'ʃ',th:'θ',ng:'ŋ',ph:'f',ck:'k',qu:'kw',ai:'A',ay:'A',ea:'i',ee:'i',ie:'i',oo:'u',ou:'W',ow:'W',oa:'O',oi:'Y',oy:'Y',or:'ɔɹ',er:'əɹ',ar:'ɑɹ',ir:'ɜɹ',ur:'ɜɹ',wh:'w',wr:'ɹ',kn:'n',a:'æ',b:'b',c:'k',d:'d',e:'ɛ',f:'f',g:'ɡ',h:'h',i:'ɪ',j:'ʤ',k:'k',l:'l',m:'m',n:'n',o:'ɑ',p:'p',q:'k',r:'ɹ',s:'s',t:'t',u:'ʌ',v:'v',w:'w',x:'ks',y:'j',z:'z'};
const letters='ˈA bˈi sˈi dˈi ˈi ˈɛf ʤˈi ˈAʧ ˈI ʤˈA kˈA ˈɛl ˈɛm ˈɛn ˈO pˈi kjˈu ˈɑɹ ˈɛs tˈi jˈu vˈi dˈʌbəljˌu ˈɛks wˈI zˈi'.split(' ');
function names(s) {return Array.from(s,c=>letters[c.charCodeAt(0)-97]).join(' ');}
function fallback(s) {
 s=s.replace(/'/g,'').replace(/([^aeiouy])\1+/g,'$1');
 if(!/[aeiouy]/.test(s))return names(s);
 let out='';
 while(s){
  const special = /^c[eiy]/.test(s)?'s':/^g[eiy]/.test(s)?'ʤ':s==='e'&&out.length>2?'':s==='y'?'i':null;
  if(special!==null){out+=special;s=s.slice(1);continue;}
  let match='';
  for(let n=Math.min(4,s.length);n;n--){const piece=s.slice(0,n);if(rules[piece]){match=piece;break;}}
  out+=rules[match]||'';s=s.slice(match.length||1);
 }
 return out.replace(/[aæɪəiɑeɛuʌɔɜAIOYW]/,'ˈ$&');
}
function create(lexicon) {
 // Retain one sorted string rather than 175,000 JS objects on a phone.
 function lookup(key) {
  let lo=0,hi=lexicon.length;
  while(lo<hi){
   const pos=(lo+hi)>>>1;
   const start=lexicon.lastIndexOf('\n',pos-1)+1;
   const tab=lexicon.indexOf('\t',start),end=lexicon.indexOf('\n',tab);
   if(tab<0||end<0)break;
   const word=lexicon.slice(start,tab);
   if(word===key) return lexicon.slice(tab+1,end);
   if(word<key) lo=end+1;else hi=start;
  }
  return '';
 }
 function word(w,next) {
  const key=w.toLowerCase();
  if(w.length===1 && !['a','i'].includes(key))return names(key);
  if(/^(ABC|ABCs|TV|DVD|USA|UK|AI|ABCDEF|UFO|VIP|DJ|PC|ABCXYZ|GPS)$/.test(w))return names(key);
  if(key==='the')return /^(?:[aeio]|u(?!n[iy])|hour|honest)/i.test(next)?'ði':'ðə';
  if(key==='to' && next)return /^[aeiou]/i.test(next)?'tʊ':'tə';
  if(key==='i')return 'ˈI';
  if(key==='can' && next)return 'kæn';
  if(key==='was' && next)return 'wəz';
  const phonemes = lookup(key);
  if(phonemes)return phonemes;
  if(key.length>1 && key.endsWith('s')) {
   const base=lookup(key.replace(/'?s$/,''));
   if(base)return base+(/[szʃʒʧʤ]$/.test(base)?'ɪz':/[ptkfθ]$/.test(base)?'s':'z');
  }
  if(key.endsWith('ing')){const base=lookup(key.slice(0,-3))||lookup(key.slice(0,-3)+'e');if(base)return base+'ɪŋ';}
  return fallback(key);
 }
 function split(text,mood='neutral'){
  const [speed,pause]=Object.hasOwn(tones,mood)?tones[mood]:tones.neutral;
  const tokens=normalize(text).match(/[A-Za-z]+(?:'[A-Za-z]+)*|[,!?.]+/g)||[];
  const parts=[];let group='',count=0;
  function finish(mark,gap=pause){
   const body=group.trim().replace(/[, ]+$/,'');
   if(!body)return;
   if(mark==='!' && (mood==='whisper'||mood==='sad'))mark='.';
   // Keep question intonation and phrase-final settling in synthesis.
   const settling=mark===','?.995:mark==='?'?.97:.98;
   parts.push({phones:body+mark,speed:speed*settling,gap});
   group='';count=0;
  }
  for(let i=0;i<tokens.length;i++){
   const tok=tokens[i];
   if(/^[,.!?]/.test(tok)){
    if(/[.?!]/.test(tok))finish(tok.includes('?')?'?':tok.includes('!')?'!':'.');
    else if(group.length>=42)finish(',',pause*.55);
    else if(group&&!group.endsWith(','))group+=',';
    continue;
   }
   const next=tokens[i+1]||'';
   const phones=word(tok,/^[A-Za-z]/.test(next)?next:'');
   if(!phones||phones.length>100)continue;
   const limit=parts.length?180:76,words=parts.length?30:12;
   if(group && (group.length+phones.length>limit || count>=words)) finish(',',pause*.48);
   group+=(group?' ':'')+phones;
   count++;
  }
  finish('.');
  if(parts.length)parts[parts.length-1].gap=0;
  return parts;
 }
 return {split,lookup};
}
globalThis.SantaText={create,tones};
})();
