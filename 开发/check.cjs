'use strict';
const assert=require('node:assert/strict');
require('../Edge扩展/data.js');
require('../Edge扩展/atlas.js');
require('../Edge扩展/engine.js');
const E=globalThis.PoeQuickEngine,{d}=E,init=cat=>E.init(d.leagues[0],cat);
const decoded=s=>JSON.parse(new URL(E.build(s).url).searchParams.get('q')).query;
const basic=(s,re)=>E.available(s).filter(i=>d.mods[i].src==='基础'&&re.test(d.mods[i].cn));
assert(Object.values(d.cats).every(c=>c.name&&c.tw));
assert(Object.values(d.bases).every(b=>b[0]&&b[1]));
assert(d.unique.every(u=>u[1]&&u[2]&&u[5]&&u[6]));
assert(d.mods.every(m=>m.cn&&m.tw&&!/[\[\]{}<>]/.test(m.cn+m.tw)));
const s=init('weapon.bow');
s.base='Obliterator Bow';
s.selected=[/^附加.*物理/,/^附加.*火焰/,/^附加.*冰霜/,/^暴击率提高/,/^\+#% 暴击伤害加成/,/^所有投射物技能/].map(r=>E.tier(basic(s,r)[0],0));
assert.deepEqual(decoded(s).stats[0].filters.map(x=>[x.id,x.value.min]),[
 ['explicit.stat_1940865751',35],['explicit.stat_709508406',110.5],['explicit.stat_1037193709',91],
 ['explicit.stat_2375316951',57],['explicit.stat_2694482655',23],['explicit.stat_1202301673',4]]);
s.count=5;
assert.equal(decoded(s).stats[0].value.min,5);
assert.equal(decoded(s).stats[0].type,'count');
s.count=0;
s.selected.push(E.tier(basic(s,/攻击速度提高/)[0],0));
assert.throws(()=>E.build(s),/后缀/);
const r=init('accessory.ring');
r.selected=basic(r,/物品稀有度/).map(i=>E.tier(i,0));
assert.equal(decoded(r).stats[0].filters[0].value.min,31);
r.selected=[E.tier(basic(r,/攻击附加.*物理/)[0],0)];
assert.equal(decoded(r).stats[0].filters[0].id,'explicit.stat_3032590688');
const b=init('armour.boots');
b.selected=[E.tier(basic(b,/属性需求降低/)[0],0)];
assert.equal(decoded(b).stats[0].filters[0].value.max,-35);
assert.equal(E.league('/trade2/search/poe2/HC%20Conquerors%20of%20Wraeclast/xyz'),'HC Conquerors of Wraeclast');
assert.equal(E.league('/trade2/search/poe2/%ZZ'), '');
for(const [i,u] of d.unique.entries()) {
  const z=init(u[4]);z.rarity='unique';z.unique=i;
  const q=decoded(z);assert.equal(q.name,u[0]);assert.equal(q.type,u[3]);
}
let n=0;
for(const [k,c] of Object.entries(d.cats)){
 const z=init(k);
 for(const i of E.available(z)){
   const m=d.mods[i];
   if(m.field){
     z.selected=[E.tier(i)];z.selected[0].values[0]=['1','10'];
     const q=decoded(z);assert.deepEqual(q.filters.map_filters.filters[m.field],{min:1,max:10});
     assert.deepEqual(q.stats,[]);n++;continue;
   }
   if(m.side==='次数')assert.deepEqual(m.ids,['pseudo.pseudo_number_of_uses_remaining']);
   else assert(m.ids.every(v=>/^(?:explicit|implicit|rune|desecrated|enchant)\.stat_\d+$/.test(v)));
   z.selected=[E.tier(i,0)];
   const q=decoded(z);assert.equal(q.status.option,'securable');
   assert.equal(q.filters.type_filters.filters.category.option,k);
   assert.ok(q.stats[0].filters.length>0);n++;
 }
}
for(const [base,b] of E.bases){
 const z=init(b[3]);z.base=base;
 assert.equal(decoded(z).type,base);
 assert(d.pools[b[2]].length>0);
}
console.log('PASS',Object.keys(d.cats).length,'categories',n,'mod combinations',d.unique.length,'unique variants',E.bases.length,'bases');

function jewel(n,base){
  const z=init('jewel');
  z.rarity='unique';z.unique=d.unique.findIndex(u=>u[0]===n&&(!base||u[3]===base));
  assert(E.jewel(z));return z;
}
let variants=0,lines=0;
for(const u of d.unique.filter(u=>u[4]==='jewel')){
  const z=jewel(u[0],u[3]),keys=E.available(z);
  assert(keys.length>0);
  assert.deepEqual(decoded(z).stats,[]);
  variants++;
  for(const i of keys){
    const m=d.mods[i];
    assert.equal(m.src,'暗金');
    assert(m.cn&&m.tw&&m.en);
    assert.equal(m.cn.split('#').length,m.tw.split('#').length);
    assert.equal(m.cn.includes('#'),!!m.tiers.length);
    z.selected=[E.tier(i,0)];
    const q=decoded(z);
    assert.equal(q.name,u[0]);assert.equal(q.type,u[3]);
    assert.equal(q.filters.type_filters.filters.rarity.option,'unique');
    const group=q.stats[0];
    assert.deepEqual(group.filters.map(f=>f.id),[...m.ids,...m.either||[]]);
    if(m.either)assert.deepEqual([group.type,group.value.min],['count',1]);
    for(const f of group.filters){
      assert(/^(?:explicit|desecrated)\.stat_\d+(?:\|\d+)?$/.test(f.id));
      const min=m.tiers[0]?.[0][0];
      assert.deepEqual(f.value,min===undefined?undefined:m.neg[0]?{max:-min}:{min});
    }
    lines++;
  }
}
assert.equal(variants,16);assert.equal(lines,1550);
const prism=jewel('Prism of Belief');
const by=(z,id)=>E.available(z).find(i=>d.mods[i].ids.includes(id));
const plasma=by(prism,'explicit.stat_448592698|25');
for(const word of ['電漿強擊矢','离子轰击','plasma blast'])assert(E.match(E.terms[plasma],word));
prism.selected=[E.tier(plasma)];prism.selected[0].values[0]=['3','3'];
assert.deepEqual(decoded(prism).stats[0].filters,[{id:'explicit.stat_448592698|25',value:{min:3,max:3}}]);
prism.selected.push(E.tier(by(prism,'explicit.stat_448592698|156')));
assert.throws(()=>decoded(prism),/无法同时/);
prism.count=1;
assert.equal(decoded(prism).stats[0].filters.length,2);
const atd=jewel('Against the Darkness');
atd.selected=E.available(atd).slice(0,3).map(i=>E.tier(i));
assert.throws(()=>decoded(atd),/无法同时/);
atd.count=2;assert.equal(decoded(atd).stats[0].value.min,2);
assert.throws(()=>decoded({...prism,unique:atd.unique}),/不适用/);
const mega=jewel('Megalomaniac');
mega.selected=[E.tier(by(mega,'explicit.stat_2954116742|50562'))];
assert.deepEqual(decoded(mega).stats[0].filters,[{id:'explicit.stat_2954116742|50562'}]);
const cm=jewel('Controlled Metamorphosis');
cm.selected=[E.tier(by(cm,'explicit.stat_2901986750'))];cm.selected[0].values[0]=[-12,-6];
assert.deepEqual(decoded(cm).stats[0].filters[0].value,{min:-12,max:-6});
const heart=jewel('Heart of the Well');
assert.equal(E.available(heart).filter(i=>d.mods[i].side==='前缀').length,35);
assert.equal(E.available(heart).filter(i=>d.mods[i].side==='后缀').length,38);
for(const z of [jewel('Heroic Tragedy'),jewel('Undying Hate')]){
  z.selected=[E.tier(E.available(z)[0])];z.selected[0].values[0]=['777','777'];
  assert.deepEqual(decoded(z).stats[0].filters[0].value,{min:777,max:777});
}
assert.equal(new Set(['Emerald','Ruby','Sapphire'].map(base=>d.mods[E.available(jewel('Grand Spectrum',base))[0]].ids[0])).size,3);
console.log('PASS',variants,'unique jewel variants',lines,'bilingual choices, names, negative rolls, seeds, limits and trade IDs');

const state=(cat,base='')=>({...init('map.'+cat),base});
const lookup=(z,id)=>{const i=by(z,id);assert(Number.isInteger(i),id);return i;};
const tablet=state('tablet','Abyss Tablet'),waystone=state('waystone','Waystone (Tier 15)');
const uses='pseudo.pseudo_number_of_uses_remaining';
for(const [base,b] of E.bases.filter(([,b])=>b[3]==='map.tablet')){
  const z=state('tablet',base);
  const v=E.available(z);
  assert(v.includes(lookup(z,uses)));
  assert(v.some(i=>d.mods[i].ids[0].startsWith('implicit.')));
  assert.equal(v.filter(i=>d.mods[i].src==='基础').length,{'Abyss Tablet':33,'Breach Tablet':31,'Delirium Tablet':33,'Expedition Tablet':37,'Irradiated Tablet':24,'Overseer Tablet':32,'Ritual Tablet':33,'Temple Tablet':31}[base]);
  for(const i of v){
    z.selected=[E.tier(i,0,z)];assert.equal(decoded(z).stats[0].filters[0].id,d.mods[i].ids[0]);
  }
}
for(const [k,u] of d.unique.entries()){
  if(u[4]!=='map.tablet')continue;
  const z={...state('tablet'),rarity:'unique',unique:k};
  assert.equal(decoded(z).name,u[0]);
  assert(E.available(z).length>=2);
  const max=['The Grand Project','Mastered Domain','Unforeseen Consequences','Visions of Paradise'].includes(u[0])?1:u[0]==='Anoint in Blood'?3:5;
  assert.deepEqual(E.boundsFor(lookup(z,uses),0,z)[0],[1,max]);
  for(const i of E.available(z)){
    z.selected=[E.tier(i,0,z)];assert.equal(decoded(z).stats[0].filters[0].id,d.mods[i].ids[0]);
  }
}
tablet.selected=[E.tier(lookup(tablet,uses)),E.tier(lookup(tablet,'explicit.stat_2017682521'),0)];
tablet.selected[0].values[0]=['8','10'];
assert.deepEqual(decoded(tablet).stats[0].filters,[{id:uses,value:{min:8,max:10}},{id:'explicit.stat_2017682521',value:{min:5}}]);
tablet.selected=basic(tablet,/./).filter(i=>d.mods[i].side==='前缀').slice(0,3).map(i=>E.tier(i));
assert.throws(()=>decoded(tablet),/前缀最多 2/);
const fire='explicit.stat_92381065';
const ids=new Set();
for(let level=1;level<=16;level++){
  const z=state('waystone','Waystone (Tier '+level+')');
  const v=E.available(z);
  assert.equal(v.filter(i=>d.mods[i].src==='基础').length,level<=10?31:32);
  assert.equal(v.filter(i=>d.mods[i].src==='渎灵').length,17);
  assert.equal(v.filter(i=>d.mods[i].src==='灌注').length,9);
  assert(!v.some(i=>d.mods[i].field==='map_tier'));
  const i=lookup(z,fire);ids.add(E.favoriteKey(i));
  z.selected=[E.tier(i,0,z)];
  assert.equal(decoded(z).stats[0].filters[0].value.min,5*Math.ceil(level/5));
  z.selected=[E.tier(lookup(z,'explicit.stat_941368244'),0,z)];
  assert(decoded(z).stats[0].filters[0].value.max<0);
  for(const idx of v.filter(i=>!d.mods[i].field)){
    z.selected=[E.tier(idx,0,z)];assert.equal(decoded(z).stats[0].filters[0].id,d.mods[idx].ids[0]);
  }
}
assert.equal(ids.size,1);
waystone.selected=[E.tier(lookup(waystone,'map_packsize'))];
assert.throws(()=>decoded(waystone),/填写地图属性/);
waystone.selected[0].values[0]=['5',''];
waystone.selected.push(E.tier(lookup(waystone,fire),0,waystone));
assert.deepEqual(decoded(waystone).filters.map_filters.filters,{map_packsize:{min:5}});
assert.deepEqual(decoded(waystone).stats[0].filters,[{id:fire,value:{min:15}}]);
const all=state('waystone');all.selected=[E.tier(lookup(all,'map_tier'))];
all.selected[0].values[0]=['12','17'];assert.throws(()=>decoded(all),/1 到 16/);
all.selected[0].values[0]=['12','15'];assert.deepEqual(decoded(all).filters.map_filters.filters,{map_tier:{min:12,max:15}});
console.log('PASS 8 tablet bases, 11 unique tablets, 16 waystone tiers, map filters, prefixes and suffixes, enchantments and signs');

// Simulate a fresh content-script context for each navigation.
{
  const vm=require('node:vm');
  const script=new vm.Script(require('node:fs').readFileSync(require.resolve('../Edge扩展/memory.js'),'utf8'));
  const storage=new Map();
  function load(href,blocked=false){
    const location=new URL(href);
    const page={
      PoeQuickEngine:E,URL,location,
      history:{replaceState:(_,__,url)=>{location.href=new URL(url,location).href;}},
      get sessionStorage(){
        if(blocked)throw new Error('Storage disabled');
        return {getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
      }
    };
    script.runInNewContext(page);
    return page.PoeQuickMemory;
  }
  const url=E.build(waystone).url;
  const link=load(url).link(waystone,'地图属性');
  const restore=(address,blocked)=>load(address,blocked).restore(['地图属性']);
  assert.equal(link.split('#')[0],url);
  assert.equal(JSON.stringify(restore(link,true).state),JSON.stringify(waystone));
  assert.equal(storage.size,0);
  assert.equal(restore(link).tab,'地图属性');
  assert.equal(JSON.stringify(restore(url).state),JSON.stringify(waystone));
  const other=E.build({...waystone,price:'25'}).url;
  assert.equal(restore(other),null);
  assert.equal(restore(other+new URL(link).hash),null);
  const prefix=link.slice(0,link.indexOf('#')+'#poe2-quickpick-v1='.length);
  const raw=JSON.parse(decodeURIComponent(link.slice(prefix.length)));
  raw[8][0][0]=d.mods.length;
  assert.equal(restore(prefix+encodeURIComponent(JSON.stringify(raw))),null);
  assert.equal(restore(prefix+'%ZZ',true),null);
  console.log('PASS fresh result with storage disabled, invalid metadata and unrelated queries');
}
