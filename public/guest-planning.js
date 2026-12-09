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
 async function changeStatus(ids,status){
  if(!ids.length)return;
  if(!confirm(t('Alterar a presença de '+ids.length+' pessoa(s)?','Change attendance for '+ids.length+' guest(s)?')))return;
  try{await request('status',{members:ids,status});await refresh();toast(t('Presença atualizada.','Attendance updated.'));}
  catch(e){toast(e.message,true);}
 }
 async function openTables(){
  await load();if(!data)return;
  const w=modal(t('Mapa de mesas','Seating map'),'<div id="planningTables"></div>','',true);
  w.querySelector('.modal')?.classList.add('seating-modal');
  const host=w.querySelector('#planningTables');
  let selected=new Set(),search='',active='',busy=false,confirmed=[],seats=new Map(),adding=false,feedback='',failed=false;
  async function sync(){
   await load();if(!data)throw Error(t('Mesas indisponíveis.','Seating unavailable.'));
   confirmed=(await all()).flatMap(g=>(g.members||[]).filter(m=>m.attendance_status==='yes').map(m=>({...m,family:g.group_label||g.primary_name}))).sort((a,b)=>a.name.localeCompare(b.name,L));
   seats=new Map(data.seats.map(x=>[x.member_id,x.table_id]));
   selected=new Set([...selected].filter(id=>confirmed.some(m=>m.id===id)));
   draw();
  }
  async function perform(fn,success=''){if(busy)return;busy=true;feedback='';failed=false;host.setAttribute('aria-busy','true');draw();try{await fn();selected.clear();feedback=success;await sync();}catch(e){feedback=e.message;failed=true;draw();}finally{busy=false;host.removeAttribute('aria-busy');draw();}}
  function assign(id){
   if(busy||!selected.size)return;
   const target=data.tables.find(x=>x.id===id);
   if(!target)return;
   const ids=[...selected],needed=ids.filter(m=>seats.get(m)!==id).length;
   if(ids.length>80||needed>target.capacity-target.occupied){failed=true;feedback=ids.length>80?t('Selecione até 80 pessoas.','Select up to 80 guests.'):t('Não há lugares suficientes nesta mesa.','Not enough free seats at this table.');draw();return;}
   perform(async()=>{await request('seats',{members:ids,table:id});active=id;adding=false;search='';},t(ids.length+' pessoa(s) adicionada(s) à '+target.name,ids.length+' guest(s) assigned to '+target.name));
  }
  const seatsHasPeople=id=>confirmed.some(m=>seats.get(m.id)===id);
  function draw(){
   const tables=[...data.tables].sort((a,b)=>a.name.localeCompare(b.name,L,{numeric:true}));
   const unassigned=confirmed.filter(m=>!seats.has(m.id));
   const table= tables.find(x=>x.id===active);
   const pool=active&&!adding?confirmed.filter(m=>seats.get(m.id)===active):unassigned;
   const visible=pool.filter(m=>(m.name+' '+m.family).toLocaleLowerCase(L).includes(search.toLocaleLowerCase(L)));
   const free=tables.reduce((sum,x)=>sum+Math.max(0,x.capacity-x.occupied),0);
   host.innerHTML='<div class="seating-summary"><b>'+confirmed.length+' '+t('confirmados','confirmed')+'</b><span>'+unassigned.length+' '+t('sem mesa','unassigned')+'</span><span>'+free+' '+t('lugares livres','free seats')+'</span></div><div class="seating-feedback" role="status" '+(!feedback&&!busy?'hidden':'')+'>'+esc(busy?t('Salvando…','Saving…'):feedback)+'</div>'+
   (canManage?'<details class="seating-setup" '+(!tables.length?'open':'')+'><summary>'+t(tables.length?'Adicionar mesas':'Montar mapa de mesas',tables.length?'Add tables':'Set up seating')+'</summary><form id="newTables"><div class="row"><div class="field"><label>'+t('Quantidade de mesas','Number of tables')+'</label><input type="number" name="quantity" required min="1" max="50" value="1"></div><div class="field"><label>'+t('Lugares por mesa','Seats per table')+'</label><input type="number" name="capacity" required min="1" max="500" value="4"></div></div><button class="btn small">'+t('Criar mesas','Create tables')+'</button></form></details>':'')+
   (tables.length?'<p class="subtle seating-hint">'+t('Toque em uma mesa e escolha os convidados, ou selecione nomes e toque na mesa de destino.','Tap a table to choose guests, or select names and tap their destination.')+'</p><div class="seating-map">'+tables.map(x=>{
     const dots=Math.min(x.capacity,16),occupied=Math.min(dots,Math.ceil(x.occupied/x.capacity*dots));
     return '<button type="button" class="seating-table '+(active===x.id?'active ':'')+(x.occupied>=x.capacity?'full':'')+'" data-map-table="'+esc(x.id)+'" aria-label="'+esc(x.name+' '+x.occupied+'/'+x.capacity)+'"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="28" class="seat-table-circle"/>'+Array.from({length:dots},(_,i)=>{const angle=(i/dots)*Math.PI*2-Math.PI/2;return '<circle cx="'+(50+39*Math.cos(angle)).toFixed(2)+'" cy="'+(50+39*Math.sin(angle)).toFixed(2)+'" r="'+(dots>12?3.7:5.2)+'" class="'+(i<occupied?'seat-filled':'seat-free')+'"/>';}).join('')+'<text x="50" y="54" text-anchor="middle">'+x.occupied+'/'+x.capacity+'</text></svg><strong>'+esc(x.name)+'</strong><small>'+(x.capacity-x.occupied)+' '+t('livres','free')+'</small></button>';
    }).join('')+'</div>':'<div class="empty">'+t('Crie as mesas para começar.','Create tables to begin.')+'</div>')+
   '<section class="seating-roster"><div class="section-title"><div><h3>'+esc(table?(adding?t('Adicionar à ','Add to ')+table.name:table.name):t('Convidados sem mesa','Unassigned guests'))+'</h3><span class="subtle">'+pool.length+' '+t('pessoas','people')+'</span></div><div class="actions">'+(active?btn(t('Sem mesa','Unassigned'),'unassignedTab'):'')+(canManage&&table&&!adding?btn(t('Adicionar convidados','Add guests'),'addToTable')+btn(t('Editar mesa','Edit table'),'editTable'):'')+'</div></div>'+
   '<input id="seatSearch" placeholder="'+t('Buscar nome ou família','Find name or family')+'" value="'+esc(search)+'" autocomplete="off">'+
   (canManage?'<div class="seating-selection"><label class="check"><input type="checkbox" id="selectSeatVisible" '+(visible.length&&visible.every(m=>selected.has(m.id))?'checked':'')+'> '+t('Selecionar exibidos','Select shown')+'</label><b id="seatSelectedCount">'+selected.size+' '+t('selecionados','selected')+'</b>'+(active&&!adding?btn(t('Retirar da mesa','Unassign'),'removeSeats'):'')+'</div>':'')+
   '<div class="planning-person-list" id="seatRoster">'+(visible.length?visible.map(m=>'<label class="seating-person">'+(canManage?'<input type="checkbox" data-seat-person value="'+esc(m.id)+'" '+(selected.has(m.id)?'checked':'')+'>':'')+'<span><strong>'+esc(m.name)+'</strong><small>'+esc(m.family)+'</small></span></label>').join(''):'<p class="subtle">'+t('Nenhum convidado nesta lista.','No guests in this list.')+'</p>')+'</div>'+(canManage&&active&&adding?'<button class="btn block" type="button" id="assignToTable" '+(!selected.size?'disabled':'')+'>'+t('Adicionar à ','Assign to ')+esc(table.name)+'</button>':'')+'</section>';
   const field=host.querySelector('#seatSearch');field.oninput=()=>{search=field.value;const pos=field.selectionStart;draw();const next=host.querySelector('#seatSearch');next.focus();next.setSelectionRange(pos,pos);};
   host.querySelectorAll('[data-map-table]').forEach(b=>b.onclick=()=>{if(busy)return;const id=b.dataset.mapTable;if(canManage&&selected.size){assign(id);}else{active=id;adding=canManage&&!seatsHasPeople(id);search='';selected.clear();feedback='';draw();}});
   host.querySelector('#unassignedTab')?.addEventListener('click',()=>{active='';adding=false;selected.clear();search='';feedback='';draw();});
   if(!canManage)return;
   host.querySelector('#addToTable')?.addEventListener('click',()=>{adding=true;selected.clear();search='';feedback='';draw();});
   host.querySelector('#assignToTable')?.addEventListener('click',()=>assign(active));
   host.querySelector('#newTables').onsubmit=e=>{e.preventDefault();const d=new FormData(e.currentTarget);perform(()=>request('table-batch',{quantity:Number(d.get('quantity')),capacity:Number(d.get('capacity'))}));};
   host.querySelectorAll('[data-seat-person]').forEach(i=>i.onchange=()=>{i.checked?selected.add(i.value):selected.delete(i.value);host.querySelector('#seatSelectedCount').textContent=selected.size+' '+t('selecionados','selected');host.querySelector('#selectSeatVisible').checked=visible.length>0&&visible.every(m=>selected.has(m.id));const assignButton=host.querySelector('#assignToTable');if(assignButton)assignButton.disabled=!selected.size||busy;});
   host.querySelector('#selectSeatVisible').onchange=e=>{visible.forEach(m=>e.target.checked?selected.add(m.id):selected.delete(m.id));draw();};
   host.querySelector('#removeSeats')?.addEventListener('click',()=>{if(selected.size>80)return toast(t('Selecione até 80 pessoas.','Select up to 80 guests.'),true);if(selected.size)perform(()=>request('seats',{members:[...selected],table:null}));});
   host.querySelector('#editTable')?.addEventListener('click',()=>{const editor=modal(t('Editar mesa','Edit table'),'<form><div class="field"><label>'+t('Nome','Name')+'</label><input required maxlength="60" name="name" value="'+esc(table.name)+'"></div><div class="field"><label>'+t('Lugares','Seats')+'</label><input type="number" min="1" max="500" name="capacity" required value="'+table.capacity+'"></div><div class="actions"><button class="btn">'+t('Salvar','Save')+'</button><button type="button" class="btn danger small" id="deleteTable">'+t('Excluir mesa','Delete table')+'</button></div></form>');editor.querySelector('form').onsubmit=e=>{e.preventDefault();const d=new FormData(e.currentTarget);editor.closeModal();perform(()=>request('tables',{id:table.id,name:d.get('name'),capacity:Number(d.get('capacity'))}));};editor.querySelector('#deleteTable').onclick=()=>{if(confirm(t('Excluir a mesa e liberar os convidados?','Delete table and unassign guests?'))){editor.closeModal();active='';adding=false;perform(()=>request('tables',{id:table.id},'DELETE'));}};});
   if(busy)host.querySelectorAll('button,input').forEach(x=>x.disabled=true);
   host.querySelector('.seating-feedback')?.classList.toggle('error',failed);
  }
  try{await sync();}catch(e){w.closeModal();toast(e.message,true);}
 }
 async function printList(report){
  const w=modal(t('Exportar PDF','Export PDF'),'<form><div class="field"><label>'+t('Organização','Sort by')+'</label><select name="sort"><option value="report">'+t('Relatório completo (famílias e mensagens)','Full report (families and messages)')+'</option><option value="name">'+t('Ordem alfabética','Alphabetical')+'</option><option value="table">'+t('Por mesa','By table')+'</option></select></div><label class="check"><input type="checkbox" name="confirmed">'+t('Somente confirmados','Confirmed only')+'</label><button class="btn">'+t('Gerar PDF','Generate PDF')+'</button></form>');
  const sort=w.querySelector('[name=sort]'),only=w.querySelector('[name=confirmed]');const update=()=>{only.disabled=sort.value==='report';only.closest('label').hidden=only.disabled;};sort.onchange=update;update();
  w.querySelector('form').onsubmit=async e=>{
   e.preventDefault();const d=new FormData(e.currentTarget);if(d.get('sort')==='report'){w.closeModal();report();return;}const win=window.open('','_blank');if(!win)return toast(t('Permita abrir a janela de impressão.','Allow the print window.'),true);win.opener=null;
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
 buttons.innerHTML=btn(t('Mapa de mesas','Seating map'),'openTables')+btn(t('Marcar alterações como vistas','Mark changes as seen'),'markPlanningSeen');
 root.querySelector('#openTables').onclick=()=>openTables().catch(e=>toast(e.message,true));
 root.querySelector('#markPlanningSeen').onclick=acknowledge;root.querySelector('#markPlanningSeen').hidden=true;
 function bind(){highlight();}
 return {load,bind,chooseBulk,printList};
}
