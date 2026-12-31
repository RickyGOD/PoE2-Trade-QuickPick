'use strict';
const assert=require('node:assert/strict');
require('../Edge扩展/data.js');
require('../Edge扩展/engine.js');
const E=globalThis.PoeQuickEngine,{d}=E,init=cat=>E.init(d.leagues[0],cat);
const decoded=s=>JSON.parse(new URL(E.build(s).url).searchParams.get('q')).query;
const basic=(s,re)=>E.available(s).filter(i=>d.mods[i].src==='基础'&&re.test(d.mods[i].cn));
const s=init('weapon.bow');
s.base='Obliterator Bow';
s.selected=[/^附加.*物理/,/^附加.*火焰/,/^附加.*冰霜/,/^暴击率提高/,/^暴击伤害加成/,/^所有投射物技能/].map(r=>E.tier(basic(s,r)[0],0));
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
