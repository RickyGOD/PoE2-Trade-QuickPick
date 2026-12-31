'use strict';
const assert=require('node:assert/strict');
require('../Edge扩展/data.js');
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
   const m=d.mods[i];assert(m.ids.every(v=>/^(?:explicit|implicit|rune|desecrated)\.stat_\d+$/.test(v)));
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
