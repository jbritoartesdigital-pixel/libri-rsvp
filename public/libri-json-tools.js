const SCHEMA_VERSION=1;
const CURRENT_EVENT_KEY="libri_rsvp_current_event_id";
const ALLOWED_TOP_LEVEL=new Set([
  "title","event_date","event_time","welcome_message","rsvp_mode","list_behavior",
  "rsvp_deadline","max_people_per_rsvp","primary_color","accent_color","background_type",
  "background_image_url","background_video_url","appearance_settings","public_texts",
  "extra_fields","client_permissions","nominal"
]);
const MERGE_OBJECT_KEYS=new Set(["appearance_settings","public_texts","extra_fields","client_permissions"]);

function libriToast(message,error=false){
  const el=document.querySelector("#toast");
  if(!el){alert(message);return;}
  el.textContent=message;
  el.className=`toast show${error?" error":""}`;
  clearTimeout(libriToast._timer);
  libriToast._timer=setTimeout(()=>{el.className="toast"},3800);
}

async function libriApi(url,options={}){
  const headers={...(options.headers||{})};
  if(options.body!==undefined&&!(options.body instanceof FormData)&&!headers["Content-Type"]){
    headers["Content-Type"]="application/json";
  }
  const response=await fetch(url,{...options,headers,credentials:"same-origin"});
  const type=response.headers.get("content-type")||"";
  const data=type.includes("json")?await response.json():await response.text();
  if(!response.ok){
    const message=data&&typeof data==="object"?data.error:data;
    throw new Error(message||"Não foi possível concluir.");
  }
  return data;
}

function escapeHtml(value=""){
  return String(value??"").replace(/[&<>'"]/g,c=>({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    "'":"&#39;",
    '"':"&quot;"
  }[c]));
}

function openLibriModal(title,bodyHtml,subtitle=""){
  const wrap=document.createElement("div");
  document.body.classList.add("modal-open");
  wrap.className="modal-backdrop";

  wrap.innerHTML=`
    <div class="modal large">
      <button class="close" type="button">×</button>
      <h2>${escapeHtml(title)}</h2>
      ${subtitle?`<p class="subtle">${escapeHtml(subtitle)}</p>`:""}
      ${bodyHtml}
    </div>
  `;

  document.body.append(wrap);

  const close=()=>{
    wrap.remove();
    if(!document.querySelector(".modal-backdrop")){
      document.body.classList.remove("modal-open");
    }
  };

  wrap.querySelector(".close").onclick=close;
  wrap.onclick=e=>{
    if(e.target===wrap)close();
  };

  wrap.closeModal=close;
  return wrap;
}

function sanitizeConfig(raw){
  if(!raw||typeof raw!=="object"||Array.isArray(raw)){
    throw new Error("O JSON precisa ser um objeto de configuração.");
  }

  if(raw.schema_version!==undefined&&Number(raw.schema_version)!==SCHEMA_VERSION){
    throw new Error(`Versão de configuração incompatível. Esperado: ${SCHEMA_VERSION}.`);
  }

  const clean={};

  for(const [key,value] of Object.entries(raw)){
    if(!ALLOWED_TOP_LEVEL.has(key))continue;

    if(key==="nominal"){
      if(!value||typeof value!=="object"||Array.isArray(value)||typeof value.enabled!=="boolean")throw Error("nominal.enabled deve ser true ou false.");
      const invite=String(value.invite_url||"").trim();if(invite||value.enabled){let u;try{u=new URL(invite)}catch{throw Error("Endereço nominal inválido.");}if(u.protocol!=="https:"||u.username||u.password)throw Error("Use um endereço nominal HTTPS válido.");}
      clean.nominal={enabled:value.enabled,invite_url:invite,message_template:String(value.message_template||"").slice(0,2000)};continue;
    }
    if(MERGE_OBJECT_KEYS.has(key)){
      if(value&&typeof value==="object"&&!Array.isArray(value)){
        clean[key]={...value};if(key==="appearance_settings"){delete clean[key].experience;for(const k of ["logo_url","cover_url"])if(clean[key][k]==="")delete clean[key][k];}
      }
      continue;
    }

    clean[key]=value;
  }

  return clean;
}

function exportableEvent(event){
  const out={
    schema_version:SCHEMA_VERSION,
    exported_at:new Date().toISOString()
  };

  for(const key of ALLOWED_TOP_LEVEL){
    if(event[key]!==undefined){
      out[key]=event[key];
    }
  }

  return out;
}

function downloadJson(filename,data){
  const blob=new Blob(
    [JSON.stringify(data,null,2)+"\n"],
    {type:"application/json;charset=utf-8"}
  );

  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");

  a.href=url;
  a.download=filename;

  document.body.append(a);
  a.click();
  a.remove();

  setTimeout(()=>URL.revokeObjectURL(url),1200);
}

function slugFileName(value){
  return String(value||"evento")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g,"")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g,"-")
    .replace(/^-+|-+$/g,"")||"evento";
}

function summaryHtml(config,current=null){
  const parts=[];

  const push=(label,value)=>{
    if(value!==undefined&&value!==null&&value!==""){
      parts.push(`
        <div class="setting-card">
          <div>
            <h4>${escapeHtml(label)}</h4>
            <p>${escapeHtml(value)}</p>
          </div>
        </div>
      `);
    }
  };

  push("Evento",config.title||current?.title);
  push("Data",config.event_date);
  push("Horário",config.event_time);
  push("Tipo",config.rsvp_mode);
  push("Lista",config.list_behavior);
  if(config.nominal)push("Convite nominal",config.nominal.enabled?"Ativado":"Desativado");

  if(config.appearance_settings){
    push("Aparência",`${Object.keys(config.appearance_settings).length} campo(s)`);
  }

  if(config.public_texts){
    push("Textos",`${Object.keys(config.public_texts).length} campo(s)`);
  }

  if(config.extra_fields){
    push("Campos opcionais",`${Object.keys(config.extra_fields).length} campo(s)`);
  }

  if(config.client_permissions){
    push("Permissões",`${Object.keys(config.client_permissions).length} campo(s)`);
  }

  const other=Object.keys(config).filter(k=>![
    "title",
    "event_date",
    "event_time",
    "rsvp_mode",
    "list_behavior",
    "appearance_settings",
    "public_texts",
    "extra_fields",
    "client_permissions"
  ].includes(k));

  if(other.length){
    push("Outros campos",other.join(", "));
  }

  return `
    <div class="settings-list">
      ${parts.join("")||'<div class="empty">Nenhum campo reconhecido.</div>'}
    </div>
  `;
}

async function getEventInfo(id){
  return await libriApi(`/api/admin/events/${encodeURIComponent(id)}`);
}

function mergeForPatch(current,incoming){
  const patch={...incoming};

  for(const key of MERGE_OBJECT_KEYS){
    if(incoming[key]!==undefined){
      patch[key]={
        ...(current[key]||{}),
        ...(incoming[key]||{})
      };

    }
  }

  return patch;
}


const mediaRefs=c=>[c.background_image_url,c.background_video_url,c.appearance_settings?.logo_url,c.appearance_settings?.cover_url].filter(x=>typeof x==="string"&&x.startsWith("asset:")).map(x=>x.slice(6));
const mediaKind=(c,n)=>c.background_image_url==="asset:"+n?"background_image":c.background_video_url==="asset:"+n?"background_video":c.appearance_settings?.logo_url==="asset:"+n?"logo":c.appearance_settings?.cover_url==="asset:"+n?"cover":"other";
async function uploadAssets(id,files,c){
  const base="/api/admin/events/"+encodeURIComponent(id)+"/media";
  let media=(await libriApi(base)).media||[];
  for(const f of files){
    if(media.some(m=>m.original_name===f.name&&!m.deleted_at))throw Error("Arquivo já existe: "+f.name);
    const form=new FormData();form.append("file",f);form.append("kind",mediaKind(c,f.name));
    await libriApi(base,{method:"POST",body:form});media=(await libriApi(base)).media||[];
  }
  return media;
}
function resolvedConfig(c,media){
  const out={...c,appearance_settings:{...(c.appearance_settings||{})}};
  const resolve=v=>{if(typeof v!=="string"||!v.startsWith("asset:"))return v;const name=v.slice(6),file=media.find(m=>m.original_name===name&&!m.deleted_at);if(!file?.public_url)throw Error("Mídia ausente: "+name);return file.public_url};
  for(const k of ["background_image_url","background_video_url"])if(k in out)out[k]=resolve(out[k]);
  for(const k of ["logo_url","cover_url"])if(k in out.appearance_settings)out.appearance_settings[k]=resolve(out.appearance_settings[k]);
  if(!Object.keys(out.appearance_settings).length)delete out.appearance_settings;
  return out;
}
async function applyImport(input,targetEventId=null,files=[]){
  const clean=sanitizeConfig(input),nominal=clean.nominal;delete clean.nominal;
  const saveNominal=async id=>{if(nominal)await libriApi("/api/admin/events/"+encodeURIComponent(id)+"/nominal",{method:"PATCH",body:JSON.stringify(nominal)});};
  if(targetEventId){
    const current=(await getEventInfo(targetEventId)).event;
    if(clean.rsvp_mode&&clean.rsvp_mode!==current.rsvp_mode)throw Error("A modalidade do evento não pode ser alterada pela importação.");
    if(nominal?.enabled&&current.rsvp_mode!=="list")throw Error("Convite nominal exige lista fechada.");
    const media=await uploadAssets(targetEventId,files,clean);
    const patch=mergeForPatch(current,resolvedConfig(clean,media));
    const result=await libriApi("/api/admin/events/"+encodeURIComponent(targetEventId),{method:"PATCH",body:JSON.stringify(patch)});
    await saveNominal(targetEventId);
    return {mode:"update",event:result.event};
  }
  if(!String(clean.title||"").trim())throw Error("Informe title para criar o evento.");
  if(nominal?.enabled&&clean.rsvp_mode!=="list")throw Error("Convite nominal exige lista fechada.");
  const initial={...clean,appearance_settings:{...(clean.appearance_settings||{})}};
  for(const k of ["background_image_url","background_video_url"])if(typeof initial[k]==="string"&&initial[k].startsWith("asset:"))delete initial[k];
  for(const k of ["logo_url","cover_url"])if(typeof initial.appearance_settings[k]==="string"&&initial.appearance_settings[k].startsWith("asset:"))delete initial.appearance_settings[k];
  if((initial.background_type==="image"&&!initial.background_image_url)||(initial.background_type==="video"&&!initial.background_video_url))initial.background_type="none";
  const created=await libriApi("/api/admin/events",{method:"POST",body:JSON.stringify(initial)});
  const id=created.event.id;
  try{await saveNominal(id);}catch(err){sessionStorage.setItem(CURRENT_EVENT_KEY,id);throw Error("Evento criado, mas a configuração nominal falhou: "+err.message);}
  if(!files.length&&!mediaRefs(clean).length)return {mode:"create",event:created.event};
  try{
    const media=await uploadAssets(id,files,clean),resolved=resolvedConfig(clean,media),patch={};
    for(const k of ["background_image_url","background_video_url"])if(resolved[k]&&resolved[k]!==initial[k])patch[k]=resolved[k];
    if(resolved.background_type!==initial.background_type)patch.background_type=resolved.background_type;
    for(const k of ["logo_url","cover_url"])if(resolved.appearance_settings?.[k]&&resolved.appearance_settings[k]!==initial.appearance_settings[k])patch.appearance_settings={...(patch.appearance_settings||{}),[k]:resolved.appearance_settings[k]};
    const updated=Object.keys(patch).length?await libriApi("/api/admin/events/"+encodeURIComponent(id),{method:"PATCH",body:JSON.stringify(mergeForPatch(created.event,patch))}):created;
    return {mode:"create",event:updated.event};
  }catch(err){sessionStorage.setItem(CURRENT_EVENT_KEY,id);throw Error("Evento criado. Conclua as mídias no painel: "+err.message);}
}
function importModal(targetEventId=null){
  let parsed=null;
  let current=null;

  const modal=openLibriModal(
    targetEventId
      ?"Importar configuração Libri"
      :"Criar evento por JSON",

    `
      <div class="form-section">

        <div class="field">
          <label>Arquivo JSON</label>
          <input
            id="libriJsonFile"
            type="file"
            accept="application/json,.json"
          >
        </div>

        <div class="field"><label>Arquivos do evento (opcional)</label><input id="libriJsonAssets" type="file" multiple accept="image/png,image/jpeg,image/webp,image/avif,video/mp4,video/webm"><small>Use asset:nome.webp no JSON. Arquivos com os mesmos nomes serão associados automaticamente.</small></div>
        <div class="field">
          <label>Ou cole o JSON</label>
          <textarea
            id="libriJsonText"
            rows="12"
            placeholder='{ "schema_version": 1, "title": "..." }'
          ></textarea>
        </div>

        <div class="actions">
          <button
            class="btn secondary"
            id="libriJsonReview"
            type="button"
          >
            Revisar configuração
          </button>
        </div>

      </div>

      <div id="libriJsonPreview"></div>
    `,

    targetEventId
      ?"Os campos declarados serão atualizados; convidados e respostas permanecem preservados."
      :"O evento será criado sem convidados. IDs, slug e link privado serão gerados pelo próprio RSVP."
  );

  const file=modal.querySelector("#libriJsonFile");
  const text=modal.querySelector("#libriJsonText");
  const preview=modal.querySelector("#libriJsonPreview");
  const review=modal.querySelector("#libriJsonReview");
  const assets=modal.querySelector("#libriJsonAssets");
  const invalidate=()=>{parsed=null;preview.innerHTML="";};text.oninput=invalidate;assets.onchange=invalidate;

  file.onchange=async()=>{
    const selected=file.files?.[0];
    if(!selected)return;

    try{
      text.value=await selected.text();
      preview.innerHTML="";
    }catch{
      libriToast("Não foi possível ler o arquivo.",true);
    }
  };

  review.onclick=async()=>{
    try{
      parsed=JSON.parse(text.value.trim());

      const clean=sanitizeConfig(parsed);
      const chosen=[...assets.files],names=new Set(chosen.map(f=>f.name));if(names.size!==chosen.length)throw Error("Há arquivos com nomes duplicados.");
      let existing=[];
      if(targetEventId){current=(await getEventInfo(targetEventId)).event;if(clean.rsvp_mode&&clean.rsvp_mode!==current.rsvp_mode)throw Error("A modalidade existente não pode ser trocada.");existing=(await libriApi("/api/admin/events/"+encodeURIComponent(targetEventId)+"/media")).media||[];}
      for(const name of mediaRefs(clean))if(!names.has(name)&&!existing.some(m=>m.original_name===name&&!m.deleted_at))throw Error("Arquivo faltante: "+name);
      const reviewConfig=clean;

      preview.innerHTML=`
        <section
          class="card panel"
          style="margin-top:14px"
        >

          <h3>Revisão</h3>

          ${summaryHtml(reviewConfig,current)}

          <div
            class="notice"
            style="margin-top:12px"
          >
            <strong>
              ${targetEventId?"Atualização clássica V1":"Novo evento"}
            </strong>

            <span>
              ${
                targetEventId
                  ?"Somente os campos listados no JSON serão aplicados ao evento."
                  :"O backend criará ID, slug e link privado automaticamente."
              }
            </span>
          </div>

          <button
            class="btn block large"
            id="libriJsonApply"
            type="button"
            style="margin-top:14px"
          >
            ${targetEventId?"Aplicar neste evento":"Criar evento"}
          </button>

        </section>
      `;

      preview.querySelector("#libriJsonApply").onclick=async e=>{
        const button=e.currentTarget;
        button.disabled=true;

        try{
          if(!parsed)throw Error("Revise o JSON novamente.");
          const result=await applyImport(parsed,targetEventId,[...assets.files]);

          if(result.event?.id){
            sessionStorage.setItem(
              CURRENT_EVENT_KEY,
              result.event.id
            );
          }

          libriToast(
            result.mode==="create"
              ?"Evento criado pelo JSON. ✨"
              :"Configuração aplicada. ✨"
          );

          modal.closeModal();

          setTimeout(()=>{
            location.reload();
          },650);

        }catch(err){
          libriToast(err.message,true);
          button.disabled=false;
        }
      };

    }catch(err){
      libriToast(
        err.message||"JSON inválido.",
        true
      );
    }
  };
}

async function exportCurrentEvent(id){
  try{
    const info=await getEventInfo(id);
    const data=exportableEvent(info.event);
    if(info.event.rsvp_mode==="list")data.nominal=await libriApi("/api/admin/events/"+encodeURIComponent(id)+"/nominal");

    downloadJson(
      `${slugFileName(info.event.title)}-rsvp-config.json`,
      data
    );

    libriToast("Configuração exportada. ✨");

  }catch(err){
    libriToast(err.message,true);
  }
}

function currentEventId(){
  return sessionStorage.getItem(CURRENT_EVENT_KEY)||"";
}

function injectDashboardTools(){
  const newEvent=document.querySelector("#newEvent");

  if(!newEvent||document.querySelector("#libriJsonCreate")){
    return;
  }

  const btn=document.createElement("button");

  btn.id="libriJsonCreate";
  btn.type="button";
  btn.className="btn secondary large";
  btn.textContent="Importar JSON";
  btn.onclick=()=>importModal(null);

  newEvent.insertAdjacentElement("afterend",btn);
}

function injectEventTools(){
  const dup=document.querySelector("#dup");

  if(!dup||document.querySelector("#libriJsonImportCurrent")){
    return;
  }

  const id=currentEventId();

  if(!id)return;

  const importBtn=document.createElement("button");

  importBtn.id="libriJsonImportCurrent";
  importBtn.type="button";
  importBtn.className="btn secondary";
  importBtn.textContent="Importar JSON";
  importBtn.onclick=()=>importModal(id);

  const exportBtn=document.createElement("button");

  exportBtn.id="libriJsonExportCurrent";
  exportBtn.type="button";
  exportBtn.className="btn secondary";
  exportBtn.textContent="Exportar JSON";
  exportBtn.onclick=()=>exportCurrentEvent(id);

  dup.parentElement?.prepend(exportBtn);
  dup.parentElement?.prepend(importBtn);
}

function rememberEventClicks(){
  document.addEventListener(
    "click",
    event=>{
      const button=event.target.closest?.("[data-event]");

      if(button?.dataset?.event){
        sessionStorage.setItem(
          CURRENT_EVENT_KEY,
          button.dataset.event
        );
      }
    },
    true
  );
}

function observeUi(){
  let scheduled=false;

  const run=()=>{
    scheduled=false;

    if(
      location.pathname!=="/admin"&&
      location.pathname!=="/admin/"
    ){
      return;
    }

    injectDashboardTools();
    injectEventTools();
  };

  const schedule=()=>{
    if(scheduled)return;

    scheduled=true;
    requestAnimationFrame(run);
  };

  const observer=new MutationObserver(schedule);

  observer.observe(
    document.body,
    {
      childList:true,
      subtree:true
    }
  );

  schedule();
}

document.addEventListener("libri:import-rsvp-json",e=>{if(e.detail?.eventId)importModal(e.detail.eventId)});
rememberEventClicks();

if(document.readyState==="loading"){
  document.addEventListener(
    "DOMContentLoaded",
    observeUi,
    {once:true}
  );
}else{
  observeUi();
}