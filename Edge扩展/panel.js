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
    star:'<path d="m12 2.6 2.9 5.9 6.5.95-4.7 4.58 1.1 6.47-5.8-3.06-5.8 3.06 1.1-6.47-4.7-4.58 6.5-.95Z"/>',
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
  const sources=['基础','固有','精华','渎灵','符文','腐化','势力','地图属性','灌注'];
  const rarities={rare:'稀有',magic:'魔法',unique:'暗金',any:'不限'};
  let traditional=false,limit=100;
  const languageKey='POE2TradeQuickPick.language';
  try {traditional=localStorage.getItem(languageKey)==='tw';} catch {}
  const L=cn=>traditional?globalThis.PoeQuickTW(cn):cn;
  const translated=(cn,tw,en)=>(traditional?tw:cn)||en||cn||tw;
  const itemName=u=>translated(u[1],u[2],u[0]);
  const itemBase=u=>translated(u[5],u[6],u[3])+(u[3].startsWith('Runemastered ')?' · '+L('特殊基底'):'');
  const modName=m=>translated(m.cn,m.tw,m.en);
  const pickerHint=()=>L(s.rarity==='unique'?'搜暗金名称或基底 · 简 / 繁 / EN':s.cat==='map.waystone'?'搜索地图阶级，如 T15':'搜基底 · 简 / 繁 / EN');
  const className=k=>translated(d.cats[k].name,d.cats[k].tw,k);
  const storageKey='POE2TradeQuickPick.favorites';
  let favoritesOnly=false;
  function readFavorites(){
    try {
      const ids=JSON.parse(localStorage.getItem(storageKey)||'[]');
      return new Set(Array.isArray(ids)?ids.filter(v=>typeof v==='string'):[]);
    } catch {return new Set();}
  }
  let favorites=readFavorites();
  const starred=i=>favorites.has(E.favoriteKey(i));
  function starButton(i){
    const on=starred(i),label=L(on?'取消收藏':'收藏词条');
    return `<button class="star" data-do="star" data-id="${i}" aria-pressed="${on}" title="${label}" aria-label="${label} · ${h(modName(d.mods[i]))}">${ico('star')}</button>`;
  }
  function flipStar(i){
    const id=E.favoriteKey(i),add=!favorites.has(id);
    if(add)favorites.add(id);else favorites.delete(id);
    try {localStorage.setItem(storageKey,JSON.stringify([...favorites]));}
    catch {notify('无法保存收藏，仅本页有效。');}
    drawPool();drawRight();
    if(add&&!favoritesOnly){
      const pool=$('#pool'),row=pool.querySelector('[data-do="star"][data-id="'+i+'"]');
      if(row){
        const delta=row.getBoundingClientRect().top-pool.getBoundingClientRect().top;
        if(delta<34)pool.scrollTop+=delta-38;
      }
    }
  }
  window.addEventListener('storage',e=>{
    if(e.key===storageKey||e.key===null){
      favorites=readFavorites();
      if(dialog.open){drawPool();drawRight();}
    }
  });
  let pathLeague=E.league(location.pathname);
  const memory=globalThis.PoeQuickMemory;
  const restored=memory.restore(sources);
  let s=restored?.state||E.init(pathLeague||(preview?d.leagues[0]:''));
  let tab=restored?.tab||'基础', search='', finder='', picker=false, toastTimer;
  // Keep edits in this result tab even if the site rewrites the result URL.
  function saveResult(){
    if(restored)memory.remember(s,tab);
  }
  window.addEventListener('pagehide',saveResult);
  root.innerHTML=`
   <div id="dock" hidden><button id="launch" title="打开集市快选" data-do="open">${ico('mark')}<span>集市快选</span></button><span id="grip" title="上下拖动调整位置"></span></div>
   <dialog id="dialog" aria-labelledby="title" tabindex="-1">
    <div class="shell">
     <header>
      <div class="brand"><b id="title">集市快选</b><small>POE 2 · 国际服</small><button class="language" data-do="lang" aria-label="简体 / 繁體"><span>简体</span><span>繁體</span></button></div>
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
         <div class="searchline"><label class="search">${ico('find')}<input id="term" type="search" autocomplete="off" placeholder="搜词条、缩写或英文，如 攻速 / 移速 / crit" aria-label="搜索词条"></label>
          <button id="stars" data-do="favorites" aria-pressed="false">${ico('star')}<span>只看收藏</span><small></small></button></div>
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
      <div id="instructions"></div>
     </article></div>
    </div>
   </dialog>`;
  const dialog=$('dialog');
  const staticText=[],attributes=[];
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
    const n=walker.currentNode;
    if(n.data.trim()&&!n.parentElement?.closest('.language'))staticText.push([n,n.data]);
  }
  for(const el of root.querySelectorAll('[title],[aria-label],[placeholder]')){
    for(const k of ['title','aria-label','placeholder']) if(el.hasAttribute(k))attributes.push([el,k,el.getAttribute(k)]);
  }
  function localize() {
    for(const [node,original] of staticText)node.data=original.replace(original.trim(),L(original.trim()));
    for(const [node,k,original] of attributes)node.setAttribute(k,L(original));
    $('.language').setAttribute('aria-pressed',String(traditional));
    $('.language').title=traditional?'切换为简体中文':'切換為繁體中文';
    dialog.lang=traditional?'zh-Hant':'zh-Hans';
    const tips=traditional?[
      '在官網搜尋後，於結果頁再點「市集快選」就能接著修改詞綴。每個分頁各自保留篩選條件。',
      '點詞綴旁的星號就能收藏並置頂，再點一次取消。「只看收藏」會顯示目前物品所有分組的收藏。',
      '「碑牌與地圖」可以依剩餘使用次數選碑牌，或依換界石階級、詞綴和地圖屬性篩選。地圖屬性必須全部符合。',
      '在左側選擇裝備，設定稀有度與基底後勾選詞綴。點 T1 可直接加入最高階，支援簡體、繁體、英文與常見縮寫。',
      '選擇「珠寶 → 傳奇」，點選珠寶後可搜尋其專屬詞綴、技能或天賦。數字是常見範圍，可手動設定上下限。要指定種子，請將最小值和最大值設成同一數字。',
      '階級以數值下限篩選，點傷取平均值。複合詞綴會拆成兩項屬性，請核對商品。只使用本面板的條件，以即刻購買在新分頁搜尋。',
      '資料版本 '+d.patch+' · 國際服快照 '+d.date+'。詞綴與譯名參考流亡 2 編年史與遊戲語系表。只列出可對應市集的選項。本工具與 Grinding Gear Games 無關，未經其授權或背書。'
    ]:[
      '在官网搜索后，在结果页再点「集市快选」就能接着改词条。每个标签页单独保留筛选条件。',
      '点词条旁的星号就能收藏并置顶，再点一次取消。「只看收藏」会显示当前物品所有分组的收藏。',
      '「碑牌与地图」可以按剩余次数筛选碑牌，或按引路石阶级、词缀和地图属性筛选。地图属性必须全部满足。',
      '在左侧选装备，设置稀有度和基底后勾选词条。点 T1 可直接加入最高档，支持简体、繁体、英文和常见缩写。',
      '选「珠宝 → 暗金」，点具体珠宝后可搜专属词条、技能或天赋。数字是常见范围，也能手填上下限。要指定种子，最小值和最大值填同一个数。',
      '档位按最低值筛选，点伤取平均值。复合词条会拆成两项属性，请核对商品。新标签只带入本面板条件，默认即时直购。',
      '数据版本 '+d.patch+' · 国际服快照 '+d.date+'。词条和译名参考流亡 2 编年史和游戏语言表。仅列出能对应市集的选项。本工具与 Grinding Gear Games 无关联，未经其授权或背书。'
    ];
    $('#instructions').innerHTML=tips.map(text=>'<p>'+h(text)+'</p>').join('');
    if(preview){
      document.documentElement.lang=dialog.lang;
      document.title=traditional?'POE2 市集快選 · 本機預覽':'POE2 集市快选 · 本地预览';
      document.querySelector('body>h1').textContent=traditional?'市集快選 · 本機預覽':'集市快选 · 本地预览';
      document.querySelector('body>p').textContent=traditional?'點右側「市集快選」開啟。搜尋會在新分頁前往國際服官網。':'点右侧「集市快选」打开。搜索会在新标签页前往国际服官网。';
    }
  }
  localize();
  const grip=$('#grip');
  grip.onpointerdown=e=>{grip.setPointerCapture(e.pointerId);e.preventDefault();};
  grip.onpointermove=e=>{
    if(grip.hasPointerCapture(e.pointerId)){
      const y=Math.min(innerHeight-42,Math.max(4,e.clientY-20));
      $('#dock').style.top=(y/innerHeight*100)+'%';
    }
  };
  css.onload=()=>{ $('#dock').hidden=false; if(preview) open(); };
  css.onerror=()=>{ $('#dock').hidden=false; $('#launch').textContent=L('快选样式加载失败，请刷新'); };
  root.append(css);
  document.documentElement.append(host);
  function notify(text) {
    const el=$('#toast');el.textContent=L(text);el.hidden=false;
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
    hidePicker();dialog.close();saveResult();
  }
  function drawCats(){
    $('#cats').innerHTML=[...new Set(Object.values(d.cats).map(c=>c.group))].map(group=>
     '<section><h4><span>'+h(L(group))+'</span></h4><div class="catlist">'+Object.entries(d.cats).filter(([,c])=>c.group===group).map(([k,c])=>
     '<button data-do="cat" data-id="'+k+'" aria-pressed="'+(k===s.cat)+'">'+h(className(k))+'</button>').join('')+'</div></section>').join('');
  }
  function drawItem() {
    const unique=s.rarity==='unique', u=d.unique[s.unique], b=d.bases[s.base];
    const hasSel=unique?!!u:!!b;
    const label=unique?(u?itemName(u)+' · '+itemBase(u):L('选择暗金装备')):(b?translated(b[0],b[1],s.base):L(s.cat==='map.waystone'?'所有阶级 · 引路石':s.cat==='map.tablet'?'所有碑牌 · 石板':'所有基底'));
    $('#item').innerHTML=`<div class="rarities">${Object.entries(rarities).filter(([k])=>s.cat!=='map.waystone'||k!=='unique').map(([k,title])=>'<button data-do="rarity" data-id="'+k+'" aria-pressed="'+(k===s.rarity)+'">'+L(title)+'</button>').join('')}</div>
      <button class="base${hasSel?' set':''}${unique?' is-unique':''}" data-do="picker" title="${h(unique?u?.[0]:s.base)}"><b>${h(className(s.cat))}</b><span>${h(label)}</span>${ico('down')}</button>`;
    $('#tools').hidden=unique&&!E.detail(s);
    $('#top').hidden=unique||E.isAtlas(s);
    $('#term').placeholder=L(E.isAtlas(s)?'搜词缀、怪物、稀有度等':E.jewel(s)?'搜此珠宝的词条、技能或天赋':'搜词条、缩写或英文，如 攻速 / 移速 / crit');
    $('#findbase').placeholder=pickerHint();
  }
  function hidePicker() {picker=false;$('#picker').hidden=true;}
  function showPicker() {
    picker=true;finder='';$('#picker').hidden=false;
    $('#findbase').value='';$('#findbase').placeholder=pickerHint();
    drawOptions();$('#findbase').focus();
  }
  function choices(asUnique,q) {
    const results=[];
    if(asUnique) {
      d.unique.forEach(([en,cn,tw,type,cat,b,bt],i)=>{
        if(cat!==s.cat||!E.match([en,cn,tw,type,b,bt,d.nameAliases[en],d.nameAliases[type.replace(/^Runemastered /,'')]].join(' '),q)) return;
        results.push(`<button data-do="unique" data-id="${i}" title="${h(en+' · '+type)}" aria-pressed="${s.unique===i}"><b>${h(translated(cn,tw,en))}</b><small>${h(itemBase(d.unique[i]))}</small><span>${h(en)}</span></button>`);
      });
    } else {
      for(const [base,[cn,tw,slug,cat]] of E.bases){
        if(cat!==s.cat||!E.match([base,cn,tw,slug,d.nameAliases[base]].join(' '),q))continue;
        if(cat==='map.waystone'&&/^t\d+$/i.test(q.trim())&&Number(q.trim().slice(1))!==Number(base.match(/\d+/)[0]))continue;
        const defense=(slug.match(/_(str|dex|int).*$/)?.[0]||'').split('_').filter(Boolean).map(t=>L(({str:'护甲',dex:'闪避',int:'护盾'})[t])).join(' · ');
        results.push(`<button data-do="base" data-id="${h(base)}" title="${h([base,tw].join(' · '))}" aria-pressed="${s.base===base}"><b>${h(translated(cn,tw,base))}</b><small>${h(defense)}</small><span>${h(base)}</span></button>`);
      }
    }
    return results;
  }
  function drawOptions(){
    const unique=s.rarity==='unique',list=choices(unique,finder);
    $('#options').innerHTML=`<div class="optionhead"><b>${L(unique?'暗金装备':'装备基底')} <em>${list.length}</em></b><button class="text" data-do="${unique?'unique':'base'}" data-id="${unique?'-1':''}">不限${L(unique?'暗金':'基底')}</button></div>`+
      (list.length?'<div class="grid'+(unique?' gold':'')+'">'+list.join('')+'</div>':'<div class="blank">'+L('当前类型没有匹配项')+'</div>');
    $('#options').scrollTop=0;
  }
  const tierText=(i,t)=>String(E.tierName(i,t,s)).replaceAll('有此项',L('有此项'));
  function modButton(i) {
    const m=d.mods[i], a=s.selected.find(a=>a.i===i), special=m.src==='暗金'||!!m.atlas;
    const range=m.tiers.length?tierText(i,0):'';
    const reward=m.info?.[traditional?2:1]||'';
    const title=h([traditional?m.cn:m.tw,m.en,range,reward].filter(Boolean).join(' · '));
    const quick=range&&(special||m.src==='基础')?
      `<button class="quick${special?' roll':''}" data-do="t1" data-id="${i}" title="${special?L('点数值可直接设为最低值'):L('加入并设为')+' '+h(range)}">${special?h(m.ids.length>1?L('填入'):range):'T1'}</button>`:'';
    const sourceTag=favoritesOnly?L(m.src==='暗金'||m.src==='基础'?m.side:m.src):
      !s.base&&s.cat==='map.tablet'&&m.group.startsWith('MapBossAdditional')?L('霸主石板'):'';
    const badge=sourceTag?'<small class="mod-source">'+h(sourceTag)+'</small>':'';
    const note=reward?' <small class="reward">'+h(reward)+'</small>':'';
    return `<div class="mod${a?' picked':''}" title="${title}"><button class="choose" data-do="toggle" data-id="${i}" aria-pressed="${!!a}"><i>${a?ico('tick'):''}</i><span>${badge}${fmtMod(modName(m))}${note}</span></button>${quick}${starButton(i)}</div>`;
  }
  function columns(ids,groups,special) {
    const panes=groups.map(side=>{
      const list=ids.filter(i=>d.mods[i].side===side).sort((a,b)=>Number(starred(b))-Number(starred(a)));
      if(!list.length)return '';
      const shown=special?list.slice(0,limit):list;
      const n=list.filter(i=>s.selected.some(a=>a.i===i)).length;
      const caption=side==='其他'?L(tab)+(tab==='地图属性'?'':L('词条')):L(side);
      const more=list.length>shown.length?`<button class="text more" data-do="more">${L('显示更多')} · ${shown.length} / ${list.length}</button>`:'';
      return `<section class="column ${side==='其他'||groups.length>2?'wide':''}" data-side="${side}"><h4><b>${caption}</b><small>${n?('<em>'+n+'</em> / '):''}${list.length}</small></h4><div class="modlist">${shown.map(modButton).join('')}</div>${more}</section>`;
    }).join('');
    return panes?'<div class="columns">'+panes+'</div>':'<div class="blank">'+L('当前分组没有匹配词条')+'<br>'+L('试试切换分组或缩短关键词')+'</div>';
  }
  function drawPool(reset=false) {
    const scroller=$('#pool'),scroll=reset?0:scroller.scrollTop;
    const detail=E.detail(s);
    if(s.rarity==='unique'&&!detail){
      const list=choices(true,'');
      scroller.innerHTML='<div class="optionhead"><b>'+L('暗金装备')+' <em>'+list.length+'</em></b><button class="text" data-do="picker">'+L('搜索名称')+'</button></div>'+
       (list.length?'<div class="grid gold">'+list.join('')+'</div>':'<div class="blank">'+L('当前类型没有收录暗金')+'</div>');
      scroller.scrollTop=scroll;return;
    }
    const ids=E.available(s),visible=ids.filter(i=>!search||E.match(E.terms[i],search));
    const saved=ids.filter(starred);
    $('#stars').setAttribute('aria-pressed',String(favoritesOnly));
    $('#stars small').textContent=saved.length;
    if(favoritesOnly){
      const list=visible.filter(starred);
      $('#tabs').innerHTML='<button data-do="favorites" aria-pressed="true">'+L('返回全部词条')+'</button><small>'+list.length+' / '+saved.length+'</small>';
      scroller.innerHTML=list.length?'<div class="columns"><section class="column wide"><div class="modlist saved">'+list.map(modButton).join('')+'</div></section></div>':
       '<div class="blank">'+L(saved.length?'没找到匹配的收藏':'点词条旁的星号，收藏后会在这里显示')+'</div>';
      scroller.scrollTop=scroll;return;
    }
    if(detail){
      const slug=detail[0].replaceAll("'","").replaceAll(' ','_');
      const source='https://poe2db.tw/'+(traditional?'tw':'cn')+'/'+encodeURIComponent(slug);
      $('#tabs').innerHTML=`<button data-do="picker" class="switch-jewel">${L(s.cat==='map.tablet'?'更换碑牌':'更换珠宝')}${ico('down')}</button><small>${L('词条')} ${visible.length} / ${ids.length}</small><a class="source" href="${source}" target="_blank" rel="noopener noreferrer">${L('查编年史')}${ico('ext')}</a>`;
      const sides=[...new Set(ids.map(i=>d.mods[i].side))];
      scroller.innerHTML=columns(visible,sides,true);
      scroller.scrollTop=scroll;return;
    }
    const src=sources.filter(k=>ids.some(i=>d.mods[i].src===k));
    if(!src.includes(tab))tab='基础';
    if(E.isAtlas(s)&&search&&!visible.some(i=>d.mods[i].src===tab)&&visible.length)tab=d.mods[visible[0]].src;
    $('#tabs').innerHTML=src.map(k=>{
      const n=visible.filter(i=>d.mods[i].src===k).length;
      return '<button data-do="tab" data-id="'+k+'" aria-pressed="'+(k===tab)+'">'+L(k)+'<small>'+n+'</small></button>';
    }).join('');
    if(E.isAtlas(s)&&s.base){
      const uri='https://poe2db.tw/'+(traditional?'tw':'cn')+'/'+encodeURIComponent(d.bases[s.base][2]);
      $('#tabs').insertAdjacentHTML('beforeend','<a class="source" href="'+uri+'" target="_blank" rel="noopener noreferrer">'+L('查编年史')+ico('ext')+'</a>');
    }
    const v=visible.filter(i=>d.mods[i].src===tab);
    if(tab==='基础') {
      const popular=['移动速度提高','生命上限','物理伤害提高','附加 # - # 物理','附加 # - # 火','附加 # - # 冰','附加 # - # 闪电','暴击率提高','暴击伤害加成','所有投射物技能','攻击速度提高','物品稀有度','混沌抗性','火焰抗性','冰霜抗性','闪电抗性'];
      const weight=i=>{const m=d.mods[i],cn=m.cn.replace(/^[+#% ]+/,''),k=popular.findIndex(name=>cn.startsWith(name));return k<0||m.ids.length>1?99:k;};
      v.sort((a,b)=>weight(a)-weight(b));
    }
    const use=s.cat==='map.tablet'&&tab==='基础'&&!search?ids.find(i=>d.mods[i].side==='次数'):undefined;
    const hint=tab==='地图属性'?'地图属性始终全部满足，勾选后在右侧填数值。':tab==='基础'?'':tab==='固有'?'选择具体基底可缩小固有词条范围。':'按市集能识别的属性筛选，来源和实际数值请在商品上确认。';
    scroller.innerHTML=(use!==undefined?'<div class="uses">'+modButton(use)+'</div>':'')+
      (hint?'<p class="hint">'+L(hint)+'</p>':'')+columns(v,tab==='固有'&&s.cat==='map.tablet'?['次数','其他']:['前缀','后缀','其他'],false);
    scroller.scrollTop=scroll;
  }
  function card(a) {
    const m=d.mods[a.i],special=m.src==='暗金'||!!m.atlas;
    const tag=(m.src==='基础'||m.src==='暗金')?m.side:m.src;
    const tierOptions=option(-1,L(a.values.flat().some(v=>v!=='')?'自定义':'不限数值'),a.t===-1)+m.tiers.map((_,t)=>option(t,tierText(a.i,t),a.t===t)).join('');
    const bounds=E.boundsFor(a.i,0,s);
    const min=Math.min(0,bounds?.[0]?.[0]??0);
    const rollLabel=j=>m.field?L('数值范围'):bounds[j].length&&bounds[j][0]===bounds[j][1]?bounds[j][0]:bounds[j].join('–');
    const lines=a.values.map(([lo,hi],j)=>(m.field||m.tiers.some(r=>r[j]?.length))?`
     <div class="range${special?' special':''}">${special?'<small>'+h(rollLabel(j))+'</small>':j===m.ids.findIndex((_,p)=>m.tiers.some(r=>r[p]?.length))?'<select data-tier="'+a.i+'" aria-label="'+L('数值档位')+'" title="'+h(tierText(a.i,a.t))+'">'+tierOptions+'</select>':'<small>第 '+(j+1)+' '+L('项')+'</small>'}
      <input data-input="${a.i},${j},0" type="number" min="${min}" step="any" value="${h(lo)}" placeholder="最小" aria-label="${L('最小值')}"><span>–</span>
      <input data-input="${a.i},${j},1" type="number" min="${min}" step="any" value="${h(hi)}" placeholder="最大" aria-label="${L('最大值')}">
     </div>`:'').join('');
    return `<div class="card" data-card="${a.i}" data-side="${h(tag)}"><div class="line"><small>${h(L(tag))}</small><b title="${h(m.en)}">${fmtMod(modName(m))}</b>
      ${starButton(a.i)}<button data-do="toggle" data-id="${a.i}" class="remove" aria-label="移除${h(modName(m))}">${ico('x')}</button></div>${lines||'<small class="only-flag">'+L('仅筛选是否存在')+'</small>'}</div>`;
  }
  function drawRight(end=false) {
    const n=s.selected.filter(a=>!d.mods[a.i].field).length, view=$('#chosen'),scroll=view.scrollTop;
    $('#number').textContent=s.selected.length;
    $('#top').disabled=!s.selected.some(a=>d.mods[a.i].src==='基础'&&d.mods[a.i].tiers.length);
    if(s.count>=n)s.count=0;
    $('#logic').innerHTML=n>1?'<select id="rule" aria-label="'+L('满足数量')+'">'+option(0,L('全部满足'),!s.count)+Array.from({length:n-1},(_,j)=>option(n-j-1,L('至少满足')+' '+(n-j-1)+' '+L('条'),s.count===n-j-1)).join('')+'</select>':'';
    const u=d.unique[s.unique],cards=s.selected.map(card).join('');
    const empty=(title,tip)=>`<div class="blank"><i class="blank-mark" aria-hidden="true"></i><b>${L(title)}</b><span>${L(tip)}</span></div>`;
    if(s.rarity==='unique'){
      view.innerHTML=u?`<div class="card unique"><strong>${h(itemName(u))}</strong><p>${h(u[0])}</p><p>${h(itemBase(u))} · ${h(u[3])}</p><button class="text" data-do="unique" data-id="-1">${L('取消选择')}</button></div>`+
        (E.detail(s)?cards||(s.cat==='map.tablet'?empty('筛选碑牌专属词条','可设置剩余次数或指定词缀'):empty('筛选此珠宝的专属词条','未选词条时仅按珠宝名称和基底搜索。')):''):empty('未选择暗金装备','在左侧选择或点击顶部搜索名称');
    }else view.innerHTML=cards||empty('未选择词条',E.isAtlas(s)?'勾选词条，在右侧设置数值':'勾选左侧词条，或点 T1 直接设档');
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
    const tip=ids.length!==new Set(ids).size?'同属性基础词条按所选档位下限相加。':avg?'点伤取均值，档位按最低值筛选。':formula?'复合词条会拆成多项属性，结果请核对。':'仅使用本面板条件，在新标签页打开官网。';
    $('#note').textContent=L(issue||(s.selected.some(a=>d.mods[a.i].side==='种子')?'种子可填相同的最小值和最大值来精确搜索。':tip));$('#note').classList.toggle('error',!!issue);
    $('.go').disabled=!!issue;
  }
  function render() {
    $('#league').innerHTML=(s.league?'':option('',L('选择赛季'),true))+[...new Set([s.league,...d.leagues].filter(Boolean))].map(l=>option(l,l,s.league===l)).join('');
    $('#term').value=search;$('#price').value=s.price;$('#currency').value=s.currency;
    const rail=$('#cats'),x=rail.scrollLeft,y=rail.scrollTop;
    drawCats();rail.scrollTo(x,y);drawItem();drawPool(true);drawRight();
  }
  function updateItem() {
    $('#toast').hidden=true;
    hidePicker();search='';favoritesOnly=false;limit=100;tab='基础';$('#term').value='';
    const allowed=new Set(E.available(s));
    const count=s.selected.length;
    s.selected=s.selected.filter(a=>allowed.has(a.i)).map(a=>a.t===0&&d.mods[a.i].rolls?E.tier(a.i,0,s):a);
    if(count>s.selected.length)notify('已移除 '+(count-s.selected.length)+' 条不适用的条件');
    render();
  }
  function toggle(i,direct=false) {
    const idx=s.selected.findIndex(a=>a.i===i);
    if(idx>=0&&!direct)s.selected.splice(idx,1);
    else if(idx>=0)s.selected[idx]=E.tier(i,0,s);
    else s.selected.push(E.tier(i,direct?0:-1,s));
    drawPool();drawRight(idx<0);
  }
  root.addEventListener('click',e=>{
    const btn=e.target.closest('button[data-do]');
    if(!btn) {if(e.target===dialog)close();return;}
    const a=btn.dataset.do, id=btn.dataset.id;
    switch(a) {
      case 'open':open();break;
      case 'lang':{
        const positions=['#pool','#cats','#chosen','#options','#tabs'].map(k=>[$(k),$(k).scrollTop,$(k).scrollLeft]);
        traditional=!traditional;
        try {localStorage.setItem(languageKey,traditional?'tw':'cn');} catch {}
        $('#toast').hidden=true;
        localize();render();
        if(picker)drawOptions();
        for(const [el,top,left] of positions)el.scrollTo(left,top);
        break;
      }
      case 'star':flipStar(+id);break;
      case 'favorites':favoritesOnly=!favoritesOnly;drawPool(true);break;
      case 'more':limit+=100;drawPool();break;
      case 'close':close();break;
      case 'help':$('#help').hidden=!$('#help').hidden;break;
      case 'picker':if(picker)hidePicker();else showPicker();break;
      case 'cancel':hidePicker();break;
      case 'cat':if(id!==s.cat) {s.cat=id;s.base='';s.unique=-1;if(id==='map.waystone'&&s.rarity==='unique')s.rarity='rare';updateItem();}break;
      case 'rarity':
        if(s.rarity===id)break;
        s.rarity=id;s.unique=-1;
        if(id==='unique')s.base='';
        updateItem();break;
      case 'unique':
        if(s.unique===+id){hidePicker();break;}
        s.unique=+id;s.selected=[];s.count=0;updateItem();break;
      case 'base':s.base=id;updateItem();break;
      case 'tab':tab=id;drawPool(true);break;
      case 'toggle':toggle(+id);break;
      case 't1':toggle(+id,true);break;
      case 'clear':s.selected=[];if(!E.detail(s))s.unique=-1;s.count=0;drawItem();drawPool();drawRight();break;
      case 'top':s.selected=s.selected.map(a=>d.mods[a.i].src==='基础'?E.tier(a.i,0):a);drawRight();break;
      case 'go':
        if(!btn.disabled) {
          try {saveResult();window.open(memory.link(s,tab),'_blank','noopener,noreferrer');}
          catch(e){notify(e.message);}
        }break;
    }
  });
  root.addEventListener('input',e=>{
    const el=e.target;
    if(el.id==='term'){search=el.value;limit=100;drawPool(true);}
    if(el.id==='findbase'){finder=el.value;drawOptions();}
    if(el.id==='price'){s.price=el.value;validate();}
    if(el.dataset.input) {
      const [i,j,k]=el.dataset.input.split(',').map(Number);
      const a=s.selected.find(a=>a.i===i);
      a.t=-1;a.values[j][k]=el.value;
      const drop=el.closest('.card').querySelector('select');
      if(drop){drop.value='-1';drop.options[0].textContent=L('自定义');drop.title=L('自定义');}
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
