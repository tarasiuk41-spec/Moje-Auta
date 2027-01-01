import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
const js=await readFile(new URL('../garage-main.js',import.meta.url),'utf8');
const range=(start,end)=>js.slice(js.indexOf(start),js.indexOf(end,js.indexOf(start)));
const code=[range('const pad =','function serviceDefaults('),range('const validDate =','let garage;'),range('const refuelsOf =','const nextMileage ='),range('function mergeBackup(','function previewBackup('),'({validRefuel,validVehicle,unpack,fuelSegments,fuelSummary,mergeBackup})'].join('\n');
const api=runInNewContext(code,{TYPES:{oil:{name:'Oil'},lpg:{name:'LPG'},repair:{name:'Repair'}},CATEGORIES:[],FILTERS:[],normalizeVin:x=>x,isVin:()=>false,vehicleName:v=>v.make+' '+v.model,km:n=>n+' km',money:n=>String(n)});
const row=(id,fuel,mileage,liters,cost,full=true,missed=false,date='2026-12-01')=>({id,fuel,mileage,liters,cost,full,missed,date});
const refuels=[row('a','LPG',10000,40,12000),row('b','PB',10000,30,18000),row('c','LPG',10200,10,3000,false),row('d','LPG',10500,25,7500),row('e','PB',10500,5,3000)];
const clean=x=>JSON.parse(JSON.stringify(x));
const vehicle={id:'v',make:'Test',model:'Auto',year:0,engine:'',vin:'',registration:'',mileage:10500,mileageDate:'2026-12-01',technical:'',oc:'',ac:'',hasLpg:true,tankStart:'',tankDue:'',records:[],shelf:[],readings:[]};
const garage=v=>({version:1,theme:'light',selectedId:v.id,vehicles:[v]});
test('legacy garage remains valid without refuels; classified entries validate',()=>{
 assert.ok(api.validVehicle(vehicle));
 assert.deepEqual(clean(api.unpack(garage(vehicle))),garage(vehicle));
 assert.ok(api.validVehicle({...vehicle,refuels}));
 assert.ok(!api.validRefuel({...refuels[0],liters:0}));
 assert.ok(!api.validRefuel({...refuels[0],fuel:'x'}));
 assert.ok(!api.validRefuel({...refuels[0],date:'2026-02-31'}));
 assert.ok(!api.validVehicle({...vehicle,refuels:[refuels[0],refuels[0]]}));
});
test('full to full only same fuel, partials and same odometer between fuels',()=>{
 assert.equal(api.fuelSegments(refuels.slice(0,3)).length,0);
 const [a,b]=api.fuelSegments(refuels);
 assert.equal(a.fuel,'LPG');assert.equal(a.distance,500);assert.equal(a.liters,35);assert.equal(a.cost,10500);assert.equal(a.l100,7);
 assert.equal(b.fuel,'PB');assert.equal(b.l100,1);
 assert.equal(api.fuelSummary(refuels,'LPG').average,7);
 assert.equal(api.fuelSummary(refuels,'LPG').cost,22500);
 assert.equal(api.fuelSummary(refuels,'PB').cost,21000);
});
test('unknown or missed tanking invalidates interval, zero distance not divided',()=>{
 assert.equal(api.fuelSegments([refuels[0],row('n',undefined,10100,1,null),refuels[3]]).length,0);
 assert.equal(api.fuelSegments([refuels[0],{...refuels[2],missed:true},refuels[3]]).length,0);
 assert.equal(api.fuelSegments([refuels[0],{...refuels[3],mileage:10000}]).length,0);
 assert.equal(api.fuelSummary([refuels[0],{...refuels[3],cost:null}],'LPG').costPer100,null);
});
test('backup merge adds fuels only once and keeps local choice in conflicts',()=>{
 const local=garage({...vehicle,refuels:refuels.slice(0,2)});
 const incoming=garage({...vehicle,refuels});
 const m=api.mergeBackup(local,incoming);
 assert.equal(m.count.refuels,3); assert.equal(m.next.vehicles[0].refuels.length,5);
 const again=api.mergeBackup(m.next,incoming);assert.equal(again.count.refuels,0);assert.equal(again.next.vehicles[0].refuels.length,5);
 const old=api.mergeBackup(m.next,garage(vehicle));assert.equal(old.next.vehicles[0].refuels.length,5);
 const changed=api.mergeBackup(m.next,garage({...vehicle,refuels:[{...refuels[0],fuel:'PB'}]}));
 assert.equal(changed.count.conflicts,1);assert.equal(changed.next.vehicles[0].refuels[0].fuel,'LPG');
});
