/* Deterministic poses: every action starts on the next animation frame. */
(()=>{
const actions=[
 ['star-jump','⭐','Star jump','星星跳','Star jump! Reach out like a shining star!'],
 ['shimmy','🕺','Shoulder shimmy','抖肩舞','Shake your shoulders with me! Shimmy, shimmy!'],
 ['dance','🪩','Dance','跳舞','Let’s dance! Wiggle, wiggle, hooray!'],
 ['run','🏃','Run','跑步','Here I go! Look at my speedy feet!'],
 ['stretch','🙆','Stretch','伸懒腰','A big stretch! Reach up to the sky!'],
 ['walk','🚶','Walk','走路','Step, step, step! I’m going for a walk.'],
 ['jump','🦘','Jump','跳跃','Ready? Boing! Up I go!'],
 ['wave','👋','Wave','挥手','Hello there! Here’s a big wave!'],
 ['spin','🌀','Spin','转圈','Round and round! Whee!'],
 ['wiggle','〰️','Wiggle','扭一扭','Wiggle to the left! Wiggle to the right!'],
 ['clap','👏','Clap','拍手','Clap, clap, clap! Let’s make a rhythm!'],
 ['hop','🐰','Bunny hop','兔子跳','Hop, hop! I’m a little bunny!'],
 ['tiptoe','🤫','Tiptoe','踮脚走','Shh! Tiny, quiet steps!'],
 ['robot','🤖','Robot','机器人舞','Beep, boop! Look at my robot moves!'],
 ['peekaboo','🫣','Peekaboo','躲猫猫','Where’s David? Peekaboo! Here I am!'],
 ['bow','🎩','Take a bow','鞠躬','Ta-da! Thank you, thank you!'],
 ['superhero','🦸','Superhero','超级英雄','David to the rescue! Whoosh!'] ,
["high-five", "🖐️", "High five", "击掌", "High five! Put your hand up!"],
["penguin", "🐧", "Penguin waddle", "企鹅摇摆", "Let’s waddle like penguins!"],
["flap", "🐦", "Flap your wings", "扇翅膀", "Flap your wings with me!"],
["drumroll", "🥁", "Drumroll", "打鼓", "Ready for a drumroll?"]
].filter(a=>['star-jump','shimmy','dance','run','jump','wave','spin','robot','peekaboo','high-five'].includes(a[0])).map(([id,emoji,label,zh,text])=>({id,emoji,label,zh,text,clip:'fun-'+id,duration:4200}));
function pose(id,t,gentle=false){const speed=1.25,p=t*speed,s=Math.sin(p*5),slow=Math.sin(p*2);const v={x:480,y:326,rot:0,sx:1,sy:1,armL:{x:-145,y:34},armR:{x:145,y:34},leg:0,eyes:1,tongue:false};
 const lift=(l,r)=>{v.armL=l;v.armR=r};
 if(id==='dance'){v.leg=s;v.y-=Math.abs(s)*(gentle?5:24);v.rot=s*.12;lift({x:-135,y:-70+s*40},{x:135,y:-70-s*40});}
 if(id==='run'||id==='walk'||id==='tiptoe'){v.leg=Math.sin(p*(id==='run'?11:id==='tiptoe'?3:5));v.x+=Math.sin(p*1.1)*(gentle?15:75);v.y-=Math.abs(v.leg)*(id==='run'?20:id==='tiptoe'?3:7);v.rot=id==='run'?.08:0;lift({x:-137,y:28+v.leg*37},{x:137,y:28-v.leg*37});if(id==='tiptoe'){v.y-=12;v.armR={x:28,y:4};}}
 if(id==='stretch'){const n=(slow+1)/2;lift({x:-110,y:30-n*202},{x:110,y:30-n*202});v.sy=1+n*.06;v.rot=slow*.05;v.eyes=.7;}
 if(id==='jump'||id==='hop'){const n=Math.max(0,Math.sin(p*(id==='hop'?6:4)));v.y-=n*(gentle?14:id==='hop'?55:95);v.sy=1-.05*Math.cos(p*4);lift({x:id==='hop'?-70:-125,y:id==='hop'?-155:-20-n*80},{x:id==='hop'?70:125,y:id==='hop'?-155:-20-n*80});}
 if(id==='wave'){v.armR={x:125+s*20,y:-115};v.rot=slow*.03;}
 if(id==='spin'){v.sx=(Math.cos(p*4)<0?-1:1)*Math.max(.16,Math.abs(Math.cos(p*4)));v.armL={x:-171,y:-24};v.armR={x:171,y:-24};v.y-=Math.abs(s)*8;}
 if(id==='wiggle'){v.rot=s*.17;v.x+=s*(gentle?8:28);v.sx=1+.04*s;v.sy=1-.04*s;lift({x:-153,y:35+slow*25},{x:153,y:35-slow*25});}
 if(id==='clap'){const n=(Math.cos(p*7)+1)/2;lift({x:-22-n*100,y:42},{x:22+n*100,y:42});v.y-=Math.abs(s)*4;}
 if(id==='robot'){const n=Math.sign(Math.sin(p*3));v.rot=n*.07;v.x+=n*12;lift({x:-155,y:n>0?-90:45},{x:155,y:n>0?45:-90});v.leg=n*.5;}
 if(id==='peekaboo'){const n=Math.sin(p*2)>-.1;lift(n?{x:-43,y:-56}:{x:-165,y:-50},n?{x:43,y:-56}:{x:165,y:-50});v.rot=n?0:.04;}
 if(id==='bow'){const n=(Math.sin(p*1.8)+1)/2;v.sy=1-n*.32;v.y+=n*43;v.eyes=1-n*.65;lift({x:-90,y:65},{x:65,y:45});}
 if(id==='superhero'){v.y-=35+slow*(gentle?8:25);v.x+=slow*(gentle?12:55);v.rot=-.22;lift({x:-110,y:48},{x:112,y:-169});v.leg=.7;}
 return v;
}
// Accept complete requests, so a conversation about dancing does not start a dance.
const aliases = new Map();
for (const action of actions) {
 for (const term of [action.id.replace(/-/g,' '),action.label.toLowerCase(),action.zh]) aliases.set(term, action);
}
const commands = {
 'star-jump':['star jump','jumping jack','jumping jacks'],shimmy:['shoulder shimmy','shake your shoulders','do a shimmy'],
 dance:['a dance','dance with me','show me your dance moves'], run:['run in place','go for a run'],
 walk:['go for a walk','walk in place'], stretch:['stretch your arms','stretch up'],
 jump:['jump up','jump up and down'], wave:['wave hello','wave goodbye','wave at me','wave your hand'],
 spin:['spin around','turn around','twirl'], wiggle:['wiggle your hips'], clap:['clap your hands'],
 hop:['hop like a bunny','bunny hop'], tiptoe:['walk on tiptoes'], robot:['be a robot','robot dance','move like a robot'],
 peekaboo:['play peekaboo','peek a boo'], bow:['take a bow'], superhero:['be a superhero','superhero pose'],
 'high-five':['give me a high five','give me five','high five me'], penguin:['waddle','waddle like a penguin','do the penguin waddle'],
 flap:['flap your wings','flap like a bird','flap wings'], drumroll:['drum roll','play a drumroll','play a drum roll','play the drums','drum your paws']
};
for (const [id,terms] of Object.entries(commands)) {
 const move=actions.find(item=>item.id===id);
 if(move)for(const term of terms)aliases.set(term,move);
}
function match(text){
 let words=String(text).toLowerCase().replace(/[’']/g,'').replace(/[-.,!?，。！？]/g,' ').replace(/\s+/g,' ').trim();
 words=words.replace(/^(?:(?:hey |hi |okay )?(?:david|boomie|tiger)\s+|please\s+|(?:can|could|would|will) you\s+|lets\s+|(?:do|show me) (?:a |an |the )?)+/,'');
 words=words.replace(/(?:\s+(?:for me|please|david|now|again))+$/,'').trim();
 return aliases.get(words)||null;
}
const forMeGrammar=Array.from(aliases.keys()).filter(term=>/^[a-z ]+$/.test(term) && !term.includes(' for me')).map(term=>term+' for me');
window.BoomieFun={actions,pose,match,forMeGrammar};
})();