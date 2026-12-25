"""Restore the exact public model required by this source backup."""
from pathlib import Path
import hashlib
import urllib.request

ROOT = Path(__file__).resolve().parent
TARGET = ROOT / 'edits/assets/native/conversation/conversation.gguf'
URL = ('https://huggingface.co/LiquidAI/LFM2.5-1.2B-Instruct-GGUF/resolve/'
       '8ed288026e23958ad9dfa92d53ed773a8eee7125/LFM2.5-1.2B-Instruct-Q4_0.gguf')
SHA = '2ea801949d760cdf1a2cc04a54262c22c3c0c54f0769d57760c9adeb0e59233f'
SIZE = 695751488

def verified(path):
    if not path.is_file() or path.stat().st_size != SIZE:
        return False
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest() == SHA

if verified(TARGET):
    print('The required model is already present and verified.')
else:
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    partial = TARGET.with_suffix('.download')
    with urllib.request.urlopen(URL, timeout=90) as response, partial.open('wb') as output:
        while chunk := response.read(1 << 20):
            output.write(chunk)
    if not verified(partial):
        raise RuntimeError('Model download failed its size or SHA-256 check.')
    partial.replace(TARGET)
    print('Model downloaded and verified.')
