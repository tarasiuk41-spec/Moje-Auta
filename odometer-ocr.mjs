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
    const fail=()=>{clearTimeout(timer);script.remove();reject(new Error('Nie udało się pobrać modułu odczytu. Sprawdź internet lub wpisz przebieg ręcznie.'));};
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

export async function recognizeOdometer(file,minimum,{signal,onStatus=()=>{}}={}){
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
      for(const mode of [lib.PSM.SPARSE_TEXT,lib.PSM.SINGLE_LINE]){
        await worker.setParameters({tessedit_pageseg_mode:mode});
        const {data}=await worker.recognize(canvas);
        signal?.throwIfAborted();
        const reading=parseOdometer(data.text,minimum);
        votes.push({...reading,confidence:Number(data.confidence)||0});
        // Don't let a second pass override explicit ambiguity or read the same photo as km after finding miles.
        if(reading.candidates.length||reading.miles||reading.below)break;
      }
      const result=votes.at(-1);
      return {...result,autoFill:result.autoFill&&result.confidence>=50};
    };
    return await Promise.race([job(),cancelledPromise,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error('Odczyt trwa zbyt długo. Spróbuj bliższego zdjęcia albo wpisz przebieg ręcznie.')),55000);
    })]);
  } finally{
    clearTimeout(timer);
    signal?.removeEventListener('abort',cancelled);
    stopped=true;stop();
    canvas.width=1;canvas.height=1;
  }
}
