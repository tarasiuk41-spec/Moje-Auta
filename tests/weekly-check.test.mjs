import test from 'node:test';
import assert from 'node:assert/strict';
import {nextDigestDays,weeklyIssues,digestSchedule,digestCalendar} from '../weekly-check.mjs';
const date='2026-12-14';
const car={id:'one',mileage:11000,mileageDate:'2026-12-11',records:[]};
const forecast={earliest:'2026-12-16',latest:'2026-12-19',days:4};
test('only documents within 30 days or genuinely close recent mileage figures',()=>{
  const plan=()=>({tasks:[
    {key:'oc',name:'OC',limits:[{unit:'days',value:30}]},
    {key:'ac',name:'AC',limits:[{unit:'days',value:31}]},
    {key:'oil',name:'Olej',limits:[{unit:'km',value:450,forecast}]},
    {key:'lpg',name:'LPG',limits:[{unit:'km',value:800,forecast}]}
  ]});
  assert.deepEqual(weeklyIssues([car,{...car,demo:true}],plan,date).map(x=>x.key),['oc','oil']);
  assert.deepEqual(weeklyIssues([{...car,mileageDate:'2026-11-01'}],plan,date).map(x=>x.key),['oc','mileage']);
  assert.deepEqual(weeklyIssues([{...car,mileageDate:'',records:[{date:'2026-07-14',type:'oil',mileage:10000,intervalKm:10000}]}],()=>({tasks:[]}),date).map(x=>x.key),['mileage']);
});
test('only sends Mondays and counts, suppressing empty weeks and ignoring demo cars',()=>{
  const now=Date.parse('2026-12-14T06:59:00Z');
  assert.equal(nextDigestDays(now)[0],'2026-12-14');
  assert.equal(nextDigestDays(now+60000)[0],'2026-12-21');
  assert.equal(nextDigestDays(now).length,12);
  assert.deepEqual(digestSchedule([{...car,demo:true}],()=>({tasks:[]}),now),[]);
  assert.deepEqual(digestSchedule([car],(_car,date)=>({tasks:date==='2026-12-21'?[{key:'oc',name:'OC',limits:[{unit:'days',value:10}]}]:[]}),now),[{date:'2026-12-21',count:1}]);
});
test('calendar is Monday 08:00 Warsaw both winter and summer',()=>{
  const text=digestCalendar([{date:'2026-12-21',count:2},{date:'2027-04-05',count:1}]);
  assert.match(text,/DTSTART:20261221T070000Z/);
  assert.match(text,/DTSTART:20270405T060000Z/);
  assert.match(text,/BEGIN:VALARM/);
  assert.equal(digestCalendar([]),'');
});
