'use strict';
(()=>{
 const $=id=>document.getElementById(id),S=window.BoomieSounds,D=window.EBOOM;
 let state={};try{state=JSON.parse(localStorage.getItem('boomie-star-power')||'{}');}catch{}
 function button(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;return b;}
 const badge=document.createElement('div');badge.id='starBadge';badge.innerHTML='<svg viewBox="0 0 100 100" role="img" aria-label="Star Power"><defs><linearGradient id="starFill" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="#ffc943"/><stop id="starStop" offset="0%" stop-color="#fff2b4"/></linearGradient></defs><path d="M50 5 63 34 96 38 72 60 79 94 50 77 21 94 28 60 4 38 37 34Z" fill="url(#starFill)" stroke="#aa7814" stroke-width="4"/></svg><output></output>';document.querySelector('header').append(badge);
 function paint(){badge.querySelector('output').textContent=`${state.xp||0} XP · ${Math.min(window.TigerTalk.daily(state),window.TigerTalk.goal())}/${window.TigerTalk.goal()} today`;$('starStop').setAttribute('offset',String(((state.xp||0)%50)/50*100)+'%');}
 const voice=window.BoomieTurns;
 let danceSerial=0;
 const books=window.BoomieBooks;let book=null,bookRoom='',bookPage=0;
 const room=document.querySelector('.playroom');
 const panel=document.createElement('section');panel.id='playPanel';panel.hidden=true;panel.setAttribute('aria-label','Activity pages');panel.innerHTML='<h2 id="panelTitle"></h2><div id="panelContent"></div><div id="panelFooter"><button id="panelBack">← Back</button><span id="panelPage"></span><button id="panelClose">Close</button><button id="panelNext">Next →</button></div>';room.append(panel);
 let trailStart='menu';let page=0,screen='',story,step=0,storyPage=0,previousTab='Talk',tab='Talk';
 const parked=document.createElement('div');parked.hidden=true;document.body.append(parked);
 function parkControls(){window.TigerTalk.leave();$('panelContent').classList.remove('tigerContent');for(const el of $('panelContent').querySelectorAll('[data-parent-control]'))parked.append(el);}
 function setTab(name){tab=name;for(const b of document.querySelectorAll('#playNav button'))b.setAttribute('aria-selected',String(b.textContent===(name==='Talk'?'Free talk':name)));}
 function freeTalk(){previousTab='Talk';close(true);}
 function close(fresh=false){
  leaveMove();
  danceSerial++;S.stopDance();
  books.stop();
  returnRoom=null;returnPractice=false;voice.clear();window.BoomieRoomStudio.leave();parkControls();panel.hidden=true;screen='';
  document.body.classList.remove('panel-open','room-view');setTab(previousTab==='Learn'?'Rooms':'Talk');
  document.body.classList.toggle('building',previousTab==='Learn');
  if(previousTab==='Talk'){
   window.BoomieRooms.choose(null);window.BoomieRoom=null;
   $('stage').setAttribute('aria-label','David in the home classroom');
   window.BoomieLearn.freeTalk();
   voice.talk();
   window.BoomieChat?.enable();
  }
  else window.BoomieLearn.refresh();
 }
 let returnRoom=null,returnPractice=false;
 function open(name){
  leaveMove();
  danceSerial++;S.stopDance();
  books.stop();
  voice.clear();
  if(window.BoomieRoomStudio.active){returnRoom=window.BoomieRooms.selected;returnPractice=window.BoomieRoomLesson.active;}
  else if(!screen){returnRoom=null;returnPractice=false;}
  window.BoomieRoomStudio.leave();document.body.classList.toggle('room-view',name==='rooms');if(!screen)previousTab=document.body.classList.contains('building')?'Learn':'Talk';if(!returnRoom&&screen==='studio')previousTab='Talk';window.BoomieUI?.stopListening();window.BoomieChat?.pause?.();screen=name;page=0;panel.hidden=false;document.body.classList.add('panel-open');document.body.classList.remove('building');render();}
 function showMessage(title,text,dance=false){
  if(!screen)previousTab=document.body.classList.contains('building')?'Learn':'Talk';
  parkControls();screen='message';panel.hidden=false;document.body.classList.add('panel-open');
  $('panelTitle').textContent=title;$('panelContent').replaceChildren();
  const p=document.createElement('p');p.textContent=window.EmilyEdition.address(text);$('panelContent').append(p);
  $('panelBack').hidden=$('panelNext').hidden=true;$('panelPage').textContent='';
  if(dance){
    voice.prompt(text,null,{play:async()=>{
      const token=++danceSerial;window.BoomieUI?.fun('dance');
      S.dance('victory-dance',2400,$('motionToggle').getAttribute('aria-pressed')==='true');
      await new Promise(r=>setTimeout(r,2400));
      if(token===danceSerial && screen==='message')await window.BoomieChat.playCharacterLine(text);
    }});
  }else voice.prompt(text);
 }
 function earn(key,message){const before=state.xp||0;state=window.BoomieRewards.award(state,key);try{localStorage.setItem('boomie-star-power',JSON.stringify(state));}catch{}paint();if(state.xp!==before){const milestone=state.xp%50===0 && !window.TigerTalk.active;if(!milestone||window.BoomieRoomStudio.active)S.play('correct');badge.classList.add('star-burst');setTimeout(()=>badge.classList.remove('star-burst'),1800);$('speech').textContent=window.EmilyEdition.address(message||'Good job! You put the sentence together.');if(milestone&&!window.BoomieRoomStudio.active&&!window.BoomieBridge.active){showMessage('Star Power!','Good job! Five activities complete.',true);const celebration=document.createElement('canvas');celebration.id='rewardMascot';celebration.width=960;celebration.height=600;celebration.setAttribute('aria-label','David celebrates your learning');$('panelContent').prepend(celebration);const draw=()=>{if(!celebration.isConnected||panel.hidden)return;celebration.getContext('2d').drawImage($('stage'),0,0);requestAnimationFrame(draw);};requestAnimationFrame(draw);}}}
 const rooms=Object.keys(window.BoomieRooms.rooms),moves=window.BoomieFun.actions.map(action=>action.id);
 function selectWord(word,group){const a=D.actions.find(x=>x.word===word&&x.group===group)||D.actions.find(x=>x.group===group);if(a)window.BoomieUI?.select(a,false);}
 function text(value,cls){const p=document.createElement('p');p.textContent=value;if(cls)p.className=cls;return p;}
 function control(id,label){const el=$(id);if(!el)return document.createElement('span');let wrap=el.closest('[data-parent-control]');if(!wrap){wrap=document.createElement('label');wrap.dataset.parentControl=id;if(label)wrap.append(document.createTextNode(label));wrap.append(el);}return wrap;}
 const guide=[['Play together','Choose a room and build a sentence. Hear the sentence, tap the words in order, then say it together.'],['Stories & drama','Take a role. Predict what happens next, try the action, and tell a partner what you discovered.'],['Star Power','Complete an activity to earn 10 Star Power. Each day you explore counts. Your Star Power stays when you miss a day.'],['Explore safely','Ask an adult to help with cooking, water, magnets, batteries and small parts. Stop for a break when you are ready.']];
 function enterRoom(name){
  voice.clear();window.BoomieChat?.pause?.();document.body.classList.add('room-view');
  window.BoomieRoomStudio.leave();previousTab='Talk';parkControls();screen='studio';panel.hidden=true;
  document.body.classList.remove('panel-open','building');window.BoomieRoom=name;setTab('Rooms');
  window.BoomieRoomStudio.enter(name,{
   rooms:()=>{open('rooms');setTab('Rooms');},freeTalk,
   build:(group,object,line,kind)=>window.BoomieRoomLesson.launch(group,object,line,kind),
   earn
  });
 }
 function classic(group){
  previousTab='Talk';close();previousTab='Learn';setTab('Rooms');
  const action=D.actions.find(a=>a.group===group);
  if(action){window.BoomieUI?.select(action,false);window.BoomieLearn.classic(action);}
 }
 window.addEventListener('boomie-room-practice',()=>setTab('Rooms'));
 function launchBridge(){
  const inStudio=window.BoomieRoomStudio.active;
  window.BoomieBridge.open(()=>{if(inStudio)window.BoomieRoomStudio.ask();else render();},earn);
 }
 function coverButton(control, id) {
  const image=books.image(id,0);
  image.classList.remove('bookArt');
  image.setAttribute('aria-hidden','true');
  const label=document.createElement('span');
  label.textContent=control.textContent;
  control.classList.add('shelfChoice');
  control.replaceChildren(image,label);
  return control;
 }
 function bridgeLaunch(){
  const b=button(window.BoomieBridge.menuLabel(),launchBridge);
  b.className='bridge-launch';return b;
 }
 window.addEventListener('boomie-bridge-mission',launchBridge);
 function render(){
  danceSerial++;S.stopDance();
  books.stop();
  parkControls();$('panelPage').removeAttribute('aria-label');const content=$('panelContent');panel.dataset.screen=screen;content.replaceChildren();let total=1;$('panelBack').hidden=page===0;$('panelNext').hidden=false;$('panelClose').textContent='Close';
  document.body.classList.toggle('room-view',screen==='rooms'||screen==='classic');
  if(screen==='trail'){
   $('panelNext').hidden=$('panelBack').hidden=true;
   window.TigerTalk.launch({content,title:$('panelTitle'),footer:$('panelPage'),earn,rewards:()=>state,close:()=>{screen='library';render();setTab('Stories');}},trailStart);return;
  }else if(screen==='rooms'){
   $('panelTitle').textContent='Choose a room';
   const grid=document.createElement('div');grid.id='roomGrid';
   for(const name of [...rooms,'classroom']){
    const home=name==='classroom', label=home?'Home classroom · Free talk':window.BoomieRooms.rooms[name][0];
    const tile=button(label,()=>{
     S.play('room');
     if(home){freeTalk();return;}
     enterRoom(name);
     window.BoomieRoomLesson.resume(name);
    });
    const url=home?new URL('../eboom/classroom-v2.png',location.href).href:window.BoomieRooms.url(name);
    tile.dataset.room=name;
    const caption=document.createElement('span');caption.className='roomCaption';caption.textContent=label;
    tile.replaceChildren(caption);tile.style.backgroundImage='url("'+url+'")';
    grid.append(tile);
   }
   content.append(grid,button('More lessons',()=>{screen='classic';page=0;render();}));
  }else if(screen==='classic'){
   const topics=[...$('topicSelect').querySelectorAll('option')];total=Math.ceil(topics.length/4);
   $('panelTitle').textContent='Choose a lesson';
   for(const topic of topics.slice(page*4,page*4+4))content.append(button(topic.textContent,()=>classic(topic.value)));
  }else if(screen==='moves'){
   total=Math.ceil(moves.length/4);$('panelTitle').textContent='David’s moves';const grid=document.createElement('div');grid.id='moveGrid';for(const id of moves.slice(page*4,page*4+4)){const a=window.BoomieFun.actions.find(a=>a.id===id);if(a)grid.append(button(a.label,()=>{S.play('tap');performMove(a);}));}content.append(grid);
  }else if(screen==='library'){
   $('panelTitle').textContent='Stories';
   content.append(
    coverButton(button('New picture books',()=>{screen='newbooks';page=0;render();}),'wind-sock'),
    coverButton(button('Stories for my level',()=>{trailStart='shelf';open('trail');setTab('Stories');}),'music-jars'),
    coverButton(bridgeLaunch(),'bridge'),
    coverButton(button('Picture books',()=>{screen='shelves';page=0;render();}),'lost-button'),
    coverButton(button('Role-play stories',()=>{screen='stories';page=0;render();}),'role-garden')
   );
  }else if(screen==='newbooks'){
   const list=books.kit.lessons.slice(-10);total=Math.ceil(list.length/3);$('panelTitle').textContent='New picture books';
   for(const l of list.slice(page*3,page*3+3))content.append(coverButton(button(l.title,()=>openBook(l,'newbooks',page)),l.id));
  }else if(screen==='shelves'){
   const list=Object.entries(books.kit.rooms);total=Math.ceil(list.length/3);$('panelTitle').textContent='Choose a classroom';for(const [key,name] of list.slice(page*3,page*3+3))content.append(button(name,()=>{bookRoom=key;screen='bookroom';page=0;render();}));
  }else if(screen==='bookroom'){
   $('panelTitle').textContent=books.kit.rooms[bookRoom];for(const l of books.kit.lessons.filter(x=>x.room===bookRoom))content.append(coverButton(button(l.title,()=>openBook(l)),l.id));
  }else if(screen==='book'){
   $('panelTitle').textContent=book.title;
   if(bookPage===0){
    books.renderReader({content,id:book.id,room:book.room,cards:book.cards,menuLabel:'Books',finishLabel:'Experiment',
     finish:()=>{bookPage=3;render();}});
    return;
   }
   $('panelNext').hidden=$('panelBack').hidden=true;
   $('panelPage').removeAttribute('aria-label');
   $('panelPage').textContent=bookPage===3?'Experiment':bookPage===4?'Word bank':'Speak';
   $('panelClose').textContent='Books';
   const feedback=document.createElement('p'),row=document.createElement('div');
   row.className='bookButtons';feedback.className='bookFeedback';feedback.setAttribute('aria-live','polite');
   if(bookPage===3){
    content.append(books.image(book.id),text(book.question),feedback,row);
    const order=books.kit.choices(book),labels=order.map(i=>book.choices[i][0]);
    const options={vocabulary:window.BoomieLessons.choiceVocabulary(labels)};
    let tries=0;
    function guide(outcome){
     const target=book.choices[0][0];
     const hint=voice.coach(++tries,outcome || book.question,target,book.choices[1][0]);
     feedback.textContent=hint; ask(hint);
    }
    function choose(i){
     const outcome=book.choices[i][1];
     if(i!==0){guide(outcome);return;}
     feedback.textContent=outcome;
     row.replaceChildren(button('Word bank',()=>{bookPage=4;render();}));
     voice.prompt(outcome);
    }
    function ask(message){
     voice.prompt(message||book.question+' '+labels.join(', or '),v=>voice.choices(v,labels,n=>choose(order[n]),()=>guide()),options);
    }
    for(const i of order)row.append(button(book.choices[i][0],()=>choose(i)));
    ask();return;
   }
   if(bookPage===4){for(const w of book.cards)content.append(button(w.term,async()=>{const id=book.id,scene=await books.sceneURL(id,0);if(screen==='book'&&book.id===id)window.TigerTalk.picture(w.term,scene);}),text(w.models[0]));content.append(button('Spoken review',()=>{bookPage=5;render();}));voice.introduce('word');return;}
   content.append(books.image(book.id),text('Listen and speak with David.'),feedback,button('Return to books',()=>{screen=bookOrigin;page=bookOriginPage;render();}));books.runReview(book,feedback,()=>{
    const replay=()=>{bookPage=0;render();},another=()=>{screen=bookOrigin;page=bookOriginPage;render();};
    const choices=document.createElement('div');choices.className='story-nav';
    choices.append(button('Read it again',replay),button('Choose another book',another));
    feedback.replaceChildren(choices);
    voice.introduce('story');
   });return;
  }else if(screen==='stories'){
   total=Math.ceil(window.BoomieStories.length/3);$('panelTitle').textContent='Stories & drama';for(const s of window.BoomieStories.slice(page*3,page*3+3))content.append(button(s.title,()=>{story=s;step=0;storyPage=0;screen='story';render();}));
  }else if(screen==='story'){
   $('panelTitle').textContent=story.title;
   window.BoomieRoom=story.room;
   books.renderReader({content,id:'role-'+story.room,room:story.room,cards:[],menuLabel:'Stories',finishLabel:'Act it out',
    finish:()=>{step=0;storyPage=0;screen='rolePractice';render();}});
   return;
  }else if(screen==='rolePractice'){
   const item=story.steps[step];$('panelTitle').textContent=story.title+' · '+(step+1)+'/3';
   const roleArt=window.DavidBookArt.image('role-'+story.room,step*2,item[0]);content.append(roleArt,text(story.role,'story-role'),text(storyPage===0?item[0]:item[2]));
   window.BoomieRoom=story.room;selectWord(item[1],story.room);
   const row=document.createElement('div');row.className='story-nav';
   if(storyPage===0)row.append(button('Try it →',()=>{storyPage=1;render();}));else row.append(button('We tried it! ✓',()=>{earn('story:'+story.title+':'+step,'Good job! You shared an idea and tried it out.');step++;storyPage=0;if(step<story.steps.length){screen='rolePractice';render();}else{S.play('finish');showMessage('Adventure complete!','Good job! Tell a partner your favourite part. Now play it out away from the screen.');}}));content.append(row);$('panelBack').hidden=true;$('panelNext').hidden=true;$('panelClose').textContent='Stories';$('panelPage').textContent=storyPage===0?'Listen':'Act & tell';voice.prompt(storyPage===0?story.role+' '+item[0]:item[2],()=>row.firstElementChild.click());return;
  }else if(screen==='settings'){
   total=5;$('panelTitle').textContent=['Family · English level','Family · Tiger voice','Family · Sound & motion','Family · Conversation','Family · Progress'][page];
   if(page===0)window.TigerTalk.settings(content);
   if(page===1){
     content.append(button('David’s voice and offline reader',()=>{location.href='./voice-start.html';}));
     content.append(text('Try David’s different expressions offline.'));
     window.TigerVoice.controls(content);
     let reduced=!!window.Boomie3D?.light;
     try { const saved=localStorage.getItem('tiger.graphics.light'); if(saved!==null)reduced=saved==='yes'; } catch{}
     content.append(button(reduced?'Use full 3D next time':'Use lighter graphics next time',ev=>{
       reduced=!reduced;try{localStorage.setItem('tiger.graphics.light',reduced?'yes':'no');ev.currentTarget.textContent=reduced?'Lighter graphics saved':'Full 3D saved';}catch{ev.currentTarget.textContent='Could not save settings';}
     }));
   }
   if(page===2)content.append(window.TigerTalk.speedControl(),button(S.enabled?'Chimes: on 🔊':'Chimes: off 🔇',()=>{S.enabled=!S.enabled;render();}),button($('motionToggle').getAttribute('aria-pressed')==='true'?'Motion: gentle':'Motion: full',()=>{$('motionToggle').click();render();}));
   if(page===3)content.append(button('Start conversation',freeTalk),button('New conversation',freeTalk));
   if(page===4)window.TigerTalk.report(content,state);
  }else if(screen==='guide'){
   total=guide.length;$('panelTitle').textContent=guide[page][0];content.append(text(guide[page][1]));
  }
  $('panelNext').hidden=page+1>=total;$('panelPage').textContent=total>1?`${page+1} / ${total}`:'';
  if(['rooms','classic','stories','moves','library','shelves','bookroom','newbooks'].includes(screen)){
   const introductions={rooms:'room',classic:'lesson',stories:'act',moves:'move',library:'shelf',shelves:'classroom',bookroom:'story',newbooks:'story'};
   voice.introduce(introductions[screen]);
  }else voice.clear();
 }
 function performMove(action){
  const ticket=++danceSerial;voice.clear();window.BoomieChat.pause();
  screen='perform';panel.hidden=true;document.body.classList.remove('panel-open');document.body.classList.add('move-preview');
  const back=button('Back to moves',()=>open('moves'));back.id='movesBack';room.append(back);
  window.BoomieUI.fun(action.id);
  setTimeout(()=>{if(ticket===danceSerial && screen==='perform')open('moves');},action.duration+400);
 }
 function leaveMove(){
   if(screen!=='perform')return;
   document.body.classList.remove('move-preview');$('movesBack')?.remove();window.BoomieUI.stopFun();
 }
 let bookOrigin='bookroom',bookOriginPage=0;
 function openBook(l,origin='bookroom',from=0){bookOrigin=origin;bookOriginPage=from;book=l;bookRoom=l.room;bookPage=0;page=0;screen='book';render();}
 window.addEventListener('boomie-room-book',e=>{const l=books.kit.lookup(e.detail.room,e.detail.id);if(l){open('library');openBook(l);}});
 $('panelClose').onclick=()=>{if(screen==='book'){screen=bookOrigin;page=bookOriginPage;render();}
  else if(screen==='bookroom'){screen='shelves';page=0;render();}
  else if(['shelves','stories','newbooks'].includes(screen)){screen='library';page=0;render();}
  else if(screen==='story'||screen==='rolePractice'){screen='stories';page=0;render();}
  else if(returnRoom){const group=returnRoom,practice=returnPractice;returnRoom=null;enterRoom(group);if(practice)window.BoomieRoomLesson.resume(group);}
  else close();};$('panelBack').onclick=()=>{page=Math.max(0,page-1);render();};$('panelNext').onclick=()=>{page++;render();};
 const nav=document.createElement('nav');nav.id='playNav';nav.setAttribute('aria-label','Learning activities');nav.setAttribute('role','tablist');
 for(const [name,fn] of [['Talk',()=>{if(screen || document.body.classList.contains('building') || window.BoomieRooms.selected)freeTalk();}],['Rooms',()=>open('rooms')],['Stories',()=>open('library')],['Moves',()=>open('moves')]]){const b=button(name,()=>{fn();setTab(name);});b.setAttribute('role','tab');b.dataset.tab=name.toLowerCase();if(name==='Talk')b.textContent='Free talk';nav.append(b);}document.body.append(nav);
 $('freeTalkMode').onclick=freeTalk;
 $('settingsToggle').onclick=()=>open('settings');window.addEventListener('tiger-preferences',paint);
 const toolbar=document.createElement('div');toolbar.id='talkTools';
 for(const [label,command,id] of [['Dance','Dance for me','dance'],['Robot dance','Robot dance','robot']]){
  const danceButton=button(label,()=>{S.play('tap');window.BoomieChat.send(command);});
  danceButton.dataset.fun=id;danceButton.setAttribute('aria-pressed','false');toolbar.append(danceButton);
 }
 toolbar.append(button('Hear again',()=>{
  if(!window.BoomieTurns.chat)return;
  window.BoomieUI.stopListening();$('again').click();
 }),button('New chat',()=>$('resetChat').click()));
 room.append(toolbar);
 const status=document.createElement('div');status.id='talkStatus';status.setAttribute('role','status');
 const reply=document.createElement('output');reply.id='homeReply';reply.setAttribute('aria-live','polite');
 const speech=$('speech');
 let readOffset=0,manualScroll=false;
 function showReply(){
  reply.textContent=speech.textContent;
  status.scrollTop=0;readOffset=0;manualScroll=false;
 }
 showReply();
 for(const input of ['touchstart','wheel','pointerdown'])status.addEventListener(input,()=>{manualScroll=true;},{passive:true});
 // Long captions scroll within their own row, following the spoken phrase.
 window.addEventListener('tiger-phrase',({detail:{line,phrase,index}})=>{
   if(index===0 && line===reply.textContent){readOffset=0;manualScroll=false;status.scrollTop=0;}
   if(manualScroll || !reply.firstChild || status.scrollHeight<=status.clientHeight)return;
   const at=reply.textContent.indexOf(phrase,readOffset);
   if(at<0)return;
   readOffset=at+phrase.length;
   const range=document.createRange();
   range.setStart(reply.firstChild,at);
   range.setEnd(reply.firstChild,readOffset);
   const r=range.getBoundingClientRect(),box=status.getBoundingClientRect();
   if(r.bottom>box.bottom-3 || r.top<box.top)status.scrollTop+=r.top-box.top-6;
 });
 new MutationObserver(showReply).observe(speech,{childList:true,subtree:true,characterData:true});
 status.append(reply); const info=document.createElement('small');info.id='homeInfo';status.append(info);
 new MutationObserver(()=>{info.textContent=$('chatStatus').textContent;}).observe($('chatStatus'),{childList:true,subtree:true,characterData:true});
 const retry=button('Retry conversation',()=>$('prepareChat').click());retry.hidden=true;status.append(retry);room.append(status);
 new MutationObserver(()=>{retry.hidden=!$('chatStatus').classList.contains('mode-error');}).observe($('chatStatus'),{attributes:true,attributeFilter:['class']});
 function resize(){
  const h=Math.round(window.visualViewport?.height||innerHeight);
  document.documentElement.style.setProperty('--app-height',h+'px');
  // The soft keyboard can reduce visualViewport.height without a media query change.
  document.body.classList.toggle('compact',h<=540);
  document.body.classList.toggle('short-screen',h<=310 || (h<=345 && innerHeight-h>40));
  document.body.classList.toggle('shallow-screen',h<=245);
 }
 window.visualViewport?.addEventListener('resize',resize);window.addEventListener('resize',resize);
 window.addEventListener('boomie-sentence-success',e=>earn('sentence:'+e.detail.action+':'+e.detail.sentence,'Good job! You built a sentence that makes sense.'));
 window.addEventListener('boomie-action',e=>{window.BoomieRoom=e.detail.action.group;});$('builderHint').addEventListener('click',()=>S.play('hint'));document.addEventListener('click',e=>{if(e.target.closest('.word-tile'))S.play('tap');});
 window.TigerTalk.sync();paint();setTab('Talk');resize();
})();
