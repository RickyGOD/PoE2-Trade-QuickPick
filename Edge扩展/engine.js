(() => {
  'use strict';
  const d = globalThis.PoeQuickData;
  const atlas=globalThis.PoeQuickAtlas;
  const offset=d.mods.length;
  const absolute=list=>list.map(i=>i+offset);
  Object.assign(d.cats,atlas.cats);
  Object.assign(d.nameAliases,atlas.nameAliases);
  d.mods.push(...atlas.mods);
  d.unique.push(...atlas.unique);
  for(const [base,[cn,tw,slug,cat,list]] of Object.entries(atlas.bases))d.bases[base]=[cn,tw,slug,cat,absolute(list)];
  for(const [slug,list] of Object.entries(atlas.pools))d.pools[slug]=absolute(list);
  const tablets=new Map(Object.entries(atlas.tablets).map(([name,list])=>[name,absolute(list)]));
  const bases = Object.entries(d.bases);
  const favoriteKey=i=>{
    const m=d.mods[i];
    return [m.src,m.side,...m.ids].join('|');
  };
  const aliases = [
    [/暴击率|暴击几率|暴擊率|暴擊機率/g,' 暴击 暴率 暴击几率 暴擊'],
    [/暴击伤害/g,' 暴伤 爆伤 暴擊傷害 暴傷'], [/移动速度/g,' 移速 跑速 移動速度'],
    [/攻击速度/g,' 攻速 攻擊速度'], [/投射物技能/g,' 投射物等级 投射物等級 投射物技能等級'],
    [/物理伤害/g,' 物伤 物理傷害'], [/生命/g,' 血量 生命上限'], [/能量护盾/g,' ES 能盾 能量護盾'],
    [/附加.*物理/g,' 物理点伤 物点 物理點傷'], [/附加.*冰霜/g,' 冰点 冰伤 冰冷 冰點'],
    [/附加.*火焰/g,' 火点 火伤 火點'], [/附加.*闪电/g,' 电点 电伤 電點 閃電'],
    [/抗性/g,' 抗'], [/火焰抗性/g,' 火抗'], [/冰霜抗性/g,' 冰抗 冰冷抗性'],
    [/闪电抗性/g,' 电抗 電抗'], [/混沌抗性/g,' 混抗'], [/稀有度/g,' 打宝 打寶'],
    [/投射物/g,' 投射 投掷物'], [/魔力/g,' 蓝量'], [/技能等级/g,' 技能等級 技能加成']
  ];
  const normalize = text => String(text || '').normalize('NFKC').toLowerCase().replace(/[\s#%+()'·、.]/g,'');
  const match = (s,q) => q.trim().split(/\s+/).every(part => normalize(s).includes(normalize(part)));
  const terms = d.mods.map(m => [m.cn,m.tw,m.alias,m.en,...aliases.filter(([r]) => m.cn.search(r)>=0).map(a=>a[1])].join(' '));
  function league(path) {
    const m = path.match(/^\/trade2\/(?:search|exchange)\/poe2\/([^/?#]+)/);
    try { return m ? decodeURIComponent(m[1]) : ''; } catch { return ''; }
  }
  function init(leagueName, cat='weapon.bow') {
    return { league:leagueName,cat,base:'',rarity:'rare',unique:-1,selected:[],price:'',currency:'divine',count:0 };
  }
  function slugs(s) {
    return s.base ? [d.bases[s.base][2]] : d.cats[s.cat].slugs;
  }
  function jewel(s) {
    const u=d.unique[s.unique];
    return s.rarity==='unique' && s.cat==='jewel' && u?.[4]===s.cat ? u : null;
  }
  function detail(s) {
    return jewel(s)||(s.rarity==='unique'&&s.cat==='map.tablet'&&d.unique[s.unique]?.[4]===s.cat?d.unique[s.unique]:null);
  }
  const isAtlas=s=>Object.hasOwn(atlas.cats,s.cat);
  function available(s) {
    if(s.rarity==='unique'){
      const u=detail(s);
      if(u&&s.cat==='map.tablet')return tablets.get(u[0])||[];
      return u ? d.jewels[u[0]+'|'+u[3]]||[] : [];
    }
    const keys = new Set(slugs(s).flatMap(slug=>d.pools[slug]));
    for (const [base,b] of bases) if (b[3]===s.cat && (!s.base || base===s.base)) {
      for (const id of b[4]) keys.add(id);
    }
    return [...keys].filter(i=>!s.base||d.mods[i].field!=='map_tier');
  }
  function boundsFor(i,t,s) {
    const m=d.mods[i];
    if(t===0&&s?.base&&m.rolls)return m.rolls[d.bases[s.base][2]]||m.tiers[0];
    return m.tiers[t];
  }
  function tier(i,t=-1,s) {
    const m=d.mods[i], range=boundsFor(i,t,s);
    return {i, t:range?t:-1, values:m.ids.map((_,k)=>[range?.[k]?.[0]??'',''])};
  }
  function tierName(i,t,s) {
    const m=d.mods[i], bounds=boundsFor(i,t,s);
    if (!bounds) return '不限';
    const label=bounds.map(r=>r.length===0?'有此项':r[0]===r[1]?r[0]:r.join('–')).join(' / ');
    return (m.src==='基础'&&!m.atlas?'T'+(t+1)+' · ':'')+label;
  }
  function issue(s) {
    if (!s.league || !s.league.trim()) return '请先选择当前赛季。';
    if (!d.cats[s.cat] || (s.base && d.bases[s.base]?.[3]!==s.cat)) return '请重新选择装备基底。';
    if (s.rarity==='unique' && s.unique>=0 && d.unique[s.unique]?.[4]!==s.cat) return '请重新选择暗金。';
    if (s.price!=='' && (!Number.isFinite(+s.price)|| +s.price<=0)) return '最高价格要大于 0。';
    const set=new Set(available(s)), mods=s.selected.map(a=>d.mods[a.i]).filter(m=>!m.field);
    if (s.selected.some(a=>!set.has(a.i))) return '有词条不适用于当前装备，请重新选择。';
    if (s.count && (!Number.isInteger(s.count)||s.count<1||s.count>mods.length)) return '请调整满足数量。';
    if (s.count && mods.some(m=>m.ids.length>1)) return '复合词条有两项数值，请切回「全部满足」或移除复合词条。';
    if (s.count && new Set(mods.map(m=>m.ids[0])).size!==mods.length) return '同一个市集属性不能重复计数。';
    if(s.count && mods.some(m=>m.either) && s.count!==1)
      return '同名技能对应多个市集选项，请改用全部满足或至少一条。';
    if(detail(s)){
      let feasible=0;
      for (const group of new Set(mods.map(m=>m.side))) {
        const lines=mods.filter(m=>m.side===group);
        feasible+=Math.min(lines.length,lines[0].cap||Infinity);
      }
      if(detail(s)[0]==='Against the Darkness')feasible=Math.min(feasible,2);
      if((s.count||mods.length)>feasible)return '这些词条无法同时出现，请减少条件或调低满足数量。';
    }
    if (!s.count) {
      const regular=mods.filter(m=>m.src==='基础');
      const cap=s.rarity==='magic'?1:(s.cat==='jewel'||s.cat==='map.tablet')?2:3;
      for (const side of ['前缀','后缀']) if(regular.filter(m=>m.side===side).length>cap)
        return '常规'+side+'最多 '+cap+' 条，试试「至少满足」或取消一条。';
      const grouped=mods.filter(m=>m.src==='基础'||(m.atlas&&m.src==='渎灵'));
      if (grouped.length!==new Set(grouped.map(m=>m.group)).size)
        return '选中了互斥的基础词条，请去掉一条或改用「至少满足」。';
      const reg=s.selected.filter(a=>d.mods[a.i].src==='基础');
      if (reg.length && !slugs(s).some(slug=>reg.every(a=>d.pools[slug].includes(a.i))))
        return '这些词条对应不同的基底，请调整组合或选定基底。';
    }
    for(const a of s.selected) for(const [min,max] of a.values) {
      const m=d.mods[a.i];
      if(m.field){
        if(min===''&&max==='')return '请填写地图属性的最小值或最大值。';
        if(m.field==='map_tier'&&[min,max].some(v=>v!==''&&(!Number.isInteger(+v)||+v<1||+v>16)))return '地图阶级为 1 到 16。';
      }
      const signed=(boundsFor(a.i,0,s)?.[0]?.[0]??0)<0;
      if ([min,max].some(n=>n!==''&&(!Number.isFinite(+n)||(!signed&&+n<0)))) return '请检查输入的数值。';
      if(min!=='' && max!=='' && +min>+max) return '最小值不能超过最大值。';
    }
    return '';
  }
  function build(s) {
    const error=issue(s);
    if (error) throw new Error(error);
    const type={category:{option:s.cat}};
    if(s.rarity!=='any') type.rarity={option:s.rarity};
    const query={status:{option:'securable'},stats:[],filters:{type_filters:{filters:type}}};
    if (s.rarity==='unique' && s.unique>=0) {
      const [name,,,base]=d.unique[s.unique];
      query.name=name;
      query.type=base;
    } else if(s.base) query.type=s.base;
    if(s.price!=='') query.filters.trade_filters={filters:{price:{option:s.currency,max:+s.price}}};
    const byId=new Map();
    // Trade merges lines from two base affixes (e.g. prefix + suffix rarity).
    // Sum their tier floors, but keep hand-entered limits on the final displayed stat.
    const floors=new Map();
    for (const a of s.selected) {
      const m=d.mods[a.i];
      // Numeric endgame filters apply to the entire query, outside stat count groups.
      if(m.field){
        const [lo,hi]=a.values[0],value={};
        if(lo!=='')value.min=+lo;
        if(hi!=='')value.max=+hi;
        (query.filters.map_filters??={filters:{}}).filters[m.field]=value;
        continue;
      }
      m.ids.forEach((id,j)=>{
        const [lo,hi]=a.values[j];
        const v=byId.get(id)||{};
        const min=m.neg[j]?(hi===''?'':-hi):lo, max=m.neg[j]?(lo===''?'':-lo):hi;
        if(min!=='' && a.t>=0 && !m.neg[j] && m.src==='基础') {
          const total=Math.round(((floors.get(id)||0)+Number(min))*10000)/10000;
          floors.set(id,total);
          v.min=Math.max(v.min??-Infinity,total);
        } else if(min!=='') v.min=Math.max(v.min??-Infinity,+min);
        if(max!=='') v.max=Math.min(v.max??Infinity,+max);
        if(v.max<v.min) throw new Error('两条条件限制了同一属性，数值范围有冲突。');
        byId.set(id,v);
      });
    }
    // Identical display names can point to multiple international trade IDs.
    // Require any of those IDs, without changing the other conditions.
    for(const a of s.selected){
      const m=d.mods[a.i];
      if(!m.either)continue;
      const value=byId.get(m.ids[0]);
      if(s.count===1) { for(const id of m.either)byId.set(id,value);continue; }
      byId.delete(m.ids[0]);
      query.stats.push({type:'count',value:{min:1},filters:[...m.ids,...m.either].map(id=>Object.keys(value).length?{id,value}:{id})});
    }
    if(byId.size) {
      const filters=[...byId].map(([id,value])=>Object.keys(value).length?{id,value}:{id});
      query.stats.push(s.count?{type:'count',value:{min:s.count},filters}:{type:'and',filters});
    }
    const body={query,sort:{price:'asc'}};
    const url='https://www.pathofexile.com/trade2/search/poe2/'+encodeURIComponent(s.league)+'?q='+encodeURIComponent(JSON.stringify(body));
    return {body,url};
  }
  globalThis.PoeQuickEngine = {d,bases,init,league,slugs,jewel,detail,isAtlas,boundsFor,favoriteKey,available,terms,match,tier,tierName,issue,build};
})();
