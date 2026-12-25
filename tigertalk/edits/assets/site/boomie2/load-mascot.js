// Always keep a decoded local pose available. A missing motion, graphics reset,
// or empty 3D frame must not replace David with an empty room.
(() => {
  const stage = document.getElementById('stage');
  const cover = document.getElementById('davidBoot');
  const retry = cover.querySelector('button');
  const lightKey = 'tiger.graphics.light';
  const forced = new URLSearchParams(location.search).get('display') === 'light';
  const chrome = Number((/Chrome\/(\d+)/.exec(navigator.userAgent)||[])[1] || 150);
  // On Android, keep the CPU and GPU available for listening, generation
  // and speech. An explicit full-3D choice is respected at session start.
  let light = !!window.BoomieAndroid || chrome < 110 || (navigator.deviceMemory && navigator.deviceMemory <= 4);
  try {
    const choice = localStorage.getItem(lightKey);
    if (choice !== null) light = choice === 'yes';
  } catch {}
  // A recovery launch keeps the parent's saved graphics preference intact.
  light = !!(forced || light);
  const duration = {idle:2133,speaking:2400,listening:2200,wave:2100,dance:2400,
    jump:1867,clap:2967,stretch:2967,spin:2967,walk:1033,run:633,bow:7267,peekaboo:2967,robot:1800,
    'high-five':2200,penguin:1550,flap:1400,drumroll:800,'star-jump':1600,shimmy:1800};
  const articulated=['wave','dance','jump','clap','stretch','spin','walk','run','bow','peekaboo','robot','high-five','penguin','flap','drumroll','star-jump','shimmy'];
  const counts=Object.fromEntries(articulated.map(key=>[key,36]));
  let mouthTracks={};
  fetch('./frames/mouth-tracks.json?v=3634').then(r=>r.json()).then(data=>{mouthTracks=data}).catch(()=>{});
  const primary = Object.freeze({idle:48, speaking:48, listening:48});
  const similar = {cheer:'clap',celebrate:'clap',hop:'jump',tiptoe:'walk',wiggle:'dance',
    'high-five':'wave',flap:'wave',penguin:'walk',drumroll:'clap',superhero:'stretch'};
  const sheets = new Map();
  let active = '', activeSerial = null, start = 0, rig = null, usingRig = false;
  let displayed = null, transition = null;
  let shown = false, resolveFrame, bootDeadline = 0;
  window.davidFirstFrame = new Promise(resolve => { resolveFrame = resolve; });
  const ready = image => !!(image?.complete && image.naturalWidth && image.naturalHeight);
  function openSheet(name) {
    const url='./frames/'+name+'.webp?v=3634';
    // A bitmap decodes away from drawImage. Keep the standard image path
    // for Android WebViews without ImageBitmap or local fetch support.
    const tile={complete:false,naturalWidth:0,naturalHeight:0,source:null};
    function accept(surface){
      if(tile.released){surface.close?.();return;}
      tile.source=surface;
      tile.naturalWidth=surface.naturalWidth??surface.width;
      tile.naturalHeight=surface.naturalHeight??surface.height;
      tile.complete=true;
    }
    function useImage(){
      if(tile.released)return;
      const img=new Image();
      img.decoding='async';
      img.onload=()=>accept(img);
      img.onerror=()=>{tile.complete=true;};
      img.src=url;
    }
    if(typeof createImageBitmap==='function' && /^https?:$/.test(location.protocol)){
      fetch(url).then(r=>{if(!r.ok)throw Error('Missing local pose');return r.blob();})
        .then(blob=>createImageBitmap(blob)).then(accept,useImage);
    } else useImage();
    return tile;
  }
  function discard(key){
    const tile=sheets.get(key);
    if(!tile)return;
    tile.released=true;
    tile.source?.close?.();
    if(tile.mouth){tile.mouth.released=true;tile.mouth.source?.close?.();}
    sheets.delete(key);
  }
  function sheet(name) {
    let img = sheets.get(name);
    if (img) { sheets.delete(name); sheets.set(name,img); return img; }
    img = openSheet(name);
    if(articulated.includes(name))img.mouth=openSheet(name+'-mouth');
    sheets.set(name,img);
    // Retain the conversation poses and the active motion.
    if (sheets.size > 6) {
      for (const key of sheets.keys()) {
        if (!['idle','speaking','listening',active,name,displayed?.key,transition?.from.key].includes(key)) {
          discard(key);
          break;
        }
      }
    }
    return img;
  }
  const idle = sheet('idle');
  sheet('wave');
  // Prioritize the first visible pose before fetching the larger sheets.
  window.davidFirstFrame.then(() => {
    if (!light || document.hidden) return;
    sheet('speaking');
    sheet('listening');
  });
  const portrait = document.querySelector('.tigerBrandIcon');
  const watch = setTimeout(() => {
    cover.querySelector('span').textContent = 'The classroom is taking longer than usual.';
    retry.hidden = false;
  }, 12000);
  retry.onclick = () => location.replace('./?display=light');
  function presented() {
    if (shown || document.hidden) return;
    shown = true;
    clearTimeout(watch);
    stage.dataset.frameRendered = 'true';
    document.getElementById('avatarLoading').hidden = true;
    document.documentElement.classList.remove('david-loading');
    cover.hidden = true;
    resolveFrame();
  }
  // Decide which renderer owns this session before uncovering the stage.
  // Never upgrade a visible tiger, or downgrade him because speech used CPU.
  if (!light) {
    bootDeadline = performance.now() + 1800;
    import('../eboom/mascot.js?v=3634').then(() => {
      rig = window.TigerRig;
      if (!rig || light) releaseRig();
    }).catch(releaseRig);
  }
  function rendererReady() {
    if (!light) {
      if (rig?.ready) return true;
      if (!shown && !rig?.failed && performance.now() < bootDeadline) return false;
      releaseRig();
    }
    const wave = sheets.get('wave');
    return ready(idle) || (idle.complete && (ready(wave) || (wave?.complete && ready(portrait))));
  }
  function releaseRig() {
    const previous = rig;
    rig = null;
    usingRig = false;
    light = true;
    try { previous?.dispose?.(); } catch {}
  }
  // One pose per frame, with a short attack and a softer release to
  // remove rapid shape changes between neighbouring audio samples.
  const rest = Object.freeze({open:0,round:0,wide:0});
  let previousPose = rest, lastPoseMs = -Infinity;
  function voicePose(state) {
    if (state.state !== 'speaking') {
      lastPoseMs = -Infinity;
      return previousPose = rest;
    }
    const delta = Math.min(250,Math.max(0,state.ms-lastPoseMs));
    lastPoseMs = state.ms;
    let raw;
    try { raw = window.TigerMouth?.pose(); } catch {}
    if (!raw || !Number.isFinite(raw.open)) return previousPose = rest;
    const lerp = (key,tau) => {
      const target = Math.min(1,Math.max(0,raw[key] || 0));
      return target + (previousPose[key]-target)*Math.exp(-delta/tau);
    };
    const open = lerp('open',raw.open > previousPose.open ? 23 : 42);
    return previousPose = open < .008 ? rest :
      {open, round:lerp('round',55), wide:lerp('wide',55)};
  }
  // Rig-projected upper lip at each frame in the fixed classroom camera.
  // The clean muzzle has no painted mouth beneath the animated curve.
  const smileAt = [[477.853,270.855],[478.97,272.196],[480.068,273.48],[481.129,274.661],[482.132,275.694],[483.061,276.545],[483.898,277.189],[484.629,277.612],[485.242,277.812],[485.725,277.798],[486.072,277.587],[486.275,277.206],[486.332,276.689],[486.243,276.074],[486.01,275.398],[485.637,274.701],[485.131,274.017],[484.501,273.374],[483.76,272.795],[482.919,272.292],[481.994,271.87],[481,271.524],[479.956,271.243],[478.878,271.008],[477.785,270.795],[476.695,270.579],[475.626,270.336],[474.597,270.042],[473.623,269.68],[472.721,269.24],[471.906,268.718],[471.19,268.12],[470.586,267.461],[470.103,266.764],[469.75,266.059],[469.532,265.382],[469.454,264.771],[469.517,264.265],[469.721,263.901],[470.064,263.712],[470.54,263.724],[471.142,263.953],[471.861,264.407],[472.685,265.081],[473.602,265.96],[474.594,267.016],[475.646,268.214],[476.739,269.51]];
  function speak(ctx,frame,{open,round,wide}) {
    const [x,y]=smileAt[frame];
    const w=32.2-9.6*round+3.1*wide;
    const arc=13.6-6*round+1.6*wide, h=24.4*open;
    ctx.save();
    try {
      ctx.translate(x,y+1.2-open*2.8);
      ctx.beginPath();
      ctx.moveTo(-w,-arc);
      ctx.quadraticCurveTo(0,arc,w,-arc);
      ctx.lineWidth=2.65;
      ctx.lineCap='round';
      ctx.lineJoin='round';
      ctx.strokeStyle='#511c13';
      if(open<.038){ctx.stroke();return;}
      // Same parabolic seam when closed, with a rounded lower jaw at full opening.
      ctx.bezierCurveTo(.70*w,.28*arc+.21*h,.41*w,h,0,h);
      ctx.bezierCurveTo(-.41*w,h,-.70*w,.28*arc+.21*h,-w,-arc);
      ctx.closePath();
      const shade=ctx.createLinearGradient(0,-arc,0,h);
      shade.addColorStop(0,'#431720');
      shade.addColorStop(1,'#892b38');
      ctx.fillStyle=shade;
      ctx.fill();ctx.stroke();ctx.clip();
      if(open>.22){
        ctx.globalAlpha=Math.min(1,(open-.22)/.40);
        ctx.fillStyle='#fa717d';
        ctx.beginPath();
        ctx.ellipse(0,h*1.08,.54*w,.42*h,0,0,Math.PI*2);
        ctx.fill();
      }
      const t=.72*w, a=arc*.72*.72;
      const depth=(.41-.11*open)*h;
      ctx.beginPath();
      ctx.moveTo(-t,-a);
      ctx.quadraticCurveTo(0,a,t,-a);
      ctx.bezierCurveTo(t,-a*.26+depth*.60,.65*t,depth,0,depth);
      ctx.bezierCurveTo(-.65*t,depth,-t,-a*.26+depth*.60,-t,-a);
      ctx.globalAlpha=Math.min(1,Math.max(0,(open-.045)/.16));
      ctx.fillStyle='#fffefe';ctx.fill();
    } finally {ctx.restore();}
  }
  // A new frame is due when its source tile changes. Voice shapes and
  // moving props animate independently, so the host never skips those.
  let paintedSheet='', paintedIndex=-1;
  function tileIndex(ms,key,gentle){
    const total=primary[key]||counts[key]||24;
    if(gentle && ['idle','listening','speaking'].includes(key))return 0;
    let elapsed=Math.max(0,ms-start)*(gentle?.5:articulated.includes(key)?1.30:1);
    // Rest for ten seconds, then one small breathing/blinking loop.
    // samePose lets the host skip all unchanged canvas work during the hold.
    if(key==='idle'||key==='listening'){const phase=elapsed%(10000+duration[key]);if(phase<10000)return 0;elapsed=phase-10000;}
    return Math.min(total-1,Math.floor((elapsed%duration[key])*total/duration[key]));
  }
  function samePose(ms,mood,gentle){
    const key=mood==='idle'?'idle':mood==='speaking'?'speaking':mood==='listening'||mood==='thinking'?'listening':'';
    return !transition && !!key && light && active===key && paintedSheet===key &&
      paintedIndex===tileIndex(ms,key,gentle) && ready(sheets.get(key));
  }
  function actionKey(action){
    return Object.hasOwn(duration,action)?action:(Object.hasOwn(similar,action)?similar[action]:'idle');
  }
  const settleSheets=new Map();
  function settleSheet(phase){
    if(settleSheets.has(phase))return settleSheets.get(phase);
    const image=openSheet('wave-settle-'+phase);settleSheets.set(phase,image);
    for(const key of settleSheets.keys())if(settleSheets.size>3&&key!==phase&&key!==0){const old=settleSheets.get(key);old.released=true;old.source?.close?.();settleSheets.delete(key);}
    return image;
  }
  function prepareAction(action){const key=actionKey(action);sheet(key);if(key==='wave')settleSheet(0);}
  const jawCanvas=document.createElement('canvas');jawCanvas.width=96;jawCanvas.height=88;
  const jawPen=jawCanvas.getContext('2d');
  function softenJaw(){
    jawPen.globalCompositeOperation='destination-in';
    for(const [x0,y0,x1,y1] of [[0,0,8,0],[96,0,88,0],[0,0,0,8],[0,88,0,80]]){
      const mask=jawPen.createLinearGradient(x0,y0,x1,y1);mask.addColorStop(0,'transparent');mask.addColorStop(1,'black');jawPen.fillStyle=mask;jawPen.fillRect(0,0,96,88);
    }
    jawPen.globalCompositeOperation='source-over';
  }

  function paintPose(ctx,pose){
    const {image,key,frame,viseme}=pose;
    const total=primary[key]||counts[key]||24;
    const w=image.naturalWidth/6,h=image.naturalHeight*6/total;
    ctx.save();
    try{
      ctx.globalAlpha=1;
      const dest=primary[key]?[288,93,384,438]:[195,81,570,491];
      ctx.drawImage(image.source,(frame%6)*w,Math.floor(frame/6)*h,w,h,...dest);
      if(key==='speaking')speak(ctx,frame,viseme||rest);
      else if((viseme?.open||0)>.008 && ready(image.mouth) && mouthTracks[key]?.[frame]){
        // Jaw patches come from this exact body frame, including turned heads
        // and paws in front of the muzzle. The original muzzle stays aligned.
        const opening=Math.min(.9,Math.max(0,viseme?.open||0)),level=opening/.3;
        const low=Math.floor(level),high=Math.min(3,low+1),blend=level-low;
        const [x,y]=mouthTracks[key][frame],pw=image.mouth.naturalWidth/6,ph=image.mouth.naturalHeight/(total/6*4);
        jawPen.clearRect(0,0,96,88);
        const jaw=(row,alpha)=>{jawPen.globalAlpha=alpha;jawPen.drawImage(image.mouth.source,frame%6*pw,(Math.floor(frame/6)+row*total/6)*ph,pw,ph,0,0,96,88);};
        jaw(low,1);if(blend>.01)jaw(high,blend);jawPen.globalAlpha=1;
        softenJaw();ctx.drawImage(jawCanvas,x,y);
      }
      stage.dataset.mouthOpen=String(viseme?.open||0);
    }finally{ctx.restore();}
  }
  function local(ctx, state) {
    const {ms,action,state:mood,gentle,serial=0}=state;
    // A requested move owns the body even while its spoken introduction plays.
    // Conversation poses apply only when there is no explicit body action.
    const move=actionKey(action);
    const key=move!=='idle'?move:mood==='speaking'?'speaking':
      (mood==='listening'||mood==='thinking')?'listening':'idle';
    const next=sheet(key);
    if(ready(next)){
      if(active!==key || (move!=='idle' && serial!==activeSerial)){
        const phase=displayed?.key==='wave'?Math.round(displayed.frame/6)%6:0;
        const settle=displayed?.key==='wave'&&['idle','listening','speaking'].includes(key)?settleSheet(phase):null;
        transition=displayed?{from:displayed,start:ms,settle:ready(settle)?settle:null}:null;
        active=key;activeSerial=serial;start=ms;
      }
      const frame=tileIndex(ms,key,gentle);
      const pose={image:next,key,frame,viseme:state.viseme||voicePose(state)};
      if(key==='wave')settleSheet(Math.round(frame/6)%6);
      if(transition){
        const age=ms-transition.start,span=transition.settle?680:320;
        const t=Math.min(1,Math.max(0,age/span)),ease=t*t*(3-2*t);
        if(transition.settle){
          const frame=Math.min(17,Math.floor(t*18)),image=transition.settle;
          // Keep the tiger fully opaque: real skeletal frames provide motion.
          ctx.drawImage(image.source,frame%6*480,Math.floor(frame/6)*300,480,300,0,0,960,600);
        }else paintPose(ctx,pose);
        if(t>=1)transition=null;
      }else paintPose(ctx,pose);
      displayed=pose;paintedSheet=key;paintedIndex=frame;
      stage.dataset.renderer='local-frames';
      stage.dataset.motionSheet=key;stage.dataset.motionFrame=String(frame);
      return true;
    }
    // Decode a new action without swapping the current tiger for idle/blank.
    if(displayed && ready(displayed.image)){paintPose(ctx,{...displayed,viseme:state.viseme||voicePose(state)});return true;}
    for(const fallback of ['idle','wave']){
      const image=sheets.get(fallback);
      if(!ready(image))continue;
      displayed={image,key:fallback,frame:0,viseme:rest};
      paintPose(ctx,displayed);paintedSheet='';paintedIndex=-1;
      stage.dataset.renderer='local-frames';return true;
    }
    if(idle.complete && ready(portrait)){
      ctx.drawImage(portrait,285,110,390,390);
      stage.dataset.renderer='portrait';return true;
    }
    return false;
  }
  function draw(ctx,state) {
    state = {...state, viseme:voicePose(state)};
    usingRig = false;
    if (rig?.ready) {
      ctx.save();
      try {
        if (rig.draw(ctx,state)) { usingRig=true; return true; }
      } catch {} finally { ctx.restore(); }
      releaseRig();
    }
    return local(ctx,state);
  }
  function background() {
    if (!document.hidden) return;
    for (const key of sheets.keys()) if (!['idle','listening','speaking',displayed?.key,transition?.from.key].includes(key) && ready(idle)) discard(key);
    if (!ready(idle)) sheet('wave');
  }
  document.addEventListener('visibilitychange',background);
  window.Boomie3D = {
    draw, presented, local, samePose, prepareAction, actionDuration:action=>(action==='bow'?8000:4200)/1.30, releaseRig, frameReady:()=>window.davidFirstFrame,
    get light(){return light;},
    get ready(){return rendererReady();},
    hands(){try{return usingRig ? rig?.hands() || null : null;}catch{return null;}}
  };
})();
