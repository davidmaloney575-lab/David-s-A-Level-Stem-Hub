/* David Pocket STEAM story lessons. Android integration source. */

(function (global) {

'use strict';

function makeReview(){
  const minute=60000,day=1440*minute,days=[1,3,7,14,30,60];
  function clean(value){return String(value||"").normalize("NFKC").toLowerCase().replace(/['’]/g,"").replace(/\b(?:colour|centimetres)\b/g,m=>m==="colour"?"color":"centimeters").replace(/[^a-z0-9 ]+/g," ").trim().replace(/\s+/g," ");}
  function accepted(card,heard){
    let s=clean(heard).replace(/^(?:(?:i think|i would|lets|please|we should|we can|can you) )+/,"").replace(/ (?:please|boomie)$/,"");
    if(!s)return false;
    function content(t){return t.split(" ").filter(w=>!["a","an","the","little","can","our","this","we","i"].includes(w)).join(" ");}
    if(/\[unk\]/i.test(heard))return false;
    const input=content(s).split(" ").filter(Boolean);
    const term=clean(card.term);
    if(input.length===1 && (input[0]===term || global.BoomieMatch?.fits(input[0],term)))return true;
    return card.models.some(m=>{
      const target=content(clean(m)).split(" ").filter(Boolean);
      return input.length===target.length && target.every((word,i)=>
        input[i]===word || global.BoomieMatch?.fits(input[i],word,target));
    });
  }
  function schedule(old,outcome,now){
    if(!["independent","supported","retry"].includes(outcome))return old;
    const valid=Number.isInteger(old?.level)&&old.level>=0&&old.level<=days.length;
    const level=valid?old.level:0;
    if(outcome==="retry")return {level:Math.max(0,level-1),due:now+5*minute};
    if(outcome==="supported")return {level:level,due:now+15*minute};
    const i=Math.min(level,days.length-1);return {level:Math.min(level+1,days.length),due:now+days[i]*day};
  }
  function queue(cards,book,now){return cards.filter(c=>!(book[c.key]?.due>now)).sort((a,b)=>{const av=book[a.key],bv=book[b.key];if(!!av!==!!bv)return av?-1:1;return (av?.due||0)-(bv?.due||0);});}
  return {accepted,schedule,queue};
}

function boomieMoves(){
  const library=[
    {id:"whisk-swirl",label:"Swirl the Whisk",zh:"转圈搅一搅",duration:2200,object:"bowl"},
    {id:"can-sprinkle",label:"Watering Can Sprinkle",zh:"轻轻洒水",duration:2400,object:"watering"},
    {id:"drum-roll",label:"Two-Stick Drumroll",zh:"双槌击鼓",duration:2100,object:"drum"},
    {id:"robot-corner",label:"Robot Corner Turn",zh:"机器人拐弯",duration:2400,object:"robot"}
  ];
  function pose(id,sec,reduced){
    const item=library.find(a=>a.id===id);if(!item)return null;
    const t=Math.max(0,Math.min(1,sec*1000/item.duration)),e=Math.sin(Math.PI*t)**2,a=reduced?.22:1,act=e*a;
    const p={x:480,y:330,rot:0,sx:1.12,sy:1.12,leg:0,eyes:1,armL:{x:-122,y:35},armR:{x:122,y:35}};
    const cycle=2*Math.PI*t;
    switch(id){
      case "whisk-swirl":
        p.armL.x+=45*act;p.armL.y+=12*act;p.armR.x+=(-54+26*Math.cos(cycle*2))*act;p.armR.y+=(1+17*Math.sin(cycle*2))*act;p.rot=.035*Math.sin(cycle*2)*act;break;
      case "can-sprinkle":
        p.armL.x+=45*act;p.armL.y-=8*act;p.armR.x-=(30+15*Math.sin(cycle))*act;p.armR.y-=(47+8*Math.sin(cycle*2))*act;p.rot=-.09*act;break;
      case "drum-roll":
        p.armL.x+=40*act;p.armR.x-=40*act;p.armL.y+=(-4-33*Math.sin(cycle*4))*act;p.armR.y+=(-4+33*Math.sin(cycle*4))*act;p.y-=3*Math.cos(cycle*4)*act;break;
      case "robot-corner":
        p.x+=22*act;p.rot=.1*act;p.leg=Math.sin(cycle*2)*act;p.armR.y-=(t<.48?50:23)*act;p.armL.x+=24*act;p.armR.x+=8*act;p.armL.y-=18*act;break;
    }
    return p;
  }
  function install(host){
    if(!Array.isArray(host?.actions)||typeof host.pose!=="function"||!Object.isExtensible(host.actions)||Object.isFrozen(host)||host.actions.some(x=>library.some(a=>a.id===x.id)))return false;
    const original=host.pose;host.pose=function(id,t,reduced){return pose(id,t,reduced)||original.call(this,id,t,reduced);};host.actions.push(...library);return true;
  }
  return {library,pose,install};
}

function makeRigTracks(){
  const ids=["whisk-swirl","can-sprinkle","drum-roll","robot-corner"],lengths=[2.2,2.4,2.1,2.4];
  const joints=["spine","leftUpperArm","rightUpperArm","leftForearm","rightForearm","leftHand","rightHand","leftThigh","rightThigh","head"];
  function tracks(id,reduced=false){
    const index=ids.indexOf(id);if(index<0)throw Error("Unknown move");
    const duration=lengths[index],count=Math.ceil(duration*30);
    const channels=Object.fromEntries(joints.map(j=>[j,[]])),times=[];
    for(let n=0;n<=count;n++){
      const t=n/count,phase=2*Math.PI*t,weight=Math.sin(Math.PI*t)**2*(reduced?.2:1),c=Math.cos(phase),s=Math.sin(phase);
      const angles={};
      if(index===0){angles.spine=[.05,.06*s,0];angles.leftUpperArm=[-.32,.10,.15];angles.leftForearm=[-.54,0,0];angles.rightUpperArm=[-.48+.12*Math.sin(phase*2),-.20+.14*Math.cos(phase*2),-.12];angles.rightForearm=[-.7+.16*Math.cos(phase*2),-.08,.1];angles.rightHand=[.22*Math.sin(phase*2),.20*Math.cos(phase*2),.12];}
      if(index===1){angles.spine=[.06,0,-.11];angles.leftUpperArm=[-.29,.12,.18];angles.rightUpperArm=[-.52,-.12,-.2];angles.rightForearm=[-.67,.18,.30];angles.rightHand=[.1,.18,-.43+.07*s];angles.head=[.09,-.16,-.05];}
      if(index===2){const beat=Math.sin(phase*4);angles.leftUpperArm=[-.38,.05,.16];angles.rightUpperArm=[-.38,-.05,-.16];angles.leftForearm=[-.71+.31*beat,0,0];angles.rightForearm=[-.71-.31*beat,0,0];angles.leftHand=[.16*beat,0,0];angles.rightHand=[-.16*beat,0,0];angles.head=[.07*Math.cos(phase*4),0,0];}
      if(index===3){const turn=(1-Math.cos(Math.PI*Math.min(1,Math.max(0,(t-.25)/.37))))/2;angles.spine=[0,.62*turn,0];angles.head=[0,.42*turn,0];angles.leftUpperArm=[-.24+.18*s,.05,.18];angles.rightUpperArm=[-.58-.14*s,-.12,-.18];angles.leftForearm=[-.9,0,0];angles.rightForearm=[-.9,0,0];angles.leftThigh=[.28*Math.sin(phase*2),0,0];angles.rightThigh=[-.28*Math.sin(phase*2),0,0];}
      times.push(duration*t);
      for(const j of joints){const [x,y,z]=(angles[j]||[0,0,0]).map(v=>v*weight*.5),cx=Math.cos(x),cy=Math.cos(y),cz=Math.cos(z),sx=Math.sin(x),sy=Math.sin(y),sz=Math.sin(z);channels[j].push(sx*cy*cz+cx*sy*sz,cx*sy*cz-sx*cy*sz,cx*cy*sz+sx*sy*cz,cx*cy*cz-sx*sy*sz)}
    }
    return {id,duration,times,channels};
  }
  function clip(THREE,id,bones,reduced=false){
    const t=tracks(id,reduced),qtracks=[];
    for(const j of joints){const bone=bones[j];if(!bone?.isBone)continue;
      const track=new THREE.QuaternionKeyframeTrack(bone.uuid+".quaternion",t.times,t.channels[j]);qtracks.push(track);
    }
    if(!qtracks.length)throw Error("Map the joints on the existing David skeleton before playing a clip.");
    return new THREE.AnimationClip(id,t.duration,qtracks,THREE.AdditiveAnimationBlendMode);
  }
  return {ids,tracks,clip};
}

function makeRegistration(){
  const methods=["wechat","sms_cn","email_password"];
  function available(cap){return methods.filter(m=>cap?.[m]===true);}
  async function register({capabilities,providers,onMethod}){
    for(const method of available(capabilities)){
      const start=providers?.[method];
      if(typeof start!=="function")continue;
      onMethod?.(method);
      const result=await start();
      if(result?.status==="unavailable")continue;
      if(result?.status==="cancelled")return {status:"cancelled",method};
      if(result?.status==="authenticated"&&typeof result.studentId==="string"&&result.studentId.trim())return {status:"authenticated",method,studentId:result.studentId};
      return {status:"requires_action",method};
    }
    return {status:"unavailable"};
  }
  return {available,register};
}

function makeLessonPack(lessons,rooms,review,moves,rig,accounts){
  const bookPrefix="boomie.steam.review.v1.";
  function cardSet(l){return l.cards.map(c=>({...c,key:l.room+"/"+l.id+"/"+c.term}));}
  function choices(l){const reverse=[...l.id].reduce((v,c)=>v+c.charCodeAt(0),0)%2;return reverse?[1,0]:[0,1];}
  function lookup(room,id){return lessons.find(l=>l.room===room&&l.id===id);}
  function stopSignal(signal){if(signal?.aborted)throw Error("Lesson closed");}
  async function read(l,say,signal){for(const part of (l.story.match(/[^.!?]+[.!?]+[”"]?|[^.!?]+$/g)||[l.story])){stopSignal(signal);await say(part.trim());}stopSignal(signal);}
  function storeFor(studentId,storage){
    if(typeof studentId!=="string"||!studentId.trim())throw Error("Select a student profile.");
    const prefix=bookPrefix+encodeURIComponent(studentId)+".";
    const memory=new Map();
    function get(k){try{const value=storage?.getItem(prefix+k);if(value)return JSON.parse(value);}catch{}return memory.get(k);}
    function set(k,v){memory.set(k,v);try{storage?.setItem(prefix+k,JSON.stringify(v));}catch{}}
    return {get,set};
  }
  const allCards=lessons.flatMap(cardSet);
  async function runSpoken({lesson,learner,say,listen,signal,now=Date.now,onProgress=()=>{},limit=4}){
    const book={};for(const c of allCards){const v=learner.get(c.key);if(v)book[c.key]=v;}
    const here=new Set(cardSet(lesson).map(c=>c.key));const list=review.queue(allCards.filter(c=>here.has(c.key)||book[c.key]),book,now()).slice(0,limit);
    const sayLine=async s=>{stopSignal(signal);await say(s);stopSignal(signal);};
    let done=0;
    if(!list.length){await sayLine("Your words are resting. Let's try a new story!");return {done,due:0};}
    for(const card of list){
      let supported=false,empty=0,attempt=0;
      for(;;){
        await sayLine(supported?"Now you try. "+card.prompt:card.prompt);const reply=await listen({phrases:card.models.slice(),signal});stopSignal(signal);
        const words=typeof reply==="string"?reply:reply?.text;
        if(!words?.trim()){if(++empty===1){await sayLine("I didn't catch that. Let's listen once more.");continue;}await sayLine("We can come back to this one.");break;}
        if(/^(stop|all done|goodbye|stop please)[.!]?$/i.test(words.trim())){await sayLine("See you next time!");return {done,due:list.length,stopped:true};}
        if(review.accepted(card,words)){
          learner.set(card.key,review.schedule(book[card.key],supported?"supported":"independent",now()));
          done++;onProgress(done,list.length);
          const short=words.trim().split(" ").length===1;
          await sayLine(short?"Yes, "+card.term+"! "+card.models[0]:
            supported?"You tried it again and used "+card.term+" in your answer.":"You remembered how to use "+card.term+"!");
          break;
        }
        if(attempt===2){learner.set(card.key,review.schedule(book[card.key],"retry",now()));await sayLine("Listen once more. "+card.models[0]);break;}
        supported=true;attempt++;
        if(attempt===1){
          const example=card.models[0], at=example.toLowerCase().indexOf(card.term.toLowerCase());
          const stem=at>0?example.slice(0,at).trim():"";
          await sayLine(stem?"Let’s build it together. Finish this part: "+stem+" …":"Picture the scene. "+card.prompt);
        }else await sayLine("Listen to my idea. "+card.models[0]+" Your turn when you’re ready.");
      }
    }
    return {done,due:list.length};
  }
  return {lessons,rooms,lookup,choices,cardSet,read,storeFor,runSpoken,moves,rig,accounts};
}

function runLab(pack,root,options={}){
  const doc=root.ownerDocument;
  function el(tag,txt,cl){const n=doc.createElement(tag);if(txt)n.textContent=txt;if(cl)n.className=cl;return n;}
  function button(txt,fn,cl){const n=el("button",txt,cl);n.type="button";n.onclick=fn;return n;}
  function select(label,fn){const n=el("select");n.setAttribute("aria-label",label);n.onchange=()=>fn(n.value);return n;}
  function fill(n,items){n.replaceChildren(...items.map(([key,name])=>{const o=el("option",name);o.value=key;return o;}));}
  const outer=el("section","","lab"),selectors=el("div","","selectors"),roomSelect=select("Classroom",v=>{room=v;lesson=pack.lessons.find(l=>l.room===v);reset();}),objSelect=select("Lesson object",v=>{lesson=pack.lookup(room,v);reset();});
  const title=el("h2"),tabs=el("nav"),card=el("div","","panel"),out=el("div","","response"),actions=el("div","","actions");
  tabs.setAttribute("aria-label","Lesson activities");out.setAttribute("aria-live","polite");
  let lesson=pack.lookup(options.room,options.object)||pack.lessons[0],room=lesson.room,tab="Story",controller=null,revision=0,gpage=0;
  const voice=options.voice, say=voice?.say,spoken=typeof say==="function"&&typeof voice?.listen==="function"&&!!options.studentId;
  let saved=options.storage;if(!saved)try{saved=doc.defaultView.localStorage}catch{}
  const learner=options.studentId?pack.storeFor(options.studentId,saved):null;
  function cancel(){
    revision++;if(controller){controller.abort();controller=null;voice?.stop?.();}
  }
  function reset(){tab="Story";gpage=0;cancel();render();}
  function gloss(c){window.TigerTalk.picture(c.term);out.replaceChildren(el("strong",c.term),el("p",c.models[0]));}
  function render(){
    outer.classList.toggle("in-review",tab==="Review");
    fill(objSelect,pack.lessons.filter(l=>l.room===room).map(l=>[l.id,l.object]));roomSelect.value=room;objSelect.value=lesson.id;
    title.textContent=lesson.title;card.replaceChildren();out.replaceChildren();actions.replaceChildren();tabs.replaceChildren();
    for(const name of ["Story","Experiment","Word bank",...(spoken?["Review"]:[])]){const b=button(name,()=>{cancel();tab=name;render();if(name==="Review")startReview()});b.setAttribute("aria-pressed",String(tab===name));tabs.append(b);}
    if(tab==="Story"){
      const p=el("p","","story"),words=new Map(lesson.cards.map(c=>[c.term.toLowerCase(),c]));
      for(const part of lesson.story.match(/[a-z]+|[^a-z]+/gi)||[]){const c=words.get(part.toLowerCase());p.append(c?button(part,()=>gloss(c),"gloss"):doc.createTextNode(part));}
      card.append(p);
      if(say)actions.append(button("Hear David read",async()=>{cancel();const my=revision;controller=new AbortController();try{await pack.read(lesson,say,controller.signal)}catch{if(my===revision)out.textContent="David’s voice paused. Tap to try again."}finally{if(my===revision)controller=null;}}));
    }
    if(tab==="Experiment"){
      card.append(el("h3",lesson.question));const tray=el("div","","choices");card.append(tray);
      let prop;if(options.propsBase){prop=el("div","","prop");prop.style.backgroundImage="url("+new URL(lesson.id+".png",options.propsBase).href+")";prop.setAttribute("role","img");prop.setAttribute("aria-label",lesson.object);card.prepend(prop);}
      for(const i of pack.choices(lesson)){const b=button(lesson.choices[i][0],()=>{cancel();out.replaceChildren(el("p",lesson.choices[i][1]));[...tray.children].forEach(t=>t.setAttribute("aria-pressed",String(t===b)));if(prop)prop.style.backgroundPosition=(i===0?"100%":"25%")+" 0";if(say){const my=revision;controller=new AbortController();Promise.resolve().then(()=>say(lesson.choices[i][1])).catch(()=>{}).finally(()=>{if(my===revision)controller=null;});}const move=pack.moves.library.find(m=>m.object===lesson.id);if(i===0&&move)options.playMove?.(move.id);});tray.append(b);}
    }
    if(tab==="Word bank"){
      const all=options.extraWords?.(room,lesson.id)||[];
      const vocab=[...lesson.cards];for(const c of all)if(c.term&&c.zh&&!vocab.some(w=>w.term===c.term))vocab.push(c);
      const pageSize=4;gpage=Math.min(gpage,Math.floor((vocab.length-1)/pageSize));const wrap=el("div","","bank");
      for(const c of vocab.slice(gpage*pageSize,(gpage+1)*pageSize)){const row=el("div","","entry");row.append(button(c.term,()=>window.TigerTalk.picture(c.term),"gloss"));if(c.models?.[0])row.append(el("p",c.models[0]));wrap.append(row);}
      card.append(wrap);
      if(vocab.length>pageSize){const prev=button("Previous words",()=>{gpage--;render()});prev.disabled=!gpage;const next=button("Next words",()=>{gpage++;render()});next.disabled=(gpage+1)*pageSize>=vocab.length;actions.append(prev,next);}
    }
    if(tab==="Review"){card.append(el("p","Listen and speak with David."));actions.append(button("Back to story",()=>{cancel();tab="Story";render();}));}
  }
  async function startReview(){
    const rev=revision;controller=new AbortController();try{await pack.runSpoken({lesson,learner,say,listen:voice.listen,signal:controller.signal,onProgress:(n,m)=>{if(rev===revision)out.textContent=n+" / "+m;}});if(rev===revision)card.replaceChildren(el("p","Review complete."));}
    catch{if(rev===revision)out.textContent="Voice practice paused. Open Review to try again."}
    finally{if(rev===revision)controller=null;}
  }
  selectors.append(roomSelect,objSelect);fill(roomSelect,Object.entries(pack.rooms));outer.append(selectors,title,tabs,card,out,actions);root.replaceChildren(outer);render();
  function hidden(){if(doc.hidden)cancel();}doc.addEventListener("visibilitychange",hidden);
  return {select(room,id){const target=pack.lookup(room,id);if(target){lesson=target;roomSelect.value=room;roomSelect.onchange();lesson=target;reset();}},close(){cancel();doc.removeEventListener("visibilitychange",hidden);outer.remove();}};
}

function makeNativeVoice(host){
  if(typeof host.BoomieChat?.playCharacterLine!=="function"||typeof host.BoomieListening?.create!=="function")return null;
  let active=null;
  async function say(text){await host.BoomieChat.playCharacterLine(text);}
  function listen({signal}){
    if(signal.aborted)return Promise.reject(Error("Lesson closed"));
    return new Promise((resolve,reject)=>{
      let finished=false,recognizer,timer;
      const abort=()=>complete(null,Error("Lesson closed"));
      function complete(value,error){
        if(finished)return;finished=true;clearTimeout(timer);signal.removeEventListener("abort",abort);active=null;
        try{recognizer?.stop();}catch{}
        if(error)reject(error);else resolve(value);
      }
      recognizer=host.BoomieListening.create({onState(){},onStatus(){},onLevel(){},onPartial(){},pauseMode:()=>true,onResult:text=>complete(text||""),onError:e=>complete(null,e||Error("Microphone unavailable"))});
      active=abort;signal.addEventListener("abort",abort,{once:true});timer=setTimeout(()=>complete(""),16000);Promise.resolve().then(()=>recognizer.start()).catch(e=>complete(null,e));
    });
  }
  function stop(){active?.();host.BoomieChat.cancel?.();host.BoomieUI?.stopListening?.();}
  return {say,listen,stop};
}

const lessons=[
 {
  "room": "cooking",
  "id": "jug",
  "object": "Measuring jug",
  "title": "Just Enough for Two",
  "story": "David sets out two empty cups. He holds the jug low so a little water runs into the first cup. “Stop at the line!” he says. He fills the second cup to its line too. Now both friends get a drink.",
  "question": "The recipe needs water up to the first line. How will you pour?",
  "choices": [
   [
    "Pour a little at a time",
    "The water creeps up to the first line. You can stop right there."
   ],
   [
    "Pour it all at once",
    "The water rushes past the first line. Tip some back and try a slower pour."
   ]
  ],
  "cards": [
   {
    "term": "jug",
    "zh": "量杯",
    "prompt": "The cups are empty. What can you pour from?",
    "models": [
     "I can pour from the jug.",
     "Pour from the jug."
    ]
   },
   {
    "term": "line",
    "zh": "刻度线",
    "prompt": "Tell me where to stop pouring.",
    "models": [
     "Stop at the line.",
     "Pour to the line."
    ]
   }
  ]
 },
 {
  "room": "cooking",
  "id": "bowl",
  "object": "Whisk and bowl",
  "title": "The Last Little Lump",
  "story": "A lump of flour floats in David’s bowl. He gives it a tiny poke. It bobs back up! “Can you whisk with me?” Round and round they go until the batter looks smooth.",
  "question": "A lump is hiding at the edge. Where will you move the whisk?",
  "choices": [
   [
    "Across the whole bowl",
    "The whisk reaches the edge and breaks up the last lump."
   ],
   [
    "Only in the middle",
    "The middle looks smooth. The lump still floats at the edge."
   ]
  ],
  "cards": [
   {
    "term": "whisk",
    "zh": "搅打",
    "prompt": "A lump is floating in the batter. What can we do?",
    "models": [
     "We can whisk the batter.",
     "Whisk it until it is smooth."
    ]
   },
   {
    "term": "bowl",
    "zh": "碗",
    "prompt": "The batter is splashing. Tell me what to hold still.",
    "models": [
     "Hold the bowl still.",
     "Hold the bowl."
    ]
   }
  ]
 },
 {
  "room": "cooking",
  "id": "cutter",
  "object": "Round cutter",
  "title": "The Moon in the Dough",
  "story": "David flattens some dough. “I want a little moon!” He puts a round cutter on top and gives it a press. He lifts it straight up. A full moon is sitting on the table.",
  "question": "How will you lift the cutter to keep the moon round?",
  "choices": [
   [
    "Lift it straight up",
    "A clean circle stays on the dough. Your moon is round."
   ],
   [
    "Slide it sideways",
    "The edge drags through the dough. Flatten the dough and try again."
   ]
  ],
  "cards": [
   {
    "term": "round",
    "zh": "圆形的",
    "prompt": "Tell me the shape of our dough moon.",
    "models": [
     "Our moon is round.",
     "It is round."
    ]
   },
   {
    "term": "press",
    "zh": "按压",
    "prompt": "The cutter is sitting on the dough. Tell me the next step.",
    "models": [
     "Press the cutter down.",
     "Press it down."
    ]
   }
  ]
 },
 {
  "room": "waterlab",
  "id": "cork",
  "object": "Cork and tank",
  "title": "The Tiny Ferry",
  "story": "A cork is waiting beside the tank. David draws a tiny flag on it and sets it on the water. “Will my ferry float?” He gives it a gentle push. The little flag sails across the tank.",
  "question": "Let the cork go. Where do you predict it will end up?",
  "choices": [
   [
    "At the surface",
    "The cork bobs at the surface. Its flag stays above the water."
   ],
   [
    "On the bottom",
    "Look again. The cork rises and bobs at the surface."
   ]
  ],
  "cards": [
   {
    "term": "cork",
    "zh": "软木塞",
    "prompt": "What did we use for our tiny ferry?",
    "models": [
     "We used a cork.",
     "We used the cork."
    ]
   },
   {
    "term": "float",
    "zh": "漂浮",
    "prompt": "What can our tiny ferry do on the water?",
    "models": [
     "It can float on water.",
     "The cork can float."
    ]
   }
  ]
 },
 {
  "room": "waterlab",
  "id": "pipette",
  "object": "Dropper",
  "title": "One More Drop",
  "story": "David wants three blue dots on his paper. He fills the dropper and lets one drop fall. Plip! He moves to a dry spot and makes a second dot. Where should the last drop go?",
  "question": "You want three separate dots. Where will you put the last drop?",
  "choices": [
   [
    "On a dry spot",
    "Plip! Now you can count three separate dots."
   ],
   [
    "On the first dot",
    "The first dot grows bigger. You can still count only two dots."
   ]
  ],
  "cards": [
   {
    "term": "dropper",
    "zh": "滴管",
    "prompt": "Tell me which tool to use for the tiny dots.",
    "models": [
     "Use the dropper.",
     "Fill the dropper."
    ]
   },
   {
    "term": "drop",
    "zh": "水滴",
    "prompt": "We have two dots. How much water makes our last dot?",
    "models": [
     "One more drop.",
     "Add one drop."
    ]
   }
  ]
 },
 {
  "room": "waterlab",
  "id": "sponge",
  "object": "Sponge",
  "title": "The Puddle Thief",
  "story": "A puddle spreads across David’s tray. He lays a dry sponge on it. “Where did the water go?” He holds the sponge above a bowl and gives it a squeeze. The missing water patters into the bowl.",
  "question": "How can you move the water from the wet sponge into the bowl?",
  "choices": [
   [
    "Squeeze it over the bowl",
    "Water runs out of the sponge and lands in the bowl."
   ],
   [
    "Rest it beside the bowl",
    "The sponge stays wet. The bowl is still waiting for its water."
   ]
  ],
  "cards": [
   {
    "term": "sponge",
    "zh": "海绵",
    "prompt": "There is a puddle on the tray. What can we use?",
    "models": [
     "Use the sponge.",
     "Get a dry sponge."
    ]
   },
   {
    "term": "squeeze",
    "zh": "挤压",
    "prompt": "Tell me how to get water out of the sponge.",
    "models": [
     "Squeeze it over the bowl.",
     "Squeeze the sponge."
    ]
   }
  ]
 },
 {
  "room": "garden",
  "id": "watering",
  "object": "Watering can",
  "title": "Rain for One Pot",
  "story": "Two pots sit on the shelf. David touches the soil in each. One feels damp and the other feels dry. “Who needs rain today?” He tilts his can over the dry soil. Now both pots feel damp.",
  "question": "Which pot needs a little water now?",
  "choices": [
   [
    "The one with dry soil",
    "The dry soil absorbs a little water. Stop when it feels damp."
   ],
   [
    "The one with damp soil",
    "This soil already feels damp. Check the other pot before pouring."
   ]
  ],
  "cards": [
   {
    "term": "soil",
    "zh": "土壤",
    "prompt": "What should David touch before he waters the pot?",
    "models": [
     "Touch the soil.",
     "Check the soil."
    ]
   },
   {
    "term": "dry",
    "zh": "干的",
    "prompt": "Tell me which pot needs water today.",
    "models": [
     "Water the dry pot.",
     "The soil is dry."
    ]
   }
  ]
 },
 {
  "room": "garden",
  "id": "seed",
  "object": "Seed pot",
  "title": "The Bean at the Window",
  "story": "A bean seed rests against the clear side of a pot. David checks it every morning. One day a white root curls down. Later, a green shoot peeks above the soil. “There you are!”",
  "question": "Trace the white root with your finger. Which way does it grow in this pot?",
  "choices": [
   [
    "Down into the soil",
    "The white root curves down. The green shoot grows up."
   ],
   [
    "Up past the rim",
    "The green shoot goes past the rim. The white root grows down."
   ]
  ],
  "cards": [
   {
    "term": "seed",
    "zh": "种子",
    "prompt": "Before the bean sprouted, what did we put in the pot?",
    "models": [
     "We planted a seed.",
     "Put a seed in the pot."
    ]
   },
   {
    "term": "root",
    "zh": "根",
    "prompt": "Tell me which part of our bean grows down.",
    "models": [
     "The root grows down.",
     "The white root grows down."
    ]
   }
  ]
 },
 {
  "room": "garden",
  "id": "lens",
  "object": "Magnifying glass",
  "title": "Roads on a Leaf",
  "story": "David finds a leaf with a pale stripe. He holds a lens near it. Thin lines branch off the stripe like little roads. He moves the lens sideways. The hidden roads reach all the way to the edge!",
  "question": "You want to follow one line to the edge. What will you move?",
  "choices": [
   [
    "Slide the lens along the line",
    "More of the same line comes into view. You can follow it to the edge."
   ],
   [
    "Slide the lens off the leaf",
    "The line disappears. Bring the lens back over the leaf."
   ]
  ],
  "cards": [
   {
    "term": "leaf",
    "zh": "叶子",
    "prompt": "What shall we look at to see the branching lines?",
    "models": [
     "Look at the leaf.",
     "Look at this leaf."
    ]
   },
   {
    "term": "lens",
    "zh": "透镜",
    "prompt": "The thin lines are hard to see. What can you use?",
    "models": [
     "Use the lens.",
     "Look through the lens."
    ]
   }
  ]
 },
 {
  "room": "engineering",
  "id": "bridge",
  "object": "Bridge",
  "title": "A Crossing for the Bear",
  "story": "A toy bear waits beside a gap. David lays a strip of card across it for a bridge. The card bends in the middle. He slips a block under the bend. Now the bear can cross!",
  "question": "Where should the support block go?",
  "choices": [
   [
    "Under the middle",
    "The block holds up the bend. The bear crosses the bridge."
   ],
   [
    "Beside the bridge",
    "The block sits beside the gap. The middle of the bridge still bends."
   ]
  ],
  "cards": [
   {
    "term": "bridge",
    "zh": "桥",
    "prompt": "How can the bear get across the gap?",
    "models": [
     "Cross the bridge.",
     "Walk across the bridge."
    ]
   },
   {
    "term": "middle",
    "zh": "中间",
    "prompt": "The card bends in one place. Where does the block belong?",
    "models": [
     "Put it under the middle.",
     "Under the middle of the bridge."
    ]
   }
  ]
 },
 {
  "room": "engineering",
  "id": "ramp",
  "object": "Ramp and ball",
  "title": "The Bell at the Bottom",
  "story": "David puts a bell at the bottom of a ramp. He lets a ball go just above the bell. Ding! Then he lifts the ball to the top. “Will it still reach the bell from here?”",
  "question": "How can you test the ball from the top without giving it a push?",
  "choices": [
   [
    "Let the ball go",
    "The ball rolls down the ramp and rings the bell."
   ],
   [
    "Keep holding it",
    "The ball stays at the top. Let go when you are ready to test."
   ]
  ],
  "cards": [
   {
    "term": "ramp",
    "zh": "斜坡",
    "prompt": "Tell me where the ball rolls to ring the bell.",
    "models": [
     "It rolls down the ramp.",
     "Roll it down the ramp."
    ]
   },
   {
    "term": "top",
    "zh": "顶端",
    "prompt": "Where shall we release the ball for the second test?",
    "models": [
     "Let it go at the top.",
     "Start at the top."
    ]
   }
  ]
 },
 {
  "room": "engineering",
  "id": "tower",
  "object": "Block tower",
  "title": "A Home for the Flag",
  "story": "David wants a tower for his small flag. His tall stack wobbles. He places two blocks side by side to make a wide base. Now he adds the flag. It stands!",
  "question": "Where will you put two blocks side by side to steady the tower?",
  "choices": [
   [
    "At the bottom",
    "The wide base supports the tower. The flag stands upright."
   ],
   [
    "At the very top",
    "The top gets wider, but the narrow base still wobbles."
   ]
  ],
  "cards": [
   {
    "term": "tower",
    "zh": "塔",
    "prompt": "Where can our little flag stand?",
    "models": [
     "Put it on the tower.",
     "On top of the tower."
    ]
   },
   {
    "term": "base",
    "zh": "底座",
    "prompt": "Which part of the tower should we make wider?",
    "models": [
     "Make the base wider.",
     "Build a wide base."
    ]
   }
  ]
 },
 {
  "room": "artmusic",
  "id": "palette",
  "object": "Paint palette",
  "title": "A Colour for the Frog",
  "story": "David has yellow paint and blue paint on his palette. His paper frog is waiting for a green coat. He pulls a little of each colour into a clean spot. “Green!” Now the frog matches its leaf.",
  "question": "How can you make a new colour while keeping some of each original paint?",
  "choices": [
   [
    "Mix a little in a clean spot",
    "The middle turns green. Blue and yellow are still in their own spots."
   ],
   [
    "Mix both whole puddles",
    "You get green, but the separate blue and yellow puddles are gone."
   ]
  ],
  "cards": [
   {
    "term": "palette",
    "zh": "调色板",
    "prompt": "Where can you mix two little dabs of paint?",
    "models": [
     "Mix them on the palette.",
     "On the palette."
    ]
   },
   {
    "term": "green",
    "zh": "绿色的",
    "prompt": "Blue and yellow paint are mixed. What colour can we paint the frog?",
    "models": [
     "Paint it green.",
     "We can paint it green."
    ]
   }
  ]
 },
 {
  "room": "artmusic",
  "id": "drum",
  "object": "Drum",
  "title": "A Beat for the Parade",
  "story": "David’s toy parade is ready. He plays two quick taps on his drum, then leaves a quiet beat. Tap, tap, wait. The toys take two steps and freeze. Can you lead the next round?",
  "question": "After two quick taps, what comes next in this pattern?",
  "choices": [
   [
    "Wait for one beat",
    "Tap, tap, wait. The toys freeze together on the quiet beat."
   ],
   [
    "Tap a third time",
    "The toys take a third step. Try two taps and a quiet beat."
   ]
  ],
  "cards": [
   {
    "term": "drum",
    "zh": "鼓",
    "prompt": "What shall we play to lead the toy parade?",
    "models": [
     "Play the drum.",
     "Tap the drum."
    ]
   },
   {
    "term": "beat",
    "zh": "拍子",
    "prompt": "The toys have taken two steps. How long do we wait?",
    "models": [
     "Wait for one beat.",
     "Wait one beat."
    ]
   }
  ]
 },
 {
  "room": "artmusic",
  "id": "beads",
  "object": "Pattern beads",
  "title": "The Missing Bead",
  "story": "David threads a red bead, then a blue one. Red, blue, red, blue. He holds up one last red bead. “My pattern needs a partner!” Which colour comes next?",
  "question": "Choose the bead that continues red, blue, red, blue, red.",
  "choices": [
   [
    "Add a blue bead",
    "Red, blue. The last pair matches all the others."
   ],
   [
    "Add a red bead",
    "Two reds touch at the end. Compare them with the first pair."
   ]
  ],
  "cards": [
   {
    "term": "bead",
    "zh": "珠子",
    "prompt": "The last colour is red. What do we add next?",
    "models": [
     "Add a blue bead.",
     "Use the blue bead."
    ]
   },
   {
    "term": "pattern",
    "zh": "图案规律",
    "prompt": "What did we make by repeating the same two colours?",
    "models": [
     "We made a pattern.",
     "A red and blue pattern."
    ]
   }
  ]
 },
 {
  "room": "mathlab",
  "id": "balance",
  "object": "Balance scale",
  "title": "The Moon Rock Twins",
  "story": "David puts a toy moon rock on one side of a scale. That side sinks low. He adds an equally heavy rock to the other side. The pans balance. “Twins!” he says, even though one rock looks bigger.",
  "question": "Start again with one rock. Where should its equally heavy twin go to balance the scale?",
  "choices": [
   [
    "In the empty pan",
    "The two pans hang level. The rocks weigh the same."
   ],
   [
    "Beside the first rock",
    "That pan sinks lower. The other pan is still empty."
   ]
  ],
  "cards": [
   {
    "term": "scale",
    "zh": "天平",
    "prompt": "What can we use to compare the moon rocks?",
    "models": [
     "Use the scale.",
     "Put them on the scale."
    ]
   },
   {
    "term": "balance",
    "zh": "平衡",
    "prompt": "The pans hang level. What do the two rocks do?",
    "models": [
     "They balance each other.",
     "The rocks balance."
    ]
   }
  ]
 },
 {
  "room": "mathlab",
  "id": "ruler",
  "object": "Ruler and rod",
  "title": "The Missing Centimetre",
  "story": "David puts a rod beside a ruler. Its end touches six, but its start touches one. “Six centimetres?” He slides the rod back to zero. Now its end touches five. The rod never changed!",
  "question": "Where should the rod start so you can read its length at the other end?",
  "choices": [
   [
    "Start at zero",
    "The end points to five. The rod is five centimetres long."
   ],
   [
    "Start at one",
    "The end points to six. There are still only five spaces between one and six."
   ]
  ],
  "cards": [
   {
    "term": "ruler",
    "zh": "尺子",
    "prompt": "What should we use to measure our little rod?",
    "models": [
     "Use the ruler.",
     "Measure it with the ruler."
    ]
   },
   {
    "term": "zero",
    "zh": "零刻度",
    "prompt": "Tell me where to line up the start of the rod.",
    "models": [
     "Start at zero.",
     "Line it up with zero."
    ]
   }
  ]
 },
 {
  "room": "mathlab",
  "id": "shapes",
  "object": "Triangle tiles",
  "title": "A Roof for the Rocket Shed",
  "story": "David lays out two matching right triangle tiles. Each has two equally short sides and one long side. He joins the long sides. The two tiles make a square roof for his rocket shed!",
  "question": "Which edges should meet to make the square?",
  "choices": [
   [
    "Join the long sides",
    "The two long sides meet inside the square. Four equal edges show outside."
   ],
   [
    "Touch just the tips",
    "The tips touch, but a gap is left where the roof should be."
   ]
  ],
  "cards": [
   {
    "term": "triangle",
    "zh": "三角形",
    "prompt": "What shape is each tile before we join them?",
    "models": [
     "Each tile is a triangle.",
     "It is a triangle."
    ]
   },
   {
    "term": "square",
    "zh": "正方形",
    "prompt": "Which shape did the two tiles make together?",
    "models": [
     "They made a square.",
     "The roof is a square."
    ]
   }
  ]
 },
 {
  "room": "technology",
  "id": "circuit",
  "object": "Light switch",
  "title": "Lights for the Robot",
  "story": "David’s toy robot wants to read, but its little lamp is dark. David closes the switch. The lamp lights up! He opens the switch again and the robot’s page goes dark.",
  "question": "What happens to the toy lamp when you close the switch?",
  "choices": [
   [
    "The lamp lights up",
    "The switch closes the path in this toy circuit. The lamp glows."
   ],
   [
    "The lamp stays dark",
    "Watch the lamp. Closing this switch completes the path and the lamp glows."
   ]
  ],
  "cards": [
   {
    "term": "switch",
    "zh": "开关",
    "prompt": "The robot wants light. What can David close?",
    "models": [
     "Close the switch.",
     "Close the light switch."
    ]
   },
   {
    "term": "lamp",
    "zh": "灯",
    "prompt": "Tell me what lights up on the robot’s table.",
    "models": [
     "The lamp lights up.",
     "The little lamp lights up."
    ]
   }
  ]
 },
 {
  "room": "technology",
  "id": "gears",
  "object": "Gear pair",
  "title": "The Wheels That Disagree",
  "story": "Two gears touch on David’s board. He paints a dot at the top of each gear. He turns the left gear to the right. Its dot heads right, but the other dot heads left! The teeth make them turn opposite ways.",
  "question": "The dot on the first gear starts moving right from the top. Which way does the other top dot start moving?",
  "choices": [
   [
    "To the left",
    "The touching gears turn opposite ways. The other top dot starts left."
   ],
   [
    "To the right",
    "Watch the second dot. It starts left as the first starts right."
   ]
  ],
  "cards": [
   {
    "term": "gear",
    "zh": "齿轮",
    "prompt": "What can you turn to move the second wheel?",
    "models": [
     "Turn the first gear.",
     "Turn the left gear."
    ]
   },
   {
    "term": "opposite",
    "zh": "相反的",
    "prompt": "Tell me how the two touching wheels turn.",
    "models": [
     "They turn in opposite directions.",
     "They turn opposite ways."
    ]
   }
  ]
 },
 {
  "room": "technology",
  "id": "robot",
  "object": "Coding robot",
  "title": "The Parcel at the Corner",
  "story": "David gives his robot a tiny parcel. It rolls forward to a corner, but the postbox is on its right. “Which way now?” David adds one turn and one more step. The parcel arrives!",
  "question": "The robot is at the corner. What command should it follow first?",
  "choices": [
   [
    "Turn right",
    "Now the robot faces the postbox. One forward step delivers the parcel."
   ],
   [
    "Go forward",
    "The robot rolls past the corner. Bring it back and try a turn."
   ]
  ],
  "cards": [
   {
    "term": "robot",
    "zh": "机器人",
    "prompt": "Who can take the parcel to the postbox?",
    "models": [
     "The robot can take it.",
     "Send the robot."
    ]
   },
   {
    "term": "turn",
    "zh": "转弯",
    "prompt": "The postbox is on the robot’s right. What command comes next?",
    "models": [
     "Turn right at the corner.",
     "Turn right."
    ]
   }
  ]
 },
 {
  "id": "wind-sock",
  "room": "garden",
  "object": "Wind ribbon",
  "title": "The Ribbon That Pointed",
  "story": "Pip finds a purple ribbon on the fence. David holds up a yellow ribbon. It hangs down. A feather floats past Pip’s beak. Whoosh! Both ribbons point to the right. Pip picks up a leaf. What will it do? Off it goes! The leaf follows the ribbons. The wind stops. Both ribbons droop. David waits. His paw is very still. A new breeze! Now the ribbons point left. Pip has a wind watcher, right on the fence.",
  "question": "How did Pip know the wind changed direction?",
  "choices": [
   [
    "The ribbons pointed left.",
    "Yes! The moving air pushed the ribbons the other way."
   ],
   [
    "The fence got taller.",
    "Look at the ribbons before and after the wind stops."
   ]
  ],
  "cards": [
   {
    "term": "ribbon",
    "zh": "丝带",
    "prompt": "What did David hold up to see the wind?",
    "models": [
     "He held up a ribbon."
    ]
   },
   {
    "term": "wind",
    "zh": "风",
    "prompt": "What made the ribbons move?",
    "models": [
     "The wind moved the ribbons."
    ]
   }
  ]
 },
 {
  "id": "shadow-rabbit",
  "room": "technology",
  "object": "Shadow puppet",
  "title": "The Rabbit on the Wall",
  "story": "David finds a little paper rabbit. The wall is empty. Where can Rabbit play? Click! David turns on the lamp. A rabbit shadow appears on the wall. David moves Rabbit closer to the lamp. Look at those ears! The shadow is huge. He moves Rabbit closer to the wall. The shadow gets small again. Hop, hop! David makes the shadow dance. David takes a bow. What a little show!",
  "question": "Which move made the rabbit’s shadow bigger?",
  "choices": [
   [
    "Move Rabbit closer to the lamp.",
    "Yes! Rabbit blocked more of the spreading light."
   ],
   [
    "Move Rabbit closer to the wall.",
    "That made the shadow smaller. Think of the page with the big ears."
   ]
  ],
  "cards": [
   {
    "term": "shadow",
    "zh": "影子",
    "prompt": "What appeared on the wall?",
    "models": [
     "A rabbit shadow appeared."
    ]
   },
   {
    "term": "lamp",
    "zh": "灯",
    "prompt": "What made the light for the show?",
    "models": [
     "The lamp made the light."
    ]
   }
  ]
 },
 {
  "id": "lost-button",
  "room": "mathlab",
  "object": "Round button",
  "title": "The Button That Rolled Away",
  "story": "Rabbit’s blue coat has a button missing. There it goes! A red button rolls away. It slips behind the yellow curtain. David looks under the chair. Just a sock! Rabbit points. What’s behind the curtain? David lifts it. Three shapes are hiding. A square, a triangle, and a red circle. Two little holes! David has found the button. Rabbit tucks it into a pocket. Home they go. The button is coming too.",
  "question": "How did David pick out Rabbit’s button?",
  "choices": [
   [
    "It was round with two holes.",
    "Exactly! David checked the shape and the holes."
   ],
   [
    "It had three corners.",
    "Three corners belong to the triangle. Look for a circle."
   ]
  ],
  "cards": [
   {
    "term": "round",
    "zh": "圆的",
    "prompt": "What shape was the button?",
    "models": [
     "The button was round."
    ]
   },
   {
    "term": "pocket",
    "zh": "口袋",
    "prompt": "Where did Rabbit keep it safe?",
    "models": [
     "In a pocket."
    ]
   }
  ]
 },
 {
  "id": "music-jars",
  "room": "artmusic",
  "object": "Musical jars",
  "title": "The Jar Band",
  "story": "Two empty jars. Can we make music? David pours a little water into one. Bear puts more water in the other. Same jars. Different water levels! David taps one gently. Ting! Bear taps the other. A different note! Bear closes his eyes. David taps again. Bear points. That was the first jar! Ting, tong, ting! They take turns. The jar band takes a bow.",
  "question": "What did the friends change to get two different notes?",
  "choices": [
   [
    "The amount of water.",
    "Yes! They used matching jars with different amounts of water."
   ],
   [
    "The colour of the spoon.",
    "They used the same spoon. Look inside the jars."
   ]
  ],
  "cards": [
   {
    "term": "jar",
    "zh": "罐子",
    "prompt": "What did the friends tap?",
    "models": [
     "They tapped a jar."
    ]
   },
   {
    "term": "tap",
    "zh": "轻敲",
    "prompt": "How did they make a note?",
    "models": [
     "Tap the jar gently."
    ]
   }
  ]
 },
 {
  "id": "paper-fan",
  "room": "engineering",
  "object": "Paper fan",
  "title": "A Breeze for Bear",
  "story": "Bear is hot. His little paw makes no breeze. David finds a sheet of blue paper. He folds one edge over. Flip it. Fold it back the other way. Back and forth. Look at all those folds! Pinch one end. Open the other. A fan! David waves it. Bear feels cool air. Up goes a little white feather! Bear waves the fan. David catches the feather. Now there’s a breeze at their picnic.",
  "question": "How did David turn flat paper into a fan?",
  "choices": [
   [
    "Fold it back and forth.",
    "Yes! He pinched one end and opened the folds."
   ],
   [
    "Roll it into a tight ball.",
    "A paper ball cannot open wide. Think of the folds."
   ]
  ],
  "cards": [
   {
    "term": "fold",
    "zh": "折叠",
    "prompt": "What do you do with each edge?",
    "models": [
     "Fold it back and forth."
    ]
   },
   {
    "term": "fan",
    "zh": "扇子",
    "prompt": "What made the breeze for Bear?",
    "models": [
     "The paper fan made a breeze."
    ]
   }
  ]
 }
];

const rooms={"cooking":"Little kitchen","waterlab":"Water laboratory","garden":"Greenhouse","engineering":"Maker workshop","artmusic":"Art and drama studio","mathlab":"Space maths room","technology":"Robot workshop"};

const styleText=".boomie-steam{font:17px/1.46 \"Trebuchet MS\",Arial,sans-serif;color:#153e3c;max-width:800px;margin:auto}.boomie-steam *{box-sizing:border-box}.boomie-steam button,.boomie-steam select{font:inherit;color:inherit}.boomie-steam button{cursor:pointer}.boomie-steam button:focus-visible,.boomie-steam select:focus-visible{outline:3px solid #16689a;outline-offset:2px}.boomie-steam .lab{background:#f8f5eb;border-radius:18px;padding:clamp(10px,3vw,25px)}.boomie-steam .selectors,.boomie-steam nav,.boomie-steam .choices,.boomie-steam .actions{display:flex;gap:8px;flex-wrap:wrap}.boomie-steam .selectors select{min-width:0;max-width:100%;flex:1;background:#fffdf6;border:1px solid #9eada5;border-radius:6px;padding:7px}.boomie-steam h2{font:600 clamp(23px,4vw,36px)/1.12 Georgia,serif;margin:18px 0 14px;color:#164f48}.boomie-steam h3{font:600 19px/1.35 inherit;font-size:19px;margin:0 0 14px}.boomie-steam nav{border-bottom:1px solid #c4d6c7;margin-bottom:12px}.boomie-steam nav button{background:none;border:0;border-bottom:3px solid transparent;padding:8px 6px}.boomie-steam nav button[aria-pressed=true]{border-color:#25775c;font-weight:bold}.boomie-steam .panel{padding:clamp(12px,3vw,22px);background:#fffdf7;border-radius:12px;border:1px solid #e4e3d4}.boomie-steam p{margin:0}.boomie-steam .story{font:clamp(18px,3vw,24px)/1.56 Georgia,serif}.boomie-steam .gloss{font:inherit;background:none;border:0;padding:0;text-decoration:underline;text-decoration-style:dotted;text-underline-offset:4px;color:#126652}.boomie-steam .choices button,.boomie-steam .actions button{border:1px solid #537d68;border-radius:8px;padding:8px 12px;color:#1e513e;background:#edf4e6}.boomie-steam .choices button[aria-pressed=true]{background:#215541;color:white}.boomie-steam .response:not(:empty){border-left:3px solid #3e8c72;margin:12px 0 0;padding:4px 10px}.boomie-steam .actions:not(:empty){margin-top:10px}.boomie-steam .bank{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:12px}.boomie-steam .entry strong,.boomie-steam .entry span{display:block}.boomie-steam .entry span{font-size:15px;color:#3c6658}.boomie-steam .entry p{font-size:15px;margin-top:6px}.boomie-steam .prop{margin:auto;width:min(140px,30%);aspect-ratio:1;background-repeat:no-repeat;background-position:0 0;background-size:500% 100%}.boomie-steam .actions button:disabled{opacity:.45}@media(max-height:430px){.boomie-steam .lab{padding:7px}.boomie-steam h2,.boomie-steam nav{margin:4px 0}.boomie-steam .panel{padding:9px}.boomie-steam .story{font-size:17px;line-height:1.32}.boomie-steam nav button{padding:3px 6px}.boomie-steam .prop{max-width:65px}}";


for(const [id,title,base,lines] of [["picnic-pour", "The Picnic Pour", "jug", ["Pip brings a cup for the picnic.", "David finds a cup for himself.", "Oops! The water splashes over the edge.", "David holds the jug low and pours slowly.", "Now both friends have just enough to drink."]], ["pancake-team", "The Pancake Team", "bowl", ["Rabbit brings flour for breakfast.", "David adds milk to the bowl.", "The batter is full of little lumps.", "Rabbit holds the bowl while David stirs.", "Smooth at last! Teamwork makes a lovely breakfast."]], ["tiny-garden", "A Tiny Garden", "seed", ["David finds a little seed.", "He makes a small hole in the soil.", "He covers the seed and gives it water.", "For a while, nothing seems to happen.", "Then a green shoot peeks out. Hello, tiny garden!"]], ["thirsty-leaves", "The Thirsty Leaves", "watering", ["David sees a plant with drooping leaves.", "He feels the dry soil with one finger.", "The watering can has a gentle shower.", "David gives the roots a little drink.", "Later, the leaves lift up. The plant looks happy!"]], ["bridge-friends", "A Bridge for Friends", "bridge", ["David wants to cross a little gap.", "His first bridge bends in the middle.", "He brings another block to help.", "With support underneath, the bridge feels strong.", "One friend, then another. Everybody gets across!"]], ["tower-again", "Try Again, Tower!", "tower", ["David starts a tower with a small block.", "He puts a big block on top.", "Wobble, wobble! Down comes the tower.", "This time, the biggest blocks go at the bottom.", "Up it grows. Trying again gave David a better idea!"]], ["colour-surprise", "The Colour Surprise", "palette", ["David puts two colours on his palette.", "He dips his brush into the first colour.", "Then he adds a little of the second.", "Round and round goes the brush. A new colour appears!", "David paints a cheerful picture with his surprise colour."]], ["quiet-beat", "The Quiet Beat", "drum", ["David has a drum and two sticks.", "He taps hard. That is a loud sound!", "He tries a tiny tap instead.", "Tap, tap, pause. Rabbit copies his quiet beat.", "They make music together without waking the room."]], ["ramp-race", "The Gentle Ramp", "ramp", ["David puts a wheel at the top of a ramp.", "Ready, steady, roll! Down it goes.", "He makes the ramp a little higher.", "The wheel rolls down faster this time.", "David lowers the ramp for a slow, gentle finish."]], ["robot-helper", "The Helpful Robot", "robot", ["David has a robot that needs a job.", "He gives it one clear instruction.", "The robot tries, but something is not quite right.", "David checks the parts and tries again.", "Now it works! The helpful robot is ready to play."]]]){const source=lessons.find(l=>l.id===base);lessons.push({...JSON.parse(JSON.stringify(source)),id,title,story:lines.join(" ")});}
const kit=makeLessonPack(lessons,rooms,makeReview(),boomieMoves(),makeRigTracks(),makeRegistration());

kit.mount=function(target,options={}){const doc=target.ownerDocument;if(!doc.getElementById("boomie-steam-style")){const style=doc.createElement("style");style.id="boomie-steam-style";style.textContent=styleText;doc.head.appendChild(style);}target.classList.add("boomie-steam");return runLab(kit,target,options);};

kit.nativeVoice=makeNativeVoice;global.BoomieStoryLab=kit;

})(globalThis);