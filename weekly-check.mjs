const dayMs=86400000;
export const MAX_WEEKS=12;
export const mondayHour=8;
const visibleKinds=new Set(['oil','lpg','tank','technical','oc','ac']);
const plDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'});
const plClock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Warsaw',hour:'2-digit',hourCycle:'h23'});

function stamp(date){
  const at=typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)?Date.parse(date+'T00:00:00Z'):NaN;
  return Number.isFinite(at)&&new Date(at).toISOString().slice(0,10)===date?at:NaN;
}
export function localGarageDate(now=Date.now()){return plDay.format(now)}
const stringDay=stamp=>new Date(stamp).toISOString().slice(0,10);
export const since=(a,b)=>(stamp(b)-stamp(a))/dayMs;

export function nextDigestDays(now=Date.now()){
  const today=localGarageDate(now),start=stamp(today),dow=new Date(start).getUTCDay();
  let offset=(8-dow)%7;
  if(offset===0&&Number(plClock.format(now))>=mondayHour)offset=7;
  return Array.from({length:MAX_WEEKS},(_,i)=>stringDay(start+(offset+i*7)*dayMs));
}
export function weeklyIssues(vehicles,taskFor,date){
  if(!Number.isFinite(stamp(date)))return [];
  const hits=[];
  for(const car of vehicles){
    if(!car||car.demo)continue;
    const plan=taskFor(car,date);
    const age=since(car.mileageDate,date);
    const fresh=Number.isFinite(age)&&age>=0&&age<=30;
    let hasDistance=['oil',...(car.hasLpg?['lpg']:[])].some(type=>{
      const service=(car.records||[]).filter(r=>r.type===type&&typeof r.date==='string').sort((a,b)=>b.date.localeCompare(a.date))[0];
      return Number.isFinite(service?.mileage)&&service.intervalKm>0;
    });
    for(const t of plan?.tasks||[]){
      if(!visibleKinds.has(t.key))continue;
      const limits=t.limits||[];
      hasDistance||=limits.some(l=>l.unit==='km');
      const dated=limits.find(l=>l.unit==='days'&&Number.isFinite(l.value)&&l.value<=30);
      const measured=fresh?limits.find(l=>l.unit==='km'&&Number.isFinite(l.value)&&l.value<=500):null;
      // Do not turn a future mileage forecast into a scheduled deadline.
      if(dated||measured)hits.push({key:t.key,name:t.name,car,limit:dated??measured});
    }
    if(hasDistance&&!fresh)hits.push({key:'mileage',name:'Zaktualizuj przebieg',car,limit:null});
  }
  return hits;
}

export function digestSchedule(vehicles,taskFor,now=Date.now()){
  return nextDigestDays(now).map(date=>({date,count:Math.min(80,weeklyIssues(vehicles,taskFor,date).length)}))
    .filter(x=>x.count>0);
}

const utcSeconds=ms=>new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g,'');
function warsawMondayStart(date){
  const near=stamp(date);
  for(const h of [6,7,8]){
    const t=near+h*3600000;
    if(localGarageDate(t)===date&&Number(plClock.format(t))===mondayHour)return t;
  }
  return NaN;
}
export function digestCalendar(weeks, now=Date.now()){
  const events=[];
  for(const {date,count} of weeks){
    const t=warsawMondayStart(date);
    if(!Number.isFinite(t)||!Number.isInteger(count)||count<=0)continue;
    events.push(['BEGIN:VEVENT','UID:auto-week-'+date+'@moje-auta',
      'DTSTAMP:'+utcSeconds(now),'DTSTART:'+utcSeconds(t),'DTEND:'+utcSeconds(t+900000),
      'SUMMARY:Moje Auta - '+count+' do sprawdzenia',
      'DESCRIPTION:Sprawdź aktualne sprawy w aplikacji Moje Auta.','BEGIN:VALARM','TRIGGER:-PT0M',
      'ACTION:DISPLAY','DESCRIPTION:Sprawdź Moje Auta','END:VALARM','END:VEVENT'].join('\r\n'));
  }
  if(!events.length)return '';
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Moje Auta//Sprawy tygodnia//PL','CALSCALE:GREGORIAN',...events,'END:VCALENDAR',''].join('\r\n');
}
