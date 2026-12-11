import test from 'node:test';
import assert from 'node:assert/strict';
import {parseInvoice} from '../garage-ocr.mjs';

test('offers labelled document dates, explicit gross PLN total and known service',()=>{
  const text='Data wystawienia: 11.12.2026  Data sprzedaży: 10.12.2026\nWymiana oleju silnikowego\nSuma netto 1 000,00 PLN\nVAT 234,56\nDo zapłaty: 1 234,56 PLN';
  assert.deepEqual(parseInvoice(text),{
    dates:[{value:'2026-12-11',label:'Data wystawienia'},{value:'2026-12-10',label:'Data sprzedaży/usługi'}],
    amounts:[{value:123456,label:'Do zapłaty'}],titles:['Wymiana oleju'],foreignOnly:false
  });
});

test('scans labelled values on the next line, preserves conflicting amounts, rejects invalid date',()=>{
  const x=parseInvoice('Data wykonania usługi:\n2026-12-03\nData wystawienia: 31.02.2026\nRazem brutto:\nPLN 1.234,56\nDo zapłaty: 934,56\nWymiana opon\nGeometria kół');
  assert.deepEqual(x.dates,[{value:'2026-12-03',label:'Data sprzedaży/usługi'}]);
  assert.deepEqual(x.amounts.map(a=>a.value),[123456,93456]);
  assert.deepEqual(x.titles,['Wymiana opon','Geometria kół']);
});

test('does not confuse item prices, due dates, foreign currency or refunds with invoice data',()=>{
  assert.deepEqual(parseInvoice('Termin płatności 2026-12-31\nVAT 123,45\nNumer zamówienia 1.234,56').dates,[]);
  for(const sample of ['Wartość netto 900,00 PLN\nVAT 207,00 PLN','Do zapłaty: 500,00 EUR','Do zapłaty: - 500,00 PLN','Faktura VAT korygująca\nDo zapłaty: 100,00 PLN','Razem: 350,00 PLN 400,00 PLN']){
    assert.deepEqual(parseInvoice(sample).amounts,[],sample);
  }
  assert.equal(parseInvoice('Do zapłaty: 500,00 EUR').foreignOnly,true);
  assert.deepEqual(parseInvoice('Razem: 59,90 PLN').amounts,[{value:5990,label:'Suma brutto'}]);
});

test('quick form scan only inserts acknowledged fields, preserving edits',async()=>{
  const {readFileSync}=await import('node:fs');
  const js=readFileSync(new URL('../garage-main.js',import.meta.url),'utf8');
  const start=js.indexOf('function mountInvoicePhoto(){');
  const end=js.indexOf('\nfunction recordForm(',start);
  assert.ok(start>=0&&end>start);
  const buttons=[];
  const node=()=>({listeners:{},value:'',addEventListener(key,fn){this.listeners[key]=fn;},setCustomValidity(){},click(){this.listeners.click?.();}});
  const options={replaceChildren(){buttons.length=0;},append(x){buttons.push(x);},get childElementCount(){return buttons.length;}};
  const status={textContent:''};
  const elements=Object.fromEntries(['date','title','cost'].map(name=>[name,Object.assign(node(),{name})]));
  elements.date.value='2026-12-11';
  const picture=Object.assign(node(),{files:[{size:2000,type:'image/jpeg'}]});
  const nodes={'#invoice-status':status,'#invoice-candidates':options,'#invoice-camera':node(),'#invoice-pick':node(),
    '#invoice-camera-file':node(),'#invoice-picture-file':picture};
  const form=Object.assign(node(),{isConnected:true,elements,querySelector:key=>nodes[key]});
  const modal=Object.assign(node(),{open:true,querySelector:()=>form});
  let answer;
  const scan=()=>new Promise(resolve=>{answer=resolve;});
  const fn=new Function('$','document','formattedDate','money','scan',js.slice(start,end)
    .replace("await import('./garage-ocr.mjs?v=photo-1')","{recognizeInvoice:scan}")+'\nreturn mountInvoicePhoto;');
  fn(()=>modal,{createElement:()=>node()},x=>x,x=>String(x),scan)();
  picture.listeners.change();
  elements.cost.value='29,00';
  form.listeners.input({target:elements.cost});
  answer({dates:[{value:'2026-12-10',label:'Data sprzedaży'}],amounts:[{value:40000,label:'Do zapłaty'}],
    titles:['Wymiana oleju'],confidence:75,foreignOnly:false});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(buttons.length,3);
  assert.equal(elements.date.value,'2026-12-11');
  assert.equal(elements.title.value,'');
  buttons[0].click();buttons[1].click();buttons[2].click();
  assert.equal(elements.date.value,'2026-12-10');
  assert.equal(elements.cost.value,'29,00');
  assert.equal(elements.title.value,'Wymiana oleju');
  modal.listeners.close();
  elements.title.value='';
  buttons[2].click();
  assert.equal(elements.title.value,'');
});
