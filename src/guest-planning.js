// Private event planning; public confirmation unchanged.
export async function planningRoutes(request,env,url,h){
 const match=url.pathname.match(/^\/api\/(admin\/events|client)\/([^/]+)\/planning(?:\/(tables|seats|history|ages|status|table-batch|roster))?$/);
 if(!match)return null;
 const admin=match[1]==='admin/events',key=decodeURIComponent(match[2]),action=match[3]||'',method=request.method;
 const e=admin?await h.getEvent(env,key):await h.getEventByClientToken(env,key);
 if(!e)return h.json({error:'Evento não encontrado.'},404);
 if(!e.seating_enabled&&['tables','seats','table-batch','roster'].includes(action))return h.json({error:'Mapa de mesas desativado.'},403);
 if(method!=='GET'){
  if(request.headers.get('Origin')&&request.headers.get('Origin')!==url.origin)return h.json({error:'Origem inválida.'},403);
  if(!admin)h.requireClientPermission(e,'manage_guests');
  if(e.archived_at)return h.json({error:'Evento arquivado.'},409);
 }
 const q=(s,...args)=>env.DB.prepare(s).bind(...args);
 const rows=async(s,...args)=>(await q(s,...args).all()).results||[];
 try{
  if(method==='GET'&&action==='history'){
   const member=String(url.searchParams.get('member')||'');
   const valid=await q('SELECT m.id FROM guest_members m JOIN guests g ON g.id=m.guest_id WHERE m.id=? AND m.event_id=? AND m.deleted_at IS NULL AND g.deleted_at IS NULL',member,e.id).first();
   if(!valid)return h.json({error:'Pessoa não encontrada.'},404);
   const history=await rows('SELECT previous_status,new_status,changed_at FROM rsvp_member_history WHERE member_id=? ORDER BY id DESC LIMIT 100',member);
   return h.json({history,note:'Histórico individual a partir da ativação; respostas antigas não são reconstruídas.'});
  }
  if(method==='GET'&&action==='roster'){
   // Read the same active individual records used by the attendance summary.
   // A single flat query avoids guest-list hydration/filtering and includes
   // people whose household has a mixture of response statuses.
   const members=await rows(`SELECT m.id,m.guest_id AS family_id,m.name,m.person_type,m.attendance_status,m.child_age,
    CASE WHEN m.person_type='child' AND m.child_age IS NOT NULL AND m.child_age BETWEEN 0 AND 2 THEN 0 ELSE 1 END AS seat_units,
    COALESCE(NULLIF(g.group_label,''),g.primary_name) AS family,
    t.id AS table_id
    FROM guest_members m JOIN guests g ON g.id=m.guest_id AND g.event_id=m.event_id
    LEFT JOIN rsvp_seats s ON s.member_id=m.id
    LEFT JOIN rsvp_tables t ON t.id=s.table_id AND t.event_id=m.event_id
    WHERE m.event_id=? AND m.deleted_at IS NULL AND g.deleted_at IS NULL
    ORDER BY m.name COLLATE NOCASE,m.id`,e.id);
   const confirmed=members.filter(m=>m.attendance_status==='yes');
   const eligible=members.filter(m=>['yes','pending'].includes(m.attendance_status));
   return h.json({members:eligible,confirmed:confirmed.length,eligible:eligible.length,
    unassigned:eligible.filter(m=>!m.table_id).length,
    pending:members.filter(m=>m.attendance_status==='pending').length});
  }
  if(method==='GET'&&!action){
   const tables=await rows('SELECT t.id,t.name,t.capacity,(SELECT COUNT(*) FROM rsvp_seats s JOIN guest_members m ON m.id=s.member_id WHERE s.table_id=t.id AND NOT (m.person_type=\'child\' AND m.child_age IS NOT NULL AND m.child_age BETWEEN 0 AND 2)) AS occupied,(SELECT COUNT(*) FROM rsvp_seats s JOIN guest_members m ON m.id=s.member_id WHERE s.table_id=t.id AND m.person_type=\'child\' AND m.child_age IS NOT NULL AND m.child_age BETWEEN 0 AND 2) AS infants FROM rsvp_tables t WHERE event_id=? ORDER BY name COLLATE NOCASE',e.id);
   const seats=await rows('SELECT s.member_id,s.table_id FROM rsvp_seats s JOIN rsvp_tables t ON t.id=s.table_id WHERE t.event_id=?',e.id);
   const ages=await q('SELECT cutoffs FROM rsvp_age_ranges WHERE event_id=?',e.id).first();
   const changes=await rows('SELECT h.member_id,MAX(h.id) AS version,MAX(h.changed_at) AS changed_at FROM rsvp_member_history h JOIN guest_members m ON m.id=h.member_id JOIN guests g ON g.id=m.guest_id WHERE m.event_id=? AND m.deleted_at IS NULL AND g.deleted_at IS NULL GROUP BY h.member_id',e.id);
   return h.json({seating_enabled:!!e.seating_enabled,tables:e.seating_enabled?tables:[],seats:e.seating_enabled?seats:[],changes,cutoffs:ages?JSON.parse(ages.cutoffs):[2,5,9,12,17]});
  }
  if(method==='POST'&&action==='table-batch'){
   const b=await h.bodyJson(request),quantity=Number(b.quantity),capacity=Number(b.capacity??4);
   if(!Number.isInteger(quantity)||quantity<1||quantity>50||!Number.isInteger(capacity)||capacity<1||capacity>500)return h.json({error:'Informe 1 a 50 mesas e 1 a 500 lugares por mesa.'},400);
   const existing=await rows('SELECT name FROM rsvp_tables WHERE event_id=?',e.id);
   const names=new Set(existing.map(x=>x.name.toLowerCase()));
   let n=1;const statements=[];
   for(let i=0;i<quantity;i++){
    while(names.has(('Mesa '+n).toLowerCase()))n++;
    const name='Mesa '+n++;names.add(name.toLowerCase());
    statements.push(q('INSERT INTO rsvp_tables(id,event_id,name,capacity) VALUES(?,?,?,?)',crypto.randomUUID(),e.id,name,capacity));
   }
   await env.DB.batch(statements);return h.json({ok:true,created:quantity});
  }
  if(method==='POST'&&action==='tables'){
   const b=await h.bodyJson(request),name=String(b.name||'').trim(),capacity=Number(b.capacity);
   if(!name||name.length>60||!Number.isInteger(capacity)||capacity<1||capacity>500)return h.json({error:'Informe nome e capacidade de 1 a 500.'},400);
   if(b.id){await q('UPDATE rsvp_tables SET name=?,capacity=? WHERE id=? AND event_id=?',name,capacity,String(b.id),e.id).run();}
   else{await q('INSERT INTO rsvp_tables(id,event_id,name,capacity) VALUES(?,?,?,?)',crypto.randomUUID(),e.id,name,capacity).run();}
   return h.json({ok:true});
  }
  if(method==='DELETE'&&action==='tables'){
   const b=await h.bodyJson(request);await q('DELETE FROM rsvp_tables WHERE id=? AND event_id=?',String(b.id||''),e.id).run();return h.json({ok:true});
  }
  if(method==='POST'&&action==='seats'){
   const b=await h.bodyJson(request),ids=Array.isArray(b.members)?[...new Set(b.members.map(String))]:[],table=b.table?String(b.table):null;
   if(!ids.length||ids.length>80)return h.json({error:'Selecione de 1 a 80 pessoas.'},400);
   if(table&&!await q('SELECT id FROM rsvp_tables WHERE id=? AND event_id=?',table,e.id).first())return h.json({error:'Mesa não encontrada.'},404);
   const selected=JSON.stringify(ids);
   const valid=await q('SELECT COUNT(*) AS n FROM guest_members m JOIN guests g ON g.id=m.guest_id WHERE m.id IN (SELECT value FROM json_each(?)) AND m.event_id=? AND m.deleted_at IS NULL AND g.deleted_at IS NULL',selected,e.id).first();
   if(Number(valid?.n)!==ids.length)return h.json({error:'Pessoa não encontrada.'},404);
   if(table){
    const eligible=await q("SELECT COUNT(*) AS n FROM guest_members m JOIN guests g ON g.id=m.guest_id WHERE m.id IN (SELECT value FROM json_each(?)) AND m.event_id=? AND m.deleted_at IS NULL AND g.deleted_at IS NULL AND m.attendance_status IN ('yes','pending')",selected,e.id).first();
    if(Number(eligible?.n)!==ids.length)return h.json({error:'Selecione pessoas confirmadas ou aguardando resposta.'},409);
    // D1 executes batch atomically; avoid INSERT SELECT UPSERT portability issues
    // and ensure both capacity triggers and cross-event validation remain active.
    await env.DB.batch([
     q("DELETE FROM rsvp_seats WHERE member_id IN (SELECT value FROM json_each(?)) AND table_id IN (SELECT id FROM rsvp_tables WHERE event_id=?) AND table_id<>?",selected,e.id,table),
     q("INSERT INTO rsvp_seats(member_id,table_id) SELECT m.id,? FROM guest_members m WHERE m.event_id=? AND m.id IN (SELECT value FROM json_each(?)) AND NOT EXISTS(SELECT 1 FROM rsvp_seats s WHERE s.member_id=m.id)",table,e.id,selected)
    ]);
   }
   else await q('DELETE FROM rsvp_seats WHERE member_id IN (SELECT value FROM json_each(?)) AND table_id IN (SELECT id FROM rsvp_tables WHERE event_id=?)',selected,e.id).run();
   return h.json({ok:true});
  }
  if(method==='POST'&&action==='status'){
   const b=await h.bodyJson(request),ids=Array.isArray(b.members)?[...new Set(b.members.map(String))]:[],status=String(b.status||'');
   if(!ids.length||ids.length>80||!['yes','no','pending'].includes(status))return h.json({error:'Seleção ou situação inválida.'},400);
   const selected=JSON.stringify(ids),now=new Date().toISOString();
   const valid=await q('SELECT COUNT(*) AS n FROM guest_members m JOIN guests g ON g.id=m.guest_id WHERE m.id IN (SELECT value FROM json_each(?)) AND m.event_id=? AND m.deleted_at IS NULL AND g.deleted_at IS NULL',selected,e.id).first();
   if(Number(valid?.n)!==ids.length)return h.json({error:'Pessoa não encontrada.'},404);
   await env.DB.batch([
    q("UPDATE guest_members SET attendance_status=?,updated_at=?,qr_token=CASE WHEN ?='yes' THEN qr_token ELSE NULL END WHERE id IN (SELECT value FROM json_each(?)) AND event_id=? AND deleted_at IS NULL AND attendance_status<>?",status,now,status,selected,e.id,status),
    q(`UPDATE guests SET
     response_status=CASE WHEN EXISTS(SELECT 1 FROM guest_members m WHERE m.guest_id=guests.id AND m.deleted_at IS NULL AND m.attendance_status='yes') THEN 'yes'
     WHEN EXISTS(SELECT 1 FROM guest_members m WHERE m.guest_id=guests.id AND m.deleted_at IS NULL AND m.attendance_status='pending') THEN 'pending' ELSE 'no' END,
     qr_token=CASE WHEN EXISTS(SELECT 1 FROM guest_members m WHERE m.guest_id=guests.id AND m.deleted_at IS NULL AND m.attendance_status='yes') THEN qr_token ELSE NULL END,
     responded_at=CASE WHEN ?='pending' THEN responded_at ELSE ? END,updated_at=?
     WHERE id IN (SELECT guest_id FROM guest_members WHERE id IN (SELECT value FROM json_each(?)) AND event_id=?) AND event_id=? AND deleted_at IS NULL`,status,now,now,selected,e.id,e.id)
   ]);return h.json({ok:true});
  }
  if(method==='POST'&&action==='ages'){
   const b=await h.bodyJson(request),a=b.cutoffs;
   if(!Array.isArray(a)||!a.length||a.length>10||a.at(-1)!==17||a.some((v,i)=>!Number.isInteger(v)||v<0||v>17||(i>0&&v<=a[i-1])))return h.json({error:'Informe limites crescentes de 0 a 17, terminando em 17.'},400);
   await q('INSERT INTO rsvp_age_ranges(event_id,cutoffs) VALUES(?,?) ON CONFLICT(event_id) DO UPDATE SET cutoffs=excluded.cutoffs',e.id,JSON.stringify(a)).run();return h.json({ok:true});
  }
  return h.json({error:'Rota não encontrada.'},404);
 }catch(err){
  if(/CAPACITY_FULL/.test(String(err)))return h.json({error:'A capacidade do evento foi atingida.'},409);
  if(/TABLE_FULL/.test(String(err)))return h.json({error:'A mesa não tem lugares suficientes.'},409);
  if(/INVALID_SEAT/.test(String(err)))return h.json({error:'Atribua pessoas confirmadas ou aguardando resposta.'},409);
  if(/UNIQUE constraint/.test(String(err)))return h.json({error:'Já existe uma mesa com esse nome.'},409);
  console.warn('rsvp_planning_unavailable',err?.name);
  return h.json({error:'Planejamento indisponível. As confirmações continuam funcionando.'},503);
 }
}
