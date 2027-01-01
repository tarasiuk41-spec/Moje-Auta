// Optional real-browser test: set PLAYWRIGHT_MODULE to existing playwright package
// and CHROMIUM_EXECUTABLE to Chromium if not managed by Playwright.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url), {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=fileURLToPath(new URL('../',import.meta.url));
const base='/Moje-Auta/';
const currentCache=(await readFile(path.join(root,'sw.js'),'utf8')).match(/const CACHE = '([^']+)'/)[1];
assert.notEqual(currentCache,'moje-auta-v15');
const files=new Set(['index.html','garage-main.js','garage-ui.css','garage-ocr.mjs','weekly-client.mjs','weekly-check.mjs','manifest.webmanifest','sw.js','icon-192.png','icon-512.png','kokpit-samochod.png','kokpit-mazda.png']);
let old=true,oldRef='12576eff893ccd46cc69aa23baa2a110d002d3fb';
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost'),file=url.pathname===base?'index.html':url.pathname.slice(base.length);
 if(!url.pathname.startsWith(base)||!files.has(file)){res.writeHead(404).end();return;}
 try{const data=old?execFileSync('git',['show',oldRef+':'+file],{cwd:root,maxBuffer:40*1024*1024}):await readFile(path.join(root,file));
 res.writeHead(200,{'Cache-Control':'no-cache','Content-Type':file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.png')?'image/png':file.endsWith('.css')?'text/css; charset=utf-8':file.endsWith('.webmanifest')?'application/manifest+json':'text/javascript; charset=utf-8'});res.end(data);}
 catch(e){res.writeHead(500).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+base;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});
const key='moje-auta:garage:v1';
const fixture={version:1,theme:'light',selectedId:'test-car',vehicles:[{id:'test-car',make:'Test',model:'Auto',year:2017,engine:'',vin:'',registration:'',mileage:10000,mileageDate:'2026-11-01',technical:'',oc:'',ac:'',hasLpg:true,tankStart:'',tankDue:'',records:[{id:'old-service',type:'oil',title:'',code:'',category:'',date:'2026-10-01',mileage:9800,cost:10000,note:'',oilViscosity:'5W-30',oilModel:'Test',filters:['Oleju'],scope:'',intervalKm:10000,intervalMonths:12,parts:[]}],shelf:[{id:'old-part',name:'Filtr',code:'TEST',category:'Eksploatacja',quantity:1,note:''}],readings:[{date:'2026-11-01',mileage:10000}]}]};
try{
 for(const width of [320,390,1280]){
  old=true;oldRef=width===390?'e485557f4d5cc4a0d0d6ee0a52a7892b2155efd4':'12576eff893ccd46cc69aa23baa2a110d002d3fb';
  const oldCache=width===390?'moje-auta-v16':'moje-auta-v15';const context=await browser.newContext({viewport:{width,height:800},isMobile:width<600,hasTouch:width<600});
  await context.route('**/*',route=>new URL(route.request().url()).origin===new URL(url).origin?route.continue():route.abort());
  await context.addInitScript(({key,fixture})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(fixture));},{key,fixture});
  const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await p.waitForFunction(()=>navigator.serviceWorker.controller!==null);
  assert.ok((await p.evaluate(()=>caches.keys())).includes(oldCache));
  assert.equal(await p.locator('#side-nav').getByText('Tankowania').count(),width===390?1:0);
  old=false;await p.reload();
  await p.waitForFunction(()=>!!document.querySelector('#side-nav a[href="#tankowania"]'));
  await p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();});
  await p.waitForFunction(async ([cache,previous])=>{const keys=await caches.keys();return keys.includes(cache)&&!keys.includes(previous)},[currentCache,oldCache]);
  assert.deepEqual(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),fixture);
  await p.locator(width<600?'#mobile-nav a[href="#tankowania"]':'#side-nav a[href="#tankowania"]').click();
  await p.getByRole('heading',{name:'Tankowania',exact:true}).waitFor();
  const fill=async(fuel,day,odo,l,cost,full=true)=>{
    await p.getByRole('button',{name:'Dodaj tankowanie',exact:true}).click();
    await p.getByRole('radio',{name:fuel}).check();
    await p.locator('#dialog input[name=date]').fill(day);
    await p.locator('#dialog input[name=mileage]').fill(String(odo));
    await p.locator('#dialog input[name=liters]').fill(String(l));
    await p.locator('#dialog input[name=cost]').fill(String(cost));
    if(!full)await p.locator('#dialog input[name=full]').uncheck();
    await p.getByRole('button',{name:'Zapisz tankowanie'}).click();
    await p.waitForFunction(()=>!document.querySelector('#dialog').open);
  };
  await fill('LPG','2026-11-02',10000,40,120);
  assert.equal((await p.locator('.stat').nth(0).locator('strong').textContent()).trim(),'—');
  await fill('PB','2026-11-02',10000,30,180);
  await fill('LPG','2026-11-05',10200,10,30,false);
  await fill('LPG','2026-11-10',10500,25,75);
  await fill('PB','2026-11-10',10500,5,30);
  assert.equal(await p.locator('.stat').nth(0).locator('strong').textContent(),'7,00 l/100 km');
  assert.equal(await p.locator('.stat').nth(1).locator('strong').textContent(),'1,00 l/100 km');
  await p.locator('article.record').filter({hasText:'25,00 l'}).getByRole('button',{name:'Edytuj tankowanie'}).click();
  assert.ok(await p.getByRole('radio',{name:'LPG'}).isChecked());
  await p.locator('#dialog input[name=liters]').fill('30');
  await p.getByRole('button',{name:'Zapisz tankowanie'}).click();
  await p.waitForFunction(()=>!document.querySelector('#dialog').open);
  assert.equal(await p.locator('.stat').nth(0).locator('strong').textContent(),'8,00 l/100 km');
  assert.equal(await p.locator('.stat').nth(1).locator('strong').textContent(),'1,00 l/100 km');
  assert.ok(await p.locator('article.record').count()===5);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.locator(width<600?'#mobile-nav a[href="#koszty"]':'#side-nav a[href="#koszty"]').click();
  await p.getByText('Paliwo LPG',{exact:true}).waitFor();
  assert.ok(await p.getByText('Paliwo PB',{exact:true}).isVisible());
  assert.match(await p.locator('.vehicle-costs .stat').first().textContent(),/535,00/);
  const stored=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  assert.equal(stored.vehicles[0].refuels.length,5);assert.equal(stored.vehicles[0].mileage,10500);
  assert.deepEqual(stored.vehicles[0].records,fixture.vehicles[0].records);assert.deepEqual(stored.vehicles[0].shelf,fixture.vehicles[0].shelf);
  // Export a real file and verify it locally; merely preparing a download is not verification.
  const backupKey=key+':backup-status';
  await p.locator(width<600?'#mobile-nav a[href="#ustawienia"]':'#side-nav a[href="#ustawienia"]').click();
  await p.getByText('Brak sprawdzonego pliku.',{exact:false}).waitFor();
  const downloadWait=p.waitForEvent('download');
  await p.getByRole('button',{name:'Eksportuj kopię'}).click();
  const downloaded=await downloadWait;assert.match(downloaded.suggestedFilename(),/^moje-auta-kopia-.*\.json$/);
  const bytes=await readFile(await downloaded.path());
  assert.deepEqual(JSON.parse(bytes.toString('utf8')),stored);
  await p.getByText('Eksport przygotowany. Wskaż zapisany plik',{exact:false}).waitFor();
  const before=await p.evaluate(k=>localStorage.getItem(k),key);
  await p.locator('#backup-verify-file').setInputFiles({name:'kopia.json',mimeType:'application/json',buffer:bytes});
  await p.getByText('Test odtworzenia w pamięci zakończony pomyślnie.',{exact:false}).waitFor();
  assert.match(await p.locator('#dialog').textContent(),/tankowań: 5/);
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),before);
  await p.locator('#dialog button[type=submit]').click();
  await p.getByText('Kopia sprawdzona, zgodna z bieżącymi danymi.',{exact:false}).waitFor();
  const meta=await p.evaluate(k=>localStorage.getItem(k),backupKey);
  const {exported,verified}=JSON.parse(meta);
  assert.equal(verified.sha,exported.sha);assert.match(verified.sha,/^[0-9a-f]{64}$/);
  await p.locator('#backup-verify-file').setInputFiles({name:'zla.json',mimeType:'application/json',buffer:Buffer.from('bad')});
  await p.getByText('Test kopii nieudany.',{exact:false}).waitFor();
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),before);
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),backupKey),meta);

  // Restore to a new isolated browser origin storage: never the existing garage.
  const isolated=await browser.newContext({viewport:{width,height:800},isMobile:width<600,hasTouch:width<600});
  await isolated.route('**/*',route=>new URL(route.request().url()).origin===new URL(url).origin?route.continue():route.abort());
  await isolated.addInitScript(key=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({version:1,theme:'light',selectedId:null,vehicles:[]}));},key);
  const r=await isolated.newPage(); await r.goto(url+'#ustawienia');
  // Explicit whole-garage replace in an empty synthetic context.
  await r.locator('#backup-file').setInputFiles({name:'kopia.json',mimeType:'application/json',buffer:bytes});
  await r.getByRole('heading',{name:'Podgląd scalenia kopii',exact:true}).waitFor();
  await r.locator('#restore-entire-copy').click();
  await r.getByRole('button',{name:'Zastąp garaż',exact:true}).click();
  await r.waitForFunction(()=>!document.querySelector('#dialog').open);
  assert.deepEqual(await r.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),stored);
  // Import the same file twice; no duplicated fuel, service, shelf or readings.
  for(let i=0;i<2;i++){
    await r.locator('#backup-file').setInputFiles({name:'kopia.json',mimeType:'application/json',buffer:bytes});
    await r.getByRole('button',{name:'Scal kopię',exact:true}).click();
    await r.waitForFunction(()=>!document.querySelector('#dialog').open);
    assert.deepEqual(await r.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),stored);
  }
  await isolated.close();
  // Change a harmless setting to confirm the reminder, then reset it and validate status again.
  await p.getByRole('button',{name:'Włącz tryb ciemny',exact:true}).first().click();
  await p.getByText('Kopia nie odpowiada bieżącym danym.',{exact:false}).waitFor();
  await p.getByRole('button',{name:'Włącz tryb jasny',exact:true}).first().click();
  await p.getByText('Kopia sprawdzona, zgodna z bieżącymi danymi.',{exact:false}).waitFor();
  assert.deepEqual(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),stored);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));

  await p.locator(width<600?'#mobile-nav a[href="#koszty"]':'#side-nav a[href="#koszty"]').click();
  await p.getByText('Paliwo LPG',{exact:true}).waitFor();
  await context.setOffline(true);await p.reload({waitUntil:'domcontentloaded',timeout:60000});
  await p.getByText('Paliwo LPG',{exact:true}).waitFor();
  assert.deepEqual(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),stored);
  await p.locator(width<600?'#mobile-nav a[href="#ustawienia"]':'#side-nav a[href="#ustawienia"]').click();
  await p.getByText('Kopia sprawdzona, zgodna z bieżącymi danymi.',{exact:false}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS',width,'px: old service worker/data migrated, LPG/PB full/partial, costs, local backup export/verification/isolated restore/merge, offline, storage unchanged');
  await context.close();
 }
}finally{await browser.close();server.close()}
