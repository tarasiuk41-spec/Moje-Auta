'use strict';

const STORAGE_KEY = 'moje-auta:garage:v1';
const BACKUP_STATE_KEY = STORAGE_KEY + ':backup-status';
const TYPES = {
  oil: {name:'Serwis olejowy', icon:'oil', color:'green'},
  lpg: {name:'Serwis LPG', icon:'flame', color:'blue'},
  repair: {name:'Naprawy i części', icon:'wrench', color:'yellow'}
};
const CATEGORIES = ['Zawieszenie','Hamulce','Silnik','Elektryka','Nadwozie','Eksploatacja','Instalacja LPG','Inne'];
const FILTERS = ['Oleju','Powietrza','Kabinowy','Paliwa'];
// WMI assignments from NHTSA vPIC and the Škoda manufacturer guide.
const WMI_BY_MAKE = {
  'Alfa Romeo':'ZAR', Audi:'WAU WUA', BMW:'WBA WBS WBY 5UX', Cadillac:'1G6', Chevrolet:'1G1 1GC',
  Ferrari:'ZFF', Fiat:'ZFA', Ford:'1FA 1FT 3FA WF0', Honda:'1HG JHL JHM SHH', Jaguar:'SAJ',
  Kia:'KNA 5XX', 'Land Rover':'SAL', Lotus:'SCC', Mazda:'3MZ JM1 JM3 JMZ', 'Mercedes-Benz':'W1K WDC WDD', MINI:'WMW',
  Opel:'W0L W0V', Peugeot:'VF3', Saab:'YS3', Škoda:'TMB', Tesla:'5YJ 7SA',
  Toyota:'2T1 4T1 5YF JT2 JT3 JTD NMT VNK', Volkswagen:'1VW 3VW WV1 WV2 WV3 WVG WVW', Volvo:'YV1 YV4',
  'Nissan / Infiniti':'1N4 5N1 JN8', 'Nissan / Infiniti / Datsun':'JN1', 'Toyota / Lexus':'5TD',
  'Toyota / Subaru':'JF1 JTM', 'Hyundai / Genesis':'KMH', 'Hyundai / Kia':'KND U5Y',
  'Renault / Eagle':'VF1', 'Mercedes-Benz / Maybach':'WDB', 'Suzuki / Kawasaki':'JSA',
  'Chrysler / Dodge':'2C4', 'Jeep / Dodge / Chrysler':'1C4', 'Dodge / Jeep / Fiat':'3C4'
};
const WMI_MAKES = new Map(Object.entries(WMI_BY_MAKE).flatMap(([make,codes]) =>
  codes.split(' ').map(code => [code,make.split(' / ')])));
const VIN_YEAR_CODES = 'ABCDEFGHJKLMNPRSTVWXY123456789';
const VIN_LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
const VIN_LETTER_VALUES = '12345678123457923456789';
const VIN_WEIGHTS = [8,7,6,5,4,3,2,10,0,9,8,7,6,5,4,3,2];
// FCA US LLC Truck / MPV VIN Code Guides for 2019 and 2020, filed with NHTSA.
const CHRYSLER_MINIVANS = {
  2019:{A:'Pacifica L',B:'Pacifica Touring L',C:'Pacifica LX',D:'Pacifica Touring',E:'Pacifica Touring L Plus',
    F:'Pacifica Touring Plus',G:'Pacifica Limited',H:'Pacifica Hybrid Touring Plus',K:'Pacifica Hybrid',
    L:'Pacifica Hybrid Touring L',N:'Pacifica Hybrid Limited'},
  2020:{A:'Voyager L',B:'Pacifica Touring L',C:'Voyager LX',D:'Voyager LXI',E:'Pacifica Touring L Plus',
    F:'Pacifica Touring',G:'Pacifica Limited',H:'Pacifica Hybrid Touring',K:'Pacifica Hybrid',
    L:'Pacifica Hybrid Touring L',N:'Pacifica Hybrid Limited',Y:'Pacifica L',Z:'Pacifica LX'}
};
const FCA_2019_UTILITY = [
  {wmi:'1C4',families:['JL','JM'],make:'Jeep',model:'Cherokee',engines:{N:'2.0 Turbo I4',B:'2.4 I4',X:'3.2 V6'}},
  {wmi:'1C4',families:['JE','JF'],make:'Jeep',model:'Grand Cherokee',
    engines:{G:'3.6 V6',M:'3.0 V6 Turbodiesel',T:'5.7 V8',9:'6.2 V8 Supercharged',J:'6.4 V8'}},
  {wmi:'1C4',families:['JX'],make:'Jeep',model:'Wrangler',engines:{N:'2.0 Turbo I4',G:'3.6 V6'}},
  {wmi:'1C4',families:['DH','DJ'],make:'Dodge',model:'Durango',engines:{G:'3.6 V6',T:'5.7 V8',J:'6.4 V8'}},
  {wmi:'2C4',families:['DG'],make:'Dodge',model:'Grand Caravan',engines:{G:'3.6 V6'}},
  {wmi:'3C4',families:['DC','DD'],make:'Dodge',model:'Journey',engines:{B:'2.4 I4',G:'3.6 V6'}},
  {wmi:'3C4',families:['JC','JD'],make:'Jeep',model:'Compass',engines:{B:'2.4 I4'}}
];
// Mazda service bulletins and Mazda's VIN pattern entries in NHTSA vPIC.
const MAZDA_ENGINES = {
  pe:'2.0 SKYACTIV-G benzyna (155 hp)', py:'2.5 SKYACTIV-G benzyna (184 hp)'
};
const MAZDA3_BN_VARIANTS = {
  K7:['Sport','hatchback','pe'], U7:['Sport','sedan','pe'],
  L3:['Touring','hatchback','py'], V3:['Touring','sedan','py',2018],
  L7:['Touring','hatchback','pe',2017], V7:['Touring','sedan','pe',2017],
  M3:['Grand Touring','hatchback','py'], W3:['Grand Touring','sedan','py']
};
const MAZDA_2018_LINES = {
  JM1:{DK:'CX-3',GL:'6',ND:'MX-5'}, JM3:{KF:'CX-5',TC:'CX-9'}
};
const MAZDA_2018_VARIANTS = {
  JM1GL1VM:['6 Touring','2.5 SKYACTIV-G benzyna (187 hp)'],
  JM1NDAD7:['MX-5 Grand Touring','2.0 SKYACTIV-G benzyna (155 hp)'],
  JM3KFBCM:['CX-5 Touring','2.5 SKYACTIV-G benzyna (187 hp)'],
  JM3TCBCY:['CX-9 Touring','2.5 SKYACTIV-G Turbo benzyna']
};
const PAGES = [
  ['kokpit','Kokpit','Kokpit','dashboard'], ['dziennik','Dziennik serwisu','Dziennik','wrench'],
  ['tankowania','Tankowania','Paliwo','fuel'], ['polka','Moja półka','Półka','box'], ['koszty','Podsumowanie kosztów','Koszty','wallet'],
  ['ustawienia','Ustawienia','Ustawienia','settings']
];
const ICONS = {
  fuel:'<path d="M3 21h12M5 21V4h8v17M6 6h6v6H6M13 14h2l2 3h2a2 2 0 0 0 2-2V8l-3-3m3 6h-3V8"/>',
  car:'<path d="m5 11 1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11M5 11h14a2 2 0 0 1 2 2v4H3v-4a2 2 0 0 1 2-2ZM5 17v2m14-2v2M7 14h2m6 0h2"/>',
  dashboard:'<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
  wrench:'<path d="M14.8 6.3 18 3a5.3 5.3 0 0 0-6.9 6.9l-7.8 7.8a2.1 2.1 0 0 0 3 3l7.8-7.8A5.3 5.3 0 0 0 21 6l-3.3 3.2Z"/>',
  box:'<path d="m12 3 9 5v8l-9 5-9-5V8l9-5Zm0 9v9m0-9 9-4m-9 4L3 8m4.5-2.5L17 10"/>',
  wallet:'<path d="M20 8V6a2 2 0 0 0-2-2H6a3 3 0 0 0 0 6h13a2 2 0 0 1 2 2v5a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7m18 6h-5a2 2 0 0 0 0 4h5m-4-2h.01"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M20 12a8 8 0 0 0-.2-1.7l2-1.5-2-3.5-2.3.9a8 8 0 0 0-2.9-1.7L14.3 2h-4.6l-.3 2.5a8 8 0 0 0-2.9 1.7l-2.3-.9-2 3.5 2 1.5a8 8 0 0 0 0 3.4l-2 1.5 2 3.5 2.3-.9a8 8 0 0 0 2.9 1.7l.3 2.5h4.6l.3-2.5a8 8 0 0 0 2.9-1.7l2.3.9 2-3.5-2-1.5A8 8 0 0 0 20 12Z"/>',
  shield:'<path d="M12 22s7-3.3 7-10V5l-7-3-7 3v7c0 6.7 7 10 7 10Z"/><path d="m9 12 2 2 4-4"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  moon:'<path d="M20.8 14A8.9 8.9 0 1 1 10 3.2 7 7 0 0 0 20.8 14Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19"/>',
  gauge:'<path d="M5 19a9 9 0 1 1 14 0H5Zm7-4 4-5m-9 4h1m8 2h1m-5-9v1"/>',
  oil:'<path d="M3 9h4l2 2h7l3-4h3l-4 9H8L3 13Zm6 2V7m-2 0h5m8 11c0 1.4 2 1.4 2 0 0-.5-1-1.7-1-1.7s-1 1.2-1 1.7Z"/>',
  flame:'<path d="M12 22a7 7 0 0 0 7-7c0-4-2.7-6.6-4-8 .1 2-1 3-2 3 .2-3-1.4-5.9-3-8 .3 4-1.8 6.8-3.6 9A7 7 0 0 0 12 22Zm0 0c-2.4 0-3.5-1.6-3.5-3.3 0-1.5 1.7-3.2 3.5-5 1.8 1.8 3.5 3.5 3.5 5 0 1.7-1.1 3.3-3.5 3.3Z"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-12 5 2 2 4-4"/>',
  edit:'<path d="m15 5 4 4M4 20l4.4-.8L20 7.6a2.7 2.7 0 1 0-3.8-3.8L4.6 15.4 4 20Z"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  download:'<path d="M12 3v12m-4-4 4 4 4-4m-12 5v4h16v-4"/>',
  upload:'<path d="M12 16V4m-4 4 4-4 4 4M4 16v4h16v-4"/>',
  trash:'<path d="M3 6h18M5 6l1 14h12l1-14M9 6V3h6v3m-5 4v6m4-6v6"/>',
  list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert:'<path d="m12 3 10 18H2L12 3Zm0 6v4m0 4h.01"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  check:'<path d="m5 12 4 4L19 6"/>'
};

const $ = selector => document.querySelector(selector);
const icon = name => '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const number = new Intl.NumberFormat('pl-PL', {useGrouping:'always'});
const currency = new Intl.NumberFormat('pl-PL', {style:'currency',currency:'PLN'});
const dateFormat = new Intl.DateTimeFormat('pl-PL', {day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const km = value => number.format(value) + ' km';
const money = cents => currency.format(cents / 100);
const pad = value => String(value).padStart(2, '0');
const localDate = (date = new Date()) => date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
const dateValue = value => new Date(value + 'T00:00:00Z');
const formattedDate = value => value ? dateFormat.format(dateValue(value)) : '—';
const dayDistance = (from, to) => Math.round((dateValue(to) - dateValue(from)) / 86400000);
const id = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);

function shiftDays(value, days) {
  const date = dateValue(value);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0,10);
}

function shiftMonths(value, months) {
  const date = dateValue(value);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day,lastDay));
  return date.toISOString().slice(0,10);
}

function serviceDefaults(type) {
  return {type, title:'', code:'', category:'', date:localDate(), mileage:0, cost:0, note:'',
    oilViscosity:'', oilModel:'', filters:[], scope:'', intervalKm:0, intervalMonths:0, parts:[]};
}

function demoGarage() {
  const today = localDate();
  const oil = {...serviceDefaults('oil'), id:id(), date:shiftDays(today,-160), mileage:136850, cost:33500,
    oilViscosity:'5W-30', oilModel:'Shell Helix Ultra', filters:['Oleju','Powietrza'], intervalKm:10000, intervalMonths:12};
  const lpg = {...serviceDefaults('lpg'), id:id(), date:shiftDays(today,-263), mileage:134100, cost:21000,
    scope:'Wymiana filtrów fazy lotnej i ciekłej, kontrola szczelności.', intervalKm:10000, intervalMonths:12};
  const repair = {...serviceDefaults('repair'), id:id(), date:shiftDays(today,-33), mileage:141290,
    title:'Klocki hamulcowe', category:'Hamulce', code:'GDB1956', cost:28900};
  const vehicle = {id:id(), demo:true, make:'Škoda', model:'Octavia', year:2017, engine:'1.4 TSI · LPG',
    vin:'', registration:'WX 48217', mileage:142580, mileageDate:shiftDays(today,-2),
    readings:[{date:shiftDays(today,-2), mileage:142580}],
    technical:shiftDays(today,24), oc:shiftDays(today,68), ac:'', hasLpg:true, tankStart:'', tankDue:shiftMonths(today,34),
    records:[oil,lpg,repair], shelf:[
      {id:id(),name:'Filtr oleju',code:'MANN W 712/95',category:'Eksploatacja',quantity:2,note:''},
      {id:id(),name:'Filtr fazy lotnej LPG',code:'FL-03',category:'Instalacja LPG',quantity:1,note:''},
      {id:id(),name:'Świece zapłonowe',code:'NGK 94968',category:'Silnik',quantity:0,note:''}
    ]};
  return {version:1,theme:matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light', selectedId:vehicle.id, vehicles:[vehicle]};
}

const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(+dateValue(value)) && dateValue(value).toISOString().slice(0,10) === value && value >= '1900-01-01' && value <= '2200-12-31';
const str = (value, length = 200) => typeof value === 'string' && value.length <= length;
const int = (value, max) => Number.isInteger(value) && value >= 0 && value <= max;
const hasId = item => item && str(item.id,100) && item.id.length > 0;
const unique = array => new Set(array.map(item => item.id)).size === array.length;
const optionalDate = value => value === '' || validDate(value);

function validRecord(item) {
  return hasId(item) && Object.hasOwn(TYPES,item.type) && str(item.title) && str(item.code) &&
    (item.category === '' || CATEGORIES.includes(item.category)) && validDate(item.date) &&
    (item.mileage === null || int(item.mileage,9999999)) && (item.cost === null || int(item.cost,999999999)) && str(item.note,4000) &&
    str(item.oilViscosity) && str(item.oilModel) && Array.isArray(item.filters) &&
    item.filters.every(filter => FILTERS.includes(filter)) && str(item.scope,4000) &&
    int(item.intervalKm,9999999) && int(item.intervalMonths,120) &&
    (item.type !== 'repair' || Boolean(item.title.trim())) &&
    Array.isArray(item.parts) && item.parts.every(part => part && str(part.name) && part.name.trim() &&
      str(part.code) && int(part.quantity,9999) && part.quantity > 0);
}

function validRefuel(r) {
  return hasId(r) && (r.fuel === undefined || r.fuel === '' || ['LPG','PB'].includes(r.fuel)) &&
    validDate(r.date) && int(r.mileage,9999999) &&
    Number.isFinite(r.liters) && r.liters > 0 && r.liters <= 2000 &&
    (r.cost === null || int(r.cost,999999999)) &&
    typeof r.full === 'boolean' && (r.missed === undefined || typeof r.missed === 'boolean');
}
function validVehicle(vehicle) {
  return hasId(vehicle) && str(vehicle.make) && vehicle.make.trim() && str(vehicle.model) && vehicle.model.trim() &&
    (vehicle.nickname === undefined || str(vehicle.nickname,80)) &&
    int(vehicle.year,2200) && (vehicle.year === 0 || vehicle.year >= 1886) &&
    ['engine','vin','registration'].every(key => str(vehicle[key])) &&
    int(vehicle.mileage,9999999) && optionalDate(vehicle.mileageDate) &&
    (vehicle.readings === undefined || (Array.isArray(vehicle.readings) && vehicle.readings.every(reading =>
      reading && validDate(reading.date) && int(reading.mileage,9999999)))) &&
    ['technical','oc','ac','tankStart','tankDue'].every(key => optionalDate(vehicle[key])) &&
    typeof vehicle.hasLpg === 'boolean' && (vehicle.demo === undefined || typeof vehicle.demo === 'boolean') &&
    (vehicle.refuels === undefined || (Array.isArray(vehicle.refuels) && vehicle.refuels.every(validRefuel) && unique(vehicle.refuels))) &&
    Array.isArray(vehicle.records) && vehicle.records.every(validRecord) && unique(vehicle.records) &&
    Array.isArray(vehicle.shelf) && vehicle.shelf.every(item => hasId(item) && str(item.name) && item.name.trim() &&
      str(item.code) && (item.category === '' || CATEGORIES.includes(item.category)) &&
      int(item.quantity,9999) && str(item.note,4000)) && unique(vehicle.shelf);
}

function unpack(value) {
  if (!value || value.version !== 1 || !['dark','light'].includes(value.theme) ||
      !Array.isArray(value.vehicles) || !value.vehicles.every(validVehicle) || !unique(value.vehicles) ||
      (value.vehicles.length ? !value.vehicles.some(vehicle => vehicle.id === value.selectedId) : value.selectedId !== null)) {
    throw new Error('Plik nie zawiera prawidłowej kopii zapasowej Moje Auta.');
  }
  return {version:1, theme:value.theme, selectedId:value.selectedId, vehicles:value.vehicles};
}

// Only backup dates and local SHA-256 fingerprints are stored, never another copy of the garage.
function parseBackupFile(text) {
  const snapshot = unpack(JSON.parse(text.replace(/^\uFEFF/,'')));
  const restored = unpack(JSON.parse(JSON.stringify(snapshot)));
  if (JSON.stringify(restored) !== JSON.stringify(snapshot)) throw new Error('Błąd odtworzenia.');
  return restored;
}
const backupCounts = snapshot => snapshot.vehicles.reduce((n,v) => ({
  vehicles:n.vehicles+1, records:n.records+v.records.length, parts:n.parts+v.shelf.length,
  refuels:n.refuels+(v.refuels||[]).length, readings:n.readings+(v.readings||[]).length
}),{vehicles:0,records:0,parts:0,refuels:0,readings:0});
async function backupFingerprint(snapshot) {
  if (!globalThis.crypto?.subtle) return null;
  try {
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(unpack(snapshot))));
    return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
  } catch {return null;}
}
function readBackupState(){
  try{
    const value=JSON.parse(localStorage.getItem(BACKUP_STATE_KEY)||'{}');
    const valid=x=>x&&Number.isFinite(x.time)&&x.time>0&&x.time<=Date.now()&&typeof x.sha==='string'&&/^[a-f0-9]{64}$/.test(x.sha);
    return {exported:valid(value?.exported)?value.exported:null,verified:valid(value?.verified)?value.verified:null};
  }catch{return {exported:null,verified:null};}
}
async function rememberBackup(kind,snapshot,time=Date.now()){
  const sha=await backupFingerprint(snapshot);
  if(!sha)return false;
  try{
    const state=readBackupState();
    if(!state[kind]||state[kind].time<=time)
      localStorage.setItem(BACKUP_STATE_KEY,JSON.stringify({...state,[kind]:{time,sha}}));
    return true;
  }catch{return false;}
}
const backupTime = time=>new Date(time).toLocaleString('pl-PL',{dateStyle:'short',timeStyle:'short'});
async function updateBackupStatus(){
  const target=$('#backup-status'), reminder=$('#backup-reminder'), snapshot=garage;
  if(!target&&!reminder)return;
  const sha=await backupFingerprint(snapshot), state=readBackupState();
  if(snapshot!==garage || (target && !target.isConnected) || (reminder && !reminder.isConnected))return;
  const same=sha&&state.verified?.sha===sha;
  const fresh=same&&Date.now()-state.verified.time<7*86400000;
  if(target){
    const exported=state.exported?'Ostatni przygotowany eksport: '+backupTime(state.exported.time)+'.':'Brak odnotowanego eksportu.';
    const verified=state.verified?'Ostatni sprawdzony plik: '+backupTime(state.verified.time)+'.':'Brak sprawdzonego pliku.';
    const status=bootError?'Najpierw przywróć poprawne dane.':!sha?'Nie można porównać kopii z bieżącymi danymi.':
      same?(fresh?'Kopia sprawdzona, zgodna z bieżącymi danymi.':'Kopia zgodna, ale ma ponad 7 dni.'):
      state.verified?'Kopia nie odpowiada bieżącym danym. Przygotuj i sprawdź nową.':
      sha===state.exported?.sha?'Eksport przygotowany. Wskaż zapisany plik, aby sprawdzić kopię.':'Przygotuj i sprawdź kopię aktualnych danych.';
    target.textContent=exported+' '+verified+' '+status;
  }
  if(reminder){
    reminder.hidden=!(snapshot.vehicles.some(v=>!v.demo)&&!fresh);
    reminder.querySelector('p').textContent=bootError?'Sprawdź istniejącą kopię danych.':same?'Od sprawdzenia kopii minął tydzień.':'Zabezpiecz bieżące dane: wyeksportuj kopię i sprawdź zapisany plik.';
  }
}
function exportGarageBackup(){
  if(bootError){toast('Najpierw przywróć poprawne dane. Nie eksportowano pustego garażu.');return;}
  const snapshot=unpack(garage), time=Date.now();
  // Synchronous download from click avoids losing the mobile browser gesture.
  try{exportJson(snapshot,'moje-auta-kopia-'+localDate());}
  catch{toast('Nie udało się przygotować eksportu.');return;}
  rememberBackup('exported',snapshot,time).then(ok=>{
    updateBackupStatus();
    toast(ok?'Eksport przygotowany. Zachowaj plik i wybierz Sprawdź kopię.':'Eksport przygotowany. Nie udało się zapisać stanu kopii.');
  });
}

let garage;
let bootError = '';
let lastStored = null;
try {
  lastStored = localStorage.getItem(STORAGE_KEY);
  garage = lastStored === null ? demoGarage() : unpack(JSON.parse(lastStored));
} catch {
  garage = {...demoGarage(), selectedId:null, vehicles:[]};
  bootError = 'Nie udało się wczytać danych lokalnych. Możesz przywrócić swoją kopię w Ustawieniach.';
}
const activeVehicle = () => garage.vehicles.find(vehicle => vehicle.id === garage.selectedId);
let page = 'kokpit';
let filters = {type:'all', query:''};
let offlineReady = false;
let installPrompt;
let toastTimer;
let dialogSubmit,weeklyUI;

function toast(message) {
  const element = $('#toast');
  element.textContent = message;
  element.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('visible'),4600);
}

function save(next, message) {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored !== lastStored) {
      syncStorage(stored);
      return false;
    }
    const serialized = JSON.stringify(unpack(next));
    localStorage.setItem(STORAGE_KEY,serialized);
    lastStored = serialized;
  } catch {
    toast('Zapis się nie powiódł. Sprawdź dostępne miejsce i ustawienia przeglądarki.');
    return false;
  }
  garage = next;
  bootError = '';
  render();
  if (message) toast(message);
  return true;
}

function saveVehicle(vehicle, message) {
  const vehicles = garage.vehicles.map(item => item.id === vehicle.id ? vehicle : item);
  return save({...garage,vehicles},message);
}

const vehicleModel = vehicle => [vehicle.make,vehicle.model].join(' ');
const vehicleName = vehicle => vehicle.nickname || vehicleModel(vehicle);
const recordName = record => record.type === 'repair' ? record.title : TYPES[record.type].name;
const partLabel = part => part.name + (part.code ? ' · ' + part.code : '') + ' × ' + part.quantity;
const sortRecords = (a,b) => b.date.localeCompare(a.date) || (b.mileage ?? -1) - (a.mileage ?? -1);
const refuelsOf = vehicle => vehicle.refuels || [];
const fuelLabel = fuel => ['LPG','PB'].includes(fuel) ? fuel : 'Nieoznaczone';
const fuelNumber = new Intl.NumberFormat('pl-PL',{minimumFractionDigits:2,maximumFractionDigits:2});
function fuelSegments(refuels) {
  const sorted=[...refuels].sort((a,b)=>a.date.localeCompare(b.date)||a.mileage-b.mileage);
  const state=new Map(),results=[];let prior=-1;
  for(const entry of sorted){
    if(!['LPG','PB'].includes(entry.fuel)||entry.mileage<prior)for(const x of state.values())x.broken=true;
    prior=entry.mileage;
    if(!['LPG','PB'].includes(entry.fuel))continue;
    const x=state.get(entry.fuel)||{start:null,liters:0,cost:0,known:true,broken:false};state.set(entry.fuel,x);
    x.liters+=entry.liters;
    if(entry.cost===null)x.known=false;else x.cost+=entry.cost;
    if(entry.missed)x.broken=true;
    if(!entry.full)continue;
    const distance=x.start?entry.mileage-x.start.mileage:0;
    if(distance>0&&!x.broken)results.push({id:entry.id,fuel:entry.fuel,date:entry.date,distance,liters:x.liters,l100:x.liters*100/distance,cost:x.known?x.cost:null});
    x.start=entry;x.liters=0;x.cost=0;x.known=true;x.broken=false;
  }
  return results;
}
function fuelSummary(refuels,fuel){
  const purchases=refuels.filter(r=>fuelLabel(r.fuel)===fuel),segs=fuelSegments(refuels).filter(s=>s.fuel===fuel);
  const distance=segs.reduce((n,s)=>n+s.distance,0);
  const liters=segs.reduce((n,s)=>n+s.liters,0);
  return {fuel,purchases,segs,distance,liters:purchases.reduce((n,r)=>n+r.liters,0),
    cost:purchases.reduce((n,r)=>n+(r.cost??0),0),costMissing:purchases.some(r=>r.cost===null),
    average:distance?liters*100/distance:null, costPer100:distance&&segs.every(s=>s.cost!==null)?segs.reduce((n,s)=>n+s.cost,0)*100/distance:null};
}
const nextMileage = record => record.intervalKm && record.mileage !== null ? record.mileage + record.intervalKm : null;
const daysLabel = value => number.format(Math.abs(value)) + (Math.abs(value) === 1 ? ' dzień' : ' dni');
const amountLabel = (value, unit) => unit === 'km' ? km(Math.abs(value)) : daysLabel(value);
const badge = (text,color='') => '<span class="badge ' + color + '">' + esc(text) + '</span>';
const pictogram = (name,color='',style='tile-icon') => '<span class="' + style + ' ' + color + '">' + icon(name) + '</span>';

function button(label, action, glyph, style = '', entryId = '', description = label) {
  return '<button type="button" class="button ' + style + '" data-action="' + action + '"' +
    (entryId ? ' data-id="' + esc(entryId) + '"' : '') + ' aria-label="' + esc(description) + '" title="' + esc(description) + '">' +
    (glyph ? icon(glyph) : '') + (style.includes('icon-button') ? '' : '<span>' + esc(label) + '</span>') + '</button>';
}

function heading(title, description, actions = '', thumbnail = title === 'Kokpit' ? 'kokpit-samochod.png' : '') {
  const headingContent = thumbnail ?
    '<img class="dashboard-thumbnail" src="./' + esc(thumbnail) + '" alt="' + esc(title) + '" width="224" height="106">' : esc(title);
  return '<div class="page-heading"><div><h1>' + headingContent + '</h1>' + (description ? '<p>' + esc(description) + '</p>' : '') +
    '</div>' + (actions ? '<div class="heading-actions">' + actions + '</div>' : '') + '</div>';
}

function section(title, detail = '') {
  return '<div class="section-heading"><h2>' + esc(title) + '</h2>' + (detail ? '<small>' + esc(detail) + '</small>' : '') + '</div>';
}

function empty(title, message, glyph, actions = '') {
  return '<div class="panel empty">' + pictogram(glyph,'accent') + '<h2>' + esc(title) + '</h2><p>' + esc(message) + '</p>' + actions + '</div>';
}

const MILEAGE_STALE_DAYS = 30;
const USAGE_HISTORY_DAYS = 90;

function mileageUsage(vehicle,today=localDate()) {
  const date = vehicle.mileageDate;
  if (!validDate(date) || date > today) return {status:'insufficient',age:null};
  const age = dayDistance(date,today);
  if (age > MILEAGE_STALE_DAYS) return {status:'stale',age};
  if (!Number.isSafeInteger(vehicle.mileage) || vehicle.mileage < 0) return {status:'insufficient',age};
  const points = new Map();
  for (const point of [...(vehicle.records || []),...(vehicle.readings || [])]) {
    const {date:when,mileage} = point;
    if (!validDate(when) || when >= date || !Number.isSafeInteger(mileage) || mileage < 0 ||
        dayDistance(when,date) > USAGE_HISTORY_DAYS) continue;
    points.set(when,Math.max(points.get(when) ?? mileage,mileage));
  }
  const movingRates = [];
  let newerDate = date, newerMileage = vehicle.mileage, maxSpan = 0;
  for (const [when, mileage] of [...points].sort((a,b) => b[0].localeCompare(a[0]))) {
    const elapsed = dayDistance(when,newerDate), delta = newerMileage - mileage;
    // Do not infer use across a counter reset or an implausible jump.
    if (delta < 0 || delta / elapsed > 1000) break;
    newerDate = when;
    newerMileage = mileage;
    const span = dayDistance(when,date), distance = vehicle.mileage - mileage;
    if (span < 14 || distance < 20) continue;
    movingRates.push(distance / span);
    maxSpan = span;
  }
  if (!movingRates.length) return {status:'insufficient',age};
  const sorted = movingRates.sort((a,b)=>a-b);
  const mid = Math.floor(sorted.length / 2);
  const km = sorted.length % 2 ? sorted[mid] : (sorted[mid-1] + sorted[mid]) / 2;
  // Observed variation plus a margin, not a statistical confidence interval.
  return {status:'measured',age,km,span:maxSpan,low:Math.min(km * .8,sorted[0]),high:Math.max(km * 1.2,sorted.at(-1))};
}

function mileageForecast(remaining,usage) {
  if (remaining <= 0 || usage.status !== 'measured') return null;
  const earliest = Math.max(0,Math.floor(remaining / usage.high - usage.age));
  const latest = Math.max(0,Math.ceil(remaining / usage.low - usage.age));
  const days = Math.max(0,remaining / usage.km - usage.age);
  return {earliest,latest,days};
}

function forecastLabel(forecast) {
  if (!forecast) return '';
  const {earliest,latest} = forecast;
  if (latest === 0) return 'Próg może być już osiągnięty: sprawdź licznik';
  if (earliest >= 365) return 'Prognoza: ponad rok';
  if (latest <= 7) return 'Prognoza: w ciągu tygodnia';
  const low = Math.floor(earliest / 7), high = Math.ceil(latest / 7);
  if (latest > 365) return low > 0 ? 'Prognoza: od ok. ' + low + ' tyg. do ponad roku' : 'Prognoza: duża rozbieżność, sprawdź licznik';
  return low ? 'Prognoza: ok. ' + low + '–' + high + ' tyg.' : 'Prognoza: do ok. ' + high + ' tyg.';
}

function dateDeadline(date, today, interval = 0) {
  return date ? {value:dayDistance(today,date),unit:'days',date,interval} : null;
}

function deadlineColor(deadline) {
  if (!deadline) return '';
  const {value,unit,interval,stale} = deadline;
  if (stale && value > 0) return '';
  if (value <= 0 || (interval && value / interval <= .1) || (unit === 'days' && value <= 7)) return 'red';
  if ((interval && value / interval <= .3) || (unit === 'days' && value <= 30)) return 'yellow';
  return 'green';
}

const priority = deadline => deadline.unit === 'days' ? deadline.value :
  deadline.value <= 0 ? -1 : deadline.forecast?.days ?? Infinity;
const deadlineStatus = deadline => !deadline ? 'Brak terminu' : deadline.value < 0 ? 'Po terminie' :
  deadline.value === 0 ? 'Do wykonania' : deadline.stale ? 'Odczyt nieaktualny' : ({green:'W terminie',yellow:'Zbliża się',red:'Pilne'})[deadlineColor(deadline)];
const deadlineValue = deadline => deadline ? amountLabel(deadline.value,deadline.unit) : '—';
const deadlineDetail = deadline => deadline.value < 0 ? deadlineValue(deadline) + ' po terminie' :
  deadline.value === 0 ? 'Termin przypada teraz' : 'Pozostało ' + deadlineValue(deadline);

function serviceDeadline(vehicle,type,today,usage) {
  const record = vehicle.records.filter(item => item.type === type).sort(sortRecords)[0];
  if (!record) return {limits:[], next:null, color:''};
  const targetDate = record.intervalMonths ? shiftMonths(record.date,record.intervalMonths) : '';
  const targetKm = nextMileage(record);
  const limits = [];
  if (targetKm !== null && Number.isSafeInteger(vehicle.mileage) && validDate(vehicle.mileageDate) && vehicle.mileageDate <= today) {
    const remaining = targetKm - vehicle.mileage;
    limits.push({value:remaining,unit:'km',target:targetKm,interval:record.intervalKm,measuredAt:vehicle.mileageDate,
      stale:usage.status === 'stale',forecast:mileageForecast(remaining,usage)});
  }
  if (targetDate) limits.push(dateDeadline(targetDate,today,dayDistance(record.date,targetDate)));
  if (!limits.length) return {limits,next:null,color:'',hasRecord:true};
  limits.sort((a,b) => priority(a) - priority(b));
  const visibleProgressLimits = limits.filter(limit => !limit.stale || limit.value <= 0);
  const progress = visibleProgressLimits.length ? Math.min(100,Math.max(0,...visibleProgressLimits.map(limit => 100 * (1 - limit.value / limit.interval)))) : null;
  const colors = limits.map(deadlineColor);
  return {limits,next:limits[0],color:colors.includes('red') ? 'red' : colors.includes('yellow') ? 'yellow' : colors.includes('green') ? 'green' : '',progress,hasRecord:true};
}

function vehicleTaskPlan(vehicle,today=localDate()) {
  const usage = mileageUsage(vehicle,today);
  const oil = serviceDeadline(vehicle,'oil',today,usage);
  const lpg = serviceDeadline(vehicle,'lpg',today,usage);
  const technical = dateDeadline(vehicle.technical,today);
  const oc = dateDeadline(vehicle.oc,today);
  const ac = dateDeadline(vehicle.ac,today);
  const tank = vehicle.hasLpg ? dateDeadline(vehicle.tankDue,today) : null;
  const insurance = [oc,ac].filter(Boolean).sort((a,b) => a.value - b.value)[0];
  const tasks = [
    {key:'oil',name:'Serwis olejowy',deadline:oil.next,limits:oil.limits,icon:'oil',action:'new-oil'},
    ...(vehicle.hasLpg ? [{key:'lpg',name:'Serwis instalacji LPG',deadline:lpg.next,limits:lpg.limits,icon:'flame',action:'new-lpg'},
      {key:'tank',name:'Ważność butli LPG',deadline:tank,icon:'flame',action:'edit-vehicle'}] : []),
    {key:'technical',name:'Badanie techniczne',deadline:technical,icon:'calendar',action:'edit-vehicle'},
    {key:'oc',name:'Koniec polisy OC',deadline:oc,icon:'shield',action:'edit-vehicle'},
    {key:'ac',name:'Koniec polisy AC',deadline:ac,icon:'shield',action:'edit-vehicle'}
  ].filter(task => task.deadline).map(task => ({...task,limits:task.limits || [task.deadline]}))
    .sort((a,b) => priority(a.deadline) - priority(b.deadline));
  return {usage,oil,lpg,technical,oc,ac,tank,insurance,tasks};
}

function serviceLimitText(limits) {
  const date = limits.find(value => value.unit === 'days'), distance = limits.find(value => value.unit === 'km');
  const distanceText = !distance ? '' : distance.value > 0 ?
    'Pozostało ' + km(distance.value) + (distance.stale ? ' wg odczytu z ' + formattedDate(distance.measuredAt) : ' wg ostatniego odczytu') :
    distance.value === 0 ? 'Ostatni odczyt osiągnął próg ' + km(distance.target) :
      'Ostatni odczyt: ' + km(-distance.value) + ' powyżej progu';
  return [date ? 'Termin: ' + formattedDate(date.date) : '',distanceText,forecastLabel(distance?.forecast)].filter(Boolean).join(' · ');
}

function miniProgress(progress,color,label) {
  return '<div class="progress" role="progressbar" aria-label="' + esc(label) +
    '" aria-valuenow="' + Math.round(progress) + '" aria-valuemin="0" aria-valuemax="100"><span class="' + color +
    '" style="width:' + progress + '%"></span></div>';
}

function tile(title,glyph,tint,next,detail,extra = '',progress = '',statusColor = '') {
  const color = statusColor || deadlineColor(next);
  const status = color === 'red' && next?.value > 0 ? 'Pilne' : color === 'yellow' && next?.value > 0 ? 'Zbliża się' : deadlineStatus(next);
  return '<article class="tile" data-status="' + color + '"><div class="tile-top">' + pictogram(glyph,tint) + badge(status,color) +
    '</div><h3>' + esc(title) + '</h3><div class="tile-value" title="' + esc(next ? deadlineDetail(next) : '') + '">' +
    esc(deadlineValue(next)) + '</div><p class="tile-detail">' + esc(detail) + '</p><div class="tile-bottom">' +
    progress + (extra ? '<p class="tile-extra">' + esc(extra) + '</p>' : '') + '</div></article>';
}

function serviceTile(type,service,extra) {
  const info = TYPES[type];
  const detail = serviceLimitText(service.limits) || (service.hasRecord ?
    'Uzupełnij odczyt licznika lub datę i interwał ostatniego serwisu' : 'Dodaj pierwszy wpis w dzienniku');
  return tile(info.name,info.icon,info.color,service.next,detail,extra,
    service.next && service.progress !== null ? miniProgress(service.progress,service.color,'Wykorzystany interwał: ' + info.name) : '',service.color);
}

function gaugeArt() {
  const lines = Array.from({length:31},(_,index) => {
    const angle = (141 + index * 8.6) * Math.PI / 180;
    const radius = index % 5 === 0 ? 93 : 102;
    const point = size => (362 + Math.cos(angle) * size).toFixed(1) + ' ' + (148 + Math.sin(angle) * size).toFixed(1);
    return '<path d="M' + point(radius) + 'L' + point(110) + '" opacity="' + (index % 5 === 0 ? '.83' : '.38') + '"/>';
  }).join('');
  return '<svg class="hero-art" viewBox="0 0 510 196" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">' +
    '<defs><radialGradient id="glow"><stop stop-color="#f59e0b" stop-opacity=".16"/><stop offset="1" stop-color="#f59e0b" stop-opacity="0"/></radialGradient></defs>' +
    '<circle cx="363" cy="111" r="151" fill="url(#glow)"/><g fill="none" stroke="#a2afc2" stroke-width="1">' +
    '<circle cx="362" cy="148" r="130" opacity=".17"/><circle cx="362" cy="148" r="84" opacity=".21"/><circle cx="362" cy="148" r="72" opacity=".12"/>' + lines +
    '<path d="M265 164a99 99 0 0 1 101-115" stroke="#f59e0b" opacity=".64" stroke-width="2.5"/><path d="M128 183h47l15-15h36m-69-27h43l13-10h21m214 48h33l18-18h16M459 87h30l14-14h14" opacity=".22"/>' +
    '</g><path d="M355 151l64-65-51 75Z" fill="#fbbf24" opacity=".67"/><circle cx="362" cy="148" r="10" fill="#ab7030"/><circle cx="362" cy="148" r="4" fill="#ffd886"/></svg>';
}

function dashboard(vehicle) {
  const today = localDate();
  const {usage,oil,lpg,technical,oc,ac,tank,insurance,tasks} = vehicleTaskPlan(vehicle,today);
  const forecastSummary = usage.status === 'measured' ?
    'Tempo jazdy: ok. ' + number.format(Math.round(usage.km * 7)) + ' km/tydz. wg odczytów z ' + daysLabel(usage.span) + '.' :
    usage.status === 'stale' ? 'Odczyt ma ponad 30 dni. Zaktualizuj przebieg, aby wróciła prognoza kilometrowa.' :
    'Bez prognozy kilometrowej: potrzeba co najmniej dwóch wiarygodnych odczytów w odstępie 14 dni.';
  const description = [vehicle.nickname,vehicleModel(vehicle),vehicle.year,vehicle.registration].filter(Boolean).join(' · ');
  const tankText = 'Butla: ' + (tank ? formattedDate(tank.date) : 'wpisz ważność z dokumentu');
  const dated=calendarEvents(vehicle,today);
  const insuranceText = [oc ? 'OC: ' + formattedDate(oc.date) : '',ac ? 'AC: ' + formattedDate(ac.date) : ''].filter(Boolean).join(' · ');
  const isMazda3 = normalize(vehicle.make.trim()) === 'mazda' && /^(?:Mazda\s*)?3(?:[\s(]|$)/i.test(vehicle.model.trim());
  const headingActions = (vehicle.demo ? badge('Dane przykładowe','accent') : '') + button('Edytuj auto','edit-vehicle','edit') + (dated.length ? button('Dodaj terminy do kalendarza','export-calendar','calendar') : '');
  return heading('Kokpit',description,headingActions,isMazda3 ? 'kokpit-mazda.png' : undefined) +
    '<section class="hero" aria-label="Aktualny przebieg">' + gaugeArt() + '<div class="hero-copy"><div class="hero-label">' + icon('gauge') +
    ' Ostatni zapisany przebieg</div><div class="hero-number"><strong>' + number.format(vehicle.mileage) +
    '</strong><span>km</span></div><p>' + (vehicle.mileageDate ? 'Ostatnia aktualizacja: ' + formattedDate(vehicle.mileageDate) : 'Dodaj odczyt licznika') +
    '</p>' + '<p>' + esc(forecastSummary) + '</p>' + '</div><div class="hero-actions">' + button('Dodaj serwis','quick-service','plus','primary') + button('Tankowanie','new-refuel','fuel') + button('Aktualizuj licznik','mileage','gauge') + '</div></section>' +
    section('Spalanie paliwa','Średnia od pełnego do pełnego baku') + fuelCards(vehicle) +
    section('Terminy i przeglądy') + '<div class="tiles">' + serviceTile('oil',oil,'') +
    (vehicle.hasLpg ? serviceTile('lpg',lpg,tankText) : tile('Instalacja LPG','flame','blue',null,'Włącz LPG w danych auta')) +
    tile('Badanie techniczne','calendar','yellow',technical,technical ? formattedDate(technical.date) : 'Ustaw datę w danych auta') +
    tile('Ubezpieczenie OC/AC','shield','green',insurance,insuranceText || 'Ustaw daty w danych auta') + '</div>' +
    section('Najbliższe zadania','Daty i progi są zapisane; prognoza zależy od tempa jazdy.') +
    (tasks.length ? '<ul class="panel task-list">' + tasks.map(task => {
      const {deadline} = task;
      const color = deadlineColor(deadline);
      return '<li>' + pictogram(task.icon,color,'task-icon') + '<span class="task-name"><strong>' + task.name +
        '</strong><small>' + esc(serviceLimitText(task.limits)) + '</small></span>' +
        badge(deadline.stale && deadline.value > 0 ? 'Odczyt nieaktualny' : deadlineDetail(deadline),color) + button((task.action === 'edit-vehicle' ? 'Edytuj termin: ' : 'Dodaj wpis: ') + task.name,task.action,
          task.action === 'edit-vehicle' ? 'edit' : 'plus','icon-button') +
         (dated.some(item=>item.key===task.key) ? button('Dodaj do kalendarza','export-calendar','calendar','icon-button',task.key,'Dodaj do kalendarza: '+task.name) : '') + '</li>';
    }).join('') + '</ul>' : empty('Brak zaplanowanych zadań','Ustaw daty w danych auta lub dodaj wpis serwisowy z interwałem.','calendar'));
}

const normalize = value => String(value).toLocaleLowerCase('pl').normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/ł/g,'l');
const options = (values,current) => values.map(([value,text]) =>
  '<option value="' + esc(value) + '"' + (value === current ? ' selected' : '') + '>' + esc(text) + '</option>').join('');

function journal(vehicle) {
  return heading('Dziennik serwisu',vehicleName(vehicle),button('Dodaj wpis','new-record','plus','primary')) +
    '<div class="toolbar"><label class="search"><span class="sr-only">Szukaj po nazwie lub numerze części</span>' +
    '<input type="search" id="journal-search" placeholder="Szukaj po nazwie lub numerze części" value="' + esc(filters.query) + '"></label>' +
    '<label>Typ wpisu <select id="journal-type">' + options([['all','Wszystkie'],...Object.entries(TYPES).map(([key,value]) => [key,value.name])],filters.type) +
    '</select></label></div><div id="journal-results"></div>';
}

function journalEntry(record) {
  const type = TYPES[record.type];
  const details = [];
  if (record.type === 'oil') {
    details.push([record.oilViscosity,record.oilModel].filter(Boolean).join(' · '));
    if (record.filters.length) details.push('Filtry: ' + record.filters.join(', '));
  }
  if (record.type === 'lpg') details.push(record.scope);
  if (record.type === 'repair') details.push([record.category,record.code].filter(Boolean).join(' · '));
  if (record.type !== 'repair') {
    const targetKm = nextMileage(record);
    const next = [targetKm !== null ? km(targetKm) : '',
      record.intervalMonths ? formattedDate(shiftMonths(record.date,record.intervalMonths)) : ''].filter(Boolean).join(' lub ');
    if (next) details.push('Następny serwis: ' + next);
  }
  if (record.parts.length) details.push('Z półki: ' + record.parts.map(partLabel).join(', '));
  details.push(record.note);
  return '<article class="record">' + pictogram(type.icon,type.color) + '<div class="record-main"><h3>' +
    esc(recordName(record)) + '</h3><div class="record-meta"><time datetime="' + record.date + '">' +
    formattedDate(record.date) + '</time><span>' + (record.mileage === null ? 'Przebieg nieznany' : km(record.mileage)) +
    '</span><strong>' + (record.cost === null ? 'Koszt nieznany' : money(record.cost)) + '</strong></div>' +
    details.filter(Boolean).map(detail => '<p>' + esc(detail) + '</p>').join('') + '</div><div class="row-actions">' +
    button('Edytuj wpis: ' + recordName(record),'edit-record','edit','icon-button',record.id) + '</div></article>';
}

function journalYears(records,filtered) {
  const years = new Map();
  for (const record of records) {
    const year = record.date.slice(0,4);
    if (!years.has(year)) years.set(year,[]);
    years.get(year).push(record);
  }
  const costLabel = filtered ? 'Koszty widocznych wpisów' : 'Znane koszty';
  return [...years].sort(([earlier],[later]) => later.localeCompare(earlier)).map(([year,entries]) => {
    const cost = entries.some(entry => entry.cost !== null) ?
      '<span>' + costLabel + ' <strong>' + money(totalCost(entries)) + '</strong></span>' : '<span>Brak znanych kosztów</span>';
    entries.sort((a,b) => a.date.localeCompare(b.date));
    return '<section class="journal-year" aria-labelledby="journal-' + year + '"><header class="journal-year-header"><h2 id="journal-' +
      year + '">' + year + '</h2>' + cost + '</header><div class="records">' + entries.map(journalEntry).join('') + '</div></section>';
  }).join('');
}

function journalResults() {
  const vehicle = activeVehicle();
  const target = $('#journal-results');
  if (!target || !vehicle) return;
  const query = normalize(filters.query.trim());
  const records = vehicle.records.filter(record => (filters.type === 'all' || record.type === filters.type) &&
    [recordName(record),record.code,record.oilViscosity,record.oilModel,...record.filters,record.scope,record.note,...record.parts.flatMap(part => [part.name,part.code])]
      .some(value => normalize(value).includes(query)));
  target.innerHTML = records.length ? journalYears(records,Boolean(query) || filters.type !== 'all') :
    vehicle.records.length ? empty('Brak pasujących wpisów','Zmień typ wpisu lub wyszukiwaną frazę.','list') :
    empty('Dziennik jest pusty','Dodaj pierwszy serwis, naprawę lub wymianę części.','wrench',button('Dodaj wpis','new-record','plus','primary'));
}

function shelf(vehicle) {
  return heading('Moja półka',vehicleName(vehicle),button('Dodaj część','new-part','plus','primary')) +
    (vehicle.shelf.length ? '<div class="records">' + [...vehicle.shelf].sort((a,b) => a.name.localeCompare(b.name,'pl')).map(part =>
      '<article class="record">' + pictogram('box','accent') + '<div class="record-main"><h2>' + esc(part.name) +
      '</h2><div class="record-meta">' + (part.code ? '<strong>' + esc(part.code) + '</strong>' : '') + '<span>' + esc(part.category) +
      '</span></div><div class="tags">' + (part.quantity ? badge('Na stanie · ' + part.quantity + ' szt.','green') : badge('Ściągawka · 0 szt.')) +
      '</div>' + (part.note ? '<p>' + esc(part.note) + '</p>' : '') + '</div><div class="row-actions">' +
      (part.quantity ? button('Zamontowano','mount-part','check','',part.id) : '') +
      button('Edytuj część: ' + part.name,'edit-part','edit','icon-button',part.id) + '</div></article>').join('') + '</div>' :
      empty('Półka jest pusta','Zapisz numer sprawdzonej części i ilość, którą masz w garażu.','box',button('Dodaj część','new-part','plus','primary')));
}

function fuelCards(vehicle){
  return '<div class="stats">'+['LPG','PB'].map(fuel=>{
    const f=fuelSummary(refuelsOf(vehicle),fuel);
    return '<div class="stat">'+pictogram('fuel',fuel==='LPG'?'blue':'green')+'<p>'+fuel+' • Średnie spalanie</p><strong>'+
      (f.average===null?'—':fuelNumber.format(f.average)+' l/100 km')+'</strong><p>'+
      (f.costPer100===null?'Koszt / 100 km: —':'Koszt / 100 km: '+money(f.costPer100))+'</p>'+
      '<p>'+(f.purchases.length?'Tankowania: '+fuelNumber.format(f.liters)+' l • '+money(f.cost)+(f.costMissing?' (częściowo)':''):'Brak tankowań')+'</p></div>';
  }).join('')+'</div>';
}
function refuelPage(vehicle){
  const rows=refuelsOf(vehicle),byId=new Map(fuelSegments(rows).map(s=>[s.id,s]));
  const unknown=rows.filter(r=>!['LPG','PB'].includes(r.fuel));
  return heading('Tankowania',vehicleName(vehicle),button('Dodaj tankowanie','new-refuel','plus','primary'))+
    fuelCards(vehicle)+'<p class="form-note">Spalanie każdego paliwa liczymy osobno: pełny bak → pełny bak, z tankowaniami częściowymi. Dystans to całkowity przebieg auta, nie kilometry przejechane wyłącznie na LPG lub PB. Nie sumujemy tych dystansów.</p>'+
    (unknown.length?'<p class="form-note">Nieoznaczone tankowania zachowano, ale nie są liczone do spalania. Edytuj wpis i wybierz paliwo.</p>':'')+
    section('Historia tankowań')+(rows.length?'<div class="records">'+[...rows].sort(sortRecords).map(r=>{
      const seg=byId.get(r.id);
      return '<article class="record">'+pictogram('fuel',r.fuel==='LPG'?'blue':'green')+'<div class="record-main"><h3>'+fuelLabel(r.fuel)+' • '+formattedDate(r.date)+'</h3>'+
      '<div class="record-meta"><span>'+km(r.mileage)+'</span><span>'+fuelNumber.format(r.liters)+' l</span><strong>'+(r.cost===null?'bez kwoty':money(r.cost))+'</strong></div>'+
      '<div class="tags">'+badge(r.full?'Do pełna':'Częściowe')+(r.missed?badge('Pominięte tankowanie','yellow'):'')+
      (seg?badge(fuelNumber.format(seg.l100)+' l/100 km','green'):'')+'</div></div><div class="row-actions">'+
      button('Edytuj tankowanie','edit-refuel','edit','',r.id)+'</div></article>';
    }).join('')+'</div>':empty('Brak tankowań','Pierwsze pełne tankowanie wyznacza początek pomiaru. Następne pełne tankowanie tego samego paliwa obliczy spalanie.','fuel',button('Dodaj pierwsze tankowanie','new-refuel','plus','primary')));
}
const totalCost = records => records.reduce((sum,record) => sum + (record.cost ?? 0),0);

function costCards(total,annual,year) {
  const cards = [['Wydatki łącznie',total,'wallet','accent'],['Wydatki w ' + year + ' r.',annual,'calendar','green']];
  return '<div class="stats">' + cards.map(([label,amount,glyph,tint]) => '<div class="stat">' + pictogram(glyph,tint) + '<p>' +
    label + '</p><strong>' + money(amount) + '</strong></div>').join('') + '</div>';
}

function garageCosts(year) {
  const vehicles = garage.vehicles.filter(vehicle => !vehicle.demo);
  const title = section('Cały garaż');
  if (!vehicles.length) return '<section class="garage-costs">' + title +
    '<div class="panel"><p>Dodaj samochód, aby zobaczyć łączne wydatki garażu.</p></div></section>';
  const breakdown = vehicles.map(vehicle => ({
    name:vehicleName(vehicle),total:totalCost([...vehicle.records,...refuelsOf(vehicle)]),
    annual:totalCost([...vehicle.records,...refuelsOf(vehicle)].filter(record => record.date.startsWith(year + '-'))),
    unknown:[...vehicle.records,...refuelsOf(vehicle)].filter(record => record.cost === null).length
  }));
  const total = breakdown.reduce((sum,car) => sum + car.total,0);
  const annual = breakdown.reduce((sum,car) => sum + car.annual,0);
  const unknown = breakdown.reduce((sum,car) => sum + car.unknown,0);
  return '<section class="garage-costs">' + title + costCards(total,annual,year) +
    '<div class="panel garage-breakdown"><table><thead><tr><th scope="col">Samochód</th><th scope="col">Łącznie</th><th scope="col">' + year +
    '</th></tr></thead><tbody>' + breakdown.map(car => '<tr><th scope="row">' + esc(car.name) + '</th><td>' +
      money(car.total) + '</td><td>' + money(car.annual) + '</td></tr>').join('') + '</tbody></table>' +
    (unknown ? '<p>Wpisy bez kwoty (' + number.format(unknown) + ') są pomijane w sumach.</p>' : '') + '</div></section>';
}

function costs(vehicle) {
  const year = localDate().slice(0,4);
  const current = [...vehicle.records,...refuelsOf(vehicle)].filter(record => record.date.startsWith(year + '-'));
  const total = totalCost([...vehicle.records,...refuelsOf(vehicle)]);
  return heading('Podsumowanie kosztów','') + garageCosts(year) +
    '<section class="vehicle-costs"><div class="section-heading"><h2>' + esc(vehicleName(vehicle)) +
    '</h2><div class="row-actions">' + button('CSV','export-csv','download','','','Eksportuj CSV wybranego auta') +
    button('JSON','export-history','download','','','Eksportuj JSON wybranego auta') + '</div></div>' +
    costCards(total,totalCost(current),year) +
    section('Wydatki według rodzaju') + '<div class="panel">' +
    '<div class="cost-row"><span>Rodzaj wydatku</span><strong>Łącznie</strong><strong>' + year + '</strong></div>' +
    Object.entries(TYPES).map(([key,type]) => {
      const overall = totalCost(vehicle.records.filter(record => record.type === key));
      const annual = totalCost(current.filter(record => record.type === key));
      return '<div class="cost-row"><span>' + type.name + '</span><strong>' + money(overall) + '</strong><span class="year-cost">' +
        money(annual) + '</span>' + miniProgress(total ? overall / total * 100 : 0,'','Udział w wydatkach: ' + type.name) + '</div>';
    }).join('') + ['LPG','PB','Nieoznaczone'].filter(f=>refuelsOf(vehicle).some(r=>fuelLabel(r.fuel)===f)).map(f=>{
      const gross=totalCost(refuelsOf(vehicle).filter(r=>fuelLabel(r.fuel)===f));
      const annual=totalCost(refuelsOf(vehicle).filter(r=>fuelLabel(r.fuel)===f&&r.date.startsWith(year+'-')));
      return '<div class="cost-row"><span>Paliwo '+f+'</span><strong>'+money(gross)+'</strong><span class="year-cost">'+money(annual)+'</span>'+
        miniProgress(total?gross/total*100:0,'','Udział w wydatkach: '+f)+'</div>';
    }).join('') + '</div>'+section('Spalanie paliwa')+fuelCards(vehicle)+'</section>';
}

function vehicleManager() {
  return section('Pojazdy w garażu') + (garage.vehicles.length ? '<div class="records">' + garage.vehicles.map(vehicle =>
    '<article class="record">' + pictogram('car','accent') + '<div class="record-main"><h3>' + esc(vehicleName(vehicle)) +
    '</h3><div class="record-meta"><span>' + esc([vehicle.nickname ? vehicleModel(vehicle) : '',vehicle.year,vehicle.registration]
      .filter(Boolean).join(' · ')) + '</span></div>' +
    '<div class="tags">' + (vehicle.id === garage.selectedId ? badge('Wybrane','accent') : '') +
    (vehicle.demo ? badge('Dane przykładowe') : '') + '</div></div><div class="row-actions">' +
    button('Edytuj','edit-vehicle','edit','',vehicle.id,'Edytuj auto: ' + vehicleName(vehicle)) +
    button('Usuń','delete-vehicle','trash','danger',vehicle.id,'Usuń auto: ' + vehicleName(vehicle)) + '</div></article>'
  ).join('') + '</div>' : empty('Garaż jest pusty','Dodaj samochód, aby zapisywać przebieg, serwis i koszty.','car',
    button('Dodaj auto','add-vehicle','plus','primary')));
}

function settings() {
  const localMessage = location.protocol === 'file:' ? 'Uruchom aplikację przez Start.cmd, aby włączyć instalację i działanie offline.' :
    !window.isSecureContext ? 'Do instalacji potrzebny jest lokalny adres urządzenia lub połączenie HTTPS.' :
    !('serviceWorker' in navigator) ? 'Przeglądarka nie udostępnia trybu offline dla tej strony.' :
    offlineReady ? 'Aplikacja jest gotowa do pracy offline na tym urządzeniu.' :
    'Poczekaj na zapisanie plików aplikacji w pamięci przeglądarki.';
  return heading('Ustawienia','Garaż, kopia zapasowa i wygląd') + vehicleManager() + '<div class="settings-grid settings-options">' +
    '<section class="panel"><h2>Kopia zapasowa</h2><p>Plik JSON zawiera auta, odczyty, wpisy, tankowania, stan półek i ustawienia. Zachowaj go poza aplikacją, np. w bezpiecznym folderze na telefonie lub komputerze.</p><p id="backup-status" role="status">Sprawdzam stan kopii…</p><p>Test odtworzenia w pamięci nie zmienia garażu ani nie wysyła danych. Import pokazuje podgląd scalenia; cały garaż zastąpisz tylko po osobnym potwierdzeniu.</p>' +
    '<div class="row-actions">' + button('Eksportuj kopię','export-backup','download','primary') + button('Sprawdź kopię','verify-backup','check') + button('Importuj kopię','import-backup','upload') + '</div></section>' +
    '<section class="panel"><h2>Instalacja i tryb offline</h2><p>' + localMessage + '</p>' +
    (installPrompt ? button('Zainstaluj aplikację','install','download') :
      '<p>Opcji instalacji szukaj w menu przeglądarki. Na iPhonie użyj w Safari opcji „Dodaj do ekranu początkowego”.</p>') + '</section>' +
    '<section class="panel"><h2>Wygląd</h2><p>Aktywny tryb: ' + (garage.theme === 'dark' ? 'ciemny' : 'jasny') + '.</p>' +
    button(garage.theme === 'dark' ? 'Włącz tryb jasny' : 'Włącz tryb ciemny','theme',garage.theme === 'dark' ? 'sun' : 'moon') + '</section>' +
    (garage.vehicles.some(vehicle => vehicle.demo) ? '<section class="panel"><h2>Dane przykładowe</h2><p>Przykładowe auto pozwala obejrzeć kokpit i sprawdzić funkcje przed dodaniem własnego pojazdu.</p>' +
      button('Usuń dane przykładowe','delete-demo','trash','danger') + '</section>' : '') + '</div>';
}

function render() {
  const vehicle = activeVehicle();
  document.documentElement.dataset.theme = garage.theme;
  $('meta[name=theme-color]').content = garage.theme === 'dark' ? '#101827' : '#ffffff';
  document.title = PAGES.find(item => item[0] === page)[1] + ' · Moje Auta — Dziennik Serwisowy';
  for (const [selector,labelIndex] of [['#side-nav',1],['#mobile-nav',2]]) {
    $(selector).innerHTML = (labelIndex === 1 ? '<span class="nav-caption">Garaż</span>' : '') +
      PAGES.map(([key,title,short,glyph]) => '<a href="#' + key + '" class="nav-link"' + (page === key ? ' aria-current="page"' : '') + '>' +
        icon(glyph) + '<span>' + (labelIndex === 1 ? title : short) + '</span></a>').join('');
  }
  $('#vehicle-picker').innerHTML = '<label>' + icon('car') + '<span class="sr-only">Wybrany pojazd</span>' +
    '<select id="vehicle-select"' + (vehicle ? '' : ' disabled') + '>' +
    (vehicle ? options(garage.vehicles.map(item => [item.id,vehicleName(item) + (item.registration ? ' · ' + item.registration : '')]),vehicle.id) :
      '<option>Brak pojazdu</option>') + '</select></label>';
  $('#add-vehicle').innerHTML = icon('plus') + '<span>Dodaj auto</span>';
  $('#theme-button').innerHTML = icon(garage.theme === 'dark' ? 'sun' : 'moon');
  $('#theme-button').title = garage.theme === 'dark' ? 'Włącz tryb jasny' : 'Włącz tryb ciemny';
  $('#theme-button').setAttribute('aria-label',$('#theme-button').title);
  $('#offline-status').textContent = offlineReady ? 'Gotowy do pracy offline' : 'Dane na tym urządzeniu';
  const views = {kokpit:dashboard,dziennik:journal,tankowania:refuelPage,polka:shelf,koszty:costs};
  $('#main').innerHTML = (bootError ? '<p role="alert">' + esc(bootError) + '</p>' : '') +
    (page === 'ustawienia' ? settings() : vehicle ? views[page](vehicle) :
      heading(PAGES.find(item => item[0] === page)[1],'Moje Auta') + empty('Dodaj pierwsze auto',
        'Wybierz markę i model, aby zacząć śledzić przebieg, serwis i koszty.','car',button('Dodaj auto','add-vehicle','plus','primary')));
  if (page === 'kokpit') $('#main .page-heading').insertAdjacentHTML('afterend',
    '<section class="panel" id="backup-reminder" hidden><h2>Kopia danych</h2><p></p><div class="row-actions">'+
    button('Eksportuj kopię','export-backup','download','primary')+button('Sprawdź kopię','verify-backup','check')+'</div></section>');
  updateBackupStatus();
  if (page === 'dziennik') journalResults();
  weeklyUI?.afterRender($('#main'),page);
}

const PLACEHOLDER = {year:0,nickname:'',make:'',model:'',engine:'',vin:'',registration:'',mileage:0,mileageDate:'',technical:'',
  oc:'',ac:'',hasLpg:false,tankStart:'',tankDue:'',records:[],readings:[],shelf:[],refuels:[]};

function field(name,label,value,attributes = '',type = 'text',wide = false) {
  return '<label' + (wide ? ' class="wide"' : '') + '>' + label + '<input name="' + name + '" type="' + type +
    '" value="' + esc(value) + '" ' + attributes + '></label>';
}
const textField = (name,label,value,attributes = '',wide = false) => field(name,label,value,'maxlength="200" ' + attributes,'text',wide);
const numericField = (name,label,value,min,max,attributes = '',step = 1) =>
  field(name,label,value,'min="' + min + '" max="' + max + '" step="' + step + '" inputmode="' + (step === 1 ? 'numeric' : 'decimal') + '" ' + attributes,'number');
const dateField = (name,label,value,attributes = '') =>
  field(name,label,value,'min="1900-01-01" max="2200-12-31" ' + attributes,'date');
const costField = value => field('cost','Koszt [PLN]',value,
  'inputmode="decimal" maxlength="10" pattern="[0-9]{1,7}([.,][0-9]{1,2})?" placeholder="0,00"');
const multiField = (name,label,value,attributes = '') =>
  '<label class="wide">' + label + '<textarea name="' + name + '" maxlength="4000" ' + attributes + '>' + esc(value) + '</textarea></label>';
const selectField = (name,label,values,current,wide = false) =>
  '<label' + (wide ? ' class="wide"' : '') + '>' + label + '<select name="' + name + '">' + options(values,current) + '</select></label>';
const categoryField = current => selectField('category','Kategoria',[['','Wybierz kategorię'],...CATEGORIES.map(category => [category,category])],current);
const dataText = (data,key) => String(data.get(key) ?? '').trim();
const dataNumber = (data,key) => Number(dataText(data,key));
const readData = () => new FormData($('#dialog form'));

function dialog(title,content,onSubmit,{submit='Zapisz',remove=null,danger=false,focus='',hideSubmit=false} = {}) {
  const modal = $('#dialog');
  modal.innerHTML = '<div class="dialog-head"><h2 id="dialog-title">' + esc(title) + '</h2>' +
    button('Zamknij','close-dialog','close','icon-button') + '</div><form><div class="dialog-body">' + content +
    '</div><div class="form-actions">' + (remove ? button('Usuń','dialog-remove','trash','danger') : '') +
    button('Anuluj','close-dialog',null) + '<button type="submit" class="button ' + (danger ? 'danger' : 'primary') + '"' +
    (hideSubmit ? ' hidden disabled' : '') + '>' +
    esc(submit) + '</button></div></form>';
  dialogSubmit = onSubmit;
  modal.querySelector('[data-action=dialog-remove]')?.addEventListener('click',remove);
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  if (focus) modal.querySelector('[name="' + focus + '"]')?.focus();
  else modal.querySelector('[data-action=close-dialog]')?.focus();
}

function confirmAction(title,message,submit,action) {
  dialog(title,'<p>' + esc(message) + '</p>',action,{submit,danger:true});
}

function requireText(name, message) {
  const input = $('#dialog [name="' + name + '"]');
  input.setCustomValidity(message);
  input.reportValidity();
}

function updateReading(vehicle,mileage,date) {
  return {...vehicle,mileage,mileageDate:date,readings:[...(vehicle.readings || []),{date,mileage}]};
}

const normalizeVin = value => value.normalize('NFKC').toUpperCase()
  .replace(/^\s*VIN\s*[:=]\s*/,'').replace(/[\s\p{Dash_Punctuation}\u200B-\u200D\uFEFF]/gu,'');
const isVin = value => /^[A-HJ-NPR-Z0-9]{17}$/.test(value);

function validVinChecksum(vin) {
  const sum = Array.from(vin).reduce((total,character,index) => {
    const value = /^[0-9]$/.test(character) ? Number(character) : Number(VIN_LETTER_VALUES[VIN_LETTERS.indexOf(character)]);
    return total + value * VIN_WEIGHTS[index];
  },0);
  const digit = sum % 11;
  return vin[8] === (digit === 10 ? 'X' : String(digit));
}

function decodeFca(vin,year) {
  const wmi = vin.slice(0,3);
  const family = vin.slice(4,6);
  const engineCode = vin[7];
  if (wmi === '2C4' && family === 'C1') {
    const model = CHRYSLER_MINIVANS[year]?.[vin[6]];
    if (!model) return null;
    const engine = model.includes('Hybrid') ? (engineCode === '7' ? '3.6 V6 PHEV' : '') :
      (engineCode === 'G' ? '3.6 V6 benzyna (287 hp)' : '');
    return {make:'Chrysler',model,engine};
  }
  if (year !== 2019) return null;
  const match = FCA_2019_UTILITY.find(entry => entry.wmi === wmi && entry.families.includes(family));
  return match ? {make:match.make,model:match.model,engine:match.engines[engineCode] || ''} : null;
}

function decodeMazda(vin,year) {
  const wmi = vin.slice(0,3);
  const series = vin.slice(3,5);
  if ((wmi === '3MZ' || wmi === 'JM1') && series === 'BN' && (year === 2017 || year === 2018)) {
    const variant = vin[5] === '1' ? MAZDA3_BN_VARIANTS[vin.slice(6,8)] : null;
    if (variant && (!variant[3] || variant[3] === year)) {
      const [trim,body,engineCode] = variant;
      return {make:'Mazda',model:'3 ' + trim + ' (' + body + ')',engine:MAZDA_ENGINES[engineCode]};
    }
    return {make:'Mazda',model:'3',engine:''};
  }
  if (wmi === '3MZ' || wmi === 'JM1') {
    if (series === 'BM' && year >= 2014 && year <= 2016) return {make:'Mazda',model:'3',engine:''};
    if (series === 'BP' && (year === 2019 || year === 2020)) {
      const matchedEngine = (vin.slice(0,8) === '3MZBPABM' && year === 2019) || (vin.slice(0,8) === '3MZBPBEM' && year === 2020);
      return {make:'Mazda',model:'3',engine:matchedEngine ? '2.5 SKYACTIV-G benzyna (186 hp)' : ''};
    }
  }
  const model = year === 2018 ? MAZDA_2018_LINES[wmi]?.[series] : null;
  if (!model) return null;
  const [trimmedModel,engine] = MAZDA_2018_VARIANTS[vin.slice(0,8)] || [model,''];
  return {make:'Mazda',model:trimmedModel,engine};
}

function decodeVin(vin,useUsRules) {
  const wmi = vin.slice(0,3);
  const makes = WMI_MAKES.get(wmi) || [];
  const octavia = wmi === 'TMB' && vin.slice(6,8) === 'NX';
  const engine = octavia && vin.slice(3,8) === 'JR8NX' ? '1.5 TSI / 110 kW' : '';
  const yearIndex = VIN_YEAR_CODES.indexOf(vin[9]);
  const latestYear = new Date().getFullYear() + 1;
  let years = [];
  const validChecksum = validVinChecksum(vin);
  const standardYear = yearIndex >= 0 ? (/^[A-Z]$/.test(vin[6]) ? 2010 : 1980) + yearIndex : null;
  const mazda = validChecksum && standardYear ? decodeMazda(vin,standardYear) : null;
  const verifiedUsFormat = validChecksum && (useUsRules || /^[1-5]/.test(vin) || Boolean(mazda));
  if (yearIndex >= 0 && verifiedUsFormat) {
    years = [standardYear];
  } else if (yearIndex >= 0 && wmi === 'TMB') {
    years = [2010 + yearIndex,1980 + yearIndex].filter(year => !octavia || year >= 2019);
  }
  const fca = verifiedUsFormat ? decodeFca(vin,years[0]) : null;
  const match = mazda || fca;
  const requiresChecksum = useUsRules || ['1C4','2C4','3C4','3MZ'].includes(wmi);
  return {wmi,makes:match ? [match.make] : makes,model:match?.model || (octavia ? 'Octavia' : ''),
    engine:match?.engine || engine,years:years.filter(year => year <= latestYear),
    usChecksumFailed:requiresChecksum && !validChecksum};
}

function showVinResult() {
  const source = $('#dialog [name=vin]');
  const output = $('#vin-result');
  const vin = normalizeVin(source.value);
  if (!isVin(vin)) {
    output.hidden = false;
    output.textContent = 'Wpisz 17 znaków VIN. Litery I, O i Q są pomijane w standardowym zapisie VIN.';
    source.focus();
    return;
  }
  source.value = vin;
  revealVehicleDetails();
  const decoded = decodeVin(vin,$('#dialog [name=vinUs]').checked);
  const fields = [['make','Marka',decoded.makes],['model','Model',decoded.model ? [decoded.model] : []],
    ['engine','Silnik',decoded.engine ? [decoded.engine] : []],['year','Rok modelowy',decoded.years]];
  const results = fields.filter(([, ,values]) => values.length).map(([field,label,values]) => {
    const input = $('#dialog [name="' + field + '"]');
    if (values.length === 1 && !input.value.trim()) {
      input.value = values[0];
      input.dataset.vinAutofill = input.value;
    }
    const choices = values.filter(value => String(value) !== input.value).map(value =>
      button(String(value),'vin-' + field,null,'',String(value),'Ustaw pole ' + label + ': ' + value)).join('');
    return '<div><strong>' + label + '</strong> ' + esc(values.join(' lub ')) +
      (choices ? '<div class="row-actions">' + choices + '</div>' : '') + '</div>';
  });
  if (!results.length) results.push('<div>Kod producenta <strong>' + esc(decoded.wmi) + '</strong>. Uzupełnij dane auta ręcznie.</div>');
  else if (!decoded.model || !decoded.engine || !decoded.years.length) results.push('<div>Brakujące dane uzupełnij ręcznie.</div>');
  if (decoded.usChecksumFailed) results.push('<div>Cyfra kontrolna VIN się nie zgadza. Sprawdź, czy numer przepisano poprawnie.</div>');
  if (decoded.years.length) results.push('<div>Przed zapisem porównaj rok modelowy z rokiem produkcji w dokumentach auta.</div>');
  output.innerHTML = results.join('');
  output.hidden = false;
}

function applyVinField(field,value) {
  const input = $('#dialog [name="' + field + '"]');
  input.value = value;
  delete input.dataset.vinAutofill;
  showVinResult();
  input.focus();
}

function revealVehicleDetails() {
  const details = $('#vehicle-details');
  if (!details.hidden) return;
  details.hidden = false;
  details.disabled = false;
  const submit = $('#dialog button[type=submit]');
  submit.hidden = false;
  submit.disabled = false;
  $('#vin-intro').hidden = true;
  $('#dialog [data-action=manual-vehicle]').hidden = true;
}

function manualVehicleDetails() {
  revealVehicleDetails();
  $('#vin-result').hidden = true;
  $('#dialog [name=make]').focus();
}

function vehicleForm(vehicle) {
  const current = vehicle || PLACEHOLDER;
  const lpgFields = '<div class="form-grid wide" id="lpg-fields"' + (current.hasLpg ? '' : ' hidden') + '>' +
    dateField('tankStart','Data produkcji lub legalizacji butli',current.tankStart) +
    dateField('tankDue','Ważność butli z dokumentu',current.tankDue) +
    '<p class="form-note">Do przypomnienia używamy wyłącznie daty ważności wpisanej z dokumentu, nie wyliczamy jej z daty produkcji.</p></div>';
  dialog(vehicle ? 'Edytuj auto' : 'Dodaj auto','<div class="form-grid"><div class="vin-fields wide">' +
    (vehicle ? '' : '<p id="vin-intro" class="form-note vin-intro">Wpisz lub wklej 17 znaków VIN. Dane odczytamy automatycznie.</p>') +
    '<div class="vin-input">' + textField('vin','Numer VIN',current.vin,'autocapitalize="characters" spellcheck="false" autocomplete="off"' +
      (vehicle ? '' : ' aria-describedby="vin-intro"')) +
    button('Odczytaj VIN','decode-vin','search') + '</div><div class="checks"><label><input name="vinUs" type="checkbox">' +
    ' VIN w standardzie USA lub Kanady</label></div><div id="vin-result" class="vin-result" role="status" hidden></div>' +
    (vehicle ? '' : button('Uzupełnij ręcznie','manual-vehicle',null)) + '</div>' +
    '<fieldset id="vehicle-details" class="vehicle-details form-grid wide"' + (vehicle ? '' : ' hidden disabled') + '>' +
    textField('make','Marka',current.make,'required placeholder="np. Škoda"') +
    textField('model','Model',current.model,'required placeholder="np. Octavia"') +
    numericField('year','Rocznik',current.year || '',1886,2200) +
    textField('engine','Silnik',current.engine,'placeholder="np. 1.4 TSI"') +
    field('nickname','Nazwa auta (opcjonalna)',current.nickname,'maxlength="80" placeholder="np. Auto na co dzień"','text',true) +
    textField('registration','Numer rejestracyjny',current.registration) +
    numericField('mileage','Przebieg [km]',current.mileageDate ? current.mileage : current.mileage || '',0,9999999) +
    dateField('technical','Badanie techniczne ważne do',current.technical) +
    dateField('oc','Polisa OC ważna do',current.oc) + dateField('ac','Polisa AC ważna do',current.ac) +
    '<fieldset class="checks"><label><input name="hasLpg" type="checkbox"' + (current.hasLpg ? ' checked' : '') +
    '> Auto z instalacją LPG</label></fieldset>' + lpgFields + '</fieldset></div>',data => {
    const make = dataText(data,'make'), model = dataText(data,'model');
    if (!make) return requireText('make','Wpisz markę auta.');
    if (!model) return requireText('model','Wpisz model auta.');
    const entry = {...current,id:vehicle?.id || id(),make,model,nickname:dataText(data,'nickname'),year:dataNumber(data,'year'),hasLpg:data.has('hasLpg')};
    for (const key of ['engine','vin','registration','technical','oc','ac','tankStart','tankDue']) entry[key] = dataText(data,key);
    const vin = normalizeVin(entry.vin);
    entry.vin = isVin(vin) ? vin : entry.vin.toUpperCase();
    entry.registration = entry.registration.toLocaleUpperCase('pl');
    const mileage = dataNumber(data,'mileage');
    const updated = dataText(data,'mileage') && (!current.mileageDate || mileage !== current.mileage) ?
      updateReading(entry,mileage,localDate()) : entry;
    if (vehicle) return saveVehicle(updated,'Zapisano dane auta.');
    const next = {...garage,selectedId:updated.id,vehicles:[...garage.vehicles,updated]};
    const saved = save(next,'Dodano auto.');
    if (saved && page !== 'kokpit') location.hash = 'kokpit';
    return saved;
  },{focus:vehicle ? 'nickname' : 'vin',hideSubmit:!vehicle,remove:vehicle ? () => deleteVehicle(vehicle) : null});
  $('#dialog [name=hasLpg]').addEventListener('change',event => {
    $('#lpg-fields').hidden = !event.target.checked;
  });
  const vinInput = $('#dialog [name=vin]');
  function refreshVin() {
    $('#vin-result').hidden = true;
    for (const input of document.querySelectorAll('#vehicle-details [data-vin-autofill]')) {
      if (input.value === input.dataset.vinAutofill) input.value = '';
      delete input.dataset.vinAutofill;
    }
    if (!vehicle && isVin(normalizeVin(vinInput.value))) showVinResult();
  }
  vinInput.addEventListener('input',refreshVin);
  vinInput.addEventListener('keydown',event => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      showVinResult();
    }
  });
  $('#dialog [name=vinUs]').addEventListener('change',refreshVin);
  $('#vehicle-details').addEventListener('input',event => { delete event.target.dataset.vinAutofill; });
}

function deleteVehicle(vehicle) {
  if (!vehicle) return;
  confirmAction('Usunąć auto?', 'Wszystkie wpisy i części przypisane do „' + vehicleName(vehicle) + '” zostaną usunięte z garażu.',
    'Usuń auto',() => removeVehicles(item => item.id === vehicle.id));
}

function removeVehicles(predicate) {
  const vehicles = garage.vehicles.filter(item => !predicate(item));
  const selectedId = vehicles.some(item => item.id === garage.selectedId) ? garage.selectedId : vehicles[0]?.id || null;
  return save({...garage,vehicles,selectedId},'Usunięto dane pojazdu.');
}

function mileagePhotoControls(){return '<section class="mileage-photo" aria-labelledby="mileage-photo-title">' +
    '<h3 id="mileage-photo-title">Odczytaj ze zdjęcia</h3>' +
    '<p class="form-note">Na postoju zrób z bliska zdjęcie przebiegu całkowitego (ODO), nie licznika dziennego (TRIP). Zdjęcie nie jest wysyłane ani zapisywane.</p>' +
    '<div class="mileage-photo-actions"><button type="button" class="button" id="mileage-take-photo">Zrób zdjęcie</button>' +
    '<button type="button" class="button" id="mileage-pick-photo">Wybierz zdjęcie</button></div>' +
    '<input type="file" id="mileage-camera-file" accept="image/*" capture="environment" hidden>' +
    '<input type="file" id="mileage-picture-file" accept="image/*" hidden>' +
    '<img class="mileage-preview" alt="Podgląd zdjęcia licznika" hidden>' +
    '<p class="form-note" id="mileage-photo-status" role="status" aria-live="polite"></p>' +
    '<div class="mileage-photo-actions" id="mileage-photo-options"></div></section>';}

function mileageForm(vehicle) {
  dialog('Aktualizuj licznik','<p>Aktualny przebieg: <strong>' + km(vehicle.mileage) + '</strong></p><div class="form-grid">' +
    numericField('mileage','Nowy stan licznika [km]','',vehicle.mileage,9999999,'required inputmode="numeric"') + '</div>' +
    mileagePhotoControls(),
    data => {
      const current=garage.vehicles.find(item=>item.id===vehicle.id);
      if(!current)return false;
      const reading=dataNumber(data,'mileage');
      if(!Number.isSafeInteger(reading)||reading<current.mileage||reading>9999999){
        requireText('mileage','Podaj przebieg nie mniejszy niż aktualnie zapisany.');return false;
      }
      return saveVehicle(updateReading(current,reading,localDate()),'Zapisano stan licznika.');
    },{focus:'mileage',submit:'Zapisz przebieg'});
  mountMileagePhoto(vehicle);
}

function mountMileagePhoto(vehicle,{allowHistorical=false,saveLabel='Zapisz przebieg'}={}){
  const modal=$('#dialog'), form=modal.querySelector('form');
  const field=form.elements.mileage, status=form.querySelector('#mileage-photo-status');
  const options=form.querySelector('#mileage-photo-options'), preview=form.querySelector('.mileage-preview');
  let session,previewUrl;
  const revokePreview=()=>{if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;preview.removeAttribute('src');preview.hidden=true;};
  modal.addEventListener('close',()=>{session?.abort();revokePreview();},{once:true});
  field.addEventListener('input',()=>field.setCustomValidity(''));
  const isCurrent=controller=>!controller.signal.aborted&&session===controller&&form.isConnected&&modal.open;
  function apply(value){
    const current=garage.vehicles.find(item=>item.id===vehicle.id);
    if(!current||(!allowHistorical&&value<current.mileage)){status.textContent='Odczyt jest niższy niż zapisany przebieg. Nie wstawiono go.';return;}
    field.value=String(value);field.setCustomValidity('');options.replaceChildren();
    status.textContent='Wpisano '+km(value)+'. Porównaj liczbę ze zdjęciem i wybierz „'+saveLabel+'”.';
  }
  async function read(file){
    session?.abort();revokePreview();
    const controller=new AbortController();session=controller;
    options.replaceChildren();status.textContent='Wczytuję moduł odczytu zdjęcia…';
    if(file?.size<=20*1024*1024&&/^image\/(jpeg|png|webp|avif|heic|heif)$/.test(file.type)){
      previewUrl=URL.createObjectURL(file);preview.src=previewUrl;preview.hidden=false;
    }
    const before=field.value;
    try{
      const {recognizeOdometer}=await import('./garage-ocr.mjs?v=photo-1');
      if(!isCurrent(controller))return;
      const reading=await recognizeOdometer(file,allowHistorical?0:vehicle.mileage,{signal:controller.signal,onStatus:progress=>{
        if(isCurrent(controller)&&Number.isFinite(progress))status.textContent='Odczytuję cyfry… '+progress+'%';
      }});
      if(!isCurrent(controller))return;
      if(reading.miles){
        status.textContent='Zdjęcie wskazuje mile. Przełącz licznik na km lub wpisz przeliczony przebieg ręcznie.';return;
      }
      if(!reading.candidates.length){
        status.textContent=reading.below?'Odczyt jest niższy niż zapisany przebieg. Sprawdź, czy fotografujesz ODO, nie TRIP.'
          :'Nie udało się odczytać przebiegu. Zrób bliższe zdjęcie samych cyfr ODO lub wpisz liczbę ręcznie.';
        return;
      }
      if(reading.autoFill&&field.value===before){apply(reading.candidates[0]);return;}
      status.textContent=reading.candidates.length>1?'Odczytano kilka liczb. Wybierz przebieg całkowity widoczny na zdjęciu.'
        :'Sprawdź odczyt na zdjęciu i wybierz, czy wstawić go do pola.';
      for(const value of reading.candidates.slice(0,8)){
        const candidate=document.createElement('button');candidate.type='button';candidate.className='button';
        candidate.textContent='Użyj '+km(value);candidate.addEventListener('click',()=>apply(value));
        options.append(candidate);
      }
    }catch(error){
      if(isCurrent(controller))status.textContent=error.message?.startsWith('Nie udało się')||error.message?.startsWith('Wybierz ')||error.message?.startsWith('Odczyt trwa')
        ?error.message:'Nie udało się odczytać zdjęcia. Spróbuj ponownie albo wpisz przebieg ręcznie.';
    }
  }
  for(const [buttonId,inputId] of [['mileage-take-photo','mileage-camera-file'],['mileage-pick-photo','mileage-picture-file']]){
    const input=form.querySelector('#'+inputId);
    form.querySelector('#'+buttonId).addEventListener('click',()=>input.click());
    input.addEventListener('change',()=>{const file=input.files?.[0];input.value='';if(file)read(file);});
  }
}

function refuelForm(vehicle,record){
  if(!vehicle)return;
  const r=record||{fuel:'',date:localDate(),mileage:'',liters:'',cost:null,full:true,missed:false};
  dialog(record?'Edytuj tankowanie':'Dodaj tankowanie','<div class="form-grid">'+
    '<fieldset class="wide fuel-choices"><legend>Rodzaj paliwa</legend>'+
    ['LPG','PB'].map(f=>'<label class="fuel-choice"><input type="radio" name="fuel" value="'+f+'" required'+(r.fuel===f?' checked':'')+'><span>'+f+'</span></label>').join('')+
    (record&&!r.fuel?'<p class="form-note">Wpis nieoznaczony: wybierz właściwe paliwo.</p>':'')+'</fieldset>'+
    dateField('date','Data',r.date,'required max="'+localDate()+'"')+
    numericField('mileage','Przebieg całkowity ODO [km]',r.mileage,0,9999999,'required')+
    numericField('liters','Ilość paliwa [l]',r.liters,.001,2000,'required',.001)+
    costField(r.cost===null?'':(r.cost/100).toFixed(2).replace('.',','))+
    '<fieldset class="checks"><label><input type="checkbox" name="full"'+(r.full?' checked':'')+'> Tankowanie do pełna</label>'+
    '<label><input type="checkbox" name="missed"'+(r.missed?' checked':'')+'> Pominięto wcześniejsze tankowanie tego paliwa</label></fieldset>'+
    '<p class="form-note">Pierwszy pełny bak rozpoczyna pomiar. Wynik pojawi się po kolejnym pełnym tankowaniu tego samego paliwa.</p></div>'+mileagePhotoControls(),data=>{
      const current=garage.vehicles.find(v=>v.id===vehicle.id);if(!current)return false;
      const fuel=dataText(data,'fuel'),date=dataText(data,'date'),mileage=dataNumber(data,'mileage'),liters=dataNumber(data,'liters'),cost=dataText(data,'cost');
      if(!['LPG','PB'].includes(fuel))return requireText('fuel','Wybierz LPG lub PB.');
      if(!validDate(date)||date>localDate())return requireText('date','Podaj prawidłową datę bez przyszłości.');
      if(!dataText(data,'mileage')||!int(mileage,9999999))return requireText('mileage','Podaj przebieg całkowity.');
      if(!Number.isFinite(liters)||liters<=0||liters>2000)return requireText('liters','Podaj dodatnią ilość paliwa.');
      const entry={id:record?.id||id(),fuel,date,mileage,liters,cost:cost?Math.round(Number(cost.replace(',','.'))*100):null,full:data.has('full'),missed:data.has('missed')};
      if(!validRefuel(entry))return false;
      const all=refuelsOf(current),others=all.filter(x=>x.id!==entry.id);
      if(others.some(x=>(x.date<date&&x.mileage>mileage)||(x.date>date&&x.mileage<mileage))||
        current.mileageDate&&((date>current.mileageDate&&mileage<current.mileage)||(date<current.mileageDate&&mileage>current.mileage)))
        return requireText('mileage','Przebieg nie zgadza się z wcześniejszym lub późniejszym odczytem. Sprawdź datę i licznik.');
      const saved={...current,refuels:record?all.map(x=>x.id===entry.id?entry:x):[...all,entry]};
      const updated=(!current.mileageDate||date>=current.mileageDate&&mileage>current.mileage)?updateReading(saved,mileage,date):saved;
      return saveVehicle(updated,'Zapisano tankowanie.');
    },{submit:'Zapisz tankowanie',focus:'fuel'});
  mountMileagePhoto(vehicle,{allowHistorical:true,saveLabel:'Zapisz tankowanie'});
}

function recordFields(record) {
  if (record.type === 'repair') {
    return textField('title','Nazwa części lub naprawy',record.title,'required',true) +
      textField('code','Numer katalogowy / OEM',record.code) + categoryField(record.category);
  }
  const interval = numericField('intervalKm','Interwał [km]',record.intervalKm || '',1,9999999) +
    numericField('intervalMonths','Interwał [miesiące]',record.intervalMonths || '',1,120) +
    '<p class="form-note">Interwały są opcjonalne. Limit w kilometrach wymaga podania przebiegu przy serwisie. Gdy podasz oba limity, obowiązuje wcześniejszy.</p>';
  if (record.type === 'lpg') return multiField('scope','Zakres serwisu LPG',record.scope,
    'required placeholder="np. filtry fazy lotnej i ciekłej, regulacja map, szczelność"') + interval;
  return textField('oilViscosity','Lepkość oleju',record.oilViscosity,'placeholder="np. 5W-30"') +
    textField('oilModel','Producent i model oleju',record.oilModel) +
    '<fieldset class="checks"><legend>Wymienione filtry</legend>' + FILTERS.map(filter =>
      '<label><input type="checkbox" name="filters" value="' + filter + '"' + (record.filters.includes(filter) ? ' checked' : '') +
      '> ' + filter + '</label>').join('') + '</fieldset>' + interval;
}

function quickDefaults(vehicle,type) {
  const d=serviceDefaults(type);
  if (type !== 'oil') return d;
  const previous=vehicle.records.filter(r => r.type==='oil' && r.date<=localDate()).sort(sortRecords)[0];
  return previous ? {...d,oilViscosity:previous.oilViscosity,oilModel:previous.oilModel,
    intervalKm:previous.intervalKm,intervalMonths:previous.intervalMonths} : d;
}

function invoicePhotoControls(){
  return '<section class="wide panel" aria-label="Zdjęcie faktury"><h3>Uzupełnij ze zdjęcia faktury</h3>' +
    '<p class="form-note">Sprawdź podpowiedzi przed zapisaniem serwisu. Zdjęcie i rozpoznany tekst nie są wysyłane ani zapisywane. Pierwsze uruchomienie odczytu może wymagać internetu.</p>' +
    '<div class="row-actions"><button type="button" class="button" id="invoice-camera">Zrób zdjęcie</button>' +
    '<button type="button" class="button" id="invoice-pick">Wybierz zdjęcie</button></div>' +
    '<input id="invoice-camera-file" type="file" accept="image/*" capture="environment" hidden>' +
    '<input id="invoice-picture-file" type="file" accept="image/*" hidden>' +
    '<p class="form-note" id="invoice-status" role="status" aria-live="polite"></p>' +
    '<div class="row-actions" id="invoice-candidates"></div></section>';
}

function mountInvoicePhoto(){
  const modal=$('#dialog'), form=modal.querySelector('form');
  const status=form.querySelector('#invoice-status'), options=form.querySelector('#invoice-candidates');
  const dirty=new Set();
  const defaults={date:form.elements.date.value,cost:form.elements.cost.value,title:''};
  let session;
  const isCurrent=c=>session===c&&!c.signal.aborted&&form.isConnected&&modal.open;
  const track=event=>{
    const field=event.target;
    if(['date','cost','title'].includes(field.name))dirty.add(field.name);
    if(field.name==='quickPart'&&field.value)dirty.add('title');
  };
  form.addEventListener('input',track);
  form.addEventListener('change',track);
  modal.addEventListener('close',()=>session?.abort(),{once:true});
  async function read(file){
    session?.abort();
    const c=new AbortController();session=c;
    options.replaceChildren();status.textContent='Wczytuję moduł odczytu faktury…';
    const applied=new Map();
    function candidate(key,value,label){
      const button=document.createElement('button');button.type='button';button.className='button';button.textContent=label;
      button.addEventListener('click',()=>{
        if(!isCurrent(c))return;
        const field=form.elements[key];
        if(!field){status.textContent='To pole jest dostępne w typie wpisu „Naprawy i części”.';return;}
        if(dirty.has(key)||(field.value!==defaults[key]&&field.value!==applied.get(key))){
          status.textContent='Zachowano ręcznie wpisaną wartość. Możesz poprawić ją bezpośrednio w formularzu.';return;
        }
        field.value=value;field.setCustomValidity('');applied.set(key,value);
        status.textContent='Wstawiono podpowiedź do formularza. Sprawdź ją przed zapisaniem serwisu.';
      });
      options.append(button);
    }
    try{
      const {recognizeInvoice}=await import('./garage-ocr.mjs?v=photo-1');
      if(!isCurrent(c))return;
      const result=await recognizeInvoice(file,{signal:c.signal,onStatus:p=>{
        if(isCurrent(c)&&Number.isFinite(p))status.textContent='Odczytuję fakturę… '+p+'%';
      }});
      if(!isCurrent(c))return;
      for(const row of result.dates.slice(0,5))candidate('date',row.value,row.label+': '+formattedDate(row.value));
      for(const row of result.amounts.slice(0,5))candidate('cost',(row.value/100).toFixed(2).replace('.',','),row.label+': '+money(row.value));
      for(const title of result.titles.slice(0,6))candidate('title',title,'Nazwa: '+title);
      if(!options.childElementCount)
        status.textContent=result.foreignOnly?'Nie sugeruję kosztu z faktury w walucie obcej. Wpisz pozostałe dane ręcznie.'
          :'Nie znalazłem jednoznacznych pól. Spróbuj wyraźniejszego zdjęcia albo wpisz dane ręcznie.';
      else status.textContent=(result.confidence<55?'Odczyt może zawierać błędy. ':'')+
        (result.foreignOnly?'Nie sugeruję kosztu w walucie obcej. ':'')+'Porównaj podpowiedzi z fakturą i wybierz, które wstawić.';
    }catch(error){
      if(isCurrent(c))status.textContent=/^(?:Nie udało się|Wybierz |Odczyt trwa)/.test(error.message??'')
        ?error.message:'Nie udało się odczytać faktury. Spróbuj ponownie albo wpisz dane ręcznie.';
    }
  }
  for(const [buttonId,inputId] of [['invoice-camera','invoice-camera-file'],['invoice-pick','invoice-picture-file']]){
    const input=form.querySelector('#'+inputId);
    form.querySelector('#'+buttonId).addEventListener('click',()=>input.click());
    input.addEventListener('change',()=>{const file=input.files[0];input.value='';if(file)read(file);});
  }
}

function recordForm(vehicle,{record=null,type='repair',part=null,quick=false} = {}) {
  const initial = record || {...(quick ? quickDefaults(vehicle,type) : serviceDefaults(type)),mileage:vehicle.mileage,title:part?.name || '',code:part?.code || '',category:part?.category || ''};
  const stocked = vehicle.shelf.filter(item => item.quantity>0);
  const inlinePart = quick && stocked.length ? '<div id="quick-parts" class="wide form-grid"' + (type==='repair'?'':' hidden') + '>' +
    selectField('quickPart','Część z półki (opcjonalnie)',[['','Bez części z półki'],...stocked.map(item=>[item.id,item.name+(item.code?' · '+item.code:'')+' · '+item.quantity+' szt.'])],'',true) +
    '<div class="wide" id="quick-count"></div></div>' : '';
  const types = Object.entries(TYPES).map(([key,value]) => [key,value.name]);
  const serviceFields = '<div id="record-fields" class="wide form-grid">' + recordFields(initial) + '</div>';
  const mountFields = part ? '<p class="form-note">Z półki: ' + esc(part.name) + (part.code ? ' · ' + esc(part.code) : '') +
    ' · na stanie ' + part.quantity + ' szt.</p>' + numericField('quantity','Zamontowano [szt.]',1,1,part.quantity,'required') : '';
  dialog(record ? 'Edytuj wpis' : part ? 'Zapisz montaż części' : quick ? 'Dodaj serwis' : 'Dodaj wpis serwisowy','<div class="form-grid">' +
    (record ? '<p class="form-note">' + esc(TYPES[initial.type].name) + '</p>' : selectField('type','Typ wpisu',types,initial.type,true)) +
    dateField('date','Data wykonania',initial.date,'required') + numericField('mileage','Przebieg [km]',initial.mileage,0,9999999) +
    (quick ? invoicePhotoControls() : '') + inlinePart + serviceFields + mountFields + costField(record && initial.cost !== null ? (initial.cost / 100).toFixed(2).replace('.',',') : '') +
    multiField('note','Notatka (opcjonalnie)',initial.note) +
    (record?.parts.length ? '<p class="form-note">Z półki: ' + esc(record.parts.map(partLabel).join(', ')) + '</p>' : '') + '</div>',data => {
    const kind = record?.type || dataText(data,'type');
    const cost = dataText(data,'cost');
    const entry = {...serviceDefaults(kind),id:record?.id || id(),date:dataText(data,'date'),
      mileage:dataText(data,'mileage') ? dataNumber(data,'mileage') : null,
      cost:cost ? Math.round(Number(cost.replace(',','.')) * 100) : null,filters:data.getAll('filters'),parts:record?.parts || []};
    for (const key of ['title','code','category','oilViscosity','oilModel','scope','note']) entry[key] = dataText(data,key);
    for (const key of ['intervalKm','intervalMonths']) entry[key] = dataNumber(data,key);
    if (kind === 'repair' && !entry.title) return requireText('title','Wpisz nazwę części lub naprawy.');
    if (kind === 'lpg' && !entry.scope) return requireText('scope','Wpisz zakres serwisu LPG.');
    const chosenPart=part || (quick && kind==='repair' ? stocked.find(item=>item.id===dataText(data,'quickPart')) : null);
    const quantity=dataNumber(data,part?'quantity':'quickQuantity');
    if(chosenPart){
      if(!Number.isInteger(quantity)||quantity<1||quantity>chosenPart.quantity) return requireText(part?'quantity':'quickQuantity','Podaj ilość dostępną na półce.');
      entry.parts=[{name:chosenPart.name,code:chosenPart.code,quantity}];
    }
    let updated = {...vehicle,hasLpg:vehicle.hasLpg || kind === 'lpg',
      records:record ? vehicle.records.map(item => item.id === record.id ? entry : item) : [...vehicle.records,entry],
      shelf:chosenPart ? vehicle.shelf.map(item => item.id === chosenPart.id ? {...item,quantity:item.quantity - quantity} : item) : vehicle.shelf};
    if (entry.mileage !== null && entry.date <= localDate() &&
        (entry.mileage > vehicle.mileage || (!vehicle.mileageDate && entry.mileage === vehicle.mileage))) {
      updated = updateReading(updated,entry.mileage,entry.date);
    }
    return saveVehicle(updated,chosenPart ? 'Zapisano montaż i zaktualizowano stan półki.' : 'Zapisano wpis serwisowy.');
  },{focus:record?.type === 'repair' ? 'title' : record ? 'date' : 'type',remove:record ? () => confirmAction('Usunąć wpis?',
    record.parts.length ? 'Wpis zniknie z dziennika. Ilość części można zmienić w zakładce Moja półka.' : 'Wpis zostanie usunięty z dziennika auta.',
    'Usuń wpis',() => saveVehicle({...vehicle,records:vehicle.records.filter(item => item.id !== record.id)},'Usunięto wpis.')) : null});
  if(quick)mountInvoicePhoto();
  const partPicker=$('#dialog [name=quickPart]');
  partPicker?.addEventListener('change',event=>{
    const item=stocked.find(x=>x.id===event.target.value);
    $('#quick-count').innerHTML=item ? numericField('quickQuantity','Zamontowano [szt.]',1,1,item.quantity,'required') : '';
    if(item){
      $('#dialog [name=title]').value=item.name;
      $('#dialog [name=code]').value=item.code;
      $('#dialog [name=category]').value=item.category;
    }
  });
  $('#dialog [name=type]')?.addEventListener('change',event => {
    const next=event.target.value;
    $('#record-fields').innerHTML = recordFields(quick ? quickDefaults(vehicle,next) : {...initial,type:next});
    if(partPicker){
      $('#quick-parts').hidden=next!=='repair';
      partPicker.value='';
      $('#quick-count').innerHTML='';
    }
  });
}

function partForm(vehicle,part) {
  const current = part || {name:'',code:'',category:'',quantity:0,note:''};
  dialog(part ? 'Edytuj część' : 'Dodaj część','<div class="form-grid">' +
    textField('name','Nazwa części',current.name,'required',true) +
    textField('code','Numer katalogowy / OEM',current.code) + categoryField(current.category) +
    numericField('quantity','Na stanie [szt.]',current.quantity,0,9999,'required') +
    '<p class="form-note">Wpisz 0, jeśli chcesz zachować numer części w ściągawce.</p>' + multiField('note','Notatka (opcjonalnie)',current.note) +
    '</div>',data => {
    const name = dataText(data,'name');
    if (!name) return requireText('name','Wpisz nazwę części.');
    const entry = {id:part?.id || id(),name,code:dataText(data,'code'),category:dataText(data,'category'),
      quantity:dataNumber(data,'quantity'),note:dataText(data,'note')};
    return saveVehicle({...vehicle,shelf:part ? vehicle.shelf.map(item => item.id === part.id ? entry : item) :
      [...vehicle.shelf,entry]},'Zapisano część.');
  },{focus:'name',remove:part ? () => confirmAction('Usunąć część?','Numer katalogowy i stan tej części znikną z półki.',
    'Usuń część',() => saveVehicle({...vehicle,shelf:vehicle.shelf.filter(item => item.id !== part.id)},'Usunięto część.')) : null});
}

function download(content,mime,name) {
  const url = URL.createObjectURL(new Blob([content],{type:mime}));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url),2000);
}

function calendarEvents(vehicle,today=localDate()) {
  if(!vehicle||vehicle.demo)return [];
  return [
    {key:'technical',title:'Badanie techniczne',date:vehicle.technical},
    {key:'oc',title:'Koniec polisy OC',date:vehicle.oc},
    {key:'ac',title:'Koniec polisy AC',date:vehicle.ac},
    {key:'tank',title:'Koniec ważności butli LPG',date:vehicle.hasLpg?vehicle.tankDue:''}
  ].filter(item=>validDate(item.date)&&item.date>=today);
}
function icsText(value) {
  return String(value).replace(/[\x00-\x09\x0B\x0C\x0E-\x1F\x7F]/g,'').replace(/\\/g,'\\\\')
    .replace(/\r\n|\r|\n/g,'\\n').replace(/([,;])/g,'\\$1');
}
function icsFold(line) {
  const lines=[];let part='',size=0;
  for(const char of line){
    const cp=char.codePointAt(0),next=cp<128?1:cp<2048?2:cp<65536?3:4;
    if(size+next>75){lines.push(part);part=' ';size=1;}
    part+=char;size+=next;
  }
  lines.push(part);return lines.join('\r\n');
}
function buildCalendar(vehicle,events,now=new Date()) {
  const stamp=now.toISOString().replace(/[-:]|\.\d{3}/g,'');
  const uid=String(vehicle.id).split('').map(char=>char.charCodeAt(0).toString(16).padStart(4,'0')).join('');
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Moje Auta//Kalendarz serwisowy//PL','CALSCALE:GREGORIAN'];
  for(const event of events){
    const summary=icsText(event.title+' · '+[vehicle.nickname,vehicle.make,vehicle.model].filter(Boolean).join(' '));
    lines.push('BEGIN:VEVENT','UID:'+uid+'-'+event.key+'@moje-auta.local','DTSTAMP:'+stamp,
      'DTSTART;VALUE=DATE:'+event.date.replace(/-/g,''),'TRANSP:TRANSPARENT','SUMMARY:'+summary);
    for(const days of [30,7])lines.push('BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:-P'+days+'D','DESCRIPTION:'+summary,'END:VALARM');
    lines.push('END:VEVENT');
  }
  return lines.concat('END:VCALENDAR').map(icsFold).join('\r\n')+'\r\n';
}
function exportCalendar(vehicle,key) {
  const events=calendarEvents(vehicle).filter(e=>!key||e.key===key);
  if(!events.length)return toast('Brak aktualnych terminów kalendarzowych w tym aucie.');
  download(buildCalendar(vehicle,events),'text/calendar;charset=utf-8','moje-auta-terminy-'+localDate()+'.ics');
  toast('Zaimportuj plik .ics do kalendarza i sprawdź alarmy. Po zmianie terminu zaktualizuj go także w kalendarzu.');
}
function exportJson(value,name) {
  download(JSON.stringify(value,null,2),'application/json;charset=utf-8',name + '.json');
}

function exportCsv(vehicle) {
  const header = ['Data','Rodzaj wpisu','Nazwa','Nr katalogowy / OEM','Kategoria','Przebieg [km]','Koszt [PLN]',
    'Lepkość oleju','Model oleju','Filtry','Zakres LPG','Interwał [km]','Interwał [miesiące]',
    'Następny termin','Następny przebieg [km]','Części z półki','Notatka','Paliwo','Litry','Pełny bak','Pominięto tankowanie'];
  const rows = [...vehicle.records].sort(sortRecords).map(record => [
    record.date,TYPES[record.type].name,recordName(record),record.code,record.category,record.mileage ?? '',
    record.cost === null ? '' : (record.cost / 100).toFixed(2).replace('.',','),record.oilViscosity,record.oilModel,record.filters.join(', '),record.scope,
    record.intervalKm || '',record.intervalMonths || '',record.intervalMonths ? shiftMonths(record.date,record.intervalMonths) : '',
    nextMileage(record) ?? '',record.parts.map(partLabel).join(', '),record.note,'','','',''
  ]);
  rows.push(...[...refuelsOf(vehicle)].sort(sortRecords).map(r=>[r.date,'Tankowanie','', '', '',r.mileage,r.cost===null?'':(r.cost/100).toFixed(2).replace('.',','),'','','','','','','','','','',fuelLabel(r.fuel),r.liters,r.full?'tak':'nie',r.missed?'tak':'nie']));
  const csvCell = value => {
    let text = String(value);
    if (typeof value === 'string' && /^[\s\uFEFF]*[=+\-@]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"','""') + '"';
  };
  download('\uFEFF' + [header,...rows].map(row => row.map(csvCell).join(';')).join('\r\n') + '\r\n','text/csv;charset=utf-8',
    historyName(vehicle) + '.csv');
}

function historyName(vehicle) {
  const name = normalize(vehicleName(vehicle)).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);
  return 'historia-' + (name || 'auta') + '-' + localDate();
}

function navigate(next) {
  if (!PAGES.some(item => item[0] === next)) next = 'kokpit';
  if (next !== page) {
    page = next;
    render();
    window.scrollTo(0,0);
    $('#main').focus({preventScroll:true});
  }
}

function syncStorage(raw) {
  try {
    const next = raw === null ? {...garage,selectedId:null,vehicles:[]} : unpack(JSON.parse(raw));
    lastStored = raw;
    garage = next;
    bootError = '';
    if ($('#dialog').open) $('#dialog').close();
    render();
    toast('Wczytano zmiany z drugiej karty.');
  } catch {
    toast('W drugiej karcie zapisano dane, których nie można wczytać.');
  }
}

const actions = {
  'add-vehicle':() => vehicleForm(),
  'edit-vehicle':(vehicle,key) => vehicleForm(key ? garage.vehicles.find(item => item.id === key) : vehicle),
  'delete-vehicle':(_vehicle,key) => deleteVehicle(garage.vehicles.find(item => item.id === key)),
  'decode-vin':showVinResult,
  'manual-vehicle':manualVehicleDetails,
  'vin-make':(_vehicle,value) => applyVinField('make',value),
  'vin-model':(_vehicle,value) => applyVinField('model',value),
  'vin-engine':(_vehicle,value) => applyVinField('engine',value),
  'vin-year':(_vehicle,value) => applyVinField('year',value),
  'mileage':vehicle => mileageForm(vehicle),
  'new-refuel':vehicle => refuelForm(vehicle),
  'edit-refuel':(vehicle,key) => {const r=refuelsOf(vehicle).find(x=>x.id===key);if(r)refuelForm(vehicle,r);},
  'new-record':vehicle => recordForm(vehicle),
  'quick-service':vehicle => {if(vehicle)recordForm(vehicle,{quick:true});},
  'new-oil':vehicle => recordForm(vehicle,{type:'oil'}),
  'new-lpg':vehicle => recordForm(vehicle,{type:'lpg'}),
  'edit-record':(vehicle,key) => {
    const record = vehicle.records.find(item => item.id === key);
    if (record) recordForm(vehicle,{record});
  },
  'new-part':vehicle => partForm(vehicle),
  'edit-part':(vehicle,key) => partForm(vehicle,vehicle.shelf.find(item => item.id === key)),
  'mount-part':(vehicle,key) => {
    const part = vehicle.shelf.find(item => item.id === key);
    if (part?.quantity) recordForm(vehicle,{part});
  },
  'theme':() => save({...garage,theme:garage.theme === 'dark' ? 'light' : 'dark'}),
  'close-dialog':() => $('#dialog').close(),
  'export-csv':vehicle => exportCsv(vehicle),
  'export-calendar':exportCalendar,
  'export-history':vehicle => exportJson({version:1,exportedAt:new Date().toISOString(),vehicle},historyName(vehicle)),
  'export-backup':exportGarageBackup,
  'verify-backup':() => $('#backup-verify-file').click(),
  'import-backup':() => $('#backup-file').click(),
  'delete-demo':() => confirmAction('Usunąć przykładowe dane?','Przykładowe auto wraz z jego wpisami i częściami zniknie z garażu.',
    'Usuń dane demo',() => removeVehicles(vehicle => vehicle.demo)),
  'install':async () => {
    if (!installPrompt) return;
    try { await installPrompt.prompt(); }
    catch { toast('Otwórz menu przeglądarki, aby zainstalować aplikację.'); }
    installPrompt = null;
    if (page === 'ustawienia') render();
  }
};

document.addEventListener('click',event => {
  const control = event.target.closest('[data-action]');
  if (control && Object.hasOwn(actions,control.dataset.action)) actions[control.dataset.action](activeVehicle(),control.dataset.id);
});
document.addEventListener('change',event => {
  const target = event.target;
  if (target.id === 'vehicle-select') {
    if (garage.vehicles.some(vehicle => vehicle.id === target.value)) {
      filters = {type:'all',query:''};
      if (save({...garage,selectedId:target.value})) $('#vehicle-select').focus();
    }
  }
  if (target.id === 'journal-type') {
    filters.type = target.value;
    journalResults();
  }
});
document.addEventListener('input',event => {
  if (event.target.id === 'journal-search') {
    filters.query = event.target.value;
    journalResults();
  }
  if (event.target.closest('dialog') && typeof event.target.setCustomValidity === 'function') {
    event.target.setCustomValidity('');
  }
});
$('#dialog').addEventListener('submit',event => {
  event.preventDefault();
  if (dialogSubmit?.(readData()) === true && $('#dialog').open) $('#dialog').close();
});
function mergeBackup(local,backup,selected=new Set()) {
  const count={cars:0,records:0,refuels:0,parts:0,readings:0,mileage:0,duplicates:0,conflicts:0,resolved:0};
  const notes=[];
  const flag=(name,label,choice=null,stableKey='')=>{
    count.conflicts++;
    const key=stableKey||String(count.conflicts);
    if(notes.length<25) notes.push({name,label,key,choice});
    return Boolean(choice && notes.length<=25 && selected.has(key) && notes.some(n=>n.key===key));
  };
  const makeVin=v=>!v.demo&&isVin(normalizeVin(v.vin))?normalizeVin(v.vin):'';
  const canonical=x=>Array.isArray(x)?'['+x.map(canonical).join(',')+']':x&&typeof x==='object'?
    '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
  const sig=({id,...value})=>canonical(value);
  const partCode=x=>x.code.trim().toUpperCase();
  const fields=['make','model','nickname','year','engine','vin','registration','technical','oc','ac','hasLpg','tankStart','tankDue'];
  const formKey=x=>Array.from(x,c=>c.codePointAt(0).toString(16)).join('_');
  const fuse=(left,right,kind,name,carId)=>{
    const out=[...left], ids=new Map(out.map((x,i)=>[x.id,i])), tokens=new Map(), codes=new Map();
    const add=(map,key,delta)=>map.set(key,(map.get(key)||0)+delta);
    for(const x of out){add(tokens,sig(x),1);if(kind==='parts'&&partCode(x))add(codes,partCode(x),1);}
    for(const entry of right){
      const i=ids.get(entry.id)??-1, token=sig(entry);
      if(i>=0){
        const prior=out[i];
        if(sig(prior)===token){count.duplicates++;continue;}
        const original=sig(prior), nextCode=kind==='parts'?partCode(entry):'', currentCode=kind==='parts'?partCode(prior):'';
        const sameContent=(tokens.get(token)||0)>(original===token?1:0);
        const duplicateCode=nextCode&&(codes.get(nextCode)||0)>(currentCode===nextCode?1:0);
        const label=kind==='refuels' ? 'Różne wersje tankowania: '+fuelLabel(entry.fuel)+' • '+entry.date : kind==='parts' ? 'Różne wersje części: '+entry.name : 'Różne wersje wpisu: '+(entry.title||TYPES[entry.type].name)+' · '+entry.date;
        const describe=x=>kind==='refuels' ? fuelLabel(x.fuel)+' • '+x.date+' • '+km(x.mileage)+' • '+fuelNumber.format(x.liters)+' l • '+(x.cost===null?'bez kwoty':money(x.cost)) : kind==='parts' ?
          x.name+(x.code?' · '+x.code:'')+' · '+x.quantity+' szt.'+(x.note?' · '+x.note.slice(0,100):'') :
          (x.title||TYPES[x.type].name)+' · '+x.date+' · '+(x.mileage===null?'bez przebiegu':km(x.mileage))+' · '+(x.cost===null?'bez kwoty':money(x.cost))+
           (x.scope?' · '+x.scope.slice(0,90):'')+(x.oilModel?' · '+x.oilModel:'')+(x.oilViscosity?' · '+x.oilViscosity:'')+
           (x.intervalKm||x.intervalMonths?' · interwał '+x.intervalKm+' km / '+x.intervalMonths+' mies.':'')+
           (x.note?' · '+x.note.slice(0,100):'');
        if(flag(name,label,sameContent||duplicateCode?null:[describe(prior),describe(entry)],kind+'-'+formKey(carId)+'-'+formKey(entry.id))){
          add(tokens,original,-1);add(tokens,token,1);
          if(currentCode)add(codes,currentCode,-1);if(nextCode)add(codes,nextCode,1);
          out[i]=entry;count.resolved++;
        }
        continue;
      }
      if(tokens.get(token)>0){count.duplicates++;continue;}
      if(kind==='parts'&&partCode(entry)&&codes.get(partCode(entry))>0){
        flag(name,'Ten sam numer części przy innym wpisie: '+entry.name);continue;
      }
      ids.set(entry.id,out.length);add(tokens,token,1);if(kind==='parts'&&partCode(entry))add(codes,partCode(entry),1);
      out.push(entry);count[kind]++;
    }
    return out;
  };
  const cars=[...local.vehicles], incomingVins=new Map();
  for(const v of backup.vehicles){const vin=makeVin(v);if(vin)incomingVins.set(vin,(incomingVins.get(vin)||0)+1);}
  for(const from of backup.vehicles){
    if(from.demo)continue;
    const name=vehicleName(from),vin=makeVin(from),sameId=cars.findIndex(v=>v.id===from.id);
    const matches=vin?cars.map((v,i)=>makeVin(v)===vin?i:-1).filter(i=>i>=0):[];
    if((vin&&incomingVins.get(vin)>1)||matches.length>1||(sameId>=0&&(cars[sameId].demo||
       (matches.length&&matches[0]!==sameId)||(vin&&makeVin(cars[sameId])&&vin!==makeVin(cars[sameId]))))){
      flag(name,'Niejednoznaczny VIN lub ID; pojazd pominięto.');continue;
    }
    const idx=sameId>=0?sameId:matches.length?matches[0]:-1;
    if(idx<0){cars.push(from);count.cars++;count.records+=from.records.length;count.refuels+=refuelsOf(from).length;count.parts+=from.shelf.length;count.readings+=(from.readings||[]).length;continue;}
    const to=cars[idx];
    if(fields.some(k=>(k==='vin'?normalizeVin(to.vin)!==normalizeVin(from.vin):(to[k]??'')!==(from[k]??'')))){
      flag(name,'Różnią się dane auta lub terminy; pozostawiono bieżące.');
    }
    const readings=[...(to.readings||[])], pairs=new Set(readings.map(r=>r.date+'/'+r.mileage));
    if(to.mileageDate)pairs.add(to.mileageDate+'/'+to.mileage);
    for(const r of from.readings||[]){const pair=r.date+'/'+r.mileage;if(pairs.has(pair)){count.duplicates++;continue;}pairs.add(pair);readings.push(r);count.readings++;}
    let next={...to,refuels:fuse(refuelsOf(to),refuelsOf(from),'refuels',name,to.id),records:fuse(to.records,from.records,'records',name,to.id),shelf:fuse(to.shelf,from.shelf,'parts',name,to.id),readings};
    if(from.mileageDate>to.mileageDate&&from.mileage>=to.mileage){next={...next,mileage:from.mileage,mileageDate:from.mileageDate};count.mileage++;}
    else if(from.mileageDate&&((from.mileageDate===to.mileageDate&&from.mileage!==to.mileage)||(from.mileageDate>to.mileageDate&&from.mileage<to.mileage))){
      flag(name,'Sprzeczny bieżący przebieg; pozostawiono obecny.');
    }
    cars[idx]=next;
  }
  return {next:unpack({...local,vehicles:cars,selectedId:local.selectedId??cars[0]?.id??null}),count,notes};
}

function previewBackup(backup){
  const base=garage, plan=mergeBackup(base,backup), a=plan.count;
  const summary='Do dodania: '+a.cars+' aut, '+a.records+' wpisów serwisu, '+a.refuels+' tankowań, '+a.parts+' części i '+a.readings+' odczytów. Nowszy przebieg: '+a.mileage+' aut. Pominięte duplikaty: '+a.duplicates+'. Konflikty: '+a.conflicts+'.';
  const items=plan.notes.map(n=>'<li><strong>'+esc(n.name)+'</strong>: '+esc(n.label)+
    (n.choice?selectField('mergeChoice'+n.key,'Zachowaj wersję',[
       ['local','Tutaj: '+n.choice[0]],['backup','Z kopii: '+n.choice[1]]
      ],'local',true):'')+'</li>').join('');
  dialog('Podgląd scalenia kopii','<p>'+esc(summary)+'</p><p>Domyślnie zostają dane z tej przeglądarki. Auta bez VIN są kojarzone tylko po identyfikatorze z kopii. Przykładów nie importujemy.</p>'+
    (items?'<ul class="merge-conflicts">'+items+'</ul>':'')+
    (a.conflicts>plan.notes.length?'<p>Pozostałe konflikty pozostaną bez zmian.</p>':'')+
    '<p><button class="button" type="button" id="restore-entire-copy">Zastąp cały garaż zamiast scalać</button></p>',data=>{
      if(garage!==base){previewBackup(backup);return false;}
      const selected=new Set(plan.notes.filter(n=>n.choice && dataText(data,'mergeChoice'+n.key)==='backup').map(n=>n.key));
      const resolved=mergeBackup(base,backup,selected);
      if(!['cars','records','refuels','parts','readings','mileage','resolved'].some(k=>resolved.count[k])){toast('Nie ma nowych danych do zapisania.');return true;}
      filters={type:'all',query:''};
      return save(resolved.next,'Scalono kopię. Pozostałe dane lokalne zachowano.');
    },{submit:'Scal kopię'});
  $('#restore-entire-copy').addEventListener('click',()=>confirmAction('Zastąpić cały garaż?',
      'To usunie lokalne dane nieobecne w tej kopii. Najpierw możesz anulować i wyeksportować bieżący garaż.',
      'Zastąp garaż',()=>{
        if(garage!==base){previewBackup(backup);return false;}
        filters={type:'all',query:''};return save(backup,'Przywrócono pełną kopię garażu.');
      }));
}

$('#backup-file').addEventListener('change',async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    if (file.size > 12 * 1024 * 1024) throw new Error('Zbyt duży plik.');
    const backup = parseBackupFile(await file.text());
    previewBackup(backup);
  } catch {
    toast('Nie można wczytać pliku. Wybierz pełną kopię JSON wyeksportowaną z Moje Auta.');
  }
});
$('#backup-verify-file').addEventListener('change',async event=>{
  const file=event.target.files[0];event.target.value='';
  if(!file)return;
  try{
    if(file.size>12*1024*1024)throw new Error('Zbyt duży plik.');
    const restored=parseBackupFile(await file.text()), counts=backupCounts(restored);
    const ok=await rememberBackup('verified',restored);
    updateBackupStatus();
    dialog('Test odtworzenia kopii',
      '<p><strong>Kopia poprawna. Test odtworzenia w pamięci zakończony pomyślnie.</strong></p><p>Aut: '+counts.vehicles+
      ', wpisów serwisu: '+counts.records+', tankowań: '+counts.refuels+', części: '+counts.parts+', odczytów: '+counts.readings+
      '.</p><p>Nie zapisano danych do garażu i nie wysłano pliku.'+
      (ok?'':' Nie udało się zapamiętać wyniku testu.')+'</p>',()=>true,{submit:'Zamknij'});
  }catch{
    toast('Test kopii nieudany. Plik uszkodzony, zbyt duży lub w nieobsługiwanym formacie. Garaż bez zmian.');
  }
});
window.addEventListener('hashchange',() => {
  if (location.hash !== '#main') navigate(location.hash.slice(1));
});
window.addEventListener('storage',event => {
  if (event.key === STORAGE_KEY || event.key === null) syncStorage(localStorage.getItem(STORAGE_KEY));
  else if(event.key === BACKUP_STATE_KEY) updateBackupStatus();
});
let visibleDate = localDate();
document.addEventListener('visibilitychange',() => {
  if (!document.hidden && visibleDate !== localDate()) {
    visibleDate = localDate();
    render();
  }
});
window.addEventListener('beforeinstallprompt',event => {
  event.preventDefault();
  installPrompt = event;
  if (page === 'ustawienia') render();
});
window.addEventListener('appinstalled',() => {
  installPrompt = null;
  if (page === 'ustawienia') render();
});

for (const element of document.querySelectorAll('[data-icon]')) element.innerHTML = icon(element.dataset.icon);
render();
navigate(location.hash.slice(1));
import('./weekly-client.mjs?v=weekly-1').then(({createWeeklyUI})=>{
  weeklyUI=createWeeklyUI({getVehicles:()=>garage.vehicles,taskFor:vehicleTaskPlan,carName:vehicleName,
    download,formatDate:formattedDate,formatLimit:deadlineDetail});
  weeklyUI.afterRender($('#main'),page);
}).catch(()=>{});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const showReady = () => {
    if (!navigator.serviceWorker.controller || offlineReady) return;
    offlineReady = true;
    $('#offline-status').textContent = 'Gotowy do pracy offline';
    if (page === 'ustawienia') render();
  };
  navigator.serviceWorker.addEventListener('controllerchange',showReady);
  navigator.serviceWorker.register('./sw.js').then(showReady).catch(() => {
    $('#offline-status').textContent = 'Dane na tym urządzeniu';
  });
}
