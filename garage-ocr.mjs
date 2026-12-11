const VERSION='6.0.1';
const MAIN='https://cdn.jsdelivr.net/npm/tesseract.js@'+VERSION+'/dist/tesseract.min.js';
const WORKER='https://cdn.jsdelivr.net/npm/tesseract.js@'+VERSION+'/dist/worker.min.js';
const CORE='https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0';
const LANG='https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int';
const limit=9999999;
let loading;

export function parseOdometer(text,minimum=0) {
  const values=new Map();
  let nextLabel=false, miles=false, below=false;
  for(const raw of String(text??'').normalize('NFKC').split(/\r?\n/)){
    let line=raw.trim();
    if(!line)continue;
    const label=/\b(?:odo(?:meter)?|przebieg)\b/i.test(line), explicit=label||nextLabel;
    nextLabel=label&&!/\d/.test(line);
    if(explicit&&/\btrip\b/i.test(line))line=line.split(/\btrip\b/i)[0];
    if(/\btrip\b|\bkm\s*\/\s*h\b|\bmph\b|[:%°/]/i.test(line))continue;
    if(/\b(?:mi|miles?|mil)\b/i.test(line)){miles=true;continue;}
    const withKm=/\bkm\b/i.test(line);
    for(const match of line.split(/\s{2,}/).flatMap(part=>part.match(/\d(?:[0-9.,' ]*\d)?/g)||[])){
      const token=match.trim();
      // Separators are accepted only in full groups of three; reject trip decimals.
      if(!/^\d{1,7}$/.test(token)&&!/^\d{1,3}([ .,' ])\d{3}(?:\1\d{3})*$/.test(token)) continue;
      const digits=token.replace(/[^0-9]/g,'');
      if(digits.length>7||(digits.length<3&&!explicit&&!withKm))continue;
      const km=Number(digits);
      if(!Number.isSafeInteger(km)||km>limit)continue;
      if(km<minimum){below=true;continue}
      const priority=explicit?2:withKm?1:0;
      values.set(km,Math.max(priority,values.get(km)??0));
    }
  }
  const candidates=[...values].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).map(([value])=>value);
  return {candidates,miles,below,autoFill:!miles&&!below&&candidates.length===1};
}

function engine() {
  if(globalThis.Tesseract?.createWorker)return Promise.resolve(globalThis.Tesseract);
  if(!loading)loading=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    const fail=()=>{clearTimeout(timer);script.remove();reject(new Error('Nie udało się pobrać modułu odczytu. Sprawdź internet lub uzupełnij dane ręcznie.'));};
    const timer=setTimeout(fail,18000);
    script.src=MAIN;
    script.integrity='sha384-r1ru3tcf6FhnCFR4B7pIFG+BhFF9LlFtz/P1y4pblWn3AGs9y3lBx5SKLNf4+rED';
    script.crossOrigin='anonymous';
    script.onload=()=>{if(!globalThis.Tesseract?.createWorker)return fail();clearTimeout(timer);resolve(globalThis.Tesseract)};
    script.onerror=fail;
    document.head.append(script);
  }).catch(error=>{loading=null;throw error;});
  return loading;
}

async function makeCanvas(file) {
  let picture,url;
  try{
    if(globalThis.createImageBitmap){
      try{picture=await createImageBitmap(file,{imageOrientation:'from-image'});}catch{}
    }
    if(!picture){
      url=URL.createObjectURL(file);
      picture=new Image();picture.src=url;
      await picture.decode();
    }
    const w=picture.naturalWidth??picture.width,h=picture.naturalHeight??picture.height;
    if(!w||!h)throw Error();
    const scale=Math.min(1800/Math.max(w,h),1.75);
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
    const ctx=canvas.getContext('2d',{alpha:false});
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(picture,0,0,canvas.width,canvas.height);
    return canvas;
  }catch{throw new Error('Nie udało się otworzyć zdjęcia. Spróbuj JPG lub PNG.');}
  finally {picture?.close?.();if(url)URL.revokeObjectURL(url);}
}

async function recognizePhoto(file,{signal,onStatus=()=>{},modeNames,parse,useResult,timeoutMessage}){
  if(!file?.size||file.size>20*1024*1024)
    throw new Error('Wybierz zdjęcie o rozmiarze do 20 MB.');
  if(file.type&&!['image/jpeg','image/png','image/webp','image/avif','image/heic','image/heif'].includes(file.type))
    throw new Error('Wybierz zdjęcie w formacie JPG, PNG lub WebP.');
  signal?.throwIfAborted();
  const canvas=await makeCanvas(file);
  let worker, timer, rejectStopped, stopped=false;
  const stop=()=>{worker?.terminate().catch(()=>{});};
  const cancelled=()=>{stopped=true;stop();rejectStopped?.(new DOMException('Odczyt przerwany.','AbortError'));};
  signal?.throwIfAborted();
  const cancelledPromise=new Promise((_,reject)=>{rejectStopped=reject;});
  signal?.addEventListener('abort',cancelled,{once:true});
  try {
    const job=async()=>{
      const lib=await engine();
      signal?.throwIfAborted();
      worker=await lib.createWorker('eng',1,{workerPath:WORKER,corePath:CORE,langPath:LANG,
        logger:m=>{if(m.status==='recognizing text'&&!signal?.aborted)onStatus(Math.round(m.progress*100));},
        errorHandler:()=>{}});
      if(stopped){stop();throw new DOMException('Odczyt przerwany.','AbortError');}
      signal?.throwIfAborted();
      const votes=[];
      for(const name of modeNames){
        const mode=lib.PSM[name];
        await worker.setParameters({tessedit_pageseg_mode:mode});
        const {data}=await worker.recognize(canvas);
        signal?.throwIfAborted();
        const reading=parse(data.text);
        votes.push({...reading,confidence:Number(data.confidence)||0});
        if(useResult(reading))break;
      }
      const result=votes.at(-1);
      return result;
    };
    return await Promise.race([job(),cancelledPromise,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error(timeoutMessage)),55000);
    })]);
  } finally{
    clearTimeout(timer);
    signal?.removeEventListener('abort',cancelled);
    stopped=true;stop();
    canvas.width=1;canvas.height=1;
  }
}


export async function recognizeOdometer(file,minimum,options={}){
  const result=await recognizePhoto(file,{...options,modeNames:['SPARSE_TEXT','SINGLE_LINE'],
    parse:text=>parseOdometer(text,minimum),useResult:r=>r.candidates.length||r.miles||r.below,
    timeoutMessage:'Odczyt trwa zbyt długo. Spróbuj bliższego zdjęcia albo wpisz przebieg ręcznie.'});
  return {...result,autoFill:result.autoFill&&result.confidence>=50};
}

const foldInvoice=s=>s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/ł/g,'l');
const invoiceServices=[
  [/wymian\w* olej\w*|serwis olejowy/i,'Wymiana oleju'],
  [/wymian\w* filtrow? oleju|filtr oleju/i,'Filtr oleju'],
  [/wymian\w* filtrow? powietrza|filtr powietrza/i,'Filtr powietrza'],
  [/wymian\w* filtrow? kabinow\w*|filtr kabinow\w*/i,'Filtr kabinowy'],
  [/wymian\w* klockow? hamulc\w*|klocki hamulc\w*/i,'Klocki hamulcowe'],
  [/wymian\w* tarcz\w* hamulc\w*|tarcze hamulc\w*/i,'Tarcze hamulcowe'],
  [/serwis (?:instalacji )?lpg/i,'Serwis LPG'],
  [/wymian\w* opon|montaz opon/i,'Wymiana opon'],
  [/geometri[ai] kol|ustawieni\w* zbieznosci/i,'Geometria kół'],
  [/wymian\w* rozrzadu/i,'Wymiana rozrządu'],
  [/serwis klimatyzacji|obslug\w* klimatyzacji/i,'Serwis klimatyzacji'],
  [/badanie techniczne|przeglad techniczny/i,'Badanie techniczne'],
  [/diagnostyka komputerowa/i,'Diagnostyka komputerowa']
];
function isoInvoiceDates(s){
  const matches=s.matchAll(/(?<![\d.\/-])(?:(\d{4})[.\/-](\d{1,2})[.\/-](\d{1,2})|(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4}))(?![\d.\/-])/g);
  return [...matches].map(m=>{
    const [y,mo,d]=m[1]?[m[1],m[2],m[3]]:[m[6],m[5],m[4]];
    const iso=y+'-'+mo.padStart(2,'0')+'-'+d.padStart(2,'0');
    const t=new Date(iso);
    return +y>=2000&&+y<=2200&&!Number.isNaN(+t)&&t.toISOString().slice(0,10)===iso?iso:null;
  }).filter(Boolean);
}
function invoiceAmounts(s){
  return [...s.matchAll(/(?<![\d,.+-])((?:\d{1,3}(?:[ .]\d{3})+|\d+)[,.]\d{2})(?![\d,.%])/g)]
    .map(m=>Math.round(Number(m[1].replace(/(?<=\d)[ .](?=\d{3}(?:[ .]|[,.]))/g,'').replace(/\s/g,'').replace(',','.'))*100))
    .filter(n=>Number.isSafeInteger(n)&&n>=0&&n<=999999999);
}

export function parseInvoice(text) {
  const lines=String(text??'').normalize('NFKC').split(/\r?\n/).map(x=>foldInvoice(x.replace(/[^\S\n]+/g,' ').trim())).filter(Boolean);
  const dates=new Map(), amounts=new Map(), titles=new Set();
  const foreign=/\b(?:eur|usd|gbp|chf|czk|nok|sek|dkk|huf|cad|aud|jpy|uah)\b|[€£$]/;
  const pln=/\b(?:pln|zl)\b/;
  const anyForeign=lines.some(x=>foreign.test(x)), foreignOnly=anyForeign&&!lines.some(x=>pln.test(x));
  const corrective=lines.some(x=>/^(?:faktura (?:vat )?korygujaca|korekta faktury|nota korygujaca)\b/.test(x));
  const dateLabels=/data (?:wykonania(?: uslugi)?|sprzedazy|wystawienia)|wykonano dnia|wystawiono dnia/g;
  const twoLine=(lines,i,label,found)=>{
    if(found.length||!lines[i+1]||lines[i].replace(label,'').replace(/[:. -]/g,''))return found;
    return /^\d|^(?:pln|zl)\s+\d/i.test(lines[i+1]) ? null : found;
  };
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    const labels=[...line.matchAll(dateLabels)];
    for(let j=0;j<labels.length;j++){
      const m=labels[j], label=/wystaw/.test(m[0])?'Data wystawienia':'Data sprzedaży/usługi';
      let found=isoInvoiceDates(line.slice(m.index+m[0].length,labels[j+1]?.index));
      if(labels.length===1&&twoLine(lines,i,dateLabels,found)===null)found=isoInvoiceDates(lines[i+1]);
      for(const date of found)if(!dates.has(date)||label==='Data sprzedaży/usługi')dates.set(date,label);
    }
    const label=/\b(?:lacznie do zaplaty|razem do zaplaty|kwota do zaplaty|do zaplaty|wartosc faktury brutto|razem brutto|suma brutto|ogolem brutto)\b/;
    const simpleTotal=/^(?:razem|suma|ogolem)\s*:/;
    const clearAmount=s=>!foreign.test(s)&&(!anyForeign||pln.test(s))&&!/(?:^|\s)-\s*\d/.test(s);
    if(!corrective&&!foreignOnly&&!/\b(?:pozostalo|rata|zaliczka|zwrot|korekta|vat w tym)\b/.test(line)){
      const pattern=label.test(line)?label:simpleTotal.test(line)&&pln.test(line)?simpleTotal:null;
      if(pattern&&clearAmount(line)){
        let found=invoiceAmounts(line.slice(line.search(pattern)).replace(pattern,''));
        if(twoLine(lines,i,pattern,found)===null&&clearAmount(lines[i+1]))found=invoiceAmounts(lines[i+1]);
        if(pattern!==simpleTotal||found.length===1)
          for(const cents of found)amounts.set(cents,/do zaplaty/.test(line)?'Do zapłaty':'Suma brutto');
      }
    }
    if(!/^\s*(?:uwagi|notatka|nip|adres|nazwa klienta)\b/.test(line)){
      for(const [pattern,title] of invoiceServices)if(pattern.test(line))titles.add(title);
    }
  }
  return {dates:[...dates].map(([value,label])=>({value,label})),amounts:[...amounts].map(([value,label])=>({value,label})),titles:[...titles],foreignOnly};
}
export function recognizeInvoice(file,options={}){
  return recognizePhoto(file,{...options,modeNames:['AUTO','SPARSE_TEXT'],parse:parseInvoice,
    useResult:r=>r.dates.length||r.amounts.length||r.titles.length||r.foreignOnly,
    timeoutMessage:'Odczyt trwa zbyt długo. Zrób wyraźniejsze zdjęcie albo wpisz dane ręcznie.'});
}
