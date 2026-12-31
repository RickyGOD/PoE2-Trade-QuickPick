const { chromium } = require('playwright');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const edge = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const parent = path.resolve(__dirname,'..');
const extension = path.join(parent,'Edge扩展');
const preview = !!process.env.PREVIEW;
const trade='https://www.pathofexile.com/trade2/search/poe2/Standard';
const output=process.env.OUTDIR || __dirname;
const fixture='<!doctype html><html><head><title>Test Trade</title><style>body{background:#23201c;color:white} button, input,select,dialog {color:red!important; display:none!important}</style></head><body><div id="app">Test Trade</div></body></html>';
(async()=>{
 const paths=[extension,process.env.COHOST].filter(Boolean).join(',');
 const args=preview?[]:['--disable-extensions-except='+paths,'--load-extension='+paths];
 const context=await chromium.launchPersistentContext('',{headless:true,executablePath:edge,viewport:{width:1440,height:940},args,ignoreDefaultArgs:preview?[]:['--disable-extensions']});
 try{
   const errors=[],requests=[];
   await context.route('**/*',route=>{
      const u=route.request().url();
      if(!u.startsWith('http')) return route.continue();
      if(u.startsWith('https://www.pathofexile.com/')) {
        requests.push(u);
        return route.fulfill({contentType:'text/html;charset=utf-8',body:fixture});
      }
      return route.abort();
   });
   const p=context.pages()[0]||await context.newPage();
   p.setDefaultTimeout(3800);
   p.on('pageerror',e=>{errors.push(String(e));console.log('error',e.message)});
   p.on('console',e=>{if(e.type()==='error') console.log('console',e.text().slice(0,150))});
   await p.goto(preview?pathToFileURL(path.join(parent,'预览.html')).href:trade);
   const el=v=>p.locator('#poe-quick-filter-edge').locator(v);
   const click=async v=>el(v).first().click();
   const selector=(a,id)=>'[data-do="'+a+'"]'+(id!==undefined?'[data-id="'+id+'"]':'');
   if (!preview) {
     try{await click('#launch');}catch(e){
       console.log('host',await p.locator('#poe-quick-filter-edge').count(),'dock',await el('#dock').count());
       throw e;
     }
   }
   await el('dialog').waitFor({state:'visible'});
   await p.screenshot({path:path.join(output,'initial.png')});
   await click('[data-do=picker]');
   await el('#findbase').fill('毀滅者');
   await click(selector('base','Obliterator Bow'));
   for(const mod of ['物理伤害','火焰伤害','冰霜伤害','暴击率','暴击伤害','投射物技能等级']){
      const match=el('.mod').filter({hasText:mod});
      const target=mod==='物理伤害'?match.filter({hasText:'附加'}):match;
      await target.first().locator('.choose').click();
   }
   await click('#top');
   assert.equal(await el('.card').count(),6);
   const checks=()=>el('dialog').evaluate(dom=>[...dom.querySelectorAll('nav,main,aside,.card,.line,.range,#chosen,.mod,.grid,.shell,.go')].filter(n=>n.clientWidth>0&&n.scrollWidth>n.clientWidth+2).map(n=>[n.className||n.id||n.tagName,n.scrollWidth,n.clientWidth]).slice(0,8));
   await el('#price').fill('100');
   for(const [width,height] of [[1440,940],[1280,720],[1000,730],[820,730],[390,844]]){
     await p.setViewportSize({width,height});
     console.log(width,await checks(),await el('#chosen').evaluate(e=>[e.clientHeight,e.scrollHeight]));
     await p.screenshot({path:path.join(output,'example'+width+'.png')});
   }
   await p.setViewportSize({width:1440,height:940});
   const next=context.waitForEvent('page',{timeout:5500});
   await click('.go');const q=await next;await q.waitForURL(/trade2\/search\/poe2\/.*\?q=/,{timeout:6500,waitUntil:'domcontentloaded'});
   const url=new URL(q.url()); const {query}=JSON.parse(url.searchParams.get('q'));
   assert.equal(url.host,'www.pathofexile.com');
   if(!preview)assert.equal(url.pathname,'/trade2/search/poe2/Standard');
   assert.deepEqual(query.stats[0].filters.map(f=>f.value.min),[35,110.5,91,57,23,4]);
   assert.equal(query.type,'Obliterator Bow');assert.equal(query.status.option,'securable');
   assert.equal(query.filters.trade_filters.filters.price.max,100);
   assert.equal(query.filters.type_filters.filters.category.option,'weapon.bow');
   console.log('Verified table, new tab URL, 6 bow thresholds, price, league and status');
   await q.close();
   await el('#rule').selectOption('5');
   await el('.range input').first().fill('50');
   await el('.range input').nth(1).fill('47');
   assert(await el('.go').isDisabled());
   await el('.range input').nth(1).fill('80');
   assert(await el('.go').isEnabled());
   await click('[data-do="clear"]');
   await click(selector('cat','weapon.crossbow'));
   await el('#term').fill('projectile skills');
   await click('.quick');
   assert.equal(await el('.range input').first().inputValue(),'5');
   await click(selector('cat','armour.boots'));
   await el('#term').fill('移速');await click('.quick');
   assert.equal(await el('.range input').first().inputValue(),'35');
   await click(selector('cat','accessory.ring'));
   await click(selector('rarity','unique'));
   await click('[data-do="picker"]');
   await el('#findbase').fill('Dream Fragments');
   await click('#options .grid button');
   assert((await el('.unique').innerText()).includes('Dream Fragments'));
   await p.keyboard.press('Escape');
   await el('dialog').waitFor({state:'hidden'});
   await click('#launch');
   assert((await el('.unique').innerText()).includes('Dream Fragments'));
   if(!preview){
     const n=await context.newPage();
     await n.goto('https://www.pathofexile.com/trade/search/Standard');
     assert.equal(await n.locator('#poe-quick-filter-edge').count(),0);
   }
   assert.deepEqual(errors,[]);
   console.log('PASS',preview?'local preview':'Edge extension (mock page)',requests.length);
 } finally {await context.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
