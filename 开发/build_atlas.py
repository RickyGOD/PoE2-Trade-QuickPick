"""Build the bilingual map and tablet catalog from PoE2DB and international trade data."""
from pathlib import Path

import os, json, time, tempfile, urllib.request, re, html, collections
cache=Path(tempfile.gettempdir())/'poe2db_qp_atlas_12'
cache.mkdir(exist_ok=True)
def get(lang,name):
    path=cache/(lang+'__'+name+'.html')
    if not path.exists():
        url='https://poe2db.tw/'+lang+'/'+name
        with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/144.0.0.0 Safari/537.36'}),timeout=18) as f:
            raw=f.read().decode('utf8')
        if not re.search(r'<html lang="'+lang+'"',raw) or len(raw)<16000:raise ValueError(url)
        path.write_text(raw,encoding='utf8',newline='\n')
        time.sleep(.58)
    return path.read_text('utf8')
tabs=['Abyss','Breach','Delirium','Expedition','Irradiated','Overseer','Ritual','Temple']
slugs=[n+'_Tablet' for n in tabs]+['Waystones_'+q+'_tier' for q in ('low','mid','top','uber')]
langs=['us','cn','tw']

def text(t):return re.sub(r'\s+',' ',html.unescape(re.sub('<[^>]+>', '',t.replace('<br>',' ')))).strip()
def mods(lang,slug):return json.JSONDecoder().raw_decode(get(lang,slug).partition('new ModsView(')[2])[0]
def unique(lang,slug):
    out={}
    for chunk in get(lang,slug).split('<span class="uniqueName">')[1:]:
        title=html.unescape(chunk.split('</span>')[0])
        parts=re.findall(r'<div class="(implicitMod|explicitMod)">(.*?)</div>',chunk,re.S)
        out[title]=[(k,v) for k,v in parts if '<span class="secondary">' not in v]
    return out

os.chdir(Path(__file__).resolve().parents[1])
pb=Path(os.environ['LOCALAPPDATA'])/'pob4agents2'
db=pb/'bin/assets/ssot/data'
def js(f):
    import gzip
    return json.loads((gzip.open(f).read() if f.name.endswith('.gz') else f.read_bytes()).decode('utf-8-sig'))
stats=js(pb/'cache/http/trade2_meta_intl_stats.json')['payload']['result']
items=js(pb/'cache/http/trade2_meta_intl_items.json')['payload']['result']
pools=js(db/'modsview_weights.json.gz')['classes']
locp=Path(os.environ['POE_GAME_DATA']) if 'POE_GAME_DATA' in os.environ else next(Path('..').glob('POE2更新*/更新前备份/poe2/Data/poe2-items.json')).parent
gameitems=js(locp/'poe2-items.json')
gamemods=js(locp/'poe2-mods.json')

def stripped(htmltext):
    raw=re.sub(r'<span class="secondary">.*?</span>','',htmltext,flags=re.S)
    return raw.replace('<br/>','<br>')
num=r'-?\d+(?:\.\d+)?'
token=re.compile(r'\(('+num+r')\s*[—–-]\s*('+num+r')\)|('+num+r')')
def template(raw):
    vals=[]
    def repl(m):
        a,b,c=m.groups()
        vals.append(sorted([float(a or c),float(b or c)]))
        return '#'
    def val(m):
        return token.sub(repl,text(m.group(1)))
    s=re.sub(r'<span class="mod-value">((?:[^<]|<span class="ndash">—</span>)+?)</span>',val,stripped(raw))
    return text(s),vals
def norm(s):
    return re.sub('[^0-9a-z#%]','',s.lower())
def indexstats(stats):
    res=collections.defaultdict(list)
    for g in stats:
        for r in g['entries']:
            res[g['id'],norm(r['text'])].append(r['id'])
    return res
idx=indexstats(stats)
def splitmods(raw):
    return [r for r in stripped(raw).split('<br>') if text(r)]

# Indexed by game modifier name, since several different modifiers share a display name.
# Each identifier must also be present in the international market snapshot.
tablet_ids={
    "TowerAbyss4AdditionalChance": 2890355696,
    "TowerAbyssAdditionalChance": 1070816711,
    "TowerAbyssDepthsChance": 2722831300,
    "TowerAbyssEffectivenessPerChasm": 664606484,
    "TowerAbyssExtraModifiers": 2789248444,
    "TowerAbyssExtraTickets": 1710200734,
    "TowerAbyssIncreasedRewards": 4256531808,
    "TowerAbyssMonsterIncrease": 944630113,
    "TowerAbyssRareMonsterIncrease": 243380454,
    "TowerAdditionalAzmeriWisp": 358129101,
    "TowerAdditionalEssence": 395808938,
    "TowerAdditionalEssenceChance": 1825943485,
    "TowerAdditionalExile": 3550168289,
    "TowerAdditionalExileChance": 1352729973,
    "TowerAdditionalShrine": 1468737867,
    "TowerAdditionalShrineChance": 689816330,
    "TowerAdditionalSpiritChance": 3815617979,
    "TowerAdditionalStoneCircle": 2839545956,
    "TowerAdditionalStrongbox": 3240183538,
    "TowerAdditionalStrongboxChance": 4279535856,
    "TowerBreachAdditionalRares": 3762913035,
    "TowerBreachBossChance": 2433436306,
    "TowerBreachHivebloodQuantity": 2778285247,
    "TowerBreachMonsterQuantity": 1210760818,
    "TowerBreachRareMonsterPotency": 2895378479,
    "TowerBreachWombgiftLevelChance": 2889272422,
    "TowerBreachWombgiftQuantity": 472809816,
    "TowerDeliriumAdditionalShardsChance": 900933517,
    "TowerDeliriumBossChance": 3962960008,
    "TowerDeliriumDifficultyIncrease": 1769611692,
    "TowerDeliriumDoodadsIncrease": 551040294,
    "TowerDeliriumFogDissipationDelayNew": 3226351972,
    "TowerDeliriumFogPersistence": 3350944114,
    "TowerDeliriumMonsterSplinterIncrease": 3836551197,
    "TowerDeliriumPackSizeIncrease": 3465791711,
    "TowerDeliriumRareMonsterPause": 2323782229,
    "TowerDroppedGoldIncrease": 1276056105,
    "TowerDroppedItemRarityIncrease": 2306002879,
    "TowerExpedition2RunicModPassoverChance": 3871299443,
    "TowerExpeditionAdditionalSentinels": 1109460697,
    "TowerExpeditionBuriedStrongboxes": 181823691,
    "TowerExpeditionChanceForTwinnedElites": 779964546,
    "TowerExpeditionChanceForVerisiumRemnant": 3653794255,
    "TowerExpeditionExplosionRadius": 3039133122,
    "TowerExpeditionFrozenBosses": 1183698646,
    "TowerExpeditionIncreasedMonsterRarity": 2905096233,
    "TowerExpeditionIncreasedVerisium": 3520418269,
    "TowerExpeditionLogbookIncrease": 1083387327,
    "TowerExpeditionRunicMonsters": 1640965354,
    "TowerExpeditionUnearthedRares": 3963944561,
    "TowerExpeditionVaalRemnants": 2852112245,
    "TowerExperienceGainIncrease": 57434274,
    "TowerIncursionBossChance": 3937291366,
    "TowerIncursionExtraPacks": 3294218801,
    "TowerIncursionExtraPacksChance": 1359775981,
    "TowerIncursionPackSize": 890040946,
    "TowerIncursionRareChestChance": 2514439422,
    "TowerIncursionSecondaryEncounters": 632698321,
    "TowerIncursionTokenChance": 1940774881,
    "TowerMagicPackIncrease": 3873704640,
    "TowerMapAdditionalModifier": 588512487,
    "TowerMapAdditionalUniqueMonsterModifier": 3371085671,
    "TowerMapBossAdditionalEssence": 2162684861,
    "TowerMapBossAdditionalShrine": 3042527515,
    "TowerMapBossAdditionalSpirit": 775597083,
    "TowerMapBossAdditionalStrongbox": 3040603554,
    "TowerMapBossExperience": 3860150265,
    "TowerMapBossQuantity": 3119172063,
    "TowerMapBossRarity": 4255069232,
    "TowerMapBossWaystoneChance": 1457896329,
    "TowerMapDroppedMapsIncrease": 2777224821,
    "TowerMonsterEffectiveness": 2065500219,
    "TowerMonsterRarityIncrease": 4142653832,
    "TowerPackSizeIncrease": 2017682521,
    "TowerRareChestCount": 231864447,
    "TowerRarePackIncrease": 3793155082,
    "TowerRitualAdditionalReroll": 120737942,
    "TowerRitualChanceForNoCost": 937291386,
    "TowerRitualDeferCostIncrease": 1345835998,
    "TowerRitualDeferSpeed": 28208665,
    "TowerRitualMagicMonsters": 3979184174,
    "TowerRitualOmenChance": 4219853180,
    "TowerRitualRareMonsters": 1031644647,
    "TowerRitualRerollCostIncrease": 2282052746,
    "TowerRitualTributeIncrease": 159726667,
    "TowerStoneCircleChance": 267210597
}
market={r['id']:r['text'] for g in stats for r in g['entries']}
def root(s):return re.sub(r'\d+$','',s)
byraw={k:'explicit.stat_'+str(v) for k,v in tablet_ids.items()}
def families(slug):
    fam=collections.defaultdict(list)
    for r in pools[slug]['pools']['normal']:
        fam[r['families'][0]].append((r['mod_id'],byraw.get(root(r['mod_id']))))
    return fam


tablet,way='map.tablet','map.waystone'
cats={tablet:dict(name='碑牌',tw='碑牌',group='碑牌与地图',slugs=slugs[:8]),
      way:dict(name='地图',tw='地圖',group='碑牌与地图',slugs=slugs[8:])}
result=dict(cats=cats,bases={},unique=[],mods=[],pools={slug:[] for slug in slugs},tablets={},nameAliases={})
trades={r['type'] for g in items if g['id']=='map' for r in g['entries'] if 'name' not in r}
named={(r['name'],r['type']) for g in items if g['id']=='map' for r in g['entries'] if 'name' in r}
def labels(v):
    return [v[lang] for lang in ('en','zh-CN','zh-TW')]
names={v['en']['label']:[x['label'] for x in labels(v)[1:]] for k,v in gameitems.items() if k.startswith('Metadata/Items/') and v['en']['label'] in trades}
def store(m):
    result['mods'].append(m)
    return len(result['mods'])-1
def scalar(n):
    return int(n) if int(n)==n else n
def mod(src,side,family,ids,strings,rolls,neg=None,**kwargs):
    en,cn,tw=strings
    assert all(i in market or i.startswith('map_') for i in ids),ids
    assert cn and tw and not re.search(r'[<>[\]{}]',cn+tw),strings
    return dict(src=src,side=side,group=family,ids=ids,neg=neg or [False]*len(ids),en=en,cn=cn,tw=tw,
                tiers=[rolls] if any(rolls) else [],atlas=True,**kwargs)
def exact(kind,en):
    matches=set(idx[kind,norm(en)])
    if len(matches)==1:return matches.pop()
def bind(en,kind):
    identifier=exact(kind,en)
    if identifier:return identifier,False
    revised=en.replace('less ','more ').replace('reduced ','increased ')
    identifier=exact(kind,revised)
    if identifier:return identifier,True
    if kind=='desecrated':
        # Same raw stat as the tablet's -50% chance of no rewards, here -100%.
        special={'Area contains # additional Incubator Queens':1827854662,
          'Natural Rare Monsters in Area have # extra Abyssal Modifiers':1168851547,
          'Abyss Pits in Area always have Rewards':4256531808,
          'Monsters inflict # Grasping Vines on Hit':1751584857}
    else:
        special={'Breach Hives in Map have # additional waves of Hiveborn Monsters':2734787892,
          'Unstable Breaches in Map take # additional seconds to collapse after timer is filled':4104094246,
          'Unstable Breaches in Map spawn # additional Rare Monsters when Stabilised':3762913035,
          'Map Bosses have # additional Modifiers':1458461453}
    if en in special:return kind+'.stat_'+str(special[en]),False
    raise ValueError((kind,en))
def parse_group(trio):
    rows=[template(s) for s in trio]
    assert rows[0][1]==rows[1][1]==rows[2][1],rows
    return [row[0].strip('[] ') for row in rows],[[scalar(x) for x in r] for r in rows[0][1]]
def aligned(slug,cat):
    for tri in zip(*(mods(l,slug)[cat] for l in langs),strict=True):
        family=tri[0]['ModFamilyList'][0]
        assert all(t['ModFamilyList']==tri[0]['ModFamilyList'] and t['ModGenerationTypeID']==tri[0]['ModGenerationTypeID'] for t in tri)
        side={'1':'前缀','2':'后缀'}[tri[0]['ModGenerationTypeID']]
        yield family,side,[t['str'] for t in tri]
def fixed(strings,rolls,identifier):
    if rolls and '#' not in market[identifier] and rolls[0][0]==rolls[0][1]:
        return [s.replace('#',str(rolls[0][0])) for s in strings],[]
    return strings,rolls
def uses(n):
    return store(mod('固有','次数','',['pseudo.pseudo_number_of_uses_remaining'],
           ['# uses remaining (Tablets)','剩余使用次数 #','剩餘使用次數 #'],[[1,n]],alias='剩余次数 满次 剩餘次數 滿次'))
regular_uses=uses(10)
def catalog(slug,i):
    result['pools'][slug].append(i)
seen={}
def merge(slug,m):
    # A single condition stays selected across tiers. Only its roll changes.
    key=(m['src'],m['side'],m['group'],tuple(m['ids']))
    if key not in seen:
        seen[key]=store(m)
    i=seen[key]
    ref=result['mods'][i]
    assert ref['en']==m['en'] and ref['neg']==m['neg'],(ref,m)
    assert ref.get('info')==m.get('info'),m
    if slug.startswith('Waystones_') and m['tiers']:
        ref.setdefault('rolls',{})[slug]=[x.copy() for x in m['tiers'][0]]
        for a,b in zip(ref['tiers'][0],m['tiers'][0]):
            if a and b:a[:]=[min(a[0],b[0]),max(a[1],b[1])]
    catalog(slug,i)
def tablet_stat(fam,family,en):
    choices=fam[family]
    if len(choices)>1:
        choices=[(k,v) for k,v in choices if ('Chance' in k)==('chance' in en)]
    assert len(choices)==1 and choices[0][1],(family,choices,en)
    id=choices[0][1]
    return id,('reduced' in en and 'increased' in market[id]) or ('slower' in en and 'faster' in market[id])
implicit=[2369421690,2219129443,3879011313,1714888636,4041853756,3376302538,3166002380,3035440454]
intl_labels=[{s['id']:s['text'].replace('\n',' ') for g in js(db/f'trade2_meta/{l}_stats.json')['result'] for s in g['entries']} for l in ['cn','tw']]
for j,slug in enumerate(slugs[:8]):
    base=slug.replace('_',' ')
    ic='implicit.stat_'+str(implicit[j])
    strings=[market[ic].replace('\n',' ')]+[d.get(ic) for d in intl_labels]
    if not all(strings) or any('#' not in v for v in strings):
        strings=[strings[0],'为地图增加'+names[base][0].removesuffix('石板')+'，剩余 # 次','地圖加入'+names[base][1].removesuffix('碑牌')+'，剩餘 # 次']
    imp=store(mod('固有','其他','',[ic],strings,[[1,10]]))
    result['bases'][base]=[*names[base],slug,tablet,[imp]]
    result['nameAliases'][base]=names[base][0].replace('石板','碑牌')+' '+['深渊','裂痕','谵妄 迷雾','探险 远征','辐照','督军 总督 首领 boss','祭祀','神庙'][j]
    result['nameAliases'][base]+=' '+['深渊','裂痕','谵妄','探险','辐照','总督','祭祀','神庙'][j]+'碑牌'
    fam=families(slug)
    catalog(slug,regular_uses)
    for family,side,tri in aligned(slug,'normal'):
        strings,rolls=parse_group(tri)
        identifier,flip=tablet_stat(fam,family,strings[0])
        strings,rolls=fixed(strings,rolls,identifier)
        merge(slug,mod('基础',side,family,[identifier],strings,rolls,[flip]))
    groups=[unique(l,slug) for l in langs]
    for titles in zip(*groups,strict=True):
        name=titles[0]
        assert (name,base) in named,(name,base)
        result['unique'].append([*titles,base,tablet,*names[base]])
        parts=[groups[j][t] for j,t in enumerate(titles)]
        n=int(template(parts[0][0][1])[1][0][0])
        assert n in (1,3,5)
        pool=result['tablets'][name]=[uses(n)]
        for trio in zip(*parts,strict=True):
            kind=trio[0][0]
            if kind!='explicitMod':continue
            strings,rolls=parse_group([t for _,t in trio])
            identifier,flip=bind(strings[0],'explicit')
            strings,rolls=fixed(strings,rolls,identifier)
            if name=='Mastered Domain':
                for k,v in gamemods.items():
                    if k.startswith('Mod/UniqueBiomeTablet'):
                        lab=labels(v['mod']['lines'][0])
                        pool.append(store(mod('暗金','地形','',[exact('explicit',lab[0])],lab,[],cap=1)))
                continue
            if identifier=='explicit.stat_1769611692':
                # Both locales must have the same numeric direction when switching.
                strings[2]='地圖中的譫妄迷霧會減少#%玩家的譫妄程度'
            pool.append(store(mod('暗金','专属','',[identifier],strings,rolls,[flip])))

for tier in range(1,17):
    name='Waystone (Tier '+str(tier)+')'
    slug=slugs[8+(tier-1)//5]
    result['bases'][name]=[*[s.replace('（ ','（') for s in names[name]],slug,way,[]]
    result['nameAliases'][name]=f'T{tier} 地图 地圖 {tier}阶 {tier}階'
fields=[
 ('tier','Waystone Tier','引路石阶级','換界石階級','等级 層級 T'),
 ('packsize','Waystone Packsize','怪物群规模 %','怪物群大小 %','群落规模 怪群 怪物数量'),
 ('magic_monsters','Monster Effectiveness','怪物效能 %','怪物效用 %','效力'),
 ('iir','Waystone IIR','物品稀有度 %','物品稀有度 %','打宝 打寶 稀有率'),
 ('rare_monsters','Monster Rarity','怪物稀有度 %','怪物稀有度 %','稀有怪'),
 ('revives','Waystone Revives','复活次数','復活次數','复活 重生'),
 ('bonus','Waystone Drop Chance','引路石掉落几率 %','換界石掉落機率 %','掉落率 地图掉率 地圖掉落')]
for key,en,cn,tw,alias in fields:
    field='map_'+key
    i=store(mod('地图属性','其他','',[field],[en,cn,tw],[],field=field,alias=alias))
    for slug in slugs[8:]:catalog(slug,i)
bonuses=['more Pack size','more Waystones','more Rarity of Items','more Magic and Rare Monsters','more Effectiveness','more chance of Monster Modifiers']
for slug in slugs[8:]:
    for cat,src,kind in [('normal','基础','explicit'),('desecrated','渎灵','desecrated')]:
        for family,side,tri in aligned(slug,cat):
            ids,flips,rows,ranges,extra=[],[],[],[],[]
            for parts in zip(*(splitmods(s) for s in tri),strict=True):
                if family=='MapUberModMarkedForDeath':
                    if ids:break
                    parts=tri
                strings,rolls=parse_group(parts)
                if any(key in strings[0] for key in bonuses):
                    extra.append([text(p) for p in parts])
                    continue
                identifier,flip=bind(strings[0],kind)
                strings,rolls=fixed(strings,rolls,identifier)
                assert len(rolls)<=1,(strings,rolls)
                ids.append(identifier)
                flips.append(flip)
                rows.append(strings)
                ranges.append(rolls[0] if rolls else [])
            strings=[' / '.join(s) for s in zip(*rows)]
            info=[' · '.join(s) for s in zip(*extra)]
            merge(slug,mod(src,side,family,ids,strings,ranges,flips,info=info))
# Trade lists the instilled map modifiers as enchantments. Only expose searchable IDs.
for code,number in [(10,1715784068),(1,3873704640),(2,2017682521),(3,2306002879),
                    (4,3793155082),(6,3138466258),(7,3836551197),(8,3732878551),(9,3371085671)]:
    identifier='enchant.stat_'+str(number)
    if code==3:
        strings=[market[identifier],'该区域内物品稀有度提高 #%','增加#%區域中物品稀有度']
        lo=8
    else:
        line=gamemods['Mod/InstilledMapDelirium'+str(code)]['mod']['lines'][-1]
        strings=labels(line)
        lo=line['min']
    i=store(mod('灌注','其他','',[identifier],strings,[[7,150] if code==10 else [lo,lo*3]],alias='灌注 谵妄 譫妄 亢奋 油'))
    for slug in slugs[8:]:catalog(slug,i)
assert len(result['bases'])==24 and len(result['tablets'])==11
for slug,keys in result['pools'].items():
    print(slug,collections.Counter(result['mods'][i]['src'] for i in keys))
    assert len(set(keys))==len(keys)
for m in result['mods']:
    assert len(m['ids'])==len(m['neg']) and all(len(v)==len(m['ids']) for v in m['tiers'])
    assert m['cn'].count('#')==m['tw'].count('#'),m
path=Path('Edge扩展/atlas.js')
path.write_text('globalThis.PoeQuickAtlas='+json.dumps(result,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8',newline='\n')
print('Generated',len(result['mods']),'options')
