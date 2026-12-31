from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
base=Path(__file__).resolve().parents[1]
ext=base/'Edge扩展'
m=json.loads((ext/'manifest.json').read_text(encoding='utf8'))
assert m['manifest_version']==3 and 'permissions' not in m
data=json.loads((ext/'data.js').read_text('utf8').partition('=')[2].strip().rstrip(';'))
assert data.get('jewels') and data.get('nameAliases') and all(c.get('tw') for c in data['cats'].values()), 'Run build_bilingual.py before packaging'
atlas=json.loads((ext/'atlas.js').read_text('utf8').partition('=')[2].strip().rstrip(';'))
assert len(atlas['bases'])==24 and len(atlas['tablets'])==11, 'Run build_atlas.py before packaging'
required=['manifest.json',*m['icons'].values(),*(file for script in m['content_scripts'] for file in script['js']),*m['web_accessible_resources'][0]['resources']]
package=base/('POE2集市快选-'+m['version']+'.zip')
files=[ext/f for f in required]+[base/'使用说明.txt',base/'预览.html']
with ZipFile(package,'w',ZIP_DEFLATED) as z:
    for f in files:z.write(f, f.relative_to(base).as_posix())
with ZipFile(package) as z:
    assert not z.testzip()
    for f in files:assert z.read(f.relative_to(base).as_posix())==f.read_bytes()
print(package,len(files),package.stat().st_size)
