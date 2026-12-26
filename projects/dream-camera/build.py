#!/usr/bin/env python3
"""Build the single-file offline game with only Python's standard library."""
from base64 import b64encode
import json, re, sys
from pathlib import Path
root=Path(__file__).resolve().parent
def read(path):return (root/path).read_text('utf-8')
def binary(path):return b64encode((root/path).read_bytes()).decode()
# Convert the module's one final named export to a private namespace.
# No module loader, CDN, network API or server is used at runtime.
three=read('vendor/three.module.min.js')
source,exports=three.rsplit('export{',1)
names=[]
for el in exports.split('}')[0].split(','):
    pair=el.strip().split(' as ')
    names.append(pair[-1]+':'+pair[0])
lib='const THREE=(()=>{'+source+';return {'+','.join(names)+'};})();'
bundle={x:binary('assets/'+x+'.dcm') for x in ['whale','moth','camera','chair']}
js='(function(){"use strict";\n'+lib+'\nconst DATA='+json.dumps(bundle)+';\n'
for file in ['engine','art','worlds','sound','game','interface','main']:
    js+='\n// ---- '+file+'.js ----\n'+read('src/'+file+'.js')+'\n'
js+='})();'
js=re.sub(r'</script',r'<\\/script',js,flags=re.I)
html=read('src/shell.html').replace('/*css*/',read('src/style.css')).replace('<!--wordmark-->',read('assets/lettering.svg')).replace('<!--licenses-->','<!--\n'+read('vendor/THREE-LICENSE.txt')+'\nTitle outlines from Noto Serif CJK SC\n'+read('vendor/Noto-OFL.txt').replace('--','==')+'\n-->').replace('/*code*/',js)
out=Path(sys.argv[1] if len(sys.argv)>1 else root/'dream-camera.html')
out.write_text(html,encoding='utf-8'); print(out,out.stat().st_size, 'bytes')
