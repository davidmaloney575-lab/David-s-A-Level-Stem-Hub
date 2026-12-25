/* Original story scenes, with only David's mascot identity updated. */
(() => {
 'use strict';
 const books={"balance":[5,3,363,210],"beads":[5,3,364,210],"bowl":[5,3,363,210],"bridge":[5,3,363,210],"circuit":[5,3,363,210],"cork":[5,3,363,210],"cutter":[5,3,364,210],"drum":[5,3,363,210],"gears":[5,3,363,210],"jug":[5,3,363,210],"lens":[5,3,364,210],"lost-button":[10,5,557,276],"music-jars":[10,5,557,276],"palette":[5,3,363,210],"paper-fan":[10,5,557,276],"pipette":[5,3,363,210],"ramp":[5,3,363,210],"robot":[5,3,364,210],"role-artmusic":[5,3,363,210],"role-cooking":[5,3,363,210],"role-engineering":[5,3,363,210],"role-garden":[5,3,363,210],"role-mathlab":[5,3,363,210],"role-technology":[5,3,363,210],"role-waterlab":[5,3,363,210],"ruler":[5,3,363,210],"seed":[5,3,363,210],"shadow-rabbit":[10,5,557,276],"shapes":[5,3,364,210],"sponge":[5,3,364,210],"tower":[5,3,364,210],"watering":[5,3,363,210],"wind-sock":[10,5,557,276]};
 const originalPages={"wind-sock":[3,5,6],"shadow-rabbit":[2],"lost-button":[2,3,7,9],"music-jars":[4],"cork":[3],"pipette":[5],"watering":[1,5],"seed":[4,5],"lens":[2,4],"shapes":[5],"robot":[2,3,4,5],"role-waterlab":[3],"role-garden":[3],"role-engineering":[2,3,4]};
 const base=new URL('./david-books/',document.currentScript.src),cache=new Map();
 function load(id,index){
  const original=originalPages[id]?.includes(index+1),key=original?id+':'+index:id;
  const url=original?new URL('../simple-story/'+id+'-'+(index+1)+'.webp',base):new URL(id+'.png',base);
  if(cache.has(key)){const value=cache.get(key);cache.delete(key);cache.set(key,value);return value;}
  const result=new Promise((resolve,reject)=>{const img=new Image();img.decoding='async';img.onload=()=>resolve(img);img.onerror=()=>{cache.delete(key);reject(Error('Story artwork unavailable'));};img.src=url.href;});
  cache.set(key,result);
  if(cache.size>4)cache.delete(cache.keys().next().value);
  return result;
 }
 Object.assign(books,{"picnic-pour": [5, 3, 724, 362], "pancake-team": [5, 3, 768, 341], "tiny-garden": [5, 3, 600, 437], "thirsty-leaves": [5, 3, 768, 341], "bridge-friends": [5, 3, 724, 362], "tower-again": [5, 3, 724, 362], "colour-surprise": [5, 3, 768, 341], "quiet-beat": [5, 3, 768, 341], "ramp-race": [5, 3, 623, 421], "robot-helper": [5, 3, 600, 437]});
 function image(id,index=0,text=''){
  const spec=books[id];if(!spec||index<0||index>=spec[0])throw Error('Unknown story page');
  const canvas=document.createElement('canvas');canvas.className='bookArt davidBookArt';canvas.width=spec[2];canvas.height=spec[3];
  canvas.dataset.book=id;canvas.dataset.page=String(index);canvas.dataset.character='david';canvas.dataset.rendered='loading';
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label',text||'David the tiger in the story');canvas.setAttribute('aria-busy','true');
  canvas.ready=load(id,index).then(sheet=>{const original=originalPages[id]?.includes(index+1),w=sheet.naturalWidth/(original?1:2),h=sheet.naturalHeight/(original?1:spec[1]);canvas.getContext('2d').drawImage(sheet,original?0:index%2*w,original?0:Math.floor(index/2)*h,w,h,0,0,canvas.width,canvas.height);canvas.dataset.originalScene=String(!!original);canvas.dataset.rendered='true';canvas.setAttribute('aria-busy','false');}).catch(()=>{canvas.dataset.rendered='error';canvas.setAttribute('aria-busy','false');canvas.setAttribute('aria-label','Picture unavailable. '+text);});
  return canvas;
 }
 window.DavidBookArt={image,books};
})();
