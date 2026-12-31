(() => {
  'use strict';
  const E=globalThis.PoeQuickEngine, {d}=E;
  const preview=location.protocol==='file:';
  if (document.getElementById('poe-quick-filter-edge')) return;
  const host=document.createElement('div');
  host.id='poe-quick-filter-edge';
  host.style.cssText='all:initial!important;display:block!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483646!important';
  const root=host.attachShadow({mode:'open'});
  const $=s=>root.querySelector(s);
  const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmtMod=v=>h(v).replace(/[+-]?#(?:%)?/g,m=>'<span class="ph">'+m+'</span>');
  const icons={
    mark:'<path d="M12 3 21 12 12 21 3 12z"/><path d="M12 7.5 16.5 12 12 16.5 7.5 12z"/>',
    find:'<circle cx="10.5" cy="10.5" r="6.2"/><path d="m15.3 15.3 4.7 4.7"/>',
    x:'<path d="m6.5 6.5 11 11M6.5 17.5 17.5 6.5"/>',
    down:'<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>',
    tick:'<path d="m5 12.5 4.5 4.5L19 7"/>',
    ext:'<path d="M14 5h5v5M19 5l-8.5 8.5M10 6H6a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-4"/>',
    reset:'<path d="M4 6v5h5M4.5 11a7.5 7.5 0 1 1 2.1 5.3"/>',
    help:'<circle cx="12" cy="12" r="8.5"/><path d="M9.5 9.3a2.5 2.5 0 0 1 4.8.8c0 1.6-2.3 2.1-2.3 3.7"/><circle cx="12" cy="16.8" r=".6" fill="currentColor" stroke="none"/>'
  };
  const ico=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">'+icons[k]+'</svg>';
  const option=(v,t,active)=>'<option value="'+h(v)+'"'+(active?' selected':'')+'>'+h(t)+'</option>';
  const css=document.createElement('link');
  css.rel='stylesheet';
  css.href=preview?'./Edge扩展/panel.css':chrome.runtime.getURL('panel.css');
  const sources=['基础','固有','精华','渎灵','符文','腐化','势力'];
  const rarities={rare:'稀有',magic:'魔法',unique:'暗金',any:'不限'};
  let pathLeague=E.league(location.pathname);
  let s=E.init(pathLeague||(preview?d.leagues[0]:''));
  let tab='基础', search='', finder='', picker=false, toastTimer;
  root.innerHTML=`
   <div id="dock" hidden><button id="launch" title="打开集市快选" data-do="open">${ico('mark')}<span>集市快选</span></button><span id="grip" title="上下拖动调整位置"></span></div>
   <dialog id="dialog" aria-labelledby="title" tabindex="-1">
    <div class="shell">
     <header>
      <div class="brand"><b id="title">集市快选</b><small>POE 2 · 国际服</small></div>
      <span class="hair"></span>
      <span class="instant" title="默认筛选即时直购商品">即时直购</span>
      <select id="league" aria-label="赛季"></select>
      <button class="square" data-do="help" aria-label="使用说明" title="使用说明">${ico('help')}</button>
      <button class="square" data-do="close" aria-label="关闭" title="关闭 (Esc)">${ico('x')}</button>
     </header>
     <div class="frame">
      <nav id="cats" aria-label="装备类型"></nav>
      <main>
       <div id="item"></div>
       <div class="workspace">
        <div id="tools">
         <label class="search">${ico('find')}<input id="term" type="search" autocomplete="off" placeholder="搜词条、缩写或英文，如 攻速 / 移速 / crit" aria-label="搜索词条"></label>
         <div id="tabs"></div>
        </div>
        <div id="pool"></div>
        <div id="picker" hidden>
         <div class="pickerhead"><label class="search">${ico('find')}<input type="search" id="findbase" aria-label="搜索基底" placeholder="输入简体、繁体或英文" autocomplete="off"></label>
          <button class="text" data-do="cancel">返回</button></div><div id="options"></div>
        </div>
       </div>
      </main>
      <aside>
       <div class="summary"><strong>已选条件 <em id="number"></em></strong><button data-do="top" id="top" class="text" title="把已选基础词条设为 T1">全设 T1</button>
       <button class="square" data-do="clear" aria-label="清空词条" title="清空词条">${ico('reset')}</button></div>
       <div id="logic"></div>
       <div id="chosen"></div>
       <footer>
        <div class="price"><label for="price">最高价</label><input type="number" id="price" min="0" step="any" placeholder="不限"><select id="currency" aria-label="选择通货"><option value="divine">神圣石</option><option value="exalted">崇高石</option><option value="chaos">混沌石</option></select></div>
        <p id="note" role="status"></p>
        <button class="go" data-do="go">${ico('find')}<span>在官网搜索</span></button>
       </footer>
      </aside>
     </div>
     <div id="toast" role="status" hidden></div>
     <div id="help" hidden><article>
      <button class="square" data-do="help" aria-label="收起说明">${ico('x')}</button>
      <h3>使用说明</h3>
      <p>先在左侧选装备类型，再在顶部选稀有度和基底，最后勾选词条。点词条右侧 T1 可直接加入并设为最高档；支持简体、繁体、英文及常见缩写搜索。</p>
      <p>选择 T2 等档位会填入该档下限，更高数值同样会被搜到。点伤按上下限平均值筛选；复合词条会拆为两条属性；精华等特殊来源按属性效果筛选，实际词缀以商品为准。</p>
      <p>默认勾选即时直购并按价格升序在新标签打开，仅带入本面板设置的条件，不影响原网页筛选。扩展不读取账号信息。</p>
      <p>数据版本 ${h(d.patch)} · 国际服快照 ${h(d.date)}。未核对的词条未列入。此工具与 Grinding Gear Games 无关联，未经其授权或背书。</p>
     </article></div>
    </div>
   </dialog>`;
  const dialog=$('dialog');
  const grip=$('#grip');
  grip.onpointerdown=e=>{grip.setPointerCapture(e.pointerId);e.preventDefault();};
  grip.onpointermove=e=>{
    if(grip.hasPointerCapture(e.pointerId)){
      const y=Math.min(innerHeight-42,Math.max(4,e.clientY-20));
      $('#dock').style.top=(y/innerHeight*100)+'%';
    }
  };
  css.onload=()=>{ $('#dock').hidden=false; if(preview) open(); };
  css.onerror=()=>{ $('#dock').hidden=false; $('#launch').textContent='快选样式加载失败，请刷新'; };
  root.append(css);
  document.documentElement.append(host);
  function notify(text) {
    const el=$('#toast');el.textContent=text;el.hidden=false;
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.hidden=true},2900);
  }
  function open() {
    const page=E.league(location.pathname);
    if(page!==pathLeague) {pathLeague=page;s.league=page;}
    if(!dialog.open) {
      dialog.showModal();
      dialog.focus({preventScroll:true});
    }
    render();
  }
  function close() {
    $('#help').hidden=true;$('#toast').hidden=true;
    hidePicker();dialog.close();
  }
  function drawCats(){
    $('#cats').innerHTML=[...new Set(Object.values(d.cats).map(c=>c.group))].map(group=>
     '<section><h4><span>'+h(group)+'</span></h4><div class="catlist">'+Object.entries(d.cats).filter(([,c])=>c.group===group).map(([k,c])=>
     '<button data-do="cat" data-id="'+k+'" aria-pressed="'+(k===s.cat)+'">'+h(c.name)+'</button>').join('')+'</div></section>').join('');
  }
  function drawItem() {
    const unique=s.rarity==='unique', u=d.unique[s.unique], b=d.bases[s.base];
    const hasSel=unique?!!u:!!b;
    const label=unique?(u?(u[1]||u[2]||u[0])+' · '+u[5]:'选择暗金装备'):(b?(b[0]||b[1]||s.base):'所有基底');
    $('#item').innerHTML=`<div class="rarities">${Object.entries(rarities).map(([k,title])=>'<button data-do="rarity" data-id="'+k+'" aria-pressed="'+(k===s.rarity)+'">'+title+'</button>').join('')}</div>
      <button class="base${hasSel?' set':''}${unique?' is-unique':''}" data-do="picker" title="${h(unique?u?.[0]:s.base)}"><b>${h(d.cats[s.cat].name)}</b><span>${h(label)}</span>${ico('down')}</button>`;
    $('#tools').hidden=unique;
  }
  function hidePicker() {picker=false;$('#picker').hidden=true;}
  function showPicker() {
    picker=true;finder='';$('#picker').hidden=false;
    $('#findbase').value='';$('#findbase').placeholder=s.rarity==='unique'?'搜暗金名称或基底 · 简 / 繁 / EN':'搜基底 · 简 / 繁 / EN';
    drawOptions();$('#findbase').focus();
  }
  function choices(asUnique,q) {
    const results=[];
    if(asUnique) {
      d.unique.forEach(([en,cn,tw,type,cat,b],i)=>{
        if(cat!==s.cat||!E.match([en,cn,tw,type,b].join(' '),q)) return;
        results.push(`<button data-do="unique" data-id="${i}" title="${h(en+' · '+type)}" aria-pressed="${s.unique===i}"><b>${h(cn||tw||en)}</b><small>${h(b)}${type.startsWith('Runemastered ')?' · 特殊基底':''}</small><span>${h(en)}</span></button>`);
      });
    } else {
      for(const [base,[cn,tw,slug,cat]] of E.bases){
        if(cat!==s.cat||!E.match([base,cn,tw,slug].join(' '),q))continue;
        const defense=(slug.match(/_(str|dex|int).*$/)?.[0]||'').split('_').filter(Boolean).map(t=>({str:'护甲',dex:'闪避',int:'护盾'})[t]).join(' · ');
        results.push(`<button data-do="base" data-id="${h(base)}" title="${h([base,tw].join(' · '))}" aria-pressed="${s.base===base}"><b>${h(cn||tw||base)}</b><small>${h(defense)}</small><span>${h(base)}</span></button>`);
      }
    }
    return results;
  }
  function drawOptions(){
    const unique=s.rarity==='unique',list=choices(unique,finder);
    $('#options').innerHTML=`<div class="optionhead"><b>${unique?'暗金装备':'装备基底'} <em>${list.length}</em></b><button class="text" data-do="${unique?'unique':'base'}" data-id="${unique?'-1':''}">不限${unique?'暗金':'基底'}</button></div>`+
      (list.length?'<div class="grid'+(unique?' gold':'')+'">'+list.join('')+'</div>':'<div class="blank">当前类型没有匹配项</div>');
    $('#options').scrollTop=0;
  }
  function modButton(i) {
    const m=d.mods[i], a=s.selected.find(a=>a.i===i);
    const strongest=m.tiers.length&&m.src==='基础';
    const title=h([m.tw,m.en,m.tiers.length?E.tierName(i,0):''].filter(Boolean).join(' · '));
    return `<div class="mod${a?' picked':''}" title="${title}"><button class="choose" data-do="toggle" data-id="${i}" aria-pressed="${!!a}"><i>${a?ico('tick'):''}</i><span>${fmtMod(m.cn)}</span></button>${strongest?'<button class="quick" data-do="t1" data-id="'+i+'" title="加入并设为 '+h(E.tierName(i,0))+'">T1</button>':''}</div>`;
  }
  function drawPool(reset=false) {
    const scroller=$('#pool'),scroll=reset?0:scroller.scrollTop;
    if(s.rarity==='unique'){
      const list=choices(true,'');
      scroller.innerHTML='<div class="optionhead"><b>暗金装备 <em>'+list.length+'</em></b><button class="text" data-do="picker">搜索名称</button></div>'+
       (list.length?'<div class="grid gold">'+list.join('')+'</div>':'<div class="blank">当前类型没有收录暗金</div>');
      scroller.scrollTop=scroll;return;
    }
    const ids=E.available(s),src=sources.filter(k=>ids.some(i=>d.mods[i].src===k));
    if(!src.includes(tab)) tab='基础';
    const visible=ids.filter(i=>E.match(E.terms[i],search));
    $('#tabs').innerHTML=src.map(k=>{
      const n=visible.filter(i=>d.mods[i].src===k).length;
      return '<button data-do="tab" data-id="'+k+'" aria-pressed="'+(k===tab)+'">'+k+'<small>'+n+'</small></button>';
    }).join('');
    const v=visible.filter(i=>d.mods[i].src===tab);
    if(tab==='基础') {
      const popular=['移动速度提高','最大生命','物理伤害提高','附加 # 至 # 物理','附加 # 至 # 火','附加 # 至 # 冰','附加 # 至 # 闪电','暴击率提高','暴击伤害加成','所有投射物技能','攻击速度提高','物品稀有度','混沌抗性','火焰抗性','冰霜抗性','闪电抗性'];
      const weight=i=>{const m=d.mods[i],k=popular.findIndex(name=>m.cn.startsWith(name));return k<0||m.ids.length>1?99:k;};
      v.sort((a,b)=>weight(a)-weight(b));
    }
    const panes=['前缀','后缀','其他'].map(side=>{
      const list=v.filter(i=>d.mods[i].side===side);
      if(!list.length)return '';
      const n=list.filter(i=>s.selected.some(a=>a.i===i)).length;
      return `<section class="column ${side==='其他'?'wide':''}" data-side="${side}"><h4><b>${side==='其他'?tab+'词条':side}</b><small>${n?('<em>'+n+'</em> / '):''}${list.length}</small></h4><div class="modlist">${list.map(modButton).join('')}</div></section>`;
    }).filter(Boolean);
    scroller.innerHTML=(tab==='基础'?'':'<p class="hint">'+(tab==='固有'?'选择具体基底可缩小固有词条范围。':'按市集能识别的属性筛选，来源和实际数值请在商品上确认。')+'</p>')+
      (panes.length?'<div class="columns">'+panes.join('')+'</div>':'<div class="blank">当前分组没有匹配词条<br>试试切换分组或缩短关键词</div>');
    scroller.scrollTop=scroll;
  }
  function card(a) {
    const m=d.mods[a.i];
    const tag=m.src==='基础'?m.side:m.src;
    const tierOptions=option(-1,a.values.flat().some(v=>v!=='')?'自定义':'不限数值',a.t===-1)+m.tiers.map((_,t)=>option(t,E.tierName(a.i,t),a.t===t)).join('');
    const lines=a.values.map(([lo,hi],j)=>m.tiers.some(r=>r[j]?.length)?`
     <div class="range">${j===m.ids.findIndex((_,p)=>m.tiers.some(r=>r[p]?.length))?'<select data-tier="'+a.i+'" aria-label="数值档位" title="'+h(E.tierName(a.i,a.t))+'">'+tierOptions+'</select>':'<small>第 '+(j+1)+' 项</small>'}
      <input data-input="${a.i},${j},0" type="number" min="0" step="any" value="${h(lo)}" placeholder="最小" aria-label="最小值"><span>–</span>
      <input data-input="${a.i},${j},1" type="number" min="0" step="any" value="${h(hi)}" placeholder="最大" aria-label="最大值">
     </div>`:'').join('');
    return `<div class="card" data-card="${a.i}" data-side="${h(tag)}"><div class="line"><small>${h(tag)}</small><b title="${h(m.en)}">${fmtMod(m.cn)}</b>
      <button data-do="toggle" data-id="${a.i}" class="remove" aria-label="移除${h(m.cn)}">${ico('x')}</button></div>${lines||'<small class="only-flag">仅筛选是否存在</small>'}</div>`;
  }
  function drawRight(end=false) {
    const n=s.selected.length, view=$('#chosen'),scroll=view.scrollTop;
    $('#number').textContent=n;
    $('#top').disabled=!s.selected.some(a=>d.mods[a.i].src==='基础'&&d.mods[a.i].tiers.length);
    if(s.count>=n)s.count=0;
    $('#logic').innerHTML=n>1?'<select id="rule" aria-label="满足数量">'+option(0,'全部满足',!s.count)+Array.from({length:n-1},(_,j)=>option(n-j-1,'至少满足 '+(n-j-1)+' 条',s.count===n-j-1)).join('')+'</select>':'';
    const u=d.unique[s.unique];
    if(s.rarity==='unique') view.innerHTML=u?'<div class="card unique"><strong>'+h(u[1]||u[2]||u[0])+'</strong><p>'+h(u[0])+'</p><p>'+h(u[5])+' · '+h(u[3])+'</p><button class="text" data-do="unique" data-id="-1">取消选择</button></div>':'<div class="blank"><i class="blank-mark" aria-hidden="true"></i><b>未选择暗金装备</b><span>在左侧选择或点击顶部搜索名称</span></div>';
    else view.innerHTML=n?s.selected.map(card).join(''):'<div class="blank"><i class="blank-mark" aria-hidden="true"></i><b>未选择词条</b><span>勾选左侧词条，或点 T1 直接设档</span></div>';
    view.scrollTop=end?view.scrollHeight:scroll;
    validate();
  }
  function validate() {
    let issue='';
    try { E.build(s); } catch(e) {issue=e.message;}
    if(root.querySelector('input:invalid'))issue='请检查标红的数字。';
    const avg=s.selected.some(a=>d.mods[a.i].en.includes('# to #'));
    const formula=s.selected.some(a=>d.mods[a.i].ids.length>1);
    const ids=s.selected.filter(a=>a.t>=0&&d.mods[a.i].src==='基础').flatMap(a=>d.mods[a.i].ids);
    const tip=ids.length!==new Set(ids).size?'同属性基础词条按所选档位下限相加。':avg?'点伤取均值，档位按最低值筛选。':formula?'复合词条会拆成两项属性，结果请核对。':'仅使用本面板条件，在新标签页打开官网。';
    $('#note').textContent=issue||tip;$('#note').classList.toggle('error',!!issue);
    $('.go').disabled=!!issue;
  }
  function render() {
    $('#league').innerHTML=(s.league?'':option('','选择赛季',true))+[...new Set([s.league,...d.leagues].filter(Boolean))].map(l=>option(l,l,s.league===l)).join('');
    $('#term').value=search;$('#price').value=s.price;$('#currency').value=s.currency;
    drawCats();drawItem();drawPool(true);drawRight();
  }
  function updateItem() {
    hidePicker();search='';tab='基础';$('#term').value='';
    const allowed=new Set(E.available(s));
    const count=s.selected.length;
    s.selected=s.selected.filter(a=>allowed.has(a.i));
    if(count>s.selected.length)notify('已移除 '+(count-s.selected.length)+' 条不适用的条件');
    render();
  }
  function toggle(i,direct=false) {
    const idx=s.selected.findIndex(a=>a.i===i);
    if(idx>=0&&!direct)s.selected.splice(idx,1);
    else if(idx>=0)s.selected[idx]=E.tier(i,0);
    else s.selected.push(E.tier(i,direct?0:-1));
    drawPool();drawRight(idx<0);
  }
  root.addEventListener('click',e=>{
    const btn=e.target.closest('button[data-do]');
    if(!btn) {if(e.target===dialog)close();return;}
    const a=btn.dataset.do, id=btn.dataset.id;
    switch(a) {
      case 'open':open();break;
      case 'close':close();break;
      case 'help':$('#help').hidden=!$('#help').hidden;break;
      case 'picker':if(picker)hidePicker();else showPicker();break;
      case 'cancel':hidePicker();break;
      case 'cat':if(id!==s.cat) {s.cat=id;s.base='';s.unique=-1;updateItem();}break;
      case 'rarity':
        if(s.rarity===id)break;
        s.rarity=id;s.unique=-1;
        if(id==='unique')s.base='';
        updateItem();break;
      case 'unique':s.unique=+id;hidePicker();drawItem();drawPool();drawRight();break;
      case 'base':s.base=id;updateItem();break;
      case 'tab':tab=id;drawPool(true);break;
      case 'toggle':toggle(+id);break;
      case 't1':toggle(+id,true);break;
      case 'clear':s.selected=[];s.unique=-1;s.count=0;drawItem();drawPool();drawRight();break;
      case 'top':s.selected=s.selected.map(a=>d.mods[a.i].src==='基础'?E.tier(a.i,0):a);drawRight();break;
      case 'go':
        if(!btn.disabled) {
          try {window.open(E.build(s).url,'_blank','noopener,noreferrer');}
          catch(e){notify(e.message);}
        }break;
    }
  });
  root.addEventListener('input',e=>{
    const el=e.target;
    if(el.id==='term'){search=el.value;drawPool(true);}
    if(el.id==='findbase'){finder=el.value;drawOptions();}
    if(el.id==='price'){s.price=el.value;validate();}
    if(el.dataset.input) {
      const [i,j,k]=el.dataset.input.split(',').map(Number);
      const a=s.selected.find(a=>a.i===i);
      a.t=-1;a.values[j][k]=el.value;
      const drop=el.closest('.card').querySelector('select');
      if(drop){drop.value='-1';drop.options[0].textContent='自定义';drop.title='自定义';}
      validate();
    }
  });
  root.addEventListener('change',e=>{
    const el=e.target;
    if(el.dataset.tier!==undefined){
      const i=+el.dataset.tier;
      s.selected[s.selected.findIndex(a=>a.i===i)]=E.tier(i,+el.value);drawRight();
    }
    if(el.id==='currency')s.currency=el.value;
    if(el.id==='league')s.league=el.value;
    if(el.id==='rule')s.count=+el.value;
    validate();
  });
  dialog.addEventListener('cancel',e=>{
    e.preventDefault();
    if(!$('#help').hidden)$('#help').hidden=true;
    else if(picker)hidePicker();
    else close();
  });
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.addEventListener('keyup',e=>e.stopPropagation());
  dialog.addEventListener('wheel',e=>e.stopPropagation(),{passive:true});
})();
