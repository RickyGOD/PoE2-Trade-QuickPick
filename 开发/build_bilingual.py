"""Enrich the offline catalog from PoE2DB public item pages and game locale tables.
Run after build.py. Only the maintainer needs the original game-data snapshots.
"""
from pathlib import Path
import collections, json, os, re, html, tempfile, urllib.request, time
root=Path(__file__).resolve().parents[1]
os.chdir(root)
f=root/'Edge扩展/data.js'
def js(p):
    return json.loads(p.read_text('utf-8-sig'))
data=json.loads(f.read_text('utf8').partition('=')[2].strip().rstrip(';'))
data['mods']=[m for m in data['mods'] if m['src']!='暗金']
pb=Path(os.environ['LOCALAPPDATA'])/'pob4agents2'
loc=pb/'engine/Data/poe2'
stats=js(pb/'cache/http/trade2_meta_intl_stats.json')['payload']['result']
gpath=Path(os.environ['POE_GAME_DATA']) if 'POE_GAME_DATA' in os.environ else next(Path('..').glob('POE2更新*/更新前备份/poe2/Data/poe2-items.json')).parent
gameitems=js(gpath/'poe2-items.json')
gamemods=js(gpath/'poe2-mods.json')
langs=('us','cn','tw')
def triple(v):
    return [v.get(s,'') for s in ('en','zh-CN','zh-TW')]
def norm(s):
    return re.sub('[^0-9a-z#%]','',s.lower())
def tx(s):
    return html.unescape(re.sub(r'<[^>]+>','',re.sub(r'<span\s+class="badge.*','',s))).strip()
cache=Path(tempfile.gettempdir())/'poe2db_qp_jewels_11'
cache.mkdir(exist_ok=True)
def get(k):
    dest=cache/(k.replace('/','__')+'.html')
    if not dest.exists():
        time.sleep(.55)
        with urllib.request.urlopen(urllib.request.Request('https://poe2db.tw/'+k,headers={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/144.0.0.0 Safari/537.36'}),timeout=20) as r:
            page=r.read().decode('utf8')
        if not re.search(r'<html lang="'+k.split('/')[0]+'"',page):raise RuntimeError(k)
        dest.write_text(page,encoding='utf8')
    return dest.read_text('utf8')
def slug(n):return n.replace("'",'').replace(' ','_')
def pages(n):
    return [get(l+'/'+slug(n)) for l in langs]
def rendered(raw):
    return re.sub(r'\s+',' ',tx(raw.replace('<br>',' ').replace('<br/>',' '))).strip()
num=r'-?\d+(?:\.\d+)?'
token=re.compile(r'\(('+num+r')\s*[—–-]\s*('+num+r')\)|('+num+r')')
def template(raw):
    values=[]
    def number(m):
        a,b,c=m.groups()
        values.append(sorted([float(a or c),float(b or c)]))
        return '#'
    def replace(m):
        val=tx(m.group(1))
        return token.sub(number,val)
    s=re.sub(r'<span class="mod-value">((?:[^<]|<span class="ndash">—</span>)+?)</span>',replace,raw)
    return rendered(s),values
def fmt(s):
    # Older game resources contain marked-up keyword links such as [Poison|中毒].
    s=re.sub(r'\[[^|\]]+\|([^\]]+)\]',r'\1',s)
    return re.sub(r'\{\d+(?::[^}]*)?\}', '#',s)
templates={}
for l in ['CN','TW']:
    dic=js(loc/f'zh-r{l}/stats.json')['entries']
    templates[l]={norm(fmt(k)):fmt(v) for k,v in dic.items() if re.search('[一-龥]',v) and '\n' not in k}
pairs={}
def pair(entry):
    en,cn,tw=entry
    if not en or not all(v and re.search('[一-龥]',v) for v in [cn,tw]):return False
    if not cn.count('#')==tw.count('#')==en.count('#'):return False
    if any('{' in v or '<' in v or '[' in v for v in [cn,tw]):return False
    pairs[norm(en)]=(cn,tw)
    return True
for mod in gamemods.values():
    for row in mod.get('mod',{}).get('lines',[]):pair(triple(row))
# Match a base's mod family, generation, level and roll before pairing translated text.
sample='Time-Lost_Diamond Time-Lost_Emerald Time-Lost_Ruby Time-Lost_Sapphire Bows Rings Quivers Crossbows Boots_dex Wands Daggers Body_Armours_str Quarterstaves Gloves_str Helmets_int Foci'.split()
def source(sl):
    sources=[json.JSONDecoder().raw_decode(b.partition('new ModsView(')[2])[0] for b in pages(sl)]
    for category,ls in sources[0].items():
        if not ls or not isinstance(ls,list) or not isinstance(ls[0],dict) or category=='bonded':continue
        for rows in zip(*(x.get(category,[]) for x in sources)):
            if len({str((t.get('ModFamilyList'),t.get('ModGenerationTypeID'),t.get('Level'))) for t in rows})!=1: continue
            sets=[re.split(r'<br\s*/?>',t.get('str','')) for t in rows]
            if len(set(map(len,sets)))==1:
                for part in zip(*sets):
                    vals=[template(t) for t in part]
                    if vals[0][1]==vals[1][1]==vals[2][1]:pair([v[0] for v in vals])
for sl in sample:source(sl)
# Use actual game labels for regular bases, unique names and passive skills.
bases,uniques,skills,passives={},{},{},{}
for key,v in gameitems.items():
    en,cn,tw=[x.get('label','').strip() if x else '' for x in triple(v)]
    if not all([en,cn,tw]):continue
    kind=v['en'].get('desc')
    if key.startswith('Unique/'):uniques[en]=(cn,tw)
    elif kind=='Passive':passives[en]=(cn,tw)
    elif kind in ('ActiveSkillGem','MetaSkillGem'):skills[en]=(cn,tw)
    elif key.startswith('Metadata/Items/'):bases[en]=(cn,tw)
# Resolve the market's class keys to the game's two independent sets of labels.
class_keys={'onemace':'12','twomace':'17','onesword':'9','twosword':'15','oneaxe':'11','twoaxe':'16',
            'trap':'TrapTool','chest':'24','shield':'TowerShield','charm':'UtilityFlask','life':'LifeFlask','mana':'ManaFlask'}
for key,cat in data['cats'].items():
    key=key.split('.')[-1]
    labels=gameitems['ItemClass/'+class_keys.get(key,key.capitalize())]
    cat['name'],cat['tw']=(t['label'] for t in triple(labels)[1:])
# Fill names missing from the game dump, using the exact title on each item page.
for row in data['unique']:
    en,cn,tw,base=row[:4]
    if en in uniques or (cn and tw):continue
    labels=[]
    for page,suffix in zip(pages(en)[1:],bases[base.removeprefix('Runemastered ')]):
        title=tx(re.search(r'<title>([^<]+?) - ',page)[1])
        assert title.endswith(' '+suffix),(en,title)
        labels.append(title.removesuffix(' '+suffix))
    uniques[en]=labels
# Keep legacy item names searchable after a translation changes.
aliases=data.setdefault('nameAliases',{})
def rename(key,old,labels):
    variants=[s for s in old if s and s not in labels]
    if variants:aliases[key]=' '.join(dict.fromkeys(variants))
    return labels
for base,values in data['bases'].items():
    if base in bases:values[:2]=rename(base,values[:2],bases[base])
for u in data['unique']:
    if u[0] in uniques:u[1:3]=rename(u[0],u[1:3],uniques[u[0]])
    base=u[3].removeprefix('Runemastered ')
    labels=bases.get(base,data['bases'].get(base,[u[5],u[5]])[:2])
    u[5:]=labels
def game_text(en):
    key=norm(en)
    if key in pairs:return pairs[key]
    if 'Passive Skills in Radius also grant ' in en:
        child=game_text(en.split('also grant ',1)[1])
        if child:
            prefix=('范围内的小型天赋同时提供 ','範圍內小型天賦也會賦予 ') if en.startswith('Small') else ('范围内的核心天赋同时提供 ','範圍內核心天賦也會賦予 ')
            return tuple(a+b for a,b in zip(prefix,child))
    if all(key in d for d in templates.values()):return tuple(d[key] for d in templates.values())
missing=collections.Counter()
for m in data['mods']:
    lines=m['en'].split(' / ')
    parts=[game_text(t) for t in lines]
    if all(parts):
        cn,tw=[' / '.join(v) for v in zip(*parts)]
        if m['cn']!=cn or m['tw']!=tw:
            m['alias']=' '.join(dict.fromkeys(t for t in (m.get('alias',''),m['cn'],m['tw']) if t and t not in [cn,tw]))
        m['cn'],m['tw']=cn,tw
    else:missing.update(t for t,part in zip(lines,parts) if not part)
print('Unmatched old templates',len(missing),list(missing)[:5])
# Only use exact stat keys that exist in the local international market snapshot.
market={r['id']:r['text'] for g in stats for r in g['entries']}
rev=collections.defaultdict(list)
for identifier,text in market.items():
    rev[norm(text)].append(identifier)
def match(en,kind):
    choices=[s for s in rev[norm(en)] if s.startswith(kind+'.')]
    if len(choices)==1:return choices[0]
    if len(choices)>1 and norm(en)==norm('#% increased Critical Hit Chance'):
        return kind+'.stat_587431675'
    return None
def options(num):
    return [(i,t) for i,t in market.items() if i.startswith('explicit.stat_'+str(num)+'|')]
def tr(en):
    if v:=game_text(en):return v
    parts=[game_text(x) for x in en.splitlines()]
    if all(parts):return tuple(' '.join(t) for t in zip(*parts))
    raise ValueError(en)
def table(n,count,lang):
    b=get(lang+'/'+slug(n)).rsplit(' /'+str(count)+' </h5>',1)[-1].split('</tbody>')[0]
    rows=[s.split('<td>') for s in re.findall('<tr><td>(.*?)</tr>',b,re.S)]
    assert len(rows)==count,(lang,n,len(rows))
    return rows
def jewelrows(n,count):
    for parts in zip(*(table(n,count,l) for l in langs)):
        rows=[template(r[-1]) for r in parts]
        (en,val),(cn,v1),(tw,v2)=rows
        if not en:continue
        assert val==v1==v2,(n,rows)
        yield en,cn,tw,val,tx(parts[0][0]) if len(parts[0])>1 else ''
jewels=[u for u in data['unique'] if u[4]=='jewel']
groups=data['jewels']={}
def add(identifier,labels,limits=(),section='专属',maxima=0,flip=False,base=None):
    if isinstance(identifier,int):identifier='explicit.stat_'+str(identifier)
    assert identifier in market,(identifier,labels)
    cn,tw=labels
    assert cn and tw and all('{' not in t and '}' not in t for t in labels),labels
    ids=[identifier]
    if limits:assert '#' in market[identifier],(identifier,labels)
    m=dict(src='暗金',side=section,group='',ids=ids,neg=[flip],cn=cn,tw=tw,en=market[identifier].replace('\n',' '),tiers=[[list(limits)]] if limits else [],cap=maxima)
    row=groups.setdefault(name+'|'+(base or item),[])
    for old in row:
        other=data['mods'][old]
        if other['ids']==m['ids'] and other['side']==m['side']:
            if other['tiers']!=m['tiers']:other['tiers'].extend(t for t in m['tiers'] if t not in other['tiers'])
            return
        if other['en']==m['en'] and other['side']==m['side']:
            assert other['cn']==cn and other['tw']==tw
            other.setdefault('either',[]).append(identifier)
            return
    row.append(len(data['mods']))
    data['mods'].append(m)
def page_labels(n,rx):
    lists=[dict(re.findall(rx.format(l=l),get(l+'/'+slug(n)),re.S)) for l in langs]
    return {html.unescape(v):tuple(html.unescape(d[k]) for d in lists[1:]) for k,v in lists[0].items() if k in lists[1] and k in lists[2]}

for n in ('Explosives Expert','Infinite Incantation'):
    passives[n]=tuple(tx(re.search('<title>(.*?) - ',v)[1]) for v in pages(n)[1:])
keystone=page_labels('Flesh Crucible',r'<a [^>]*?href="([^"/]+)"[^>]*>([^<]+)</a>')
passives.update({k:v for k,v in keystone.items() if k in [t for i,t in options(3831171903)]})
passives['Trarthan Rebellion Technique']=keystone['Trarthan Ingenuity']
prism=page_labels('Prism of Belief',r'href="/{l}/([^"]+)">([^<]+)</a> \+[123]')
skills.update(prism)
for emp,real in [('Companion: {0}','Tamed Companion'),('Spectre: {0}','Summon Spectre')]:
    skills[real]=[t.split('：')[0] for t in skills[emp]]
def embed(pattern,values):
    return [t.replace('#',x,1) for t,x in zip(pattern,values)]
def afflist(b):
    return re.findall(r'<div class="flex-grow-1 ms-2"><span data-hover="[^"]+">([^<]*)',b)
aff={a:(b,c) for a,b,c in zip(*(afflist(doc) for doc in pages("Pale Sovereign's Demand")),strict=True)}
for name,cnname,twname,item,*rest in jewels:
    if name=='Prism of Belief':
        for i,en in options(448592698):
            gem=en.removeprefix('+# to Level of all ').removesuffix(' Skills').strip()
            add(i,embed(('所有#技能等级 +#','全部#技能+#等級'),skills[gem]),[1,3],'技能',1)
    elif name=='Megalomaniac':
        for i,en in options(2954116742):
            talent=en.removeprefix('Allocates ').strip()
            add(i,embed(('配置 #','配置#'),passives[talent]),(), '天赋',3)
    elif name=='From Nothing':
        for i,en in options(2422708892):
            talent=en.split('Passives in Radius of ')[1].split(' can be Allocated')[0]
            add(i,embed(('#范围内的天赋可以在未连结至天赋树的情况下配置','範圍#內的天賦可以在沒有連結你的天賦樹下被配置'),passives[talent]),(),'基石',1)
    elif name=="Pale Sovereign's Demand":
        for code,level in [(1867001943,'低阶'),(3850797892,'中阶'),(2541588780,'高阶')]:
            for i,en in options(code):
                key=en.removeprefix('Grants ')
                add(i,embed(('获得 #','賦予#'),aff[key]),(),level,1)
    elif name=='Flesh Crucible':
        for i,en in options(3831171903):add(i,passives[en],(),'基石',1)
    elif name in ['Heroic Tragedy','Undying Hate']:
        for i,en in options(3418580811):
            if en.startswith('Glorifying')!=(name=='Undying Hate'):continue
            add(i,tr(en),[79,30977] if name=='Undying Hate' else [100,8000],'种子',1)
    elif name=='Controlled Metamorphosis':
        for i,en in sorted(options(3642528642)):add(i,tr(en),(),'范围',1)
        add(2901986750,('所有元素抗性 #%','#%全元素抗性'),[-20,-5])
        add(4077035099,tr(market['explicit.stat_4077035099']))
    elif name=='Split Personality':
        for i,en in market.items():
            if i.startswith('explicit.') and 'starting point' in en:add(i,tr(en),(),'起点',1)
    elif name=='Voices':add(3929993388,tr(market['explicit.stat_3929993388']),[2,4])
    elif name=='The Adorned':add(461663422,tr(market['explicit.stat_461663422']),[13,127])
    elif name=='Grand Spectrum':
        stat,num={'Ruby':(332217711,2),'Emerald':(1430165758,2),'Sapphire':(242161915,6)}[item]
        add(stat,tr(market['explicit.stat_'+str(stat)]),[num,num])
    if name in ['Against the Darkness','Heart of the Well','Undying Hate','Flesh Crucible']:
        count={'Against the Darkness':25,'Heart of the Well':73,'Undying Hate':19,'Flesh Crucible':6}[name]
        for en,cn,tw,val,side in jewelrows(name,count):
            kind='desecrated' if name in ['Heart of the Well','Undying Hate'] else 'explicit'
            i=match(en,kind) or match(en,'explicit')
            flip=False
            if not i and 'reduced' in en:
                i=match(en.replace('reduced','increased'),kind)
                flip=True
            if not i:
                print('unmapped',name,en,rev[norm(en)])
                continue
            limit=val[0] if val and '#' in market[i] else ()
            if name=='Heart of the Well':section,cap=('前缀' if side=='Prefix' else '后缀'),2
            elif name=='Flesh Crucible':section,cap='代价',1
            elif name=='Undying Hate':section,cap='渎灵',0
            else:section,cap=('小型天赋' if en.startswith('Small') else '核心天赋'),0
            add(i,(cn,tw),limit,section,cap,flip)
    rows=groups[name+'|'+item]
    assert len(rows)
    print(name,item,len(rows),collections.Counter(data['mods'][i]['side'] for i in rows))
assert len(groups)==len(jewels)
assert not missing,'Check game language tables before updating the catalog'
assert all(u[1] and u[2] and u[5] and u[6] for u in data['unique'])
assert all(not re.search(r'[\[\]{}<>]',m['cn']+m['tw']) for m in data['mods'])
f.write_text('globalThis.PoeQuickData='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8',newline='\n')
