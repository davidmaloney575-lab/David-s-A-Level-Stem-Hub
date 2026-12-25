import os,json,mimetypes,argparse,zipfile
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
def main():
 ap=argparse.ArgumentParser();ap.add_argument('--apk',type=Path,required=True);args=ap.parse_args();errors=[]
 with zipfile.ZipFile(args.apk) as base,sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ['CHROME_PATH'],args=['--no-sandbox']);page=b.new_page(viewport={'width':960,'height':600})
  page.on('pageerror',lambda e:errors.append(str(e)))
  def serve(r):
   name=urlparse(r.request.url).path.lstrip('/')
   if name=='boomie2/check.html':return r.fulfill(body='<div id="davidBoot"><span></span><button></button></div><div id="avatarLoading"></div><canvas id="stage" width="960" height="600"></canvas><script src="load-mascot.js"></script>',content_type='text/html')
   f=ROOT/'edits/assets/site'/name
   try:data=f.read_bytes() if f.is_file() else base.read('assets/site/'+name)
   except KeyError:return r.fulfill(status=404)
   if name=='boomie2/load-mascot.js':
    data=data.decode();at=data.rfind('})();');data=data[:at]+'''window.motionQA={ready:k=>ready(sheets.get(k)),mouthReady:k=>ready(sheets.get(k)?.mouth)&&!!mouthTracks[k],settleReady:()=>[...settleSheets.values()].some(ready),state:()=>({active,frame:paintedIndex,transition:!!transition,settle:!!transition?.settle}),mask:()=>jawPen.getImageData(0,0,96,88).data[3]};'''+data[at:]
   r.fulfill(body=data,content_type=mimetypes.guess_type(name)[0] or 'application/octet-stream')
  page.route('**/*',serve);page.goto('https://offline.test/boomie2/check.html?display=light');page.wait_for_function('window.Boomie3D?.ready')
  page.evaluate('''()=>{window.ms=0;window.draw=(action,dt=16)=>{ms+=dt;const c=stage.getContext('2d');c.clearRect(0,0,960,600);Boomie3D.draw(c,{ms,action,state:'idle',gentle:false,serial:1});return motionQA.state()};draw('idle');Boomie3D.presented();Boomie3D.prepareAction('wave')}''');page.wait_for_function("motionQA.ready('wave') && motionQA.settleReady()")
  page.evaluate("draw('wave')");state=page.evaluate("draw('wave',1000)");assert state['frame']==22,state
  page.wait_for_function('motionQA.settleReady()')
  # End at the preloaded phase zero; verify the actual lightweight renderer.
  page.evaluate("draw('wave',620)");state=page.evaluate("draw('idle',16)");assert state['transition'] and state['settle'],state
  page.evaluate("draw('idle',340)");page.screenshot(path=os.environ['QA_CAPTURE']+'-mid.png') if os.environ.get('QA_CAPTURE') else None;mid=page.evaluate('motionQA.state()');assert mid['transition'] and mid['settle'],mid
  page.evaluate("draw('idle',360)");end=page.evaluate('motionQA.state()');assert not end['transition'] and end['active']=='idle',end
  if os.environ.get('QA_CAPTURE'):page.screenshot(path=os.environ['QA_CAPTURE']+'-rest.png')
  page.wait_for_function("motionQA.mouthReady('wave')")
  page.evaluate("()=>{window.TigerMouth={pose:()=>({open:.6,round:0,wide:0})};const c=stage.getContext('2d');c.clearRect(0,0,960,600);Boomie3D.draw(c,{ms:ms+16,action:'wave',state:'speaking',gentle:false,serial:2})}")
  assert page.evaluate('motionQA.mask()')<=2,'Mouth patch corner must fade below 1% opacity'
  opacity=page.evaluate("""()=>{const c=stage.getContext('2d'),original=c.drawImage;let count=0,min=1;c.drawImage=function(...args){min=Math.min(min,this.globalAlpha);count++;return original.apply(this,args)};try{for(const action of ['idle','wave','idle','wave','idle'])for(let n=0;n<75;n++)draw(action,16);return {count,min};}finally{c.drawImage=original;}}""")
  assert opacity['count']>=375 and opacity['min']==1,opacity
  page.evaluate("draw('wave',16);draw('dance',16);draw('idle',16)")
  assert not errors,errors
  result={'renderer':'Android lightweight frames','wave_frame_after_1s':22,'speed_check_frame':22,'skeletal_return_used':True,'return_completed':True,'rapid_interruption_errors':errors}
  (ROOT/'qa/results/android-motion-35.json').write_text(json.dumps(result,indent=2));print('PASS Android frames: 30% faster, skeletal wave return, completes at idle, interruption safe');b.close()
if __name__=='__main__':main()
