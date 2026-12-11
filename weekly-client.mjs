import {digestSchedule,digestCalendar,weeklyIssues,nextDigestDays} from './weekly-check.mjs';
const APP=new URL('./',import.meta.url);
const APP_ORIGIN='https://tarasiuk41-spec.github.io';
const SERVER='https://moje-gniazdko.tarasiuk41.workers.dev';
const ALERTS=SERVER+'/api/moje-auta/alerts';
const GRANT='moje-auta:weekly-grant:v1', DRAFT='moje-auta:weekly-connecting:v1';
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const parse=(storage,key)=>{try{return JSON.parse(storage.getItem(key)||'null')}catch{return null}};
const store=(storage,key,value)=>{try{value?storage.setItem(key,JSON.stringify(value)):storage.removeItem(key);return true}catch{return false}};
const valid=g=>/^[a-f0-9]{64}$/.test(g?.token||'')&&Number.isSafeInteger(g.expires)&&g.expires>Date.now();
const bound=()=>location.origin===APP_ORIGIN&&APP.pathname==='/Moje-Auta/';
const supported=()=>bound()&&isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;

export function createWeeklyUI({getVehicles,taskFor,carName,download,formatDate,formatLimit}) {
  let grant=parse(localStorage,GRANT),draft=parse(sessionStorage,DRAFT);
  let state=null, working=false, polling=false, pendingSave=false, lastPlan='', lastInspect=0;
  let message='', timer, latestRoot, drawState=null;
  const schedule=()=>digestSchedule(getVehicles(),taskFor);
  const credentials=()=>valid(grant)?grant.token:null;
  function paint(details=false){
    if(details&&drawState)drawState();
    if(!latestRoot?.isConnected)return;
    const online=supported(),token=credentials();
    const status=latestRoot.querySelector('[data-weekly-status]');
    status.textContent=message||(!online?'W tym trybie użyj pliku kalendarza. Powiadomienia systemowe wymagają wersji online i obsługiwanej przeglądarki.':
      !token?'Połącz raz z usługą powiadomień. Do serwera trafi tylko lista poniedziałków i liczba spraw, bez danych aut.':
      !state?'Sprawdzam połączenie z powiadomieniami…':state.enabled?
        'Powiadomienia włączone. W poniedziałek o 08:00 dostaniesz alert tylko wtedy, gdy jest coś do sprawdzenia.':
        state.ready?'Połączono. Włącz powiadomienia na tym urządzeniu.':'Powiadomienia są chwilowo niedostępne.');
    for(const action of ['connect','enable','test','stop','calendar']){
      const button=latestRoot.querySelector('[data-weekly="'+action+'"]');
      button.hidden=!(action==='calendar'||online&&(action==='connect'?!token:action==='enable'?!!token&&state?.ready&&!state?.enabled:state?.enabled));
      button.disabled=working||action==='calendar'&&!schedule().length;
    }
  }
  async function api(action,fields){
    const token=credentials();
    if(!token)throw Error('Najpierw połącz powiadomienia.');
    const headers={Authorization:'Bearer '+token};
    if(action)headers['Content-Type']='application/json';
    const response=await fetch(ALERTS,{method:action?'POST':'GET',headers,credentials:'omit',cache:'no-store',
      signal:AbortSignal.timeout(16000),body:action?JSON.stringify({action,...fields}):undefined});
    const result=await response.json().catch(()=>null);
    if(response.status===401&&grant?.token===token){
      grant=null;state=null;store(localStorage,GRANT,null);
      throw Error('Połączenie wygasło. Połącz ponownie, żeby wysyłać nowe przypomnienia.');
    }
    if(!response.ok||!result)throw Error(result?.error||'Usługa powiadomień jest niedostępna. Spróbuj ponownie.');
    return result;
  }
  async function inspect(){
    if(!supported()||!credentials()||working)return;
    lastInspect=Date.now();
    working=true;paint();
    try {state=await api();message='';}
    catch(e){message=e.message;}
    finally {working=false;paint();if(state?.enabled)sync();}
  }
  function queuePoll(){
    clearTimeout(timer);
    if(draft&&!document.hidden)timer=setTimeout(poll,2600);
  }
  async function poll(){
    if(!draft||polling||document.hidden)return;
    const active=draft;
    if(active.until<=Date.now()){
      draft=null;store(sessionStorage,DRAFT,null);message='Połączenie nie zostało potwierdzone. Możesz spróbować ponownie.';paint();return;
    }
    polling=true;
    try{
      const response=await fetch(SERVER+'/api/moje-auta/exchange',{method:'POST',
        headers:{'Content-Type':'application/json'},credentials:'omit',cache:'no-store',
        signal:AbortSignal.timeout(11000),body:JSON.stringify({verifier:active.verifier})});
      if(active!==draft||response.status===202||response.status>=500)return;
      const result=await response.json().catch(()=>null);
      if(!response.ok||!valid(result)){
        draft=null;store(sessionStorage,DRAFT,null);message=result?.error||'Nie udało się potwierdzić połączenia.';paint();return;
      }
      if(!store(localStorage,GRANT,{token:result.token,expires:result.expires})){
        message='Przeglądarka nie pozwala zapisać ustawienia powiadomień.';paint();return;
      }
      grant={token:result.token,expires:result.expires};
      draft=null;store(sessionStorage,DRAFT,null);message='';state=null;lastPlan='';await inspect();
    }catch{}
    finally{polling=false;queuePoll();}
  }
  async function connect(){
    if(!supported()||credentials()||working)return;
    const popup=window.open('about:blank','_blank');
    if(!popup){message='Przeglądarka zablokowała nowe okno. Zezwól na jego otwarcie i spróbuj ponownie.';paint();return;}
    popup.opener=null;
    try{
      const verifier=hex(crypto.getRandomValues(new Uint8Array(32)));
      const proof=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
      draft={verifier,until:Date.now()+10*60000};
      store(sessionStorage,DRAFT,draft);
      popup.location.replace(SERVER+'/moje-auta-connect#proof='+proof);
      message='Zatwierdź dostęp w otwartym oknie i wróć tutaj. Nie trzeba udostępniać danych aut.';paint();queuePoll();
    }catch{popup.close();message='Nie udało się otworzyć bezpiecznego połączenia.';paint();}
  }
  const register=async()=>{
    const reg=await navigator.serviceWorker.getRegistration(APP.href)||await navigator.serviceWorker.register(new URL('./sw.js',APP),{scope:APP.pathname});
    return reg.active?reg:await navigator.serviceWorker.ready;
  };
  const decode=key=>Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  async function enable(){
    if(!supported()||working||!state?.ready||!credentials())return;
    working=true;paint();
    try{
      if(await Notification.requestPermission()!=='granted')throw Error('Przeglądarka nie ma zgody na powiadomienia. Zmień ją w ustawieniach witryny.');
      const config=state.publicKey?state:await api();
      if(!config?.publicKey)throw Error('Serwer nie udostępnił klucza powiadomień.');
      const reg=await register(),key=decode(config.publicKey);
      let subscription=await reg.pushManager.getSubscription();
      const old=subscription?.options?.applicationServerKey;
      if(old&&(old.byteLength!==key.length||new Uint8Array(old).some((b,i)=>b!==key[i]))){
        await subscription.unsubscribe();subscription=null;
      }
      subscription??=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      const plan={weeks:schedule()};
      await api('save',{subscription:subscription.toJSON(),plan});
      lastPlan=JSON.stringify(plan);state={...config,enabled:true};
      message=plan.weeks.length?'Włączono. Na telefon trafi tylko zbiorcza liczba spraw.':'Włączono. Na razie nie ma spraw do zgłoszenia.';
    }catch(e){message=e.message;}
    finally{working=false;paint();}
  }
  async function sync(){
    if(!supported()||!credentials()||!state?.enabled)return;
    const plan={weeks:schedule()},key=JSON.stringify(plan);
    if(lastPlan===key)return;
    if(working){pendingSave=true;return;}
    working=true;paint();
    try{
      const sub=await (await register()).pushManager.getSubscription();
      if(!sub){message='Odtwórz zgodę: wyłącz i włącz powiadomienia na tym urządzeniu.';return;}
      await api('save',{subscription:sub.toJSON(),plan});lastPlan=key;
      message=plan.weeks.length?'Plan zapisany. Alert tylko w tygodniu ze sprawami do sprawdzenia.':'Nie ma spraw. Aplikacja nie wyśle alertu.';
    }catch(e){message='Nie zapisano nowego planu. '+e.message;}
    finally{
      working=false;paint();
      if(pendingSave){pendingSave=false;queueMicrotask(sync);}
    }
  }
  async function stop(){
    if(working||!credentials())return;
    working=true;paint();
    try{
      await api('stop');
      const sub=await (await navigator.serviceWorker.getRegistration(APP.href))?.pushManager.getSubscription();
      try{await sub?.unsubscribe();}catch{}
      state={...state,enabled:false};lastPlan='';
      message='Wyłączono powiadomienia na tym urządzeniu.';
    }catch(e){message=e.message;}
    finally{working=false;paint();}
  }
  async function test(){
    if(working||!state?.enabled)return;
    working=true;paint();
    try{await api('test');message='Serwer przyjął próbę. Sprawdź powiadomienia systemowe.';}
    catch(e){message=e.message;}
    finally{working=false;paint();}
  }
  function calendar(){
    const body=digestCalendar(schedule());
    if(body)download(body,'text/calendar;charset=utf-8','moje-auta-sprawy-tygodnia.ics');
  }
  const actions={connect,enable,test,stop,calendar};
  function insert(root,settings){
    const box=document.createElement('section');
    box.className='panel weekly-panel';
    const h=document.createElement('h2');
    h.textContent='Sprawy tygodnia';
    box.append(h);
    const note=document.createElement('p');box.append(note);
    const list=document.createElement('ul');list.className='weekly-list';box.append(list);
    drawState=()=>{
      const [date]=nextDigestDays(),issues=weeklyIssues(getVehicles(),taskFor,date),names=[];
      list.replaceChildren();
      note.textContent=issues.length?'Najbliższy poniedziałek, '+formatDate(date)+': '+issues.length+' do sprawdzenia.'
        :'Najbliższy poniedziałek: nie ma spraw do sprawdzenia.';
      for(const issue of issues.slice(0,8)){
        const li=document.createElement('li');
        li.textContent=carName(issue.car)+' · '+issue.name+(issue.limit?' · '+formatLimit(issue.limit):'');
        list.append(li);names.push(issue.key);
      }
      if(issues.length>names.length){const li=document.createElement('li');li.textContent='I jeszcze '+(issues.length-names.length)+'.';list.append(li);}
    };
    if(settings){
      const p=document.createElement('p');p.className='form-note';p.dataset.weeklyStatus='';p.setAttribute('role','status');
      box.append(p);
      const opts=document.createElement('div');opts.className='weekly-actions';
      for(const [a,label] of Object.entries({connect:'Połącz powiadomienia',enable:'Włącz na tym urządzeniu',stop:'Wyłącz',test:'Wyślij próbne',calendar:'Pobierz plik kalendarza'})){
        const btn=document.createElement('button');btn.type='button';btn.className='button';btn.dataset.weekly=a;
        btn.textContent=label;btn.onclick=actions[a];opts.append(btn);
      }
      box.append(opts);
      const reminder=document.createElement('p');reminder.className='form-note';
      reminder.textContent='Plan odświeża się po otwarciu aplikacji lub zmianie danych. Eksport kalendarza to kopia planu z chwili pobrania.';
      box.append(reminder);
      latestRoot=box;
    }else{
      const a=document.createElement('a');a.className='button';a.href='#ustawienia';a.textContent='Ustawienia powiadomień';box.append(a);
      latestRoot=null;
    }
    root.append(box);paint(true);
  }
  let inserted;
  function afterRender(root,page){
    inserted?.remove();inserted=null;
    if(page==='kokpit'||page==='ustawienia'){insert(root,page==='ustawienia');inserted=root.querySelector('.weekly-panel');}
    if(!supported())return;
    if(credentials()&&!state&&Date.now()-lastInspect>30000)inspect();
    else if(state?.enabled)sync();
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){queuePoll();if(state?.enabled)sync();else if(credentials()&&Date.now()-lastInspect>30000)inspect();}});
  window.addEventListener('online',()=>{if(state?.enabled)sync();else if(credentials())inspect();});
  const tick=setInterval(()=>{if(!document.hidden){paint(true);if(state?.enabled)sync();}},600000);
  if(draft)queuePoll();
  return {afterRender};
}
