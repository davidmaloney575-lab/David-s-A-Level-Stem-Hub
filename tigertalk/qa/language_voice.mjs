import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {topicRequest,emotionalCue} from '../edits/assets/site/boomie2/language-cues.js';
import {promptFor,wantsTwo} from '../edits/assets/site/boomie2/conversation.js';
import {getEmotion} from '../edits/assets/site/boomie2/emotion.js';
import {compactSilence} from '../edits/assets/site/boomie2/speech-timing.js';
for(const text of ["Let's talk about cheese",'lets talk about dinosaurs','Tell me about rainbows','Can we talk about the moon?']){
 assert(topicRequest(text));assert(wantsTwo(text));assert.match(promptFor({},text),/Describe the requested topic directly/);
}
assert.equal(topicRequest("I'm sad"),'');
for(const [text,mood] of [["I'm scared",'sad'],["I'm not scared",'neutral'],["I'm not happy",'sad'],["I am not sad, but I am worried",'sad'],['What is sadness?','neutral'],['I did it!','happy'],['Please whisper','whisper'],["Don't whisper",'neutral'],['This is too hard','sad'],['不害怕','neutral']])assert.equal(getEmotion('',text,'',[]),mood,text);
assert.equal(emotionalCue('a little',[{role:'user',content:"I'm worried"}]).mood,'sad');
assert.equal(emotionalCue("Let's talk about cheese",[{role:'user',content:"I'm worried"}]).mood,'neutral');
// Numerical signal fixtures are never rendered or saved as audio.
function signal(gap){const a=new Float32Array(2400+gap+2400);a.fill(.1,0,2400);a.fill(.1,2400+gap);return a;}
assert.equal(compactSilence(signal(7200)).length,12000,'preserve a 300 ms phrase pause');
assert(compactSilence(signal(24000)).length<28800,'shorten a one-second stall');
const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync(new URL('../edits/assets/site/boomie2/kokoro/text.js',import.meta.url),'utf8'),ctx);
const voice=ctx.SantaText.create('');
const calm=voice.split('Take your time. We can try again.','sad');const bright=voice.split('You did it! Your tower stands up.','happy');
assert(calm[0].gap>.2);assert.equal(calm.at(-1).gap,0);assert(bright[0].speed>calm[0].speed);
assert(voice.split('Is it cheese?','neutral').at(-1).phones.endsWith('?'));
assert(voice.split('Cheese is made from milk.','happy').at(-1).phones.endsWith('.'),'do not force a shout');
console.log('PASS topic prompts, negation, contextual voice cues, preserved pauses, synthesis pacing and punctuation');
