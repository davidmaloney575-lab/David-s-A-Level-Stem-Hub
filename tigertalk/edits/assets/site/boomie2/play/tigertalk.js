'use strict';
(() => {
 const rooms=window.BoomieTrailRooms, levels=window.BoomieTrailLevels, cards=window.BoomieTrailCards, stories=window.TigerStories;
 const ages=[['early','Early years · with an adult','Use play and family routines. Invite pointing and imitation.'],['school','School age · 6–11','Use school, friendships and real-life discoveries.'],['teen','Teen · 12–17','Speak to a teenager as a peer. Use clubs, design, music and independent projects. Avoid nursery language.']];
 const storyShelf=id=>age()[0]==='teen' && window.TigerTeenStories[id]?window.TigerTeenStories[id]:stories[id];
 const storyTrack=id=>age()[0]==='teen'&&window.TigerTeenStories[id]?'-teen-story-':'-story-';
 const key='tigertalk.family.v1',voice=window.BoomieTurns;
 const initial={level:'pre',age:'early',speed:1,goal:3,done:{},recent:[]};
 let family;try{family={...initial,...JSON.parse(localStorage.getItem(key)||'{}')};}catch{family={...initial};}
 const level=()=>levels.find(l=>l[0]===family.level)||levels[0], age=()=>ages.find(a=>a[0]===family.age)||ages[0];
 const rate=()=>[.75,1,1.25].includes(+family.speed)?+family.speed:1;
 const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;};
 const btn=(txt,fn,cls)=>{const b=el('button',txt,cls);b.type='button';b.onclick=fn;return b;};
 function save(){try{localStorage.setItem(key,JSON.stringify(family));}catch{}window.dispatchEvent(new Event('tiger-preferences'));}
 function select(label,options,selected,change,id){
  const wrap=el('label',label,'tigerSelect'),s=el('select');s.id=id;
  for(const [value,name] of options)s.append(new Option(name,value));
  s.value=String(selected);s.onchange=()=>change(s.value);wrap.append(s);return wrap;
 }
 function sync(){const old=document.getElementById('level');if(old){old.value=String(level()[4]);old.dispatchEvent(new Event('change'));}}
 function settings(container){
  const hint=el('p',level()[2],'tigerDescriptor');
  container.append(select('English level · 英语水平',levels,family.level,v=>{family.level=v;save();sync();hint.textContent=level()[2];},'tigerLevel'),hint,
   select('Age group · 年龄',ages,family.age,v=>{family.age=v;save();},'tigerAge'),
   select('Daily goal · 每日目标',[[1,'1 activity'],[3,'3 activities'],[5,'5 activities']],family.goal,v=>{family.goal=+v;save();},'tigerGoal'));
 }
 const today=()=>window.BoomieRewards.day(new Date());
 function daily(rewards){return rewards?.lastDay===today()?(rewards.keys||[]).length:0;}
 function report(container,rewards){
  const wrap=el('div',undefined,'tigerReport');
  const streak=rewards.lastDay>=today()-1?(rewards.days||0):0;
  wrap.append(el('h3','Practice this week'),el('p',streak+' day streak · '+Math.min(daily(rewards),family.goal)+' / '+family.goal+' today'));
  const last=(family.recent||[]).filter(r=>r.day>today()-7);
  for(const kind of ['Read','Listen','Speak'])wrap.append(el('p',kind+' · '+last.filter(r=>r.kind===kind).length+' completed'));
  if(last.length)wrap.append(el('strong','Latest practice'),el('p',last[0].title+' · '+last[0].level.toUpperCase()));
  container.append(wrap);
 }
 const pictureFor={boat:'cork',cork:'cork',water:'jug',cup:'jug',jug:'jug',leaf:'lens',seed:'seed',pot:'seed',bridge:'bridge',plank:'bridge',block:'tower',cube:'shapes',tile:'shapes',drum:'drum',gear:'gears',robot:'robot',stone:'balance',rock:'balance',balance:'balance',ruler:'ruler',bowl:'bowl',batter:'bowl',whisk:'bowl',sponge:'sponge',bead:'beads',paint:'palette',ramp:'ramp',wheel:'wheelset',root:'roots',drop:'pipette',circuit:'circuit'};
 const emoji={boat:'⛵',cup:'🥛',leaf:'🍃',cube:'🧊',hat:'🧢',sock:'🧦',shoe:'👟',coat:'🧥',car:'🚗',stick:'🪵',baby:'👶',cat:'🐈',salt:'🧂',soup:'🍲',water:'💧',note:'📝',clock:'🕰️',lemon:'🍋',telescope:'🔭',window:'🪟',door:'🚪',bird:'🐦',duck:'🦆',tree:'🌳',flower:'🌻',stone:'🪨',rock:'🪨',robot:'🤖',seed:'🌱',sun:'☀️',moon:'🌙',triangle:'🔺',bear:'🐻',mouse:'🐭',rabbit:'🐇',flag:'🚩',drum:'🥁',gear:'⚙️',box:'📦',chair:'🪑',bowl:'🥣',rain:'🌧️',book:'📖',hand:'✋',ball:'⚽',egg:'🥚',frog:'🐸',blue:'🔵',red:'🔴',green:'🟢',yellow:'🟡',orange:'🟠',tiger:'🐯',bell:'🔔',magnet:'🧲',milk:'🥛',ice:'🧊',circle:'🟣',heart:'❤️',star:'⭐'};
 const stem=w=>({leaves:'leaf',mice:'mouse',feet:'foot',boxes:'box'}[w.toLowerCase()]||w.toLowerCase().replace(/(?:ies|s)$/g,m=>m==='ies'?'y':''));
 const artBase=new URL('./props/',document.currentScript.src);
 function imageFor(word,scene){
  const w=stem(word);if(emoji[w]){const pic=el('img');pic.src=new URL('../picture-glosses/'+w+'.png',artBase).href;pic.alt=w;return pic;}
  const prop=pictureFor[w]||Object.values(window.BoomieRoomWords||{}).flat().find(a=>a.word===w)?.prop;
  const img=el('img');img.src=prop?new URL(prop+'.png',artBase):scene;img.alt=prop?w+' in context':'Illustration of the scene containing '+word;return img;
 }
 let readingPage=0;
 let player,glossDone,context=null,hub='menu',section='Read',item=0,familyPage=0,wasHeard=false,completed=false,choiceOrder=[],message='',screenCall=0;
 function stopAudio(){if(player){const old=player;player=null;old.stop();}}
 function leave(){screenCall++;stopAudio();glossDone?.();context=null;}
 function picture(word,scene,onClose){
  glossDone?.();stopAudio();voice.clear();const opener=document.activeElement;
  const dlg=el('dialog',undefined,'tigerGloss');dlg.setAttribute('aria-label','Picture word help');const title=el('h2',word);
  let hearing=false;const close=()=>dlg.close();dlg.onclose=()=>{if(hearing)window.BoomieChat?.cancel();dlg.remove();glossDone=null;opener?.focus({preventScroll:true});onClose?.();};
  dlg.append(title,imageFor(word,scene||new URL('jug.png',artBase).href),btn('Hear word',async()=>{if(hearing)return;hearing=true;try{await window.BoomieChat?.playCharacterLine(word);}catch{}finally{hearing=false;}}),btn('Back',close));document.body.append(dlg);dlg.showModal();glossDone=close;
 }
 function glossary(text,scene,onClose){
  const p=el('p',undefined,'tigerReading');
  for(const token of text.match(/[A-Za-z]+|[^A-Za-z]+/g)||[]){
   if(pictureFor[stem(token)]||emoji[stem(token)])p.append(btn(token,()=>picture(token,scene,onClose),'tigerWord'));
   else p.append(document.createTextNode(token));
  }
  return p;
 }
 function speedControl(){
  return select('Playback speed',[[.75,'0.75× · Slower'],[1,'1× · Natural'],[1.25,'1.25× · Faster']],rate(),v=>{family.speed=+v;save();window.dispatchEvent(new Event('tiger-speed'));},'tigerSpeed');
 }
 function playLine(text,done){
  stopAudio();const active=window.TigerVoice.readAtSpeed(text);player=active;
  return active.finished.then(()=>{if(player===active){player=null;done?.();}},e=>{if(player===active)player=null;throw e;});
 }
 const areas=['Science','Technology','Engineering','Arts','Math'];
 const areaIndex=[1,6,3,4,5];const skill=['Read','Listen','Speak'];
 function lesson(){
  const id=level()[0];if(hub==='stories'){
   const s=storyShelf(id)[item];return {title:s[0],art:s[1],body:s[2],ask:s[3],choices:s.slice(4),hint:'Look for a clue in the story.',why:'The story supports that answer.',track:id+storyTrack(id)+item,speech:s[4]};
  }
  const c=cards[id][item];const room=rooms[item];const labNames=['Kitchen chemistry','Float lab','Plant lab','Bridge studio','Rhythm lab','Pattern lab','Robot lab'];
  return {title:labNames[item],art:['jug','cork','seed','bridge','drum','shapes','gears'][item],body:c[0],ask:'Which answer fits?',choices:c.slice(1,3),hint:c[3],why:c[4],track:id+'-lab-'+item,speech:c[1]};
 }
 function note(kind,l){
  const id=[level()[0],l.track,kind].join('/');
  if(family.done[id]!==today()){family.done[id]=today();family.recent=[{day:today(),kind,title:l.title,level:level()[0]},...(family.recent||[])].slice(0,200);save();}
  context.earn('trail:'+id,'You finished '+kind.toLowerCase()+' practice.');completed=true;
 }
 function reset(){readingPage=0;voice.clear();stopAudio();choiceOrder=Math.random()<.5?[0,1]:[1,0];message='';wasHeard=false;completed=false;}
 function chooseSection(value){reset();section=value;draw();}
 function chooseLesson(type,i,kind='Read'){hub=type;item=i;section=kind;reset();draw();}
 function draw(){
  const {content,title,footer}=context;voice.clear();stopAudio();const turn=++screenCall;content.replaceChildren();content.classList.add('tigerContent');footer.textContent='';
  const levelCode=level()[0]==='pre'?'Pre-A1':level()[0].toUpperCase();
  if(hub==='menu')hub='shelf';
  if(hub==='shelf'||hub==='labs'){
   const shelf=hub==='shelf';title.textContent=shelf?'Stories · '+levelCode:'STEAM lab · '+levelCode;
   if(shelf){storyShelf(level()[0]).forEach((s,i)=>content.append(btn(s[0],()=>chooseLesson('stories',i),'tigerShelfButton')));}
   else{
    const grid=el('div',undefined,'tigerLabTabs');areas.forEach((a,i)=>{const b=btn(a,()=>{familyPage=i;draw();});b.setAttribute('aria-pressed',String(i===familyPage));grid.append(b);});content.append(grid);
    const options=[[1,2,0],[6],[3],[4],[5]][familyPage];for(const n of options)content.append(btn(rooms[n][1]+' challenge',()=>chooseLesson('labsRun',n),'tigerShelfButton'));
   }content.append(btn('All stories',()=>context.close()));voice.introduce(shelf?'story':'lab');return;
  }
  const l=lesson(),scene=new URL(l.art+'.png',artBase).href;title.textContent=l.title;
  const tabs=el('nav',undefined,'tigerTabs');tabs.setAttribute('aria-label','Practice skill');
  for(const name of skill){const b=btn(name,()=>chooseSection(name));b.setAttribute('aria-pressed',String(section===name));tabs.append(b);}content.append(tabs);
  const body=el('div',undefined,'tigerActivity');const feedback=el('p',message,'tigerFeedback');feedback.setAttribute('role','status');content.append(body);
  function sayLine(s){window.BoomieChat?.playCharacterLine(s).catch(()=>{});}
  const check=i=>{
   voice.clear();stopAudio();
   if(i!==0){
    feedback.textContent=l.hint;
    if(section==='Listen')askChoice(l.hint);else sayLine(l.hint);
    return;
   }
   if(!completed)note(section,l);
   answerDone(l.why);
  };
  function answerDone(info){stopAudio();voice.clear();body.replaceChildren(el('h3',section+' complete'),el('p',info),...(section==='Speak'?[el('p',hub==='stories'?'Try it together: retell one part to someone in your own words.':rooms[item][3])]:[]),btn(section==='Speak'?'Choose another story':'Continue to '+skill[skill.indexOf(section)+1],()=>{if(section==='Speak'){hub='shelf';draw();}else chooseSection(skill[skill.indexOf(section)+1]);},'tigerPrimary'),btn('Finish for today',()=>context.close()));}
  function answers(){const row=el('div',undefined,'tigerChoices');for(const i of choiceOrder)row.append(btn(l.choices[i],()=>check(i)));return row;}
  function askChoice(question){
   const labels=choiceOrder.map((i,n)=>{
    const answer=voice.clean(l.choices[i]);
    return [answer,answer.replace(/^(a|an|the) /,''),n?'second':'first',n?'option two':'option one'];
   });
   const retry=()=>{
    feedback.textContent='Say or tap an answer.';
    askChoice('Say or tap an answer.');
   };
   voice.prompt(question,spoken=>{
    if(turn!==screenCall || completed)return;
    if(/\[unk\]/i.test(spoken)){retry();return;}
    voice.choices(spoken,labels,n=>check(choiceOrder[n]),retry);
   },{vocabulary:window.BoomieLessons.choiceVocabulary(labels)});
  }
  function listen(){
   voice.clear();stopAudio();const button=body.querySelector('[data-listen]');
   if(button)button.textContent='Play again';
   playLine(l.body,()=>{
    if(turn!==screenCall || section!=='Listen')return;
    wasHeard=true;
    if(!body.querySelector('.tigerChoices'))body.insertBefore(answers(),feedback);
    feedback.textContent=(hub==='stories'?l.ask+' ':'')+'Say or tap an answer.';
    // Lab recordings already end with a question. Story clips do not.
    askChoice(hub==='stories'?l.ask:'');
   }).catch(()=>{if(turn===screenCall)feedback.textContent='Audio could not play. Tap Play again.';});
  }
  if(section==='Read'){
   const compact=innerWidth<360 || innerHeight<540;
   if(compact && l.body.length>145){
    const pages=[];
    for(const sentence of l.body.match(/[^.!?]+[.!?]*/g)||[l.body]){
     const last=pages.length-1, part=sentence.trim();
     if(last>=0 && pages[last].length+part.length<132)pages[last]+=' '+part;else pages.push(part);
    }
    if(readingPage<pages.length)body.append(glossary(pages[readingPage],scene));
    else body.append(el('strong',l.ask),answers(),feedback);
    const controls=el('div',undefined,'tigerPageNav');
    if(readingPage>0)controls.append(btn('Previous',()=>{readingPage--;draw();}));
    controls.append(el('span',(readingPage+1)+' / '+(pages.length+1)));
    if(readingPage<pages.length)controls.append(btn(readingPage===pages.length-1?'Question':'Next page',()=>{readingPage++;draw();},'tigerPrimary'));
    body.append(controls);
   }else body.append(glossary(l.body,scene),el('strong',l.ask),answers(),feedback);
  }else if(section==='Listen'){
   const play=btn('Listen',listen,'tigerPrimary');play.dataset.listen='true';
   body.append(el('p','Listen, then say or tap an answer.'),speedControl(),window.TigerVoice.pauseControl(),play,feedback);
   if(wasHeard)body.insertBefore(answers(),feedback);
  }else{
   const target=l.speech;const attempt=spoken=>{
    const matcher=window.BoomieLessons.spokenOrder([target],spoken);
    if(matcher?.complete){note('Speak',l);answerDone('You said “'+target+'”');return;}
    feedback.textContent='I heard “'+spoken+'”. Try the phrase again.';arm();
   };
   function arm(model=''){voice.prompt(model,attempt,{microphone:true,vocabulary:window.BoomieLessons.recognitionWords({sentence:target,tiles:[{word:target}]}),literal:()=>true});}
   body.append(el('p','Say it in your own voice.'),el('strong',target),btn('Hear the phrase',()=>{feedback.textContent='Listen, then say the phrase.';arm(target);}),btn('Speak now',()=>{feedback.textContent='Listening for your phrase…';voice.activatePractice();arm();},'tigerPrimary'),feedback);
  }
  footer.textContent=levelCode;
 }
 function nextTask(){
  const id=level()[0];const list=[['stories',0],['labsRun',areaIndex[today()%5]],['stories',1]];
  for(const [type,i] of list){const track=id+(type==='stories'?storyTrack(id):'-lab-')+i;for(const kind of skill){if(family.done[[id,track,kind].join('/')]!==today())return {type,i,kind,name:kind};}}
  return {type:'labsRun',i:today()%7,kind:'Listen',name:'Listen'};
 }
 function launch(ctx,where='menu'){leave();context=ctx;hub=where;reset();draw();}
 window.TigerTalk={known:w=>Boolean(pictureFor[stem(w)]||emoji[stem(w)]),settings,report,level,age,rate,speedControl,picture,glossary,launch,leave,sync,daily,goal:()=>family.goal,
  get active(){return !!context;},prompt:()=>level()[3]+' '+age()[2],stopAudio};
})();
