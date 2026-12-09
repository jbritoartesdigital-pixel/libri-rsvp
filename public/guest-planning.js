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
// Household identity, never the display name: names can coincide.
export function groupSeatingFamilies(members){
 const groups=new Map();
 for(const m of members){
  const key=m.family_id||m.id;
  if(!groups.has(key))groups.set(key,{id:key,name:m.family||m.name,members:[]});
  groups.get(key).members.push(m);
 }
 return [...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{sensitivity:'base'})||String(a.id).localeCompare(String(b.id)));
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
  const w=modal(t('Mapa de mesas','Seating map'),'<div id="planningTables" aria-live="polite">'+t('Carregando convidados…','Loading guests…')+'</div>','',true);
  w.querySelector('.modal')?.classList.add('seating-modal');
  const host=w.querySelector('#planningTables');
  let snapshot=null,roster=null,busy=false;
  let mapHost,detailHost,activeId=null;
  async function sync(){
   const [p,r]=await Promise.all([api(base+'/planning'),api(base+'/planning/roster')]);
   if(!Array.isArray(p.tables)||!Array.isArray(r.members)||r.eligible!==r.members.length||r.unassigned!==r.members.filter(m=>!m.table_id).length)throw Error(t('Não foi possível conferir a lista de convidados.','Unable to verify the guest list.'));
   snapshot=p;roster=r;activeId=null;
   host.innerHTML='<div class="seating-workspace"><div class="seating-map-panel"></div><div class="seating-detail-panel" hidden></div></div>';
   mapHost=host.querySelector('.seating-map-panel');detailHost=host.querySelector('.seating-detail-panel');draw();
  }
  function failure(err){
   host.innerHTML='<div class="seating-feedback error" role="alert">'+esc(err.message)+'</div><button type="button" class="btn secondary" id="retrySeating">'+t('Tentar novamente','Retry')+'</button>';
   host.querySelector('#retrySeating').onclick=()=>sync().catch(failure);
  }
  async function updateMap(fn){
   if(busy)return;busy=true;
   try{await fn();await sync();}catch(err){toast(err.message,true);}
   finally{busy=false;}
  }
  function draw(){
   const tables=[...snapshot.tables].sort((a,b)=>a.name.localeCompare(b.name,L,{numeric:true}));
   const free=tables.reduce((sum,x)=>sum+Math.max(0,x.capacity-x.occupied),0);
   mapHost.innerHTML='<div class="seating-summary"><b>'+roster.eligible+' '+t('convidados','guests')+'</b><span>'+roster.confirmed+' '+t('confirmados','confirmed')+'</span><span>'+roster.pending+' '+t('aguardando','pending')+'</span><span data-unassigned-total>'+roster.unassigned+' '+t('sem mesa','unassigned')+'</span><span>'+free+' '+t('lugares livres','free seats')+'</span></div>'+
   (roster.pending&&!tables.length?'<p class="subtle">'+t('Organize antes da confirmação. Quem recusar libera o lugar automaticamente.','Plan before confirmation. Declined guests automatically release their seats.')+'</p>':'')+
   (canManage?'<details class="seating-setup" '+(!tables.length?'open':'')+'><summary>'+t(tables.length?'Adicionar mesas':'Montar mapa de mesas',tables.length?'Add tables':'Set up seating')+'</summary><form id="newTables"><div class="row"><div class="field"><label>'+t('Quantidade de mesas','Number of tables')+'</label><input type="number" name="quantity" required min="1" max="50" value="1"></div><div class="field"><label>'+t('Lugares por mesa','Seats per table')+'</label><input type="number" name="capacity" required min="1" max="500" value="4"></div></div><button class="btn small">'+t('Criar mesas','Create tables')+'</button></form></details>':'')+
   (tables.length?'<p class="subtle seating-hint">'+t('Toque em uma mesa para ver os convidados e adicionar quem ainda está sem mesa.','Tap a table to view its guests and add unassigned guests.')+'</p><div class="seating-map">'+tables.map(x=>{
    const guests=groupSeatingFamilies(roster.members.filter(m=>m.table_id===x.id)).flatMap(g=>g.members);
    const occupants=guests.filter(m=>m.seat_units!==0),infants=guests.filter(m=>m.seat_units===0);
    const sides=[[],[],[],[]];
    for(let i=0;i<x.capacity;i++){
     const m=occupants[i];
     const angle=i%4;
     sides[angle].push('<span class="seating-chair '+(m?'occupied':'vacant')+'" '+(m?'data-chair-member="'+esc(m.id)+'" title="'+esc(m.name)+'"':'title="'+t('Lugar livre','Free seat')+'"')+'><span class="seating-chair-icon" aria-hidden="true"></span><span class="seating-chair-label">'+(m?esc(m.name):t('Livre','Free'))+'</span></span>');
    }
    const side=(i,name)=>'<span class="seating-chair-side '+name+'">'+sides[i].join('')+'</span>';
    const diagram='<span class="seating-chair-diagram">'+side(0,'north')+side(3,'west')+'<span class="seating-chair-center"><b>'+x.occupied+'/'+x.capacity+'</b></span>'+side(1,'east')+side(2,'south')+'</span>';
    const babies=infants.length?'<span class="seating-infants">'+infants.map(m=>'<span title="'+esc(m.name)+'">'+esc(m.name)+' <span class="seating-infant">('+t('bebê','infant')+')</span></span>').join('')+'</span>':'';
    const accessible=x.name+' '+x.occupied+'/'+x.capacity+(guests.length?': '+guests.map(m=>m.name+(m.seat_units===0?' ('+t('bebê','infant')+')':'')).join(', '):'');
    return '<button type="button" class="seating-table '+(x.occupied>=x.capacity?'full':'')+(activeId===x.id?' active':'')+(x.capacity>8?' large-table':'')+'" aria-pressed="'+(activeId===x.id)+'" data-map-table="'+esc(x.id)+'" aria-label="'+esc(accessible)+'"><strong>'+esc(x.name)+'</strong>'+diagram+'<small>'+Math.max(0,x.capacity-x.occupied)+' '+t('livres','free')+'</small>'+babies+'</button>';
   }).join('')+'</div>':'<div class="empty">'+t('Crie as mesas para começar.','Create tables to begin.')+'</div>');
   mapHost.querySelectorAll('[data-map-table]').forEach(b=>b.onclick=()=>{if(!busy)openTable(b.dataset.mapTable);});
   const form=mapHost.querySelector('#newTables');
   if(form)form.onsubmit=e=>{e.preventDefault();const d=new FormData(e.currentTarget);updateMap(()=>request('table-batch',{quantity:Number(d.get('quantity')),capacity:Number(d.get('capacity'))}));};
  }
  function openTable(id){
   let table=snapshot.tables.find(x=>x.id===id);if(!table)return;
   activeId=id;detailHost.hidden=false;draw();
   host.querySelector('.seating-workspace').classList.add('has-active-table');
   let selected=new Set(),search='',feedback='',failed=false,working=false;
   function closeTable(){activeId=null;detailHost.hidden=true;detailHost.innerHTML='';host.querySelector('.seating-workspace').classList.remove('has-active-table');draw();}
   function render(){
    table=snapshot.tables.find(x=>x.id===id);if(!table){closeTable();return;}
    const seated=roster.members.filter(m=>m.table_id===id),available=roster.members.filter(m=>!m.table_id);
    const units=m=>m?.seat_units===0?0:1;
    const occupied=seated.reduce((n,m)=>n+units(m),0),remaining=Math.max(0,table.capacity-occupied);
    const selectedUnits=()=>available.reduce((n,m)=>n+(selected.has(m.id)?units(m):0),0);
    const statusText=m=>say(m.attendance_status)+(units(m)===0?' · '+t('Até 2 anos, sem vaga','Age 0–2, no seat'):'');
    selected=new Set([...selected].filter(mid=>available.some(m=>m.id===mid)));
    const query=search.trim().toLocaleLowerCase(L);
    const groups=groupSeatingFamilies(available).filter(g=>!query||g.name.toLocaleLowerCase(L).includes(query)||g.members.some(m=>m.name.toLocaleLowerCase(L).includes(query)));
    const personRow=m=>'<label class="seating-person">'+(canManage?'<input type="checkbox" data-seat-person value="'+esc(m.id)+'" '+(selected.has(m.id)?'checked':'')+' '+(!remaining&&units(m)>0?'disabled':'')+'>':'')+'<span><strong>'+esc(m.name)+'</strong><small>'+esc(statusText(m))+'</small></span></label>';
    const groupRow=g=>'<div class="seating-family"><div class="seating-family-head">'+(canManage&&g.members.length>1?'<input type="checkbox" data-seat-family value="'+esc(g.id)+'" aria-label="'+esc(t('Selecionar família ','Select household ')+g.name)+'" '+(g.members.every(m=>selected.has(m.id))?'checked':'')+' '+(!remaining&&g.members.some(m=>units(m)>0)?'disabled':'')+'>':'')+'<div><strong>'+esc(g.name)+'</strong><small>'+g.members.length+' '+t(g.members.length===1?'pessoa':'pessoas',g.members.length===1?'guest':'guests')+' · '+g.members.reduce((n,m)=>n+units(m),0)+' '+t('lugares','seats')+'</small></div></div>'+g.members.map(personRow).join('')+'</div>';
    detailHost.innerHTML='<button type="button" class="btn secondary small" id="backToMap">'+t('Fechar mesa','Close table')+'</button><div class="section-title seating-table-heading"><div><h3>'+esc(table.name)+'</h3><span class="subtle">'+occupied+'/'+table.capacity+' '+t('lugares ocupados','seats occupied')+' · '+remaining+' '+t('livres','free')+'</span></div>'+(canManage?btn(t('Editar','Edit'),'editTable'):'')+'</div>'+
     '<div class="seating-feedback '+(failed?'error':'')+'" role="status" '+(!feedback&&!working?'hidden':'')+'>'+esc(working?t('Salvando…','Saving…'):feedback)+'</div>'+
     (seated.length?'<details class="seated-people" open><summary>'+t('Nesta mesa','At this table')+' ('+seated.length+')</summary>'+groupSeatingFamilies(seated).map(g=>'<div class="seating-family"><div class="seating-family-head"><div><strong>'+esc(g.name)+'</strong><small>'+g.members.length+' '+t('nesta mesa','at this table')+'</small></div></div>'+g.members.map(m=>'<div class="seating-person"><span><strong>'+esc(m.name)+'</strong><small>'+esc(statusText(m))+'</small></span>'+(canManage?'<button type="button" class="btn secondary small" data-remove-seat="'+esc(m.id)+'">'+t('Retirar','Remove')+'</button>':'')+'</div>').join('')+'</div>').join('')+'</details>':'')+
     '<section class="seating-roster"><div class="section-title"><div><h3>'+t('Convidados sem mesa','Unassigned guests')+'</h3><span class="subtle">'+available.length+' '+t('disponíveis','available')+'</span></div></div>'+
     (available.length?'<input id="seatSearch" placeholder="'+t('Buscar nome ou família','Find name or family')+'" value="'+esc(search)+'" autocomplete="off"><div class="planning-person-list" id="seatRoster">'+(groups.length?groups.map(groupRow).join(''):'<p class="subtle">'+t('Nenhum resultado.','No results.')+'</p>')+'</div>':'<div class="empty">'+t('Nenhum convidado disponível está sem mesa.','No available guests are unassigned.')+'</div>')+
     (canManage&&available.length?'<div class="seating-selection"><span id="seatSelectedCount">'+selected.size+' '+t('selecionados','selected')+' · '+selectedUnits()+' '+t('lugares','seats')+'</span><button class="btn block" type="button" id="assignToTable" '+(!selected.size||selectedUnits()>remaining||working?'disabled':'')+'>'+t('Adicionar à ','Add to ')+esc(table.name)+'</button></div>':'')+
     (!remaining?'<p class="subtle">'+t('Mesa completa para quem ocupa lugar. Bebês de até 2 anos ainda podem ser adicionados.','Table full for guests requiring a seat. Infants aged 0–2 can still be added.')+'</p>':'')+'</section>';
    host.querySelector('#backToMap').onclick=()=>{if(!working){closeTable();mapHost.querySelector('[data-map-table]')?.focus({preventScroll:true});mapHost.scrollIntoView({block:'nearest'});}};
    const field=host.querySelector('#seatSearch');if(field)field.oninput=()=>{search=field.value;const pos=field.selectionStart;render();const next=host.querySelector('#seatSearch');next.focus();next.setSelectionRange(pos,pos);};
    if(!canManage)return;
    const updateSelection=()=>{const count=host.querySelector('#seatSelectedCount'),button=host.querySelector('#assignToTable');if(count)count.textContent=selected.size+' '+t('selecionados','selected')+' · '+selectedUnits()+' '+t('lugares','seats');if(button)button.disabled=!selected.size||selectedUnits()>remaining||working;host.querySelectorAll('[data-seat-family]').forEach(i=>{const g=groups.find(g=>String(g.id)===i.value);if(!g)return;const n=g.members.filter(m=>selected.has(m.id)).length;i.checked=n===g.members.length;i.indeterminate=n>0&&n<g.members.length;});};
    host.querySelectorAll('[data-seat-person]').forEach(i=>i.onchange=()=>{if(i.checked&&selectedUnits()+units(available.find(m=>m.id===i.value))>remaining){i.checked=false;toast(t('Não há mais lugares disponíveis nesta mesa.','No more available seats at this table.'),true);return;}i.checked?selected.add(i.value):selected.delete(i.value);updateSelection();});
    host.querySelectorAll('[data-seat-family]').forEach(i=>i.onchange=()=>{
     const g=groups.find(g=>String(g.id)===i.value);if(!g)return;
     if(i.checked&&g.members.filter(m=>!selected.has(m.id)).reduce((n,m)=>n+units(m),0)>remaining-selectedUnits()){toast(t('A família não cabe inteira. Selecione os integrantes individualmente.','The entire household does not fit. Select individual guests.'),true);updateSelection();return;}
     for(const m of g.members)i.checked?selected.add(m.id):selected.delete(m.id);
     host.querySelectorAll('[data-seat-person]').forEach(p=>p.checked=selected.has(p.value));updateSelection();
    });
    updateSelection();
    async function mutate(fn,message){
     if(working||busy)return;busy=true;working=true;feedback='';failed=false;render();
     try{await fn();const [p,r]=await Promise.all([api(base+'/planning'),api(base+'/planning/roster')]);if(!Array.isArray(r.members)||!Array.isArray(p.tables))throw Error(t('Não foi possível atualizar a lista.','Could not refresh the list.'));snapshot=p;roster=r;selected.clear();feedback=message;}
     catch(err){feedback=err.message;failed=true;}
     finally{busy=false;working=false;draw();render();}
    }
    host.querySelector('#assignToTable')?.addEventListener('click',()=>{if(!selected.size||selectedUnits()>remaining)return;const ids=[...selected];mutate(()=>request('seats',{members:ids,table:id}),t('Convidados adicionados.','Guests added.'));});
    host.querySelectorAll('[data-remove-seat]').forEach(b=>b.onclick=()=>mutate(()=>request('seats',{members:[b.dataset.removeSeat],table:null}),t('Lugar liberado.','Seat released.')));
    host.querySelector('#editTable')?.addEventListener('click',()=>{const editor=modal(t('Editar mesa','Edit table'),'<form><div class="field"><label>'+t('Nome','Name')+'</label><input required maxlength="60" name="name" value="'+esc(table.name)+'"></div><div class="field"><label>'+t('Lugares','Seats')+'</label><input type="number" min="1" max="500" name="capacity" required value="'+table.capacity+'"></div><div class="actions"><button class="btn">'+t('Salvar','Save')+'</button><button type="button" class="btn danger small" id="deleteTable">'+t('Excluir mesa','Delete table')+'</button></div></form>');editor.querySelector('form').onsubmit=e=>{e.preventDefault();const d=new FormData(e.currentTarget);editor.closeModal();mutate(()=>request('tables',{id,name:d.get('name'),capacity:Number(d.get('capacity'))}),t('Mesa atualizada.','Table updated.'));};editor.querySelector('#deleteTable').onclick=()=>{if(confirm(t('Excluir a mesa e liberar os convidados?','Delete table and unassign guests?'))){editor.closeModal();updateMap(()=>request('tables',{id},'DELETE'));}};});
    if(working)host.querySelectorAll('button,input').forEach(x=>x.disabled=true);
   }
   render();
   if(detailHost.getBoundingClientRect().top>window.innerHeight-120)detailHost.scrollIntoView({block:'nearest'});
  }
  try{await sync();}catch(err){failure(err);}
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
