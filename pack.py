"""Create reproducible release assets. The allowlist excludes all development files and tests."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import json

ROOT=Path(__file__).resolve().parent
OUTPUT=ROOT/'dist'
OUTPUT.mkdir(exist_ok=True)
files={
    'SKILL.md':'SKILL.md',
    'LICENSE':'LICENSE',
    'THREE-LICENSE.txt':'THREE-LICENSE.txt',
    'space/client/src/game.js':'dist/game.js',
    'space/client/src/mini.css':'src/mini.css',
    **{f'space/{f}':f'muse/space/{f}' for f in (
        'client/src/App.tsx','client/src/game.d.ts','client/src/api.ts',
        'server/src/actions.ts','server/src/schema.ts','drizzle/mini.sql')}
}
def read(rel):
    path=ROOT/rel
    if path.is_symlink() or not path.is_file() or ROOT not in path.resolve().parents:
        raise ValueError(rel)
    return path.read_bytes()

def checksums(items):
    return ''.join(sha256(data).hexdigest()+'  '+name+'\n' for name,data in sorted(items.items())).encode()

def pack():
    content={target:read(rel) for target,rel in files.items()}
    content['SHA256SUMS']=checksums(content)
    version=json.loads(read('package.json'))['version']
    if ('version '+version).encode() not in content['SKILL.md']:raise ValueError('Version mismatch')
    archive=OUTPUT/'venturo-mini-muse.zip'
    with ZipFile(archive,'w') as output:
        for name,data in sorted(content.items()):
            info=ZipInfo(name,(2026,12,28,0,0,0))
            info.compress_type=ZIP_DEFLATED
            info.external_attr=0o100644 << 16
            info.create_system=3
            output.writestr(info,data,compresslevel=9)
    with ZipFile(archive) as check:
        assert check.testzip() is None
        assert sorted(check.namelist())==sorted(content)
        for name,data in content.items():assert check.read(name)==data
    webpage=OUTPUT/'venturo-mini.html'
    webpage.write_bytes(read('index.html'))
    manifest=checksums({p.name:p.read_bytes() for p in (archive,webpage)})
    (OUTPUT/'SHA256SUMS').write_bytes(manifest)
    print(manifest.decode(),end='')

if __name__=='__main__':pack()
