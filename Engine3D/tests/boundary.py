"""Engine dependencies point only to the standard library and local headers.
Web modules are independent leaf modules. Composition belongs to the host.
"""
from pathlib import Path
import re
root = Path(__file__).resolve().parents[1]
headers = root/'include'/'engine3d'
web = root/'web'
standard = {'<algorithm>', '<cmath>', '<cstdint>', '<cstring>'}
host = re.compile(r'\b(?:rame|trail|valley|borgo|casa|garden)\s*::|\b(?:Mirtilla|Alba|Elio|ValDiRame)\b',re.I)
def reject(p, why):
    raise SystemExit(f'{p.relative_to(root)}: {why}')
for folder, ext in [(headers, '.h'), (web, '.js')]:
    entries = list(folder.iterdir())
    if not entries:
        raise SystemExit('empty module')
    for p in entries:
        if p.is_symlink() or not p.is_file() or p.suffix != ext:
            reject(p,'unexpected file')
        code = p.read_text()
        if host.search(code):
            reject(p,'game symbol')
        if ext == '.js':
            if re.search(r'\b(?:import|require|fetch|document|window|localStorage|XMLHttpRequest)\b|\bexport\s*(?:\*|\{[^}]*\})\s*from\b',code):
                reject(p,'web module requires external code, I/O or UI')
        else:
            for inc in re.findall(r'^\s*#\s*include\s*(.*)$',code,re.M):
                inc = inc.strip()
                if inc not in standard and inc not in {f'"{f.name}"' for f in entries}:
                    reject(p,'external include '+inc)
print('PASS independent sources and allowed includes')
