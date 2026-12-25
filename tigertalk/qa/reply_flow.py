"""Browser regressions for the final offline reply before display and voice.

Uses the actual APK UI/client modules plus the release overlay. Native model
messages and TTS hardware are simulated so deliberately broken model drafts can
exercise the full UI without running a speech model. No network is used.
"""
import argparse
import json
import mimetypes
import os
from pathlib import Path
from urllib.parse import unquote, urlparse
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = Path('/workspace/scratch/271a2d323bb1/TigerTalk-3.6.24.apk')
ORIGIN = 'https://offline.test'

SANTA = r"""
export function preloadSanta(){return Promise.resolve();}
export function prepareSanta(){return Promise.resolve();}
export function releaseSanta(){}
export function stopAll(){}
export async function speakSanta(text,epoch,mood,rate,onStart,valid){
 if(!valid())throw new DOMException('Stopped','AbortError');
 window.qa.spoken.push(text);
 dispatchEvent(new CustomEvent('david-line',{detail:text}));
 onStart?.();
 await new Promise(resolve=>setTimeout(resolve,10));
 if(!valid())throw new DOMException('Stopped','AbortError');
}
"""

MOCK = r"""
(() => {
 const qa=window.qa={responses:[],requests:[],spoken:[],lines:[],stops:[],captions:[],held:[],epoch:20};
 addEventListener('david-line',event=>qa.lines.push(event.detail));
 const emit=(id,type,text='')=>dispatchEvent(new CustomEvent('boomie-conversation',{detail:{id,type,text}}));
 qa.finish=(d,spec)=>{
   const chunks=spec.chunks??[spec.text??''];
   chunks.forEach((text,i)=>setTimeout(()=>emit(d.id,'token',text),4+i*4));
   setTimeout(()=>emit(d.id,spec.error?'error':'done',spec.error??''),4+chunks.length*4);
 };
 qa.release=()=>{for(const [d,spec] of qa.held.splice(0))qa.finish(d,spec)};
 window.Vosk={Model:class {constructor(){this.ready=true}on(name,callback){if(name==='load')queueMicrotask(()=>callback({result:true}))}}};
 window.BoomieAndroid={
   newSpeechEpoch(){return ++qa.epoch},startPcm(){},stopPcm(){},finishPcm(){},ackPcm(){},
   cancelCharacterSpeech(){},qwenPrepared(){},
   conversation(payload){
     const d=JSON.parse(payload);
     if(d.type==='init'){queueMicrotask(()=>emit(d.id,'ready'));return;}
     if(d.type==='stop'){qa.stops.push(d.id);return;}
     if(d.type!=='generate')return;
     qa.requests.push(d);
     const spec=qa.responses.shift()??{text:'This is an unfinished'};
     if(spec.hold)qa.held.push([d,spec]);else qa.finish(d,spec);
   }
 };
 addEventListener('DOMContentLoaded',()=>{
   const speech=document.getElementById('speech');
   if(speech)new MutationObserver(()=>qa.captions.push(speech.textContent)).observe(speech,{childList:true,characterData:true,subtree:true});
 });
})();
"""


def main():
    args = argparse.ArgumentParser()
    args.add_argument('--apk', type=Path, default=BASE)
    args.add_argument('--overlay', type=Path, default=ROOT/'edits')
    args.add_argument('--no-overlay', action='store_true')
    opts = args.parse_args()
    errors=[]
    with ZipFile(opts.apk) as apk, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROME_PATH','/tmp/chromium'),
            args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-gpu','--disable-dev-shm-usage'])
        page=browser.new_page(viewport={'width':393,'height':830})
        page.set_default_timeout(12000)
        page.on('pageerror',lambda error: errors.append(str(error)))
        page.add_init_script(MOCK)

        def serve(route):
            url=route.request.url
            if not url.startswith(ORIGIN+'/'):
                errors.append('External request: '+url)
                return route.abort()
            path=unquote(urlparse(url).path).lstrip('/')
            if path.endswith('/'):path+='index.html'
            if '..' in Path(path).parts:return route.fulfill(status=404)
            if path=='boomie2/santa.js':return route.fulfill(body=SANTA,content_type='text/javascript')
            source=opts.overlay/'assets/site'/path
            try:
                body=source.read_bytes() if not opts.no_overlay and source.is_file() else apk.read('assets/site/'+path)
            except (KeyError,FileNotFoundError):
                if path!='favicon.ico':errors.append('Missing asset: '+path)
                return route.fulfill(status=404)
            return route.fulfill(body=body,content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')

        page.route('**/*',serve)
        e=page.evaluate

        def wait(expr):page.wait_for_function(expr)

        def opened():
            page.goto(ORIGIN+'/boomie2/?display=light',wait_until='domcontentloaded')
            wait('window.BoomieChat && qa.spoken.length && !BoomieChat.busy')
            e('''()=>{BoomieTurns.mute(true);BoomieUI.startListening=()=>{};qa.captions=[];qa.spoken=[];qa.lines=[];}''')
            assert not errors, errors

        def set_responses(rows):e('(rows)=>{qa.responses=rows}',rows)
        def send(text):e('(text)=>BoomieChat.send(text)',text)
        def state():return e('''()=>({caption:document.getElementById('speech').textContent,
          spoken:qa.spoken,lines:qa.lines,captions:qa.captions,requests:qa.requests,held:qa.held.length,busy:BoomieChat.busy})''')
        def settled(count=1):wait(f'qa.spoken.length>={count} && !BoomieChat.busy')

        try:
            opened()
            good='Your paper boat can float on water.'
            set_responses([{'chunks':['Your paper boat ', 'can float on water.']}])
            send('I made a paper boat.')
            settled()
            now=state()
            assert len(now['requests'])==1 and now['caption']==good and now['spoken']==[good],now
            assert not any('Rewrite the text' in m['content'] for r in now['requests'] for m in r['messages']),now
            send('again');settled(2)
            assert state()['spoken']==[good,good] and len(state()['requests'])==1
            set_responses([{'text':'You can fold the sides up.'}]);send('How can I keep the water out?');settled(3)
            assert len(state()['requests'])==2 and {'role':'assistant','content':good} in state()['requests'][1]['messages']
            print('PASS one model request; caption, voice, replay and history use the validated reply',flush=True)
            opened()
            cheese='Cheese is made from milk. It can be soft or hard.'
            set_responses([{'chunks':['Cheese is made from milk. ', 'It can be soft or hard.']}])
            send("Let's talk about cheese");settled()
            now=state()
            assert now['caption']==cheese and now['spoken']==[cheese],now
            assert 'Describe the requested topic directly' in now['requests'][0]['messages'][0]['content'],now
            print('PASS cheese invitation reaches model with description instruction and retains two useful sentences',flush=True)

            for bad in ['Your dog are run happy park.','This is an unfinished','...','You has two cats.','The boat is.']:
                opened();set_responses([{'text':bad}]);send('My dog ran around the park today.');settled()
                now=state()
                assert len(now['requests'])==1 and now['caption']=="I didn't quite understand. Can you say it another way?",now
                assert bad not in now['captions'] and now['spoken']==[now['caption']],now
            print('PASS malformed drafts become clarification without a second model request',flush=True)
            opened();set_responses([{'text':'The old reply must not be spoken.','hold':True}]);send('I built a tower.');wait('qa.held.length===1')
            send('say A new turn is here.');settled();e('qa.release()');page.wait_for_timeout(120)
            now=state();assert now['caption']=='A new turn is here.' and now['spoken']==['A new turn is here.'],now
            print('PASS cancellation ignores stale generation',flush=True)
            canceled=e("""async()=>{const {generateReviewedReply}=await import('./reply-quality.js');let calls=0;const engine={chat:{completions:{async *create(){calls++;yield {choices:[{delta:{content:'A stale reply.'}}]}}}}};return {reply:await generateReviewedReply(engine,[],()=>false,{}),calls}}""")
            assert canceled=={'reply':'','calls':0},canceled
            assert not errors,errors
            print('PASS all single-pass browser regressions',flush=True)
        finally:
            if errors:print('BROWSER ERRORS',json.dumps(errors),flush=True)
            browser.close()


if __name__=='__main__':main()
