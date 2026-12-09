// Private guest management enhancements, using existing Libri controls.
export function memberSummary(guests){
 const members=guests.flatMap(g=>g.members||[]);
 const yes=members.filter(m=>m.attendance_status==='yes').length,no=members.filter(m=>m.attendance_status==='no').length;
 return {total:members.length,yes,no,pending:members.length-yes-no,adults:members.filter(m=>m.person_type==='adult').length,children:members.filter(m=>m.person_type==='child').length};
}
export function ageBands(members,cutoffs=[2,5,9,12,17]){
 const result=cutoffs.map((end,i)=>({label:(i?cutoffs[i-1]+1:0)+'–'+end,count:0}));result.push({label:'?',count:0});
 for(const m of members){if(m.person_type!=='child'||m.attendance_status!=='yes')continue;
 const index=m.child_age==null?-1:cutoffs.findIndex(end=>Number(m.child_age)<=end);
 result[index<0?result.length-1:index].count++;}
 return result;
}
export function guestPlanning({root,event,base,canManage,canExport,L,api,modal,toast,esc,tr,attendanceLabel,refresh}){
 let data=null;let baseline=0;let latest=0;let initialized=false;let version=0;
 const storageKey='libri-rsvp-seen-'+event.id;
 try{baseline=Number(localStorage.getItem(storageKey)||0);}catch{}
 const t=(a,b)=>tr(L,a,b),say=s=>attendanceLabel(s,L);
 const btn=(label,id)=>'<button type="button" class="btn secondary small" id="'+id+'">'+label+'</button>';
 const buttons=root.querySelector('#guestPlanningTools');
 const message=root.querySelector('#guestPlanningMessage');
 const all=async()=>(await api(base+'/guests?q=&status=')).guests||[];
 const request=(route,body,method='POST')=>api(base+'/planning/'+route,{method,body:JSON.stringify(body)});
 async function load(){
  const loadVersion=++version;
  try{const next=await api(base+'/planning');if(loadVersion!==version)return;data=next;latest=Math.max(0,...(data.changes||[]).map(x=>Number(x.version)||0));if(!initialized){initialized=true;try{localStorage.setItem(storageKey,String(latest));}catch{}}message.textContent='';}
  catch{if(loadVersion!==version)return;data=null;message.textContent=t('Mesas e histórico indisponíveis no momento.','Seating and history currently unavailable.');}
 }
 function acknowledge(){try{localStorage.setItem(storageKey,String(latest));}catch{}baseline=latest;highlight();}
 function highlight(){
  const changes=new Map((data?.changes||[]).map(x=>[x.member_id,Number(x.version)]));
  const count=[...changes.values()].filter(v=>v>baseline).length;
  root.querySelectorAll('[data-planning-member]').forEach(el=>{
   const changed=changes.has(el.dataset.planningMember)&&changes.get(el.dataset.planningMember)>baseline;
   el.classList.toggle('planning-new',changed);
   const flag=el.querySelector('.planning-change');if(flag)flag.hidden=!changed;

  });
  const b=root.querySelector('#markPlanningSeen');if(b){b.hidden=!count;b.textContent=t(count+' alterações · marcar vistas',count+' changes · mark seen');}
 }
 async function showHistory(member,name){
  try{const r=await api(base+'/planning/history?member='+encodeURIComponent(member));modal(t('Histórico de presença','Attendance history')+' · '+name,
    '<p class="subtle">'+t('Registros a partir da ativação deste recurso.','Records since this feature was activated.')+'</p>'+
    (r.history||[]).map(h=>'<div class="notice" style="margin:8px 0"><strong>'+esc(h.previous_status?say(h.previous_status)+' → ':'')+esc(say(h.new_status))+'</strong><div class="subtle">'+esc(new Date(h.changed_at).toLocaleString(L==='en'?'en-US':'pt-BR'))+'</div></div>').join('')+
    (!(r.history||[]).length?'<p class="subtle">'+t('Ainda não há alterações registradas.','No changes recorded yet.')+'</p>':''));
  }catch(e){toast(e.message,true);}
 }
 async function changeStatus(ids,status){
  if(!ids.length)return;
  if(!confirm(t('Alterar a presença de '+ids.length+' pessoa(s)?','Change attendance for '+ids.length+' guest(s)?')))return;
  try{await request('status',{members:ids,status});await refresh();toast(t('Presença atualizada.','Attendance updated.'));}
  catch(e){toast(e.message,true);}
 }
 async function openTables(){
  await load();if(!data)return;
  const guests=await all();const confirmed=guests.flatMap(g=>(g.members||[]).filter(m=>m.attendance_status==='yes').map(m=>({...m,family:g.group_label||g.primary_name})));
  const seats=new Map(data.seats.map(x=>[x.member_id,x.table_id]));
  const w=modal(t('Organização das mesas','Seating plan'),'<div id="planningTables"></div>',t('Distribua somente pessoas confirmadas.','Assign confirmed guests only.'),true);
  const host=w.querySelector('#planningTables');
  const draw=()=>{
   host.innerHTML='<div class="overview-stats"><div class="overview-stat"><span>'+t('Confirmados','Confirmed')+'</span><strong>'+confirmed.length+'</strong></div><div class="overview-stat"><span>'+t('Sem mesa','Unassigned')+'</span><strong>'+confirmed.filter(m=>!seats.has(m.id)).length+'</strong></div></div>'+
   data.tables.map(table=>'<section class="card panel" style="margin:10px 0"><div class="section-title"><div><h3>'+esc(table.name)+'</h3><span class="subtle">'+table.occupied+' / '+table.capacity+' · '+(table.capacity-table.occupied)+' '+t('livres','available')+'</span></div>'+(canManage?'<div class="actions"><button class="btn secondary small" data-table-edit="'+esc(table.id)+'">'+t('Editar','Edit')+'</button><button class="btn danger small" data-table-delete="'+esc(table.id)+'">'+t('Excluir','Delete')+'</button></div>':'')+'</div><div class="subtle">'+confirmed.filter(m=>seats.get(m.id)===table.id).map(m=>esc(m.name)).join(', ')+'</div></section>').join('')+
   (canManage?'<form id="newTable"><div class="row"><div class="field"><label>'+t('Nome da mesa','Table name')+'</label><input name="name" required maxlength="60"></div><div class="field"><label>'+t('Lugares','Seats')+'</label><input type="number" name="capacity" required min="1" max="500" value="8"></div></div><button class="btn small">'+t('Adicionar mesa','Add table')+'</button></form><h3 style="margin-top:20px">'+t('Distribuir convidados','Assign guests')+'</h3><div class="field"><select id="targetTable"><option value="">'+t('Sem mesa','Unassigned')+'</option>'+data.tables.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('')+'</select></div><div class="planning-person-list">'+confirmed.map(m=>'<label class="check"><input type="checkbox" value="'+esc(m.id)+'" data-seat-person> <span>'+esc(m.name)+' <small>('+esc(data.tables.find(x=>x.id===seats.get(m.id))?.name||t('Sem mesa','Unassigned'))+')</small></span></label>').join('')+'</div><button type="button" class="btn small" id="saveSeats">'+t('Atribuir selecionados','Assign selected')+'</button>':'');
   if(!canManage)return;
   const perform=async(fn)=>{try{await fn();w.closeModal();await refresh();await openTables();}catch(e){toast(e.message,true);}};
   host.querySelector('#newTable').onsubmit=e=>{e.preventDefault();const d=new FormData(e.currentTarget);perform(()=>request('tables',{name:d.get('name'),capacity:Number(d.get('capacity'))}));};
   host.querySelectorAll('[data-table-edit]').forEach(b=>b.onclick=()=>{const table=data.tables.find(x=>x.id===b.dataset.tableEdit);const editor=modal(t('Editar mesa','Edit table'),'<form id="tableEdit"><div class="field"><label>'+t('Nome','Name')+'</label><input required maxlength="60" name="name" value="'+esc(table.name)+'"></div><div class="field"><label>'+t('Lugares','Seats')+'</label><input type="number" min="1" max="500" name="capacity" required value="'+table.capacity+'"></div><button class="btn">'+t('Salvar','Save')+'</button></form>');editor.querySelector('form').onsubmit=e=>{e.preventDefault();const d=new FormData(e.currentTarget);editor.closeModal();perform(()=>request('tables',{id:table.id,name:d.get('name'),capacity:Number(d.get('capacity'))}));};});
   host.querySelectorAll('[data-table-delete]').forEach(b=>b.onclick=()=>{if(confirm(t('Excluir a mesa e liberar os convidados?','Delete this table and unassign guests?')))perform(()=>request('tables',{id:b.dataset.tableDelete},'DELETE'));});
   host.querySelector('#saveSeats').onclick=()=>{const members=[...host.querySelectorAll('[data-seat-person]:checked')].map(x=>x.value);if(!members.length)return toast(t('Selecione convidados.','Select guests.'),true);perform(()=>request('seats',{members,table:host.querySelector('#targetTable').value||null}));};
  };draw();
 }
 async function showAges(){
  await load();if(!data)return;const guests=await all();const ages=ageBands(guests.flatMap(g=>g.members||[]),data.cutoffs);
  const w=modal(t('Idades das crianças','Children by age'),'<div class="overview-stats">'+ages.map(a=>'<div class="overview-stat"><span>'+esc(a.label==='?'?t('Sem idade','Unknown'):a.label)+'</span><strong>'+a.count+'</strong></div>').join('')+'</div>'+(canManage?'<form id="ageForm"><div class="field"><label>'+t('Última idade de cada faixa (separadas por vírgula)','Upper age of each range, comma-separated')+'</label><input name="cutoffs" required value="'+esc(data.cutoffs.join(', '))+'"></div><p class="subtle">'+t('Ex.: 2, 5, 9, 12, 17. A primeira faixa começa em 0.','Example: 2, 5, 9, 12, 17. The first range begins at 0.')+'</p><button class="btn">'+t('Salvar faixas','Save ranges')+'</button></form>':''));
  if(canManage)w.querySelector('form').onsubmit=async e=>{e.preventDefault();const raw=String(new FormData(e.currentTarget).get('cutoffs'));if(!/^\s*\d+(\s*,\s*\d+)*\s*$/.test(raw))return toast(t('Informe números separados por vírgula.','Use comma-separated numbers.'),true);try{await request('ages',{cutoffs:raw.split(',').map(Number)});w.closeModal();await showAges();}catch(err){toast(err.message,true);}};
 }
 async function printList(){
  const w=modal(t('Lista para impressão','Print guest list'),'<form><div class="field"><label>'+t('Organização','Sort by')+'</label><select name="sort"><option value="name">'+t('Ordem alfabética','Alphabetical')+'</option><option value="table">'+t('Por mesa','By table')+'</option></select></div><label class="check"><input type="checkbox" name="confirmed" checked>'+t('Somente confirmados','Confirmed only')+'</label><button class="btn">'+t('Preparar lista','Prepare list')+'</button></form>');
  w.querySelector('form').onsubmit=async e=>{
   e.preventDefault();const d=new FormData(e.currentTarget),win=window.open('','_blank');if(!win)return toast(t('Permita abrir a janela de impressão.','Allow the print window.'),true);win.opener=null;
   try{await load();if(d.get('sort')==='table'&&!data)throw Error(t('Mesas indisponíveis.','Tables unavailable.'));
    const people=(await all()).flatMap(g=>(g.members||[]).map(m=>({...m,family:g.group_label||g.primary_name}))).filter(m=>!d.has('confirmed')||m.attendance_status==='yes');
    const seatMap=new Map((data?.seats||[]).map(s=>[s.member_id,s.table_id])),tables=new Map((data?.tables||[]).map(s=>[s.id,s.name]));
    const tableName=m=>tables.get(seatMap.get(m.id))||t('Sem mesa','Unassigned');
    people.sort((a,b)=>(d.get('sort')==='table'?tableName(a).localeCompare(tableName(b),L,{numeric:true}):0)||a.name.localeCompare(b.name,L));
    win.document.write('<!doctype html><meta charset="utf-8"><title>'+esc(event.title)+'</title><style>@page{size:A4;margin:13mm}body{font:12px Arial;color:#333}table{border-collapse:collapse;width:100%}td,th{padding:7px;border-bottom:1px solid #ddd;text-align:left}tr{break-inside:avoid}@media print{button{display:none}}</style><h1>'+esc(event.title)+'</h1><p>'+people.length+' '+t('pessoas','people')+'</p><button onclick="window.print()">'+t('Imprimir / salvar PDF','Print / save PDF')+'</button><table><thead><tr><th>#</th><th>'+t('Nome','Name')+'</th><th>'+t('Família','Family')+'</th><th>'+t('Presença','Attendance')+'</th><th>'+t('Mesa','Table')+'</th></tr></thead><tbody>'+people.map((m,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(m.name)+'</td><td>'+esc(m.family)+'</td><td>'+esc(say(m.attendance_status))+'</td><td>'+esc(tableName(m))+'</td></tr>').join('')+'</tbody></table>');win.document.close();w.closeModal();
   }catch(err){win.close();toast(err.message,true);}
  };
 }
 async function chooseBulk(guests){
  if(!canManage)return;
  const people=guests.flatMap(g=>g.members||[]),w=modal(t('Alterar presença em massa','Bulk attendance'),'<div class="field"><select id="bulkStatus"><option value="yes">'+t('Confirmados','Confirmed')+'</option><option value="no">'+t('Não irão','Declined')+'</option><option value="pending">'+t('Aguardando','Pending')+'</option></select></div><div class="planning-person-list">'+people.map(m=>'<label class="check"><input type="checkbox" data-bulk-person value="'+esc(m.id)+'" checked> '+esc(m.name)+'</label>').join('')+'</div><button class="btn" id="applyBulk">'+t('Aplicar aos selecionados','Apply to selected')+'</button>');
  w.querySelector('#applyBulk').onclick=async()=>{const ids=[...w.querySelectorAll('[data-bulk-person]:checked')].map(i=>i.value);if(ids.length>80)return toast(t('Selecione até 80 pessoas por vez.','Select up to 80 at a time.'),true);const status=w.querySelector('#bulkStatus').value;w.closeModal();await changeStatus(ids,status);};
 }
 buttons.innerHTML=btn(t('Mesas','Tables'),'openTables')+btn(t('Faixas etárias','Age ranges'),'openAges')+(canExport?btn(t('Lista para impressão','Print list'),'printPlanning'):'')+btn(t('Marcar alterações como vistas','Mark changes as seen'),'markPlanningSeen');
 root.querySelector('#openTables').onclick=()=>openTables().catch(e=>toast(e.message,true));
 root.querySelector('#openAges').onclick=()=>showAges().catch(e=>toast(e.message,true));
 if(canExport)root.querySelector('#printPlanning').onclick=printList;
 root.querySelector('#markPlanningSeen').onclick=acknowledge;root.querySelector('#markPlanningSeen').hidden=true;
 function bind(){root.querySelectorAll('[data-member-history]').forEach(b=>b.onclick=()=>showHistory(b.dataset.memberHistory,b.dataset.memberName));if(canManage)root.querySelectorAll('[data-member-status]').forEach(b=>b.onchange=()=>{const status=b.value,prev=b.dataset.previous;if(status!==prev){b.value=prev;changeStatus([b.dataset.memberStatus],status);}});highlight();}
 return {load,bind,chooseBulk};
}
