// Runs before the trade site replaces its ?q= address with a short result URL.
// A fragment travels only to the browser. Consume it immediately, before page scripts run.
(() => {
  'use strict';
  const prefix='#poe2-quickpick-v1=';
  const key='POE2TradeQuickPick.result.v1';
  const initial=new URL(location.href);
  const route=()=>location.pathname+location.search;
  const query=initial.searchParams.get('q');
  const isResult=initial.pathname.startsWith('/trade2/search/poe2/');
  let incoming=null;
  if(isResult && initial.hash.startsWith(prefix)){
    const fragment=initial.hash.slice(prefix.length);
    try {history.replaceState(history.state,'',route());} catch {}
    if(query && fragment.length<=262144) {
      try {incoming=JSON.parse(decodeURIComponent(fragment));} catch {}
    }
  }

  function pack(s,tab){
    return [s.cat,s.base,s.rarity,s.unique,s.price,s.currency,s.count,tab,
      s.selected.map(a=>[a.i,a.t,a.values])];
  }
  function link(s,tab){
    const {url}=globalThis.PoeQuickEngine.build(s);
    return url+prefix+encodeURIComponent(JSON.stringify(pack(s,tab)));
  }
  const number=v=>v===''||((typeof v==='number'||typeof v==='string')&&Number.isFinite(+v));
  function unpack(raw,league,expected,sources){
    const E=globalThis.PoeQuickEngine,{d}=E;
    if(!Array.isArray(raw)||!league||!expected)return null;
    const [cat,base,rarity,unique,price,currency,count,tab,entries]=raw;
    if(typeof cat!=='string'||!Object.hasOwn(d.cats,cat)||typeof base!=='string'||
       (base&&d.bases[base]?.[3]!==cat)||!['rare','magic','unique','any'].includes(rarity)||
       !Number.isInteger(unique)||(unique!==-1&&(rarity!=='unique'||d.unique[unique]?.[4]!==cat))||
       (rarity==='unique'&&base)||!number(price)||!['divine','exalted','chaos'].includes(currency)||
       !Number.isInteger(count)||!sources.includes(tab)||!Array.isArray(entries))return null;
    const state={...E.init(league,cat),base,rarity,unique,price,currency,count};
    const allowed=new Set(E.available(state));
    if(entries.length>allowed.size)return null;
    for(const entry of entries){
      if(!Array.isArray(entry))return null;
      const [i,t,values]=entry;
      if(!allowed.delete(i)||!Number.isInteger(t)||t< -1||t>=d.mods[i].tiers.length||
         !Array.isArray(values)||values.length!==d.mods[i].ids.length||
         !values.every(v=>Array.isArray(v)&&v.length===2&&v.every(number)))return null;
      if(t>=0&&JSON.stringify(E.tier(i,t,state).values)!==JSON.stringify(values))return null;
      state.selected.push({i,t,values});
    }
    // A stale catalog or a changed URL must never silently select a different stat.
    if(JSON.stringify(E.build(state).body)!==expected)return null;
    return {state,tab};
  }
  function remember(state,tab){
    try {
      const E=globalThis.PoeQuickEngine;
      if(!isResult||E.league(location.pathname)!==state.league)return;
      const expected=JSON.stringify(E.build(state).body);
      sessionStorage.setItem(key,JSON.stringify({route:route(),expected,raw:pack(state,tab)}));
    } catch {} // Private browsing or an incomplete edit should not block the search.
  }
  function restore(sources){
    if(!isResult)return null;
    try {
      const league=globalThis.PoeQuickEngine.league(initial.pathname);
      if(incoming){
        const result=unpack(incoming,league,query,sources);
        incoming=null;
        if(result)remember(result.state,result.tab);
        return result;
      }
      const saved=JSON.parse(sessionStorage.getItem(key)||'null');
      if(saved?.route===initial.pathname+initial.search)return unpack(saved.raw,league,saved.expected,sources);
    } catch {}
    return null;
  }
  globalThis.PoeQuickMemory={link,restore,remember};
})();
