import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const script = await readFile(new URL('../garage-main.js', import.meta.url), 'utf8');
const range = (start, end) => {
  const a = script.indexOf(start), b = script.indexOf(end, a);
  assert.ok(a >= 0 && b > a, 'forecast code bounds');
  return script.slice(a, b);
};
const forecast = runInNewContext([
  range('const pad =', 'function serviceDefaults('),
  range('const validDate =', 'const str ='),
  range('const sortRecords =', 'const badge ='),
  range('const MILEAGE_STALE_DAYS', 'function miniProgress('),
  '({mileageUsage, mileageForecast, forecastLabel, vehicleTaskPlan, serviceLimitText, deadlineColor})'
].join('\n'), {km:n=>String(n)+' km',number:new Intl.NumberFormat('pl-PL'),
  dateFormat:new Intl.DateTimeFormat('pl-PL',{timeZone:'UTC'})});

const vehicle = {
  mileage: 13000, mileageDate:'2026-03-15', hasLpg:true,
  records:[{type:'oil',date:'2025-11-01',mileage:8000,intervalKm:6000,intervalMonths:12}],
  readings:[{date:'2026-03-01',mileage:12720},{date:'2026-02-15',mileage:12440},{date:'2026-01-18',mileage:11880}],
  technical:'2026-04-04',oc:'',ac:'',tankDue:'',tankStart:'2018-01-01'
};

test('forecast uses measured recent usage and preserves both the date and odometer threshold', () => {
  const p = forecast.vehicleTaskPlan(vehicle,'2026-03-15');
  assert.equal(p.usage.status,'measured');
  assert.equal(p.usage.km,20);
  assert.equal(p.tasks[0].key,'technical');
  const oil = p.tasks.find(item=>item.key==='oil');
  assert.equal(oil.limits.length,2);
  assert.equal(oil.limits.find(x=>x.unit==='days').date,'2026-11-01');
  assert.equal(oil.limits.find(x=>x.unit==='km').target,14000);
  assert.equal(oil.deadline.value,1000);
  assert.equal(oil.deadline.forecast.days,50);
  assert.ok(oil.deadline.forecast.earliest<50 && 50<oil.deadline.forecast.latest);
  assert.match(forecast.serviceLimitText(oil.limits),/Termin:.*Pozostało 1000 km.*Prognoza: ok. \d+–\d+ tyg./);
  assert.equal(p.tasks.some(item=>item.key==='tank'),false);
});

test('31 days disables forecast, leaves actual date, and explicitly marks the odometer reading', () => {
  assert.equal(forecast.mileageUsage(vehicle,'2026-04-14').status,'measured');
  const p = forecast.vehicleTaskPlan(vehicle,'2026-04-15');
  assert.equal(p.usage.status,'stale');
  const oil = p.tasks.find(x=>x.key==='oil'), distance = oil.limits.find(x=>x.unit==='km');
  assert.equal(oil.deadline.unit,'days');
  assert.equal(distance.forecast,null);
  assert.equal(forecast.deadlineColor(distance),'');
  assert.match(forecast.serviceLimitText(oil.limits),/wg odczytu z/);
  assert.doesNotMatch(forecast.serviceLimitText(oil.limits),/Prognoza/);
});

test('missing history, zero distance and a reset do not cause made-up forecasts', () => {
  for (const readings of [[],[{date:'2026-03-01',mileage:13000}],[{date:'2026-03-10',mileage:17000},{date:'2026-02-14',mileage:10000}],[{date:'2026-03-14',mileage:11000},{date:'2026-02-14',mileage:10000}]]) {
    const p = forecast.vehicleTaskPlan({...vehicle,readings,technical:''},'2026-03-15');
    assert.equal(p.usage.status,'insufficient');
    assert.equal(p.oil.next.unit,'days');
    assert.equal(p.oil.limits.find(x=>x.unit==='km').forecast,null);
  }
  assert.equal(forecast.mileageUsage({...vehicle,mileageDate:'2026-03-16'},'2026-03-15').status,'insufficient');
});

test('repairs with odometer readings can support the model; a new confirmed reading recomputes it', () => {
  const records = [...vehicle.records,{type:'repair',date:'2026-02-14',mileage:12420}];
  const before = forecast.vehicleTaskPlan({...vehicle,records,readings:[]},'2026-03-15');
  const after = forecast.vehicleTaskPlan({...vehicle,records,readings:[{date:'2026-03-15',mileage:13000}],
    mileageDate:'2026-04-01',mileage:13600},'2026-04-01');
  assert.equal(before.usage.status,'measured');
  assert.ok(after.usage.km>before.usage.km);
  assert.ok(after.oil.limits.find(x=>x.unit==='km').forecast.days < before.oil.limits.find(x=>x.unit==='km').forecast.days);
});

test('an estimated reached date is not a recorded overrun', () => {
  const model = forecast.mileageForecast(100,{status:'measured',age:15,km:20,low:16,high:24});
  assert.equal(model.latest,0);
  assert.match(forecast.forecastLabel(model),/może być już osiągnięty/);
  assert.equal(forecast.mileageForecast(-100,{status:'measured',age:0,km:20,low:16,high:24}),null);
});
