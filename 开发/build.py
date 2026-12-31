"""Build a self-contained catalog from existing local PoE 2 data. No network calls."""
import collections as C
import datetime
import gzip
import json
import os
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
out = root / 'Edge扩展'
pb = Path(os.environ['LOCALAPPDATA']) / 'pob4agents2'
assets = pb / 'bin/assets/ssot/data'
cache = root.parent / '智能做装/Cache'

def read(f):
    data = gzip.open(f).read() if f.suffix == '.gz' else f.read_bytes()
    return json.loads(data.decode('utf-8-sig'))

def dumps(x):
    return json.dumps(x, ensure_ascii=False, separators=(',', ':'), allow_nan=False)

loc = lambda lang, k: read(pb / f'engine/Data/poe2/zh-r{lang}/{k}.json')['entries']
def market(k):
    snap = read(pb / f'cache/http/trade2_meta_intl_{k}.json')
    return snap['payload']['result'],datetime.datetime.fromtimestamp(snap['cachedAtMs']/1000).date().isoformat()
stats, stamp = market('stats')
items, _ = market('items')
allstats = {x['id']:x['text'] for g in stats for x in g['entries']}
trade = read(root.parent/'自动做装/核心程序/crafting/trade.json.gz')['mods']
craft = read(root.parent/'智能做装/CraftAdvisor/Catalog.json.gz')['Mods']
pools = read(assets/'modsview_weights.json.gz')
enbase = read(assets/'poe2_craft_l10n.json.gz')
bases = read(cache/'base_items.json')
mods = read(cache/'mods.json')
zh,tw = (loc(l,'items') for l in ['CN','TW'])
uzh,utw = (loc(l,'uniques') for l in ['CN','TW'])
leagues = [x['id'] for x in read(assets/'trade2_meta/intl_leagues.json')['result'] if x['realm']=='poe2']
han = str.maketrans(read(assets/'han_fold.json')['entries'])
for dct,traditional in [(zh,tw),(uzh,utw)]:
    for k,v in traditional.items():
        if not dct.get(k):dct[k]=v.translate(han)
# One record per equipment type. Armour pools stay separate until a base is chosen.
kinds = """
武器
Bows weapon.bow 弓
Crossbows weapon.crossbow 弩
Spears weapon.spear 长矛
Quarterstaves weapon.warstaff 细杖
Wands weapon.wand 法杖
Staves weapon.staff 长杖
Sceptres weapon.sceptre 权杖
Talismans weapon.talisman 魔符
One_Hand_Maces weapon.onemace 单手锤
Two_Hand_Maces weapon.twomace 双手锤
One_Hand_Swords weapon.onesword 单手剑
Two_Hand_Swords weapon.twosword 双手剑
One_Hand_Axes weapon.oneaxe 单手斧
Two_Hand_Axes weapon.twoaxe 双手斧
Daggers weapon.dagger 匕首
Flails weapon.flail 连枷
Traps weapon.trap 陷阱
防具与副手
Helmets armour.helmet 头盔
Body_Armours armour.chest 胸甲
Gloves armour.gloves 手套
Boots armour.boots 鞋子
Quivers armour.quiver 箭袋
Shields armour.shield 盾牌
Bucklers armour.buckler 圆盾
Foci armour.focus 法器
饰品与其他
Rings accessory.ring 戒指
Amulets accessory.amulet 项链
Belts accessory.belt 腰带
Charms flask.charm 护符
Life_Flasks flask.life 生命药剂
Mana_Flasks flask.mana 魔力药剂
Jewels jewel 珠宝
"""
categories = {}
slugcat = {}
for line in kinds.strip().splitlines():
    if ' ' not in line:
        group = line
        continue
    tag,id_,title=line.split()
    slugs = [k for k in pools['classes'] if k==tag or k.startswith(tag+'_') or
        (tag=='Jewels' and k.split('_')[-1] in ['Diamond','Ruby','Sapphire','Emerald'])]
    categories[id_] = dict(name=title,group=group,slugs=slugs)
    for key in slugs:
        slugcat[key] = id_

def clean(s):
    return re.sub(r'\[([^|\]]+\|)?([^\]]+)\]',r'\2',s)
def norm(s):
    s=clean(s).replace('(Local)','').replace('+#','#').replace('−','-').lower()
    return re.sub(r'\s+','',s)
def translated(language):
    res={}
    for k,v in loc(language,'stats').items():
        if not isinstance(v,str) or not re.search('[一-龥]',v): continue
        tpl=lambda x: re.sub(r'\{\d+(?::[^}]*)?\}', '#',clean(x))
        res[norm(tpl(k))]=tpl(v)
    for g in read(assets/f'trade2_meta/{"cn" if language=="CN" else "tw"}_stats.json')['result']:
        for x in g['entries']:
            if x['id'] in allstats:res.setdefault(norm(allstats[x['id']]),x['text'])
    return res
cnstat,twstat=(translated(lang) for lang in ['CN','TW'])
for k,v in enbase['zh_stat_templates'].items():
    if not re.search('[一-龥]',k):continue
    (twstat if re.search('[傷擊體電劑護點對寶頻閃裝藥敵獲壓雙級傷轉禦屬間機壞詞續個凍數額效應傳導時滿釋會]',k) else cnstat).setdefault(norm(v),k)
cnstat.update({norm(k):v for k,v in {
    'Adds # to # Physical Damage':'附加 # 至 # 物理伤害',
    'Adds # to # Fire Damage':'附加 # 至 # 火焰伤害',
    'Adds # to # Cold Damage':'附加 # 至 # 冰霜伤害',
    'Adds # to # Lightning Damage':'附加 # 至 # 闪电伤害',
    '#% increased Critical Hit Chance':'暴击率提高 #%',
    '#% to Critical Damage Bonus':'暴击伤害加成 +#%',
    '# to Level of all Projectile Skills':'所有投射物技能等级 +#',
    '#% increased Attack Speed':'攻击速度提高 #%',
    '#% increased Movement Speed':'移动速度提高 #%',
    '# to maximum Life':'最大生命 +#',
    '# to maximum Mana':'最大魔力 +#',
    '# to maximum Energy Shield':'最大能量护盾 +#',
    '#% increased Physical Damage':'物理伤害提高 #%',
    '#% increased Elemental Damage with Attacks':'攻击元素伤害提高 #%',
    '#% increased Rarity of Items found':'物品稀有度提高 #%',
    '#% to Fire Resistance':'火焰抗性 +#%',
    '#% to Cold Resistance':'冰霜抗性 +#%',
    '#% to Lightning Resistance':'闪电抗性 +#%',
    '#% to Chaos Resistance':'混沌抗性 +#%',
    '#% reduced Attribute Requirements':'属性需求降低 #%',
    '# to Accuracy Rating':'命中值 +#',
}.items()})
index=C.defaultdict(list)
for key,text in allstats.items():
    index[(key.split('.')[0],norm(text))].append(key)
# A range on one side of an added-damage roll is ONE number. Trade compares
# the average of both sides, so the lower threshold for (26-39) to (44-66) is 35.
num=r'\d+(?:\.\d+)?'
number=re.compile(r'\(('+num+r')\s*[-–—]\s*('+num+r')\)|(?<![\w.])('+num+r')(?![\w.])')
def parse(s):
    values=[]
    def token(m):
        a,b,c=m.groups()
        values.append(sorted((float(a or c),float(b or c))))
        return '#'
    return number.sub(token,clean(s)),values
def resolve(template,kind,mid,slug,src):
    local=bool(re.search(r'Local|WeaponLocal',mid)) or (slug.startswith(('Boots','Helmets','Gloves','Body_Armours','Shields','Foci','Bucklers')) and 'to maximum energy shield' in template.lower())
    if src in ('符文','固有','腐化','渎灵') and (slugcat[slug].startswith('weapon.') or slugcat[slug].startswith('armour.') and slug!='Quivers'): local=True
    if kind=='explicit' and mid in trade:
        tid=kind+'.stat_'+trade[mid][0]
        if tid in allstats and '\n' not in trade[mid][1] and norm(template)==norm(parse(trade[mid][1])[0]):
            return tid,'reduced' in template and 'increased' in allstats[tid]
    for flip,text in [(False,template),(True,template.replace('reduced','increased'))]:
        options=index.get((kind,norm(text)),[])
        if not options:continue
        if len(options)==1:return options[0],flip
        if norm(text)=='#%increasedcriticalhitchance':
            key=kind+'.stat_'+('2375316951' if local else '587431675')
            if key in options:return key,flip
        subset=[n for n in options if ('(Local)' in allstats[n])==local]
        if len(subset)==1:return subset[0],flip
    return None,False
def scalar(n):
    return int(n) if int(n)==n else n
def bounds(values):
    return [scalar(round(sum(v[i] for v in values)/len(values),4)) for i in (0,1)] if values else []
def lookup(dic,template):
    return dic.get(norm(template)) or dic.get(norm(template.replace('#%','#'))) or ''
def one(line,kind,mid,slug,src):
    tpl,values=parse(line)
    tid,flip=resolve(tpl,kind,mid,slug,src)
    if not tid:return
    if len(values)>1 and not re.search(r'#\s+to\s+#',tpl,re.I):return
    cn=lookup(cnstat,tpl)
    tw=lookup(twstat,tpl)
    if not cn and mid in craft and '\n' not in craft[mid].get('Name',''):
        cn=craft[mid].get('Name','')
    if '#' not in allstats[tid]: values=[]
    if not re.search('[一-龥]',cn) and re.search('[一-龥]',tw):cn=tw.translate(han)
    return (tid,flip,cn or tpl,tw,tpl,bounds(values))
def make_entry(parts,side,src,fam):
    return dict(src=src,side=side,group=fam,ids=[p[0] for p in parts],neg=[p[1] for p in parts],
        cn=' / '.join(p[2] for p in parts),tw=' / '.join(p[3] for p in parts),en=' / '.join(p[4] for p in parts),tiers=[])
sources={
    'normal':('基础','explicit'),'desecrated':('渎灵','desecrated'),
    'essence':('精华','explicit'),'perfect_essence':('精华','explicit'),
    'destruction':('势力','explicit'),'socketable':('符文','rune'),
    'corrupted':('腐化','implicit'),
}
data=dict(patch=pools['patch'],date=stamp,leagues=leagues,cats=categories,bases={},unique=[],mods=[],pools={})
seen={}
def save(e):
    key=dumps(e)
    if key not in seen:
        seen[key]=len(data['mods'])
        data['mods'].append(e)
    return seen[key]
miss=C.Counter()
hit=C.Counter()
for slug,cat in slugcat.items():
    groups={}
    for key,(src,kind) in sources.items():
        for m in pools['classes'][slug]['pools'].get(key,[]):
            mid=m.get('mod_id') or ''
            text=m['stat_text']
            side=({1:'前缀',2:'后缀'}).get(m['gen_type_id'],'其他')
            parts=[one(line,kind,mid,slug,src) for line in text.splitlines() if line]
            if not parts or None in parts:
                miss[(src,parse(text)[0])]+=1
                continue
            hit[src]+=1
            fam='|'.join(m['families']) if src=='基础' else ''
            group=(src,side,tuple(x[:2] for x in parts),fam)
            entry=groups.setdefault(group,make_entry(parts,side,src,fam))
            ranges=[a[5] for a in parts]
            if any(ranges) and ranges not in entry['tiers']:
                entry['tiers'].append(ranges)
    for row in groups.values():
        # Sort by actual thresholds. Identical tiers across equip variants are folded.
        row['tiers'].sort(key=lambda a:[p[0] if p else 0 for p in a],reverse=True)
    data['pools'][slug]=[save(r) for r in groups.values()]
basebyname={b['name']:b for b in bases.values() if b['domain']=='item'}
for g in items:
    if g['id'] not in ['weapon','armour','accessory','flask','jewel']:continue
    for it in g['entries']:
        name=it['type']
        base=name.removeprefix('Runemastered ')
        slug=enbase['base_to_slug'].get(base)
        if slug not in slugcat: continue
        cat=slugcat[slug]
        if it.get('name'):
            if not it.get('flags',{}).get('unique'):continue
            n=it['name']
            data['unique'].append([n,uzh.get(n,''),utw.get(n,''),name,cat,zh.get(base,base)])
            continue
        if name!=base:continue
        implicits=[]
        for mid in basebyname.get(base,{}).get('implicits',[]):
            for text in mods.get(mid,{}).get('text','').splitlines():
                part=one(text,'implicit',mid,slug,'固有')
                if part:
                    row=make_entry([part],'其他','固有','')
                    if part[5]:row['tiers']=[[part[5]]]
                    implicits.append(save(row))
        data['bases'][base]=[zh.get(base,''),tw.get(base,''),slug,cat,implicits]
assert data['bases']['Obliterator Bow'][3]=='weapon.bow'
assert len(data['unique'])>300
for name,t in data['cats'].items():
    if not any(b[3]==name for b in data['bases'].values()): print('missing base',name)
for m in data['mods']:
    assert all(k in allstats for k in m['ids'])
    assert all('{' not in m[t] for t in ('cn','tw')),m
# Index simplified and traditional variants without including an external conversion library.
for m in data['mods']:
    m['alias']=m['tw'].translate(han) if m['tw'].translate(han)!=m['cn'] else ''
(out/'data.js').write_text('globalThis.PoeQuickData='+dumps(data)+';\n',encoding='utf8')
print('base',len(data['bases']),'unique',len(data['unique']),'mods',len(data['mods']), 'pools', len(data['pools']),hit)
print('skipped',C.Counter({s:sum(v for (k,_),v in miss.items() if k==s) for s,_ in miss}))
print('normal missing',[(t,n) for (s,t),n in miss.most_common() if s=='基础'][:25])
