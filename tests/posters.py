"""Optional. Render fallback stills directly from the game's own meshes (no network)."""
import json,base64,tempfile,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

ENTRY = """
import {createStage} from './src/stage.mjs'
import {profile} from './src/world.mjs'
const canvas=document.querySelector('canvas')
let coords
const stage=createStage(canvas,{project(points){coords=points}},profile())
window.capture=(id)=>{
 stage.change(id,0)
 const image=stage.snapshot().toDataURL('image/webp',.77)
 return {image,coords}
}
"""
ROOT=Path(__file__).resolve().parents[1]
def main():
    path=ROOT/'assets'
    path.mkdir(exist_ok=True)
    script=subprocess.run(['node_modules/.bin/esbuild','--bundle','--minify','--target=es2022'],input=ENTRY,cwd=ROOT,text=True,capture_output=True,check=True).stdout
    with sync_playwright() as pw,tempfile.TemporaryDirectory() as tmp:
        doc=Path(tmp)/'poster.html'
        doc.write_text('<style>body{margin:0}canvas{width:1024px;height:910px}</style><canvas></canvas><script>'+script.replace('</script','<\\/script')+'</script>')
        browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        page=browser.new_page(viewport={'width':1024,'height':910},offline=True)
        page.goto(doc.as_uri(),wait_until='domcontentloaded')
        marks={}
        for key in ('lodge','cafe','library'):
            data=page.evaluate('(id)=>window.capture(id)',key)
            assert data['image'].startswith('data:image/webp;base64,')
            buf=base64.b64decode(data['image'].split(',')[1])
            assert len(buf)>12000
            (path/(key+'.webp')).write_bytes(buf)
            marks[key]=[[round(p['x']/10.24,2),round(p['y']/9.10,2)] for p in data['coords']]
            print(key,len(buf),flush=True)
        (path/'targets.json').write_text(json.dumps(marks,indent=2)+'\n')
        browser.close()
if __name__=='__main__':main()
