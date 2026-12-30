import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../src/index.js';
import {memberSummary,ageBands,groupSeatingFamilies} from '../public/guest-planning.js';
const origin='https://rsvp.example.test';
async function fixture(){
 const db=new DatabaseSync(':memory:'); db.exec('PRAGMA foreign_keys=ON');
 for(const name of ['0001_init.sql','0002_v1.sql','0003_v2.sql','0004_guest_type_limits.sql','0005_import_passkeys_checkin.sql','0006_live_scanner_retention.sql','0007_child_ages.sql','0008_guest_planning.sql','0009_pending_seating.sql','0010_infant_seating.sql','0011_nominal_invites.sql','0012_optional_seating.sql'])db.exec(readFileSync(new URL('../migrations/'+name,import.meta.url),'utf8'));
 const binding={prepare(sql){const s=db.prepare(sql);const bound=args=>({first:async()=>s.get(...args)||null,all:async()=>({results:s.all(...args)}),run:async()=>({meta:{changes:s.run(...args).changes}})});return{...bound([]),bind(...args){return bound(args)}}},async batch(statements){db.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}}};
 const env={DB:binding,ADMIN_PASSWORD:'fixture-password',SESSION_SECRET:'fixture-secret-not-used-in-production'};
 const stamp='2026-10-14T10:00:00Z';
 for(const id of ['e1','e2'])db.prepare("INSERT INTO events(id,title,slug,rsvp_mode,list_behavior,status,client_token,created_at,updated_at) VALUES(?,?,?,'list','strict','active',?,?,?)").run(id,id,id,'token-'+id,stamp,stamp);
 db.exec('UPDATE events SET seating_enabled=1');
 const send=async(path,{method='GET',body,cookie}={})=>worker.fetch(new Request(origin+path,{method,headers:{...(method==='GET'?{}:{origin,'content-type':'application/json'}),...(cookie?{cookie}:{})},...(method==='GET'?{}:{body:JSON.stringify(body||{})})}),env);
 const login=await send('/api/admin/login',{method:'POST',body:{password:'fixture-password'}});
 const cookie=login.headers.get('set-cookie').split(';')[0];
 const admin=(path,method='GET',body)=>send('/api/admin/events/'+path,{method,body,cookie});
 const create=async(id,people)=>{const r=await admin(id+'/guests','POST',{primary_name:people[0].name,members:people});assert.equal(r.status,200);return(await r.json()).guest;};
 return {db,send,admin,create};
}
test('strict household totals, mixed states, capacity, cross-event access and history',async()=>{
 const x=await fixture(),g=await x.create('e1',[{name:'Ana',person_type:'adult',attendance_status:'yes'},{name:'Bia',person_type:'child',child_age:3,attendance_status:'pending'},{name:'Caio',person_type:'adult',attendance_status:'no'}]);
 const other=await x.create('e2',[{name:'Outra',person_type:'adult',attendance_status:'yes'}]);
 const a=g.members[0].id,b=g.members[1].id;
 const list=await(await x.admin('e1/guests?status=pending')).json();
 assert.equal(list.guests.length,1);assert.equal(list.counts.total,3);assert.equal(list.counts.families,1);assert.equal(list.counts.pending,1);assert.equal(list.counts.no,1);
 assert.equal((await x.admin('e1/planning/tables','POST',{name:'Mesa 1',capacity:1})).status,200);
 const t=(await(await x.admin('e1/planning')).json()).tables[0];
 assert.equal((await x.admin('e1/planning/seats','POST',{table:t.id,members:[a]})).status,200);
 assert.equal((await x.admin('e1/planning/seats','POST',{table:t.id,members:[other.members[0].id]})).status,404);
 assert.equal((await x.admin('e1/planning/status','POST',{members:[b],status:'yes'})).status,200);
 assert.equal((await x.admin('e1/planning/seats','POST',{table:t.id,members:[b]})).status,409);
 assert.equal((await x.admin('e1/planning/status','POST',{members:[a],status:'no'})).status,200);
 assert.equal((await(await x.admin('e1/planning')).json()).seats.length,0);
 const history=await(await x.admin('e1/planning/history?member='+a)).json();
 assert.equal(history.history[0].previous_status,'yes');assert.equal(history.history[0].new_status,'no');
 assert.equal((await x.admin('e1/planning/history?member='+other.members[0].id)).status,404);
 assert.equal((await x.send('/api/admin/events/e1/planning')).status,401);
 assert.equal((await x.admin('e1/planning/ages','POST',{cutoffs:[2,7,17]})).status,200);
 assert.deepEqual((await(await x.admin('e1/planning')).json()).cutoffs,[2,7,17]);
 assert.equal((await x.admin('e1/planning/ages','POST',{cutoffs:[5,3,17]})).status,400);
});
test('age groups retain unknown and zero and counts refer to people',()=>{
 const members=[{person_type:'child',child_age:0,attendance_status:'yes'},{person_type:'child',child_age:null,attendance_status:'yes'},{person_type:'adult',attendance_status:'pending'}];
 assert.deepEqual(memberSummary([{members}]),{total:3,yes:2,no:0,pending:1,adults:1,children:2});
 assert.deepEqual(ageBands(members,[2,17]).map(a=>a.count),[1,0,1]);
});

test('batch table creation preserves prior assignments and rejects invalid quantities',async()=>{
 const x=await fixture();
 const g=await x.create('e1',[{name:'Ana',person_type:'adult',attendance_status:'yes'}]);
 assert.equal((await x.admin('e1/planning/tables','POST',{name:'Mesa 1',capacity:2})).status,200);
 const t=(await(await x.admin('e1/planning')).json()).tables[0];
 assert.equal((await x.admin('e1/planning/seats','POST',{table:t.id,members:[g.members[0].id]})).status,200);
 assert.equal((await x.admin('e1/planning/table-batch','POST',{quantity:3,capacity:8})).status,200);
 const d=await(await x.admin('e1/planning')).json();
 assert.deepEqual(d.tables.map(t=>t.name),['Mesa 1','Mesa 2','Mesa 3','Mesa 4']);
 assert.equal(d.tables[0].occupied,1);
 assert.equal(d.tables[1].capacity,8);
 assert.equal((await x.admin('e1/planning/table-batch','POST',{quantity:51,capacity:8})).status,400);
 assert.equal((await(await x.admin('e2/planning')).json()).tables.length,0);
 assert.equal((await x.send('/api/admin/events/e1/planning/table-batch',{method:'POST',body:{quantity:1,capacity:8}})).status,401);
});

test('four-seat defaults, idempotent assignments, transfers and full-table rollback',async()=>{
 const x=await fixture(),g=await x.create('e1',Array.from({length:5},(_,i)=>({name:'Pessoa '+i,person_type:'adult',attendance_status:'yes'})));
 const ids=g.members.map(m=>m.id);
 assert.equal((await x.admin('e1/planning/table-batch','POST',{quantity:2})).status,200);
 const [a,b]=(await(await x.admin('e1/planning')).json()).tables;
 assert.equal(a.capacity,4);assert.equal(b.capacity,4);
 assert.equal((await x.admin('e1/planning/seats','POST',{table:a.id,members:ids.slice(0,4)})).status,200);
 assert.equal((await x.admin('e1/planning/seats','POST',{table:b.id,members:[ids[4]]})).status,200);
 assert.equal((await x.admin('e1/planning/seats','POST',{table:a.id,members:[ids[0]]})).status,200);
 assert.equal((await x.admin('e1/planning/seats','POST',{table:a.id,members:[ids[4]]})).status,409);
 let data=await(await x.admin('e1/planning')).json();
 assert.equal(data.seats.find(s=>s.member_id===ids[4]).table_id,b.id);
 assert.equal((await x.admin('e1/planning/seats','POST',{table:b.id,members:[ids[0]]})).status,200);
 data=await(await x.admin('e1/planning')).json();
 assert.deepEqual(data.tables.map(t=>t.occupied),[3,2]);
 assert.equal(data.seats.length,5);
});

test('seating roster reads individual confirmations independently of family and guest-list hydration',async()=>{
 const x=await fixture(),g=await x.create('e1',[
  {name:'Ana',person_type:'adult',attendance_status:'yes'},
  {name:'Bia',person_type:'child',attendance_status:'yes'},
  {name:'Caio',person_type:'adult',attendance_status:'pending'}]);
 await x.create('e2',[{name:'Outro evento',person_type:'adult',attendance_status:'yes'}]);
 const a=g.members[0].id,b=g.members[1].id;
 let r=await(await x.admin('e1/planning/roster')).json();
 assert.equal(r.confirmed,2);assert.equal(r.unassigned,3);assert.equal(r.eligible,3);assert.equal(r.pending,1);
 assert.deepEqual(r.members.map(m=>m.id),[a,b,g.members[2].id]);
 await x.admin('e1/planning/table-batch','POST',{quantity:2});
 const [table]=(await(await x.admin('e1/planning')).json()).tables;
 assert.equal((await x.admin('e1/planning/seats','POST',{table:table.id,members:[a]})).status,200);
 r=await(await x.admin('e1/planning/roster')).json();
 assert.equal(r.confirmed,2);assert.equal(r.unassigned,2);
 assert.equal(r.members.find(m=>m.id===a).table_id,table.id);
 assert.equal(r.members.find(m=>m.id===b).table_id,null);
 assert.equal((await x.send('/api/admin/events/e1/planning/roster')).status,401);
 assert.equal((await x.admin('e1/planning/seats','POST',{table:null,members:[a]})).status,200);
 assert.equal((await(await x.admin('e1/planning/roster')).json()).unassigned,3);
});

test('pending seating reserves places without confirming anyone and releases on refusal',async()=>{
 const x=await fixture(),g=await x.create('e1',[{name:'Ana',person_type:'adult',attendance_status:'pending'},{name:'Bia',person_type:'child',attendance_status:'pending'},{name:'Caio',person_type:'adult',attendance_status:'no'}]);
 const [a,b,c]=g.members.map(m=>m.id);
 await x.admin('e1/planning/table-batch','POST',{quantity:1});
 const table=(await(await x.admin('e1/planning')).json()).tables[0];
 assert.equal((await x.admin('e1/planning/roster')).status,200);
 assert.equal((await x.admin('e1/planning/seats','POST',{table:table.id,members:[a,b]})).status,200);
 assert.equal((await x.admin('e1/planning/seats','POST',{table:table.id,members:[c]})).status,409);
 let r=await(await x.admin('e1/planning/roster')).json();
 assert.equal(r.confirmed,0);assert.equal(r.pending,2);assert.equal(r.unassigned,0);
 assert.equal((await x.admin('e1/planning/status','POST',{members:[a],status:'yes'})).status,200);
 assert.equal((await(await x.admin('e1/planning')).json()).seats.length,2);
 assert.equal((await x.admin('e1/planning/status','POST',{members:[a],status:'pending'})).status,200);
 assert.equal((await(await x.admin('e1/planning')).json()).seats.length,2);
 assert.equal((await x.admin('e1/planning/status','POST',{members:[b],status:'no'})).status,200);
 assert.equal((await(await x.admin('e1/planning')).json()).seats.length,1);
});

 test('seating groups keep identical family names separate and group by stable ID',()=>{const groups=groupSeatingFamilies([{id:'a',family_id:'g1',family:'Silva',name:'Ana'},{id:'b',family_id:'g2',family:'Silva',name:'Bia'},{id:'c',family_id:'g1',family:'Silva',name:'Caio'}]);assert.equal(groups.length,2);assert.deepEqual(groups.map(g=>g.members.map(m=>m.id)),[['a','c'],['b']]);});

test('infants aged 0–2 remain with families without consuming capacity; unknown and age 3 require seats',async()=>{
 const x=await fixture(),g=await x.create('e1',[
 ...Array.from({length:4},(_,i)=>({name:'Adulto '+i,person_type:'adult',attendance_status:'yes'})),
 {name:'Bebê 0',person_type:'child',child_age:0,attendance_status:'pending'},
 {name:'Bebê 2',person_type:'child',child_age:2,attendance_status:'yes'},
 {name:'Criança 3',person_type:'child',child_age:3,attendance_status:'yes'},
 {name:'Idade desconhecida',person_type:'child',attendance_status:'pending'}]);
 const ids=g.members.map(m=>m.id);
 await x.admin('e1/planning/table-batch','POST',{quantity:1});
 const table=(await(await x.admin('e1/planning')).json()).tables[0];
 assert.equal((await x.admin('e1/planning/seats','POST',{table:table.id,members:ids.slice(0,4)})).status,200);
 assert.equal((await x.admin('e1/planning/seats','POST',{table:table.id,members:ids.slice(4,6)})).status,200);
 for(const id of ids.slice(6))assert.equal((await x.admin('e1/planning/seats','POST',{table:table.id,members:[id]})).status,409);
 const plan=await(await x.admin('e1/planning')).json();
 assert.equal(plan.tables[0].occupied,4);assert.equal(plan.tables[0].infants,2);assert.equal(plan.seats.length,6);
 assert.equal((await x.admin('e1/planning/tables','POST',{id:table.id,name:table.name,capacity:4})).status,200);
 assert.equal((await x.admin('e1/planning/tables','POST',{id:table.id,name:table.name,capacity:3})).status,409);
 const roster=await(await x.admin('e1/planning/roster')).json();
 assert.deepEqual(ids.map(id=>roster.members.find(m=>m.id===id).seat_units),[1,1,1,1,0,0,1,1]);
 assert.equal(roster.eligible,8);assert.equal(roster.unassigned,2);
 assert.equal(roster.members.find(m=>m.id===ids[4]).attendance_status,'pending');
});
