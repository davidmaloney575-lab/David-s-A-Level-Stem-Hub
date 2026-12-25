"""Rebuild the signed offline TigerTalk 3.6.35 release from the 3.6.24 base."""
import copy,hashlib,os,sys,struct,zipfile,json,subprocess,shutil,re,posixpath
from html.parser import HTMLParser
from urllib.parse import urlsplit,unquote
from pathlib import Path
ROOT=Path(__file__).resolve().parent
SOURCE=Path(os.environ.get('TIGERTALK_SOURCE',str(ROOT/'TigerTalk-3.6.24.apk'))).resolve()
BUILD=Path(os.environ.get('TIGERTALK_BUILD',str(ROOT/'build35'))).resolve()
TARGET=BUILD/'TigerTalk-3.6.35.apk'
TOOLS=Path(os.environ.get('TIGERTALK_TOOLS',str(ROOT/'tooling/android-15'))).resolve()
EDITS=ROOT/'edits'
CHUNK=1<<20
zipfile.ZIP64_LIMIT=0xffffffff
BASE_SHA="40ea6d8374f1e044c9a96d35c40660c671239355220c2a14edac6d27d1b6433c"
CERT="39631ecbc4504d851f24654ecbc1f8cfbcd64fb61f1ad87a46260c5da4e77182"
LFM="2ea801949d760cdf1a2cc04a54262c22c3c0c54f0769d57760c9adeb0e59233f"
SITE="assets/site/boomie2/"
MANIFEST="AndroidManifest.xml"
MODEL="assets/native/conversation/conversation.gguf"
MODEL_MANIFEST="assets/native/conversation/files.json"
BOOKS=('balance', 'beads', 'bowl', 'bridge', 'circuit', 'cork', 'cutter', 'drum', 'gears', 'jug', 'lens', 'lost-button', 'music-jars', 'palette', 'paper-fan', 'pipette', 'ramp', 'robot', 'role-artmusic', 'role-cooking', 'role-engineering', 'role-garden', 'role-mathlab', 'role-technology', 'role-waterlab', 'ruler', 'seed', 'shadow-rabbit', 'shapes', 'sponge', 'tower', 'watering', 'wind-sock')
EXTRA_ASSETS={SITE+name for name in (
 'frames/high-five.webp','frames/penguin.webp','frames/flap.webp','frames/drumroll.webp',
)}
EXTRA_ASSETS|={SITE+'play/david-books/'+book+'.png' for book in BOOKS}
WEB_PATCHES={SITE+name for name in (
 'chat.js','conversation.js','index.html','reply-quality.js',
 'app.js','load-mascot.js','santa.js','character-voice.js','boomie-reader.js','voice-start.html',
 'play/david-book-art.js','play/navigation.css',
 'play/controller.js','play/tigertalk.js','play/picture-books.js','play/picture-books.css','play/bridge-mission.js',
)}|{'assets/site/eboom/mascot.js'}|EXTRA_ASSETS
REQUIRED_WEB={SITE+name for name in (
 'chat.js','conversation.js','index.html','reply-quality.js',
 'app.js','load-mascot.js','santa.js','character-voice.js','boomie-reader.js','voice-start.html',
 'play/david-book-art.js','play/navigation.css',
 'play/controller.js','play/tigertalk.js','play/picture-books.js','play/bridge-mission.js',
)}|{'assets/site/eboom/mascot.js'}|EXTRA_ASSETS

class HTMLResources(HTMLParser):
 def __init__(self):
  super().__init__();self.resources=[]
 def handle_starttag(self,tag,attrs):
  attrs=dict(attrs)
  if tag in ('script','img','audio','video','source') and attrs.get('src'):
   self.resources.append(attrs['src'])
  if tag=='link' and attrs.get('href') and attrs.get('rel') in ('stylesheet','icon','apple-touch-icon','manifest','preload','modulepreload'):
   self.resources.append(attrs['href'])

def check_web_resources(read,names,changed):
 """Check UI removal and local resource references in the combined APK view."""
 assert EXTRA_ASSETS<=names, 'Missing new story or movement artwork'
 for name in EXTRA_ASSETS:
  header=read(name)[:16]
  assert header.startswith(b'\x89PNG\r\n\x1a\n') if name.endswith('.png') else header[:4]==b'RIFF' and header[8:12]==b'WEBP', 'Invalid image asset '+name
 for rel in ('play/controller.js','play/tigertalk.js'):
  text=read(SITE+rel).decode('utf-8')
  assert not re.search(r"\[\s*['\"]Paths?['\"]\s*,|setTab\(\s*['\"]Paths?['\"]",text), 'Paths navigation remains in '+rel
  assert not re.search(r'Your learning path|Back to paths?',text,re.I), 'Paths screen link remains in '+rel
 for name in sorted(set(changed)|{SITE+'index.html'}):
  if not name.startswith('assets/site/') or not name.endswith(('.html','.js','.css')):continue
  text=read(name).decode('utf-8')
  references=[]
  if name.endswith('.html'):
   parser=HTMLResources();parser.feed(text);references.extend(parser.resources)
  if name.endswith('.js'):
   references.extend(re.findall(r"\b(?:import|export)\s+(?:[^;\n]+?\s+from\s+)?['\"]([^'\"]+)['\"]",text))
   references.extend(re.findall(r"\bimport\(\s*['\"]([^'\"]+)['\"]",text))
   references.extend(re.findall(r"\bnew\s+URL\(\s*['\"]([^'\"]+)['\"]\s*,\s*import\.meta\.url",text))
  if name.endswith('.css'):
   references.extend(re.findall(r"url\(\s*['\"]?([^)'\"\s]+)",text))
  for reference in references:
   url=urlsplit(reference)
   if url.scheme or url.netloc or not url.path:continue
   path=unquote(url.path)
   target=posixpath.normpath('assets/site/'+path.lstrip('/') if path.startswith('/') else posixpath.join(posixpath.dirname(name),path))
   assert target in names, f'Missing local resource {reference} referenced by {name}'

def digest(path):
 with path.open("rb") as f:return hashlib.file_digest(f,'sha256').hexdigest()
def signfile(name):return name.startswith('META-INF/') and name.rsplit(".",1)[-1].upper() in {"RSA","SF","DSA","MF","EC"}
def bump(data):
    b = bytearray(data)
    old = "3.6.24".encode("utf-16le")
    assert b.count(old) == 1
    b = b.replace(old, "3.6.35".encode("utf-16le"))
    pos, ids, changed = 8, [], 0
    while pos < len(b):
        typ, hs, size = struct.unpack_from("<HHI", b, pos)
        assert size >= hs >= 8 and pos + size <= len(b)
        if typ == 0x180:
            ids = struct.unpack_from("<" + "I" * ((size - hs) // 4), b, pos + hs)
        elif typ == 0x102:
            begin, stride, count = struct.unpack_from("<HHH", b, pos + hs + 8)
            for i in range(count):
                off = pos + hs + begin + i * stride
                idx = struct.unpack_from("<I", b, off + 4)[0]
                if idx < len(ids) and ids[idx] == 0x0101021B:  # android:versionCode
                    assert struct.unpack_from("<I", b, off + 16)[0] == 78
                    struct.pack_into("<I", b, off + 16, 89)
                    changed += 1
        pos += size
    assert pos == len(b) and changed == 1
    return bytes(b)


def tool(name, *args, capture=False):
    env = os.environ.copy()
    env["LD_LIBRARY_PATH"] = str(TOOLS / "lib64") + os.pathsep + env.get("LD_LIBRARY_PATH", "")
    return subprocess.run([str(TOOLS/name), *map(str,args)], env=env, check=True, text=True,
                          stdout=subprocess.PIPE if capture else None).stdout


def check_signer(apk):
    report = tool("apksigner","verify","--verbose","--print-certs",apk,capture=True)
    assert "v3 scheme (APK Signature Scheme v3): true" in report
    certs = [line.split(": ",1)[1].strip() for line in report.splitlines()
             if "certificate SHA-256 digest:" in line and line.startswith("Signer #")]
    assert certs == [CERT], f"Unexpected signing certificate for {apk.name}"


def check_identity(apk):
    old = tool("aapt", "dump", "badging", SOURCE, capture=True).splitlines()
    new = tool("aapt", "dump", "badging", apk, capture=True).splitlines()
    app = "package: name='com.sciencewithdavid.boomiepocket.emilyapp' "
    assert old[0].startswith(app + "versionCode='78' versionName='3.6.24'")
    assert new[0].startswith(app + "versionCode='89' versionName='3.6.35'")
    old[0] = old[0].replace("versionCode='78'", "versionCode='89'").replace("versionName='3.6.24'", "versionName='3.6.35'")
    assert new == old, "Unexpected app ID, permission, platform, or launcher change"
    print(new[0], flush=True)


def raw_copy(raw, dst, item):
    """Copy compressed data as-is, leaving native library alignment to zipalign."""
    raw.seek(item.header_offset)
    header = raw.read(30)
    assert header.startswith(b"PK\x03\x04") and not (item.flag_bits & 8), item.filename
    name_bytes, extra = struct.unpack_from("<HH",header,26)
    info = copy.copy(item)
    info.header_offset = dst.fp.tell()
    dst.fp.write(header)
    left = name_bytes + extra + item.compress_size
    while left:
        chunk = raw.read(min(left, CHUNK))
        assert chunk, item.filename
        dst.fp.write(chunk)
        left -= len(chunk)
    dst.start_dir = dst.fp.tell()
    dst.filelist.append(info)
    dst.NameToInfo[info.filename] = info
    dst._didModify = True


WEB_PATCHES |= {'assets/site/boomie2/frames/star-jump-mouth.webp', 'assets/site/boomie2/chat.js', 'assets/site/boomie2/frames/shimmy.webp', 'assets/site/boomie2/frames/star-jump.webp', 'assets/site/boomie2/frames/penguin-mouth.webp', 'assets/site/boomie2/kokoro/clips/index.json', 'assets/site/boomie2/frames/drumroll.webp', 'assets/site/boomie2/play/bridge-mission.js', 'assets/site/boomie2/frames/jump.webp', 'assets/site/boomie2/frames/stretch.webp', 'assets/site/boomie2/frames/high-five-mouth.webp', 'assets/site/boomie2/frames/bow.webp', 'assets/site/boomie2/frames/high-five.webp', 'assets/site/boomie2/frames/run-mouth.webp', 'assets/site/boomie2/frames/drumroll-mouth.webp', 'assets/site/eboom/playful-moves.js', 'assets/site/boomie2/frames/clap.webp', 'assets/site/boomie2/play/picture-books.js', 'assets/site/boomie2/frames/penguin.webp', 'assets/site/boomie2/frames/peekaboo.webp', 'assets/site/boomie2/speech-timing.js', 'assets/site/boomie2/frames/shimmy-mouth.webp', 'assets/site/boomie2/conversation.js', 'assets/site/boomie2/frames/bow-mouth.webp', 'assets/site/boomie2/frames/wave.webp', 'assets/site/boomie2/frames/stretch-mouth.webp', 'assets/site/boomie2/frames/robot.webp', 'assets/site/boomie2/reply-quality.js', 'assets/site/boomie2/frames/dance-mouth.webp', 'assets/site/boomie2/frames/flap-mouth.webp', 'assets/site/boomie2/frames/spin.webp', 'assets/site/boomie2/frames/peekaboo-mouth.webp', 'assets/site/boomie2/app.js', 'assets/site/boomie2/kokoro/text.js', 'assets/site/boomie2/play/david-book-art.js', 'assets/site/eboom/fun-actions.js', 'assets/site/boomie2/frames/flap.webp', 'assets/site/boomie2/kokoro/speech.js', 'assets/site/boomie2/frames/run.webp', 'assets/site/boomie2/frames/jump-mouth.webp', 'assets/native/conversation/files.json', 'assets/site/boomie2/offline-listening.js', 'assets/site/boomie2/idle-check-in.js', 'assets/site/boomie2/frames/spin-mouth.webp', 'assets/site/boomie2/frames/walk-mouth.webp', 'assets/site/boomie2/frames/mouth-tracks.json', 'assets/site/boomie2/boomie-reader.js', 'assets/site/eboom/mascot.js', 'assets/site/boomie2/santa.js', 'assets/site/boomie2/character-voice.js', 'assets/site/boomie2/frames/robot-mouth.webp', 'assets/site/boomie2/frames/wave-mouth.webp', 'assets/site/boomie2/play/controller.js', 'assets/site/boomie2/frames/dance.webp', 'assets/site/boomie2/play/tigertalk.js', 'assets/site/boomie2/frames/walk.webp', 'assets/site/boomie2/load-mascot.js', 'assets/site/boomie2/frames/clap-mouth.webp'}

WEB_PATCHES.add(SITE+'play/story-pack.js')

WEB_PATCHES |= {'assets/site/boomie2/play/david-books/bridge-friends.png', 'assets/site/boomie2/play/david-books/tiny-garden.png', 'assets/site/boomie2/play/david-books/tower-again.png', 'assets/site/boomie2/play/david-books/thirsty-leaves.png', 'assets/site/boomie2/play/david-books/ramp-race.png', 'assets/site/boomie2/play/david-books/colour-surprise.png', 'assets/site/boomie2/play/david-books/robot-helper.png', 'assets/site/boomie2/play/david-books/pancake-team.png', 'assets/site/boomie2/play/david-books/quiet-beat.png', 'assets/site/boomie2/play/david-books/picnic-pour.png'}


NEW_BOOKS=('picnic-pour','pancake-team','tiny-garden','thirsty-leaves','bridge-friends','tower-again','colour-surprise','quiet-beat','ramp-race','robot-helper')
EXTRA_ASSETS |= {SITE+'play/david-books/'+name+'.png' for name in NEW_BOOKS}
EXTRA_ASSETS |= {SITE+f'frames/wave-settle-{i}.webp' for i in range(6)}
WEB_PATCHES |= EXTRA_ASSETS | {SITE+'language-cues.js',SITE+'emotion.js','assets/site/eboom/pose-transition.js','assets/site/eboom/muzzle-surface.js'}
REQUIRED_WEB |= EXTRA_ASSETS | {SITE+'language-cues.js',SITE+'emotion.js','assets/site/eboom/pose-transition.js','assets/site/eboom/muzzle-surface.js'}

def stage():
 patches={f.relative_to(EDITS).as_posix():f for f in EDITS.rglob('*') if f.is_file()}
 allowed=WEB_PATCHES|{MODEL,MODEL_MANIFEST}|{n for n in patches if n.startswith(SITE+'kokoro/clips/')} 
 assert set(patches)<=allowed, 'Unexpected patch paths: '+str(sorted(set(patches)-allowed))
 assert REQUIRED_WEB<=set(patches), 'Missing release patches: '+str(sorted(REQUIRED_WEB-set(patches)))
 assert (MODEL in patches)==(MODEL_MANIFEST in patches), 'Model and manifest must be replaced together'
 with zipfile.ZipFile(SOURCE) as apk:
  names=set(apk.namelist())|set(patches)
  check_web_resources(lambda n:patches[n].read_bytes() if n in patches else apk.read(n),names,patches)
  if MODEL in patches:
   old=json.loads(apk.read(MODEL_MANIFEST))
   updated=json.loads(patches[MODEL_MANIFEST].read_text())
   assert set(old)==set(updated) and len(old['files'])==len(updated['files'])==1, 'Model manifest schema changed'
   before,after=old['files'][0],updated['files'][0]
   assert set(before)==set(after) and before['path']==after['path']=='conversation.gguf', 'Model manifest paths or settings changed'
   assert {k:v for k,v in old.items() if k!='files'}=={k:v for k,v in updated.items() if k!='files'}, 'Model identity settings changed'
   assert {k:v for k,v in before.items() if k not in ('bytes','sha256')}=={k:v for k,v in after.items() if k not in ('bytes','sha256')}, 'Model identity settings changed'
   assert before['sha256']==LFM, 'Unexpected source model'
   assert isinstance(after['bytes'],int) and after['bytes']>0 and patches[MODEL].stat().st_size==after['bytes'], 'Model byte count mismatch'
   assert isinstance(after['sha256'],str) and len(after['sha256'])==64 and digest(patches[MODEL])==after['sha256'], 'Model SHA-256 mismatch'
   with patches[MODEL].open('rb') as model:
    assert model.read(4)==b'GGUF', 'Expected a GGUF model'
  for n,f in patches.items():
   if n.endswith('.js'):subprocess.run(['node','--check',str(f)],check=True)
 return patches
def pack():
 assert digest(SOURCE)==BASE_SHA
 check_signer(SOURCE)
 patches=stage()
 BUILD.mkdir(parents=True,exist_ok=True)
 unsigned=BUILD/'unsigned35.apk'
 aligned=BUILD/'aligned35.apk'
 assert not unsigned.exists() and not aligned.exists() and not TARGET.exists(), 'Refusing to overwrite release files'
 with zipfile.ZipFile(SOURCE) as z,SOURCE.open('rb') as source,zipfile.ZipFile(unsigned,"w",allowZip64=False) as dst:
  for info in z.infolist():
   n=info.filename
   if signfile(n): continue
   if n==MANIFEST:dst.writestr(copy.copy(info),bump(z.read(n)))
   elif n in patches:
    if n==MODEL:info=copy.copy(info);info.compress_type=zipfile.ZIP_STORED
    with patches[n].open('rb') as incoming,dst.open(copy.copy(info),'w') as outgoing:
     shutil.copyfileobj(incoming,outgoing,CHUNK)
   else:raw_copy(source,dst,info)
  for n in sorted(set(patches)-set(z.namelist())):
   method=zipfile.ZIP_STORED if n.endswith(('.bin','.wasm','.wav')) else zipfile.ZIP_DEFLATED
   dst.write(patches[n],n,compress_type=method,compresslevel=5)
 tool('zipalign','-f','-P','16','4',unsigned,aligned)
 unsigned.unlink()
 print('Prepared',len(patches),'files',flush=True)
def sign():
 assert not TARGET.exists(), 'Refusing to overwrite signed target'
 aligned=BUILD/'aligned35.apk'
 assert aligned.is_file(), 'Run pack first'
 key=Path(os.environ['TIGERTALK_KEYSTORE']).resolve(strict=True)
 assert os.environ.get('TIGERTALK_STORE_PASSWORD'), 'Protected signing environment is required'
 args=['sign','--ks',key,'--ks-pass','env:TIGERTALK_STORE_PASSWORD']
 if os.environ.get('TIGERTALK_ALIAS'):args+=['--ks-key-alias',os.environ['TIGERTALK_ALIAS']]
 if os.environ.get('TIGERTALK_KEY_PASSWORD'):args+=['--key-pass','env:TIGERTALK_KEY_PASSWORD']
 tool('apksigner',*args,'--v3-signing-enabled','true','--v4-signing-enabled','false','--out',TARGET,aligned)
 check_signer(TARGET)

def verify():
 check_identity(TARGET)
 check_signer(TARGET)
 tool('zipalign','-c','-P','16','4',TARGET)
 patches=stage()
 with zipfile.ZipFile(TARGET) as out,zipfile.ZipFile(SOURCE) as base:
  assert out.read(MANIFEST)==bump(base.read(MANIFEST))
  assert len(out.namelist())==len(set(out.namelist()))
  assert {n for n in out.namelist() if not signfile(n)}=={n for n in base.namelist() if not signfile(n)}|set(patches)
  check_web_resources(out.read,set(out.namelist()),patches)
  for n in out.namelist():
   if n==MANIFEST or signfile(n):continue
   with out.open(n) as file:actual=hashlib.file_digest(file,'sha256').hexdigest()
   if n in patches: assert actual==digest(patches[n]),n
   else:
    with base.open(n) as file: assert actual==hashlib.file_digest(file,'sha256').hexdigest(),n
   if n==MODEL:
    expected=json.loads(out.read(MODEL_MANIFEST))['files'][0]
    assert expected['path']=='conversation.gguf' and expected['bytes']==out.getinfo(n).file_size and actual==expected['sha256']
    if MODEL not in patches:assert actual==LFM
  assert out.testzip() is None
  ck=SITE+'kokoro/'
  idx=json.loads(out.read(ck+'clips/index.json'))
  assert len(idx)>=130
  for row in idx.values():
   a=out.read(ck+'clips/'+row['file'])
   assert a[:4]==b'RIFF' and struct.unpack_from('<HHIIHH',a,20)==(1,1,24000,48000,2,16)
  print('Verified',len(out.namelist()),'members,',len(idx),'quick responses, authenticated build',digest(TARGET),flush=True)

def source():
 """Make a reproducible source archive without models, APKs or signing material."""
 assert TARGET.is_file(), 'Build and verify the signed APK first'
 check_identity(TARGET)
 check_signer(TARGET)
 patches=stage()
 output=BUILD/'TigerTalk-3.6.35-Source.zip'
 assert not output.exists(), 'Refusing to overwrite source archive'
 manifest=json.loads((ROOT/'model-provenance.json').read_text())
 expected=json.loads(patches[MODEL_MANIFEST].read_text())['files'][0]
 assert manifest['sha256']==expected['sha256'] and manifest['bytes']==expected['bytes'], 'Model provenance mismatch'
 assert digest(ROOT/'MODEL-LICENSE.txt')==manifest['license_sha256'], 'Model license mismatch'
 entries={f'edits/{n}':p for n,p in patches.items() if n!=MODEL}
 for name in ('release.py','fetch-model.py','README.md','MODEL-LICENSE.txt','model-provenance.json'):
  entries[name]=ROOT/name
 if (ROOT/'qa').is_dir():
  for p in (ROOT/'qa').rglob('*'):
   if p.is_file() and p.suffix in ('.py','.js','.mjs','.json','.md','.log') and '__pycache__' not in p.parts:
    entries[p.relative_to(ROOT).as_posix()]=p
 receipt={'version':'3.6.35','versionCode':89,'package':'com.sciencewithdavid.boomiepocket.emilyapp',
  'apk':{'name':TARGET.name,'bytes':TARGET.stat().st_size,'sha256':digest(TARGET)},
  'base':{'version':'3.6.24','sha256':BASE_SHA},
  'sourceFiles':{n:digest(p) for n,p in entries.items()}}
 with zipfile.ZipFile(output,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=8) as z:
  for name,path in sorted(entries.items()):z.write(path,'tiger27/'+name)
  z.writestr('tiger27/release-manifest.json',json.dumps(receipt,indent=2)+'\n')
 with zipfile.ZipFile(output) as z:
  assert z.testzip() is None
  assert not any(n.endswith(('.gguf','.apk','.jks','.keystore')) or 'private-signing' in n for n in z.namelist())
 print('Source archive',output,output.stat().st_size,'bytes',flush=True)
if __name__=='__main__':
 assert __debug__
 {'pack':pack,'sign':sign,'verify':verify,'source':source}[sys.argv[1]]()
