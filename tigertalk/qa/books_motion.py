import argparse,json,mimetypes,hashlib,zipfile,os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
NEW=['picnic-pour','pancake-team','tiny-garden','thirsty-leaves','bridge-friends','tower-again','colour-surprise','quiet-beat','ramp-race','robot-helper']
def main():
 ap=argparse.ArgumentParser();ap.add_argument('--apk',type=Path,required=True);ap.add_argument('--original',type=Path,required=True);a=ap.parse_args();errors=[]
 with zipfile.ZipFile(a.apk) as base,zipfile.ZipFile(a.original) as old,sync_playwright() as pw:
  def read(name):
   p=ROOT/'edits/assets/site'/name
   return p.read_bytes() if p.is_file() else base.read('assets/site/'+name)
  preserved=0
  for n in old.namelist():
   if '/play/david-books/' in n:
    assert old.read(n)==(ROOT/n.split('tiger27/')[1]).read_bytes(),n;preserved+=1
  b=pw.chromium.launch(executable_path=os.environ['CHROME_PATH'],args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=b.new_page(viewport={'width':960,'height':600});page.on('pageerror',lambda e:errors.append(str(e)))
  def serve(route):
   n=urlparse(route.request.url).path.lstrip('/')
   if n=='boomie2/check.html':return route.fulfill(body='<canvas id="stage" width="960" height="600"></canvas><script src="play/david-book-art.js"></script><script src="play/picture-books.js"></script><script type="module" src="../eboom/mascot.js"></script>',content_type='text/html')
   try:data=read(n)
   except KeyError:return route.fulfill(status=404)
   if n=='eboom/mascot.js':data+=b'\nwindow.rigQA={speed:()=>qu?.getEffectiveTimeScale(),smoothed:()=>Ju.some(m=>m.geometry.userData.muzzleSmoothed)};'
   route.fulfill(body=data,content_type=mimetypes.guess_type(n)[0] or 'application/octet-stream')
  page.route('**/*',serve);page.goto('https://offline.test/boomie2/check.html');page.wait_for_function('window.TigerRig?.ready')
  books=page.evaluate('''async ids=>{const out=[];for(const id of ids){const pages=BoomieStoryPages[id];if(pages.length!==5)throw Error(id);const hashes=[];for(let i=0;i<pages.length;i++){const c=DavidBookArt.image(id,i,pages[i].alt);await c.ready;if(c.dataset.rendered!=='true')throw Error(id+':'+i);hashes.push(c.toDataURL());}if(new Set(hashes).size!==5)throw Error('Repeated art '+id);out.push({id,pages:pages.map(p=>p.text)});}return out}''',NEW)
  index=json.loads(read('boomie2/kokoro/clips/index.json'))
  for book in books:
   for text in book['pages']:
    assert text in index,text
    pcm=read('boomie2/kokoro/clips/'+index[text]['file']);assert pcm[:4]==b'RIFF' and len(pcm)>1000
  motion=page.evaluate('''()=>{let ms=0;const c=stage.getContext('2d');const draw=action=>{ms+=1000/60;c.clearRect(0,0,960,600);TigerRig.draw(c,{ms,action,state:'idle',tone:'excited',mouth:0,gentle:false});return TigerRig.hands()};for(let i=0;i<90;i++)draw('wave');const speed=rigQA.speed(),before=TigerRig.hands();const first=draw('idle');const delta=Math.max(...['left','right'].map(k=>Math.hypot(first[k].x-before[k].x,first[k].y-before[k].y)));for(let i=0;i<60;i++)draw('idle');for(let i=0;i<15;i++)draw('wave');draw('dance');draw('idle');return {speed,delta,renderer:stage.dataset.renderer,smoothed:rigQA.smoothed()}}''')
  assert motion['speed']==1.3,motion;assert motion['delta']<3,motion;assert motion['renderer']=='webgl' and motion['smoothed'],motion
  assert not errors,errors;b.close()
  report={'storybook_pages_rendered':50,'distinct_images_per_new_book':5,'narration_files_present':50,'existing_artwork_files_unchanged':preserved,'wave_to_idle':motion,'browser_errors':errors}
  print(json.dumps(report,indent=2));(ROOT/'qa/results/books-motion-34.json').write_text(json.dumps(report,indent=2))
if __name__=='__main__':main()
