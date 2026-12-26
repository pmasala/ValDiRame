"""Record which engine inputs produced the packaged WebAssembly module."""
from pathlib import Path
import hashlib
import json
import sys

root = Path(__file__).resolve().parents[1]
lock = root/'Web'/'engine.lock.json'

def fingerprint():
    files = [root/'docs'/'ford.wasm',root/'Web'/'build.sh']
    for folder in ('Engine3D/include','Engine3D/web'):
        files.extend(p for p in (root.parent/folder).rglob('*') if p.is_file())
    return {str(p.relative_to(root.parent)): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in sorted(files)}

if __name__ == '__main__':
    current = fingerprint()
    if sys.argv[1:] == ['--record']:
        lock.write_text(json.dumps(current,indent=2)+'\n')
    elif not lock.is_file() or current != json.loads(lock.read_text()):
        sys.exit('Motore o WASM cambiato. Ricompilare con bash Web/build.sh')
    else:
        print('PASS engine source and WASM fingerprint')
