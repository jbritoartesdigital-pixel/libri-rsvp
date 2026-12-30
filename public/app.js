import {guestPlanning} from './guest-planning.js?v=20261209-7';
import {openGuestImport} from './import-wizard.js?v=20261019-confirmed-homonyms-v1';
import {parseFamilyLimit,effectiveFamilyLimit,flexibleRemainingSlots,pendingRegisteredMembers} from './family-limits.js?v=20261019-strict-review-v1';
import {passkeyLogin,passkeysModal,showImportHistory,mountFeatureSettings,receptionPage,publicQrPage} from './feature-ui.js?v=20261010-table-parser-v2';
const app=document.querySelector("#app"),toastEl=document.querySelector("#toast"),path=location.pathname;
let toastTimer,suggestTimer,appearanceDirty=false,activeInterfaceLanguage="pt-BR";


const DEFAULT_APPEARANCE={background_color:"#f8efec",card_color:"#fffaf7",text_color:"#4f2d2a",muted_color:"#866e68",button_color:"#b8735f",button_text_color:"#ffffff",overlay_color:"#3a1f1b",overlay_opacity:.18,card_opacity:.94,card_blur:12,card_radius:28,font_style:"elegant",card_style:"glass",background_position:"center",background_x:"center",card_width:"medium",interface_language:"pt-BR",invitation_url:"",calendar_location:"",calendar_end_time:"",cover_url:"",logo_url:""};
const DEFAULT_TEXTS={eyebrow:"Confirmação de presença",intro:"Confirme sua presença para que tudo seja preparado com carinho.",lookup_label:"Digite seu nome",lookup_placeholder:"Comece a digitar seu nome",yes_button:"Sim, estarei presente!",no_button:"Não poderei comparecer",message_label:"Deixe uma mensagem carinhosa 💌",message_placeholder:"Uma mensagem especial para quem está celebrando...",success_title:"Presença confirmada!",success_message:"Que bom ter você com a gente. 💛",decline_title:"Resposta registrada",decline_message:"Obrigada por avisar.",decline_hint:"Tudo bem 💛 Se quiser, você ainda pode deixar uma mensagem carinhosa abaixo.",name_label:"Qual é o seu nome?",calendar_button:"Adicionar à agenda",back_button:"Voltar ao convite",closed_title:"Confirmações encerradas"};
const DEFAULT_TEXTS_EN={eyebrow:"RSVP",intro:"Please confirm your attendance so everything can be prepared with care.",lookup_label:"Enter your name",lookup_placeholder:"Start typing your name",yes_button:"Yes, I'll be there!",no_button:"I won't be able to attend",message_label:"Leave a sweet message 💌",message_placeholder:"A special message for the celebration...",success_title:"Attendance confirmed!",success_message:"We're so happy you'll be there. 💛",decline_title:"Response received",decline_message:"Thank you for letting us know.",decline_hint:"That's okay 💛 If you'd like, you can still leave a message below.",name_label:"What's your name?",calendar_button:"Add to calendar",back_button:"Back to invitation",closed_title:"RSVP closed"};
const DEFAULT_PERMS={manage_guests:true,manage_appearance:true,manage_texts:true,view_messages:true,export_guests:true,manage_event_details:false};


const esc=(v="")=>String(v??"").replace(/[&<>'"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[c]));
const fmtDate=v=>fmtDateLang(v,"pt-BR");
const fmtDT=v=>fmtDTLang(v,"pt-BR");
const safeAppearance=e=>({...DEFAULT_APPEARANCE,...(e?.appearance_settings||{})});
const eventLang=e=>safeAppearance(e).interface_language==="en"?"en":"pt-BR";
const setActiveLanguage=lang=>{activeInterfaceLanguage=lang==="en"?"en":"pt-BR";document.documentElement.lang=activeInterfaceLanguage==="en"?"en":"pt-BR"};
const tr=(lang,pt,en)=>lang==="en"?en:pt;
const localeFor=lang=>lang==="en"?"en-US":"pt-BR";
const defaultTextsFor=lang=>lang==="en"?DEFAULT_TEXTS_EN:DEFAULT_TEXTS;
const safeTexts=e=>({...defaultTextsFor(eventLang(e)),...(e?.public_texts||{})});
const safePerms=e=>({...DEFAULT_PERMS,...(e?.client_permissions||{})});
const fmtDateLang=(v,lang="pt-BR")=>{if(!v)return tr(lang,"Data não informada","Date not provided");try{return new Intl.DateTimeFormat(localeFor(lang),{dateStyle:"medium"}).format(new Date(`${v}T12:00:00`))}catch{return v}};
const fmtDTLang=(v,lang="pt-BR")=>{if(!v)return"";try{return new Intl.DateTimeFormat(localeFor(lang),{dateStyle:"short",timeStyle:"short"}).format(new Date(v))}catch{return v}};
const statusLabel=(s,lang="pt-BR")=>s==="yes"?tr(lang,"Confirmado","Confirmed"):s==="no"?tr(lang,"Não irá","Not attending"):tr(lang,"Aguardando","Pending");
const attendanceLabel=(s,lang="pt-BR")=>s==="yes"?tr(lang,"Vai","Attending"):s==="no"?tr(lang,"Não vai","Not attending"):tr(lang,"Aguardando","Pending");
const sourceLabel=(s,lang="pt-BR")=>({admin:"Libri",client:tr(lang,"Cliente","Client"),public:tr(lang,"Convidado","Guest"),import:tr(lang,"Importação","Import")}[s]||s||"—");


function translateServerMessage(message,lang=activeInterfaceLanguage){
 if(lang!=="en")return message||"";
 let m=String(message||"");
 const exact={
  "Não foi possível concluir.":"Unable to complete the request.",
  "Acesso inválido.":"Invalid access.",
  "Este link não é válido ou foi substituído.":"This private link is invalid or has been replaced.",
  "Convidado não encontrado.":"Guest not found.",
  "Convidado não encontrado neste evento.":"Guest not found for this event.",
  "Digite seu nome.":"Enter your name.",
  "Informe seu nome.":"Enter your name.",
  "Informe pelo menos uma pessoa que irá à festa.":"Please add at least one person who will attend.",
  "Escolha se poderá comparecer.":"Please choose whether you will attend.",
  "Localize seu nome na lista antes de confirmar.":"Find your name on the guest list before submitting your RSVP.",
  "Não encontramos esse nome na lista. Confira a escrita ou fale com o anfitrião.":"We couldn't find that name on the guest list. Check the spelling or contact the host.",
  "Este evento não utiliza lista pré-cadastrada.":"This event does not use a pre-registered guest list.",
  "Pessoas pré-cadastradas não podem ser removidas pelo convite.":"Pre-registered guests cannot be removed from the invitation.",
  "Este convite permite confirmar apenas as pessoas já cadastradas.":"This invitation only allows RSVP for pre-registered guests.",
  "As confirmações deste evento estão encerradas.":"RSVPs for this event are closed.",
  "As confirmações estão temporariamente pausadas.":"RSVPs are temporarily paused.",
  "O prazo para confirmação de presença foi encerrado.":"The RSVP deadline has passed.",
  "A personalização visual está bloqueada para este evento.":"Visual customization is disabled for this event.",
  "A edição dos textos está bloqueada para este evento.":"Text editing is disabled for this event.",
  "A edição dos dados do evento está bloqueada.":"Event details editing is disabled.",
  "Esta função está bloqueada para o painel da cliente.":"This feature is disabled for the private dashboard.",
  "Use imagem JPG, PNG, WebP ou AVIF.":"Use a JPG, PNG, WebP or AVIF image.",
  "A imagem pode ter no máximo 10 MB.":"Images can be up to 10 MB.",
  "Use vídeo MP4 ou WebM para o fundo.":"Use an MP4 or WebM video for the background.",
  "O vídeo de fundo pode ter no máximo 20 MB.":"Background videos can be up to 20 MB.",
  "O arquivo pode ter no máximo 20 MB.":"Files can be up to 20 MB.",
  "Escolha um arquivo para enviar.":"Choose a file to upload.",
  "Mídia não encontrada.":"Media not found.",
  "Envie a mídia pelo campo de upload.":"Upload the media using the file field.",
  "O armazenamento de mídia ainda não está conectado ao Worker.":"Media storage is not connected to the service yet.",
  "Tipo de mídia inválido.":"Invalid media type.",
  "O arquivo está vazio.":"The file is empty.",
  "Formato de arquivo não permitido.":"File format not allowed.",
  "Informe o nome do responsável pela confirmação.":"Enter the primary contact name.",
  "O nome informado é muito longo.":"The name is too long.",
  "Envie pelo menos um convidado para importar.":"Add at least one guest to import.",
  "Selecione pelo menos um convidado.":"Select at least one guest.",
  "A URL informada não é válida.":"The URL is invalid.",
  "A mídia precisa usar um endereço http ou https.":"Media must use an http or https address.",
  "Rota não encontrada.":"Route not found.",
  "Informe o limite de adultos e crianças.":"Enter both the adult and child limits.",
  "O limite de adultos não pode ser menor que os adultos já cadastrados.":"The adult limit cannot be lower than the adults already registered.",
  "O limite de crianças não pode ser menor que as crianças já cadastradas.":"The child limit cannot be lower than the children already registered."
 };
 if(exact[m])return exact[m];
 m=m.replace(/^Esta confirmação permite no máximo (\d+) pessoa\(s\) presentes\.$/,"This RSVP allows up to $1 attendees.");
 m=m.replace(/^Esta confirmação permite no máximo (\d+) adulto\(s\) presentes\.$/,"This RSVP allows up to $1 adults.");
 m=m.replace(/^Esta confirmação permite no máximo (\d+) criança\(s\) presentes\.$/,"This RSVP allows up to $1 children.");
 m=m.replace(/^Importe no máximo (\d+) confirmações por vez\.$/,"Import up to $1 RSVPs at a time.");
 m=m.replace(/^Exclua no máximo (\d+) convidados por vez\.$/,"Delete up to $1 guests at a time.");
 m=m.replace(/^Esta confirmação permite no máximo (\d+) pessoa\(s\)\.$/,"This RSVP allows up to $1 people.");
 m=m.replace(/^(.+) já está nesta confirmação\.$/,"$1 is already included in this RSVP.");
 m=m.replace(/^(.+) já consta em outra confirmação deste evento\.$/,"$1 is already included in another RSVP for this event.");
 return m;
}
const effectiveLimit=(e,g)=>Number(g?.max_people_allowed||0)||Number(e?.max_people_per_rsvp||0)||null;
const clone=v=>JSON.parse(JSON.stringify(v));
const rgb=(h,f="255,253,251")=>{h=String(h||"").replace("#","");if(!/^[0-9a-f]{6}$/i.test(h))return f;return`${parseInt(h.slice(0,2),16)},${parseInt(h.slice(2,4),16)},${parseInt(h.slice(4,6),16)}`};
const rgba=(h,a)=>{const r=rgb(h,"58,31,27");return`rgba(${r},${Number(a||0)})`};
const normalizeHex=v=>{
 let h=String(v||"").trim().replace(/^#/,"");
 if(/^[0-9a-f]{3}$/i.test(h))h=h.split("").map(c=>c+c).join("");
 if(!/^[0-9a-f]{6}$/i.test(h))return null;
 return`#${h.toUpperCase()}`;
};


const bgPositionCss=(v,x="center")=>`${x==="left"?"left":x==="right"?"right":"center"} ${v==="top"?"top":v==="bottom"?"bottom":"center"}`;
const publicCardWidthCss=v=>v==="narrow"?"min(82vw,430px)":v==="wide"?"min(94vw,590px)":"min(88vw,510px)";
const previewInset=v=>v==="narrow"?24:v==="wide"?8:16;


const isRecentResponse=v=>{
 if(!v)return false;
 const t=new Date(v).getTime();
 return Number.isFinite(t)&&Date.now()-t>=0&&Date.now()-t<24*60*60*1000;
};


const duplicateNameKey=value=>String(value||"")
 .normalize("NFD")
 .replace(/[\u0300-\u036f]/g,"")
 .toLowerCase()
 .replace(/[^a-z0-9]+/g," ")
 .trim();


const newCreationRequestId=()=>{
 if(globalThis.crypto?.randomUUID)return globalThis.crypto.randomUUID();
 return`req_${Date.now()}_${Math.random().toString(36).slice(2)}_${Math.random().toString(36).slice(2)}`;
};


function markPossibleDuplicateGuests(guests){
 const groups=new Map(),result=(guests||[]).map(guest=>({...guest}));
 result.forEach(guest=>{const key=duplicateNameKey(guest.primary_name);if(!key)return;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(guest)});
 for(const rows of groups.values()){
  if(rows.length<2)continue;
  rows.sort((a,b)=>{const ar=a.responded_at?0:1,br=b.responded_at?0:1;if(ar!==br)return ar-br;return String(a.created_at||"").localeCompare(String(b.created_at||""))||String(a.id).localeCompare(String(b.id))});
  rows.forEach((guest,index)=>{guest.possible_duplicate=true;guest.duplicate_group_size=rows.length;guest.suggested_keep=index===0});
 }
 return result;
}


async function deleteGuestsInSmallBatches(base,ids){
 let deleted=0;
 const failed=[];
 for(let index=0;index<ids.length;index+=5){
  const batch=ids.slice(index,index+5);
  const results=await Promise.allSettled(batch.map(id=>api(`${base}/guests/${encodeURIComponent(id)}`,{method:"DELETE",body:"{}"})));
  results.forEach((result,position)=>{if(result.status==="fulfilled")deleted+=1;else failed.push({id:batch[position],message:result.reason?.message||"Falha ao excluir."})});
 }
 return{deleted,failed};
}


function installBulkGuestStyles(){
 if(document.querySelector("#libriBulkGuestStyles"))return;
 const style=document.createElement("style");
 style.id="libriBulkGuestStyles";
 style.textContent=`
  .bulk-selection{margin:0 0 12px;padding:10px 12px;display:flex;align-items:center;gap:12px;border:1px solid rgba(184,116,98,.24);border-radius:15px;background:rgba(255,250,247,.96);box-shadow:var(--shadow-xs)}
  .bulk-selection[hidden]{display:none}.bulk-selection>.actions{margin-left:auto}.bulk-selection-check{display:inline-flex;align-items:center;gap:7px;color:var(--ink);cursor:pointer;font-size:12px;font-weight:700}
  .bulk-selection-check input,.guest-select input{margin:0;accent-color:var(--libri-copper)}.bulk-selection-check input{width:17px;height:17px}.guest-select input{width:20px;height:20px}
  .guest-card.selected{border-color:rgba(184,116,98,.62);background:rgba(251,241,238,.86);box-shadow:0 0 0 2px rgba(184,116,98,.10),var(--shadow-xs)}
  .guest-card-title-wrap{min-width:0;display:flex;align-items:flex-start;gap:10px}.guest-select{flex:0 0 auto;padding-top:1px;cursor:pointer}
  .chip.duplicate.keep{border-color:rgba(61,138,100,.24);background:rgba(61,138,100,.10);color:#2d7554}.chip.duplicate.copy{border-color:rgba(191,93,75,.26);background:rgba(191,93,75,.10);color:#a6493b}
  @media(max-width:700px){.bulk-selection{align-items:stretch;flex-direction:column}.bulk-selection>.actions{width:100%;margin-left:0}.bulk-selection>.actions .btn{flex:1}}
 `;
 document.head.append(style);
}


installBulkGuestStyles();


const dateKeySao=d=>{
 try{
  const parts=new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(d);
  const pick=k=>parts.find(p=>p.type===k)?.value||"";
  return`${pick("year")}-${pick("month")}-${pick("day")}`;
 }catch{return""}
};


const fmtResponseTime=(v,lang="pt-BR")=>{
 if(!v)return"";
 try{
  const d=new Date(v),now=new Date(),yesterday=new Date(Date.now()-86400000);
  const time=new Intl.DateTimeFormat(localeFor(lang),{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit"}).format(d);
  if(dateKeySao(d)===dateKeySao(now))return tr(lang,`Hoje às ${time}`,`Today at ${time}`);
  if(dateKeySao(d)===dateKeySao(yesterday))return tr(lang,`Ontem às ${time}`,`Yesterday at ${time}`);
  const day=new Intl.DateTimeFormat(localeFor(lang),{timeZone:"America/Sao_Paulo",day:"2-digit",month:"2-digit"}).format(d);
  return tr(lang,`${day} às ${time}`,`${day} at ${time}`);
 }catch{return fmtDTLang(v,lang)}
};


function scrollToProblem(el){
 if(!el)return;
 try{el.scrollIntoView({behavior:"smooth",block:"center"})}catch{}
 setTimeout(()=>{if(typeof el.focus==="function")el.focus({preventScroll:true})},260);
}


function bindInvalidScroll(form){
 if(!form)return;
 form.addEventListener("invalid",e=>scrollToProblem(e.target),true);
}


function syncPublicViewport(){
 const apply=()=>{
  const h=window.visualViewport?.height||window.innerHeight;
  document.documentElement.style.setProperty("--public-vh",`${Math.max(320,Math.round(h))}px`);
 };
 apply();
 window.visualViewport?.addEventListener("resize",apply,{passive:true});
 window.addEventListener("orientationchange",()=>setTimeout(apply,120),{passive:true});
}


function uploadWithProgress(url,formData,onProgress){
 return new Promise((resolve,reject)=>{
  const xhr=new XMLHttpRequest();
  xhr.open("POST",url,true);
  xhr.responseType="json";
  xhr.upload.onprogress=e=>{
   if(e.lengthComputable)onProgress?.(Math.min(100,Math.round(e.loaded/e.total*100)));
  };
  xhr.onerror=()=>reject(new Error(tr(activeInterfaceLanguage,"Não foi possível enviar a mídia.","Unable to upload media.")));
  xhr.onload=()=>{
   const data=xhr.response||{};
   if(xhr.status>=200&&xhr.status<300)return resolve(data);
   reject(new Error(translateServerMessage(data?.error||tr(activeInterfaceLanguage,"Não foi possível concluir o upload.","Unable to complete the upload."),activeInterfaceLanguage)));
  };
  xhr.send(formData);
 });
}


const pad2=n=>String(n).padStart(2,"0");
const compactDate=v=>String(v||"").replaceAll("-","");
const compactTime=v=>String(v||"00:00").replace(":","")+"00";


function addCalendarHours(date,time,hours=4){
 if(!date)return{date:"",time:""};
 const [y,m,d]=date.split("-").map(Number);
 const [hh,mm]=String(time||"00:00").split(":").map(Number);
 const dt=new Date(Date.UTC(y,m-1,d,hh,mm,0));
 dt.setUTCHours(dt.getUTCHours()+hours);
 return{
  date:`${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth()+1)}-${pad2(dt.getUTCDate())}`,
  time:`${pad2(dt.getUTCHours())}:${pad2(dt.getUTCMinutes())}`
 };
}


function calendarRange(e,a){
 const date=e.event_date;
 if(!date)return null;


 if(!e.event_time){
  const next=addCalendarHours(date,"00:00",24);
  return{allDay:true,start:compactDate(date),end:compactDate(next.date)};
 }


 let endDate=date,endTime=a.calendar_end_time;
 if(endTime){
  const [sh,sm]=e.event_time.split(":").map(Number);
  const [eh,em]=endTime.split(":").map(Number);
  if(eh*60+em<=sh*60+sm){
   endDate=addCalendarHours(date,"00:00",24).date;
  }
 }else{
  const end=addCalendarHours(date,e.event_time,4);
  endDate=end.date;
  endTime=end.time;
 }


 return{
  allDay:false,
  start:`${compactDate(date)}T${compactTime(e.event_time)}`,
  end:`${compactDate(endDate)}T${compactTime(endTime)}`
 };
}


function calendarDescription(e,a){
 const L=eventLang(e),bits=[tr(L,"Evento adicionado pelo Libri RSVP.","Event added by Libri RSVP.")];
 if(a.invitation_url)bits.push(`${tr(L,"Convite","Invitation")}: ${a.invitation_url}`);
 return bits.join("\n");
}


function googleCalendarUrl(e){
 const a=safeAppearance(e),range=calendarRange(e,a);
 if(!range)return"";
 const q=new URLSearchParams({
  action:"TEMPLATE",
  text:e.title||tr(eventLang(e),"Evento","Event"),
  dates:`${range.start}/${range.end}`,
  details:calendarDescription(e,a),
  location:a.calendar_location||""
 });
 if(!range.allDay)q.set("ctz","America/Sao_Paulo");
 return`https://calendar.google.com/calendar/render?${q.toString()}`;
}


function icsEscape(v=""){
 return String(v)
  .replace(/\\/g,"\\\\")
  .replace(/\r?\n/g,"\\n")
  .replace(/,/g,"\\,")
  .replace(/;/g,"\\;");
}


function downloadCalendarIcs(e){
 const a=safeAppearance(e),range=calendarRange(e,a);
 if(!range)return toast(tr(eventLang(e),"Este evento ainda não tem data configurada.","This event does not have a date yet."),true);


 const stamp=new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z$/,"Z");
 const start=range.allDay
  ?`DTSTART;VALUE=DATE:${range.start}`
  :`DTSTART;TZID=America/Sao_Paulo:${range.start}`;
 const end=range.allDay
  ?`DTEND;VALUE=DATE:${range.end}`
  :`DTEND;TZID=America/Sao_Paulo:${range.end}`;


 const body=[
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "PRODID:-//Libri Convites//Libri RSVP//PT-BR",
  "CALSCALE:GREGORIAN",
  "METHOD:PUBLISH",
  "BEGIN:VEVENT",
  `UID:${icsEscape(e.id||e.slug||crypto.randomUUID())}@confirmacao.libriconvites.com.br`,
  `DTSTAMP:${stamp}`,
  start,
  end,
  `SUMMARY:${icsEscape(e.title||tr(eventLang(e),"Evento","Event"))}`,
  `DESCRIPTION:${icsEscape(calendarDescription(e,a))}`,
  a.calendar_location?`LOCATION:${icsEscape(a.calendar_location)}`:"",
  "END:VEVENT",
  "END:VCALENDAR"
 ].filter(Boolean).join("\r\n");


 const blob=new Blob([body],{type:"text/calendar;charset=utf-8"});
 const url=URL.createObjectURL(blob);
 const link=document.createElement("a");
 link.href=url;
 link.download=`${String(e.slug||e.title||tr(eventLang(e),"evento","event")).replace(/[^a-z0-9_-]+/gi,"-")}.ics`;
 document.body.append(link);
 link.click();
 link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1500);
}


function openCalendarMenu(e){
 const L=eventLang(e),google=googleCalendarUrl(e);
 if(!google)return toast(tr(L,"Este evento ainda não tem data configurada.","This event does not have a date yet."),true);


 const w=modal(
  tr(L,"Adicionar à agenda","Add to calendar"),
  `<div class="calendar-options">
    <a class="btn block" href="${esc(google)}" target="_blank" rel="noopener">Google Calendar</a>
    <button class="btn secondary block" type="button" id="calendarIcs">Apple / iPhone / ${tr(L,"outros","others")}</button>
   </div>`,
  tr(L,"Escolha onde deseja salvar este evento.","Choose where you'd like to save this event.")
 );
 w.querySelector("#calendarIcs").onclick=()=>downloadCalendarIcs(e);
}


function setAppearanceDirty(value=true){
 appearanceDirty=Boolean(value);
 window.onbeforeunload=appearanceDirty?()=>"":null;
 const el=document.querySelector("#appearanceUnsaved");
 if(el){
  el.className=`unsaved-indicator ${appearanceDirty?"dirty":"saved"}`;
  el.textContent=appearanceDirty
   ?tr(activeInterfaceLanguage,"● Alterações não salvas","● Unsaved changes")
   :tr(activeInterfaceLanguage,"✓ Tudo salvo","✓ All changes saved");
 }
}


function canLeaveAppearance(){
 if(!appearanceDirty)return true;
 if(confirm(tr(activeInterfaceLanguage,"Você tem alterações de aparência que ainda não foram salvas. Deseja sair mesmo assim?","You have unsaved customization changes. Leave without saving?"))){
  setAppearanceDirty(false);
  return true;
 }
 return false;
}


async function api(url,options={}){
 const headers={...(options.headers||{})};
 if(options.body!==undefined&&!(options.body instanceof FormData)&&!headers["Content-Type"])headers["Content-Type"]="application/json";
 const res=await fetch(url,{...options,headers}),ct=res.headers.get("content-type")||"",data=ct.includes("json")?await res.json():await res.text();
 if(!res.ok){const err=new Error(translateServerMessage(data?.error||tr(activeInterfaceLanguage,"Não foi possível concluir.","Unable to complete the request."),activeInterfaceLanguage));err.code=data?.code;throw err}
 return data;
}
function toast(msg,error=false){clearTimeout(toastTimer);toastEl.textContent=msg;toastEl.className=`toast show${error?" error":""}`;toastTimer=setTimeout(()=>toastEl.className="toast",3500)}
async function copy(text){try{await navigator.clipboard.writeText(text);toast(tr(activeInterfaceLanguage,"Link copiado.","Link copied."))}catch{toast(tr(activeInterfaceLanguage,"Não foi possível copiar o link.","Unable to copy the link."),true)}}
function brand(event){const p=event?.primary_color||"#b8735f",a=event?.accent_color||"#f8efec";document.documentElement.style.setProperty("--brand",p);document.documentElement.style.setProperty("--brand-strong",p);document.documentElement.style.setProperty("--soft",a)}
function topbar(extra="",lang=activeInterfaceLanguage){return`<div class="topbar"><a class="brand" href="/"><div class="mark">L</div><div><h1>Libri RSVP</h1><small>${tr(lang,"Convites virtuais e arte digital","Virtual invitations & digital art")}</small></div></a>${extra}</div>`}
function modal(title,html,subtitle="",large=false){const w=document.createElement("div");document.body.classList.add("modal-open");w.className="modal-backdrop";w.innerHTML=`<div class="modal${large?" large":""}"><button class="close" type="button">×</button><h2>${esc(title)}</h2>${subtitle?`<p class="subtle">${esc(subtitle)}</p>`:""}${html}</div>`;document.body.append(w);const close=()=>{w.remove();if(!document.querySelector(".modal-backdrop"))document.body.classList.remove("modal-open")};w.querySelector(".close").onclick=close;w.onclick=e=>{if(e.target===w)close()};w.closeModal=close;return w}
const loading=(lang=activeInterfaceLanguage)=>`<div class="card panel"><div class="loading-inline"><span class="spinner"></span>${tr(lang,"Carregando...","Loading...")}</div></div>`;


if(path==="/admin"||path==="/admin/")adminApp();
else if(path.startsWith("/recepcao/"))receptionPage({token:decodeURIComponent(path.split("/")[2]||""),api,app,toast});
else if(path.startsWith("/qr/"))publicQrPage({code:decodeURIComponent(path.split("/")[2]||""),api,app});
else if(path.startsWith("/cliente/"))clientApp(decodeURIComponent(path.split("/")[2]||""));
else if(path.startsWith("/e/"))publicApp(decodeURIComponent(path.split("/")[2]||""));
else home();


function home(){brand();app.innerHTML=`<main class="shell">${topbar()}<section class="card hero"><div><span class="chip">LIBRI RSVP</span><h2>Confirmações bonitas por fora e organizadas por dentro.</h2><p>Gestão de convidados, famílias, mensagens e presença.</p></div><a class="btn" href="/admin">Área Libri</a></section></main>`}


async function adminApp(){
 brand();
 app.innerHTML=`<main class="shell">${topbar()}<section class="card panel panel-narrow"><span class="eyebrow">Área administrativa</span><h1>Entrar na Libri</h1><form id="login"><div class="field"><label>Senha</label><input name="password" type="password" required></div><button class="btn block">Entrar</button></form><button class="btn secondary block" id="passkeyLogin" type="button" style="margin-top:10px">🔐 Entrar com digital</button></section></main>`;
 try{await api("/api/admin/me");return renderAdminDashboard()}catch{}
 document.querySelector("#passkeyLogin").onclick=()=>passkeyLogin({api,toast,onSuccess:renderAdminDashboard});
 document.querySelector("#login").onsubmit=async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{await api("/api/admin/login",{method:"POST",body:JSON.stringify({password:new FormData(e.currentTarget).get("password")})});renderAdminDashboard()}catch(err){toast(err.message,true);b.disabled=false}};
}


async function renderAdminDashboard(archived=false){
 brand();
 const d=await api(`/api/admin/events${archived?"?archived=1":""}`);
 app.innerHTML=`<main class="shell">${topbar(`<button class="btn secondary small" id="openPasskeys">Minha digital</button><button class="btn secondary small" id="logout">Sair</button>`)}
 <section class="card hero"><div><span class="chip">PAINEL LIBRI</span><h2>Seus eventos, sem caça ao tesouro.</h2><p>Confirmações, listas, mensagens e aparência em um só lugar.</p></div><button class="btn large" id="newEvent">+ Criar evento</button></section>
 <div class="section-title"><div><h2>${archived?"Eventos arquivados":"Eventos ativos"}</h2><span class="meta">${d.events.length} evento(s)</span></div><button class="btn secondary small" id="toggleArchived">${archived?"← Ativos":"Ver arquivados"}</button></div>
 <div class="events">${d.events.length?d.events.map(e=>eventCard(e,archived)).join(""):`<div class="empty">Nenhum evento aqui.</div>`}</div></main>`;
 document.querySelector("#openPasskeys").onclick=()=>passkeysModal({api,modal,toast});
 document.querySelector("#logout").onclick=async()=>{await api("/api/admin/logout",{method:"POST",body:"{}"});adminApp()};
 document.querySelector("#newEvent").onclick=()=>eventModal();
 document.querySelector("#toggleArchived").onclick=()=>renderAdminDashboard(!archived);
 document.querySelectorAll("[data-event]").forEach(b=>b.onclick=()=>renderAdminEvent(b.dataset.event));
 document.querySelectorAll("[data-unarchive]").forEach(b=>b.onclick=async()=>{try{await api(`/api/admin/events/${b.dataset.unarchive}/unarchive`,{method:"POST",body:"{}"});toast("Evento restaurado.");renderAdminDashboard(true)}catch(e){toast(e.message,true)}});
}
function eventCard(e,archived){
 const total=Number(e.people_registered||0),answered=Number(e.people_confirmed||0)+Number(e.people_no||0),pct=total?Math.round(answered/total*100):0;
 return`<article class="event-card card-hover"><div class="meta">${fmtDate(e.event_date)}${e.event_time?` • ${esc(e.event_time)}`:""}</div><h3>${esc(e.title)}</h3><div class="chips"><span class="chip">${e.rsvp_mode==="list"?"Lista fechada":"Livre"}</span><span class="chip">${e.archived_at?"Arquivado":e.accepting_rsvp?"Recebendo":"Fechado"}</span></div>
 <div class="stats"><div class="stat good"><strong>${e.people_confirmed||0}</strong><span>pessoas</span></div><div class="stat"><strong>${e.adults_confirmed||0}</strong><span>adultos</span></div><div class="stat"><strong>${e.children_confirmed||0}</strong><span>crianças</span></div><div class="stat pending"><strong>${e.people_pending||0}</strong><span>aguardando</span></div></div>
 <div class="progress-card" style="padding:14px 0 0"><div class="progress-head"><span class="subtle">Respostas</span><b class="subtle">${pct}%</b></div><div class="progress-track"><div class="progress-bar" style="--progress:${pct}%"></div></div></div>
 <div class="actions" style="margin-top:14px"><button class="btn secondary" data-event="${e.id}">Abrir painel</button>${archived?`<button class="btn secondary" data-unarchive="${e.id}">Restaurar</button>`:""}</div></article>`;
}


function checkbox(name,label,checked){return`<label class="check"><input type="checkbox" name="${name}" ${checked?"checked":""}>${esc(label)}</label>`}
function eventForm(e=null){
 const f=e?.extra_fields||{},p=safePerms(e),a=safeAppearance(e);
 return`<form id="eventForm"><div class="form-section"><div class="field"><label>Nome do evento</label><input name="title" required value="${esc(e?.title||"")}"></div><div class="row"><div class="field"><label>Data</label><input type="date" name="event_date" value="${esc(e?.event_date||"")}"></div><div class="field"><label>Horário</label><input type="time" name="event_time" value="${esc(e?.event_time||"")}"></div></div><div class="field"><label>Mensagem inicial</label><textarea name="welcome_message">${esc(e?.welcome_message||"")}</textarea></div></div>
 <div class="form-section"><div class="row"><div class="field"><label>Tipo</label><select name="rsvp_mode"><option value="free" ${!e||e.rsvp_mode==="free"?"selected":""}>Confirmação livre</option><option value="list" ${e?.rsvp_mode==="list"?"selected":""}>Lista fechada</option></select></div><div class="field"><label>Idioma da interface</label><select name="interface_language"><option value="pt-BR" ${a.interface_language!=="en"?"selected":""}>Português (Brasil)</option><option value="en" ${a.interface_language==="en"?"selected":""}>English</option></select></div></div><div class="field"><label>Lista fechada</label><select name="list_behavior"><option value="strict" ${e?.list_behavior!=="flexible"?"selected":""}>Estrita • só cadastrados</option><option value="flexible" ${e?.list_behavior==="flexible"?"selected":""}>Flexível • permite adicionar até o limite</option></select></div>
 <div class="row"><div class="field"><label>Prazo</label><input type="date" name="rsvp_deadline" value="${esc(e?.rsvp_deadline||"")}"></div><div class="field"><label>Limite padrão</label><input type="number" min="1" max="100" name="max_people_per_rsvp" value="${esc(e?.max_people_per_rsvp??"")}" placeholder="Sem limite"></div></div></div>
 <div class="form-section"><h3>Campos opcionais</h3><div class="checks">${checkbox("phone","Telefone",f.phone)}${checkbox("dietary","Restrição alimentar",f.dietary)}${checkbox("notes","Observações",f.notes)}${checkbox("child_age","Idade de cada criança (na confirmação)",f.child_age)}${checkbox("multi_guest_confirmation","Permitir confirmar vários nomes pré-cadastrados (lista individual)",f.multi_guest_confirmation)}${checkbox("love_message","Mensagem carinhosa 💌",e?f.love_message!==false:true)}</div></div>
 <div class="form-section"><h3>Permissões do painel privado</h3><div class="checks">${checkbox("pmg","Cadastrar e editar convidados",p.manage_guests)}${checkbox("pma","Editar aparência e enviar mídia",p.manage_appearance)}${checkbox("pmt","Editar textos",p.manage_texts)}${checkbox("pvm","Ver mensagens",p.view_messages)}${checkbox("peg","Exportar CSV",p.export_guests)}${checkbox("ped","Editar data, horário e mensagem",p.manage_event_details)}</div></div>
 <button class="btn block large">${e?"Salvar alterações":"Criar evento"}</button></form>`;
}
function eventPayload(form,e=null){
 const d=new FormData(form),currentAppearance=safeAppearance(e),oldLang=e?eventLang(e):"pt-BR",newLang=d.get("interface_language")==="en"?"en":"pt-BR",oldDefaults=defaultTextsFor(oldLang),newDefaults=defaultTextsFor(newLang),currentTexts=e?.public_texts||{};
 let publicTexts=e?{...currentTexts}:{...newDefaults};
 if(e&&oldLang!==newLang){
  publicTexts={...currentTexts};
  for(const key of Object.keys(newDefaults)){
   if(currentTexts[key]===undefined||currentTexts[key]===oldDefaults[key])publicTexts[key]=newDefaults[key];
  }
 }
 return{title:d.get("title"),event_date:d.get("event_date"),event_time:d.get("event_time"),welcome_message:d.get("welcome_message"),rsvp_mode:d.get("rsvp_mode"),list_behavior:d.get("list_behavior"),rsvp_deadline:d.get("rsvp_deadline"),max_people_per_rsvp:d.get("max_people_per_rsvp"),primary_color:e?.primary_color||"#b8735f",accent_color:e?.accent_color||"#f8efec",background_type:e?.background_type||"none",background_image_url:e?.background_image_url||"",background_video_url:e?.background_video_url||"",appearance_settings:{...currentAppearance,interface_language:newLang},public_texts:publicTexts,extra_fields:{phone:d.has("phone"),dietary:d.has("dietary"),notes:d.has("notes"),child_age:d.has("child_age"),multi_guest_confirmation:d.has("multi_guest_confirmation"),love_message:d.has("love_message")},client_permissions:{manage_guests:d.has("pmg"),manage_appearance:d.has("pma"),manage_texts:d.has("pmt"),view_messages:d.has("pvm"),export_guests:d.has("peg"),manage_event_details:d.has("ped")}}
}
function eventModal(e=null){
 const w=modal(e?"Editar evento":"Novo evento",eventForm(e),e?"O link público não muda quando o nome é alterado.":"A aparência pode ser refinada depois.",true);
 w.querySelector("#eventForm").onsubmit=async ev=>{ev.preventDefault();const b=ev.submitter;b.disabled=true;try{const r=await api(e?`/api/admin/events/${e.id}`:"/api/admin/events",{method:e?"PATCH":"POST",body:JSON.stringify(eventPayload(ev.currentTarget,e))});w.closeModal();toast(e?"Evento atualizado.":"Evento criado. ✨");renderAdminEvent(r.event.id,e?"settings":"overview")}catch(err){toast(err.message,true);b.disabled=false}};
}


function eventHeader(e,client=false){
 const L=client?eventLang(e):"pt-BR";
 return`<section class="event-head" style="background:linear-gradient(135deg,${esc(e.primary_color||"#b8735f")},${esc(e.accent_color||"#f8efec")})"><div class="eyebrow" style="color:#fff">${client?tr(L,"PAINEL PRIVADO","PRIVATE DASHBOARD"):"PAINEL LIBRI"}</div><h1>${esc(e.title)}</h1><p>${fmtDateLang(e.event_date,L)}${e.event_time?` • ${esc(e.event_time)}`:""} • ${e.rsvp_mode==="list"?tr(L,"Lista fechada","Guest list"):tr(L,"Confirmação livre","Open RSVP")}</p></section>`
}


async function renderAdminEvent(id,tab="overview"){
 sessionStorage.setItem("libri_rsvp_current_event_id",id);
 const info=await api(`/api/admin/events/${id}`),e=info.event,s=info.summary;brand(e);
 const tabs=[["overview","Visão geral"],["guests","Convidados"],["messages","Mensagens"],["appearance","Aparência"],["settings","Configurações"]];
 app.innerHTML=`<main class="shell">${topbar(`<div class="actions"><button class="btn secondary small" id="back">← Eventos</button><button class="btn secondary small" id="openPublic">Ver RSVP</button></div>`)}${eventHeader(e)}
 <div class="tabs-shell"><div class="tabs">${tabs.map(([k,l])=>`<button class="tab${tab===k?" active":""}" data-tab="${k}">${l}</button>`).join("")}</div></div><div id="tabRoot">${loading()}</div></main>`;
 document.querySelector("#back").onclick=()=>{if(canLeaveAppearance())renderAdminDashboard()};
 document.querySelector("#openPublic").onclick=()=>window.open(info.public_url,"_blank","noopener");
 document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{if(b.dataset.tab===tab||canLeaveAppearance())renderAdminEvent(id,b.dataset.tab)});
 const root=document.querySelector("#tabRoot");
 if(tab==="guests")return guestsTab({root,event:e,role:"admin",eventId:id});
 if(tab==="messages")return messagesTab({root,event:e,role:"admin",eventId:id});
 if(tab==="appearance")return appearanceTab({root,event:e,role:"admin",eventId:id,allowAppearance:true,allowTexts:true});
 if(tab==="settings")return adminSettings(root,info);
 overview(root,e,s,info,"admin");
}
function overview(root,e,s,info,role){
 const L=role==="client"?eventLang(e):"pt-BR",canManage=role==="admin"||safePerms(e).manage_guests,total=Number(s.people_registered||0),pct=total?Math.round((Number(s.people_confirmed||0)+Number(s.people_no||0))/total*100):0;
 root.innerHTML=`<div class="overview-stats"><div class="overview-stat primary"><span>${tr(L,"Pessoas confirmadas","Confirmed people")}</span><strong>${s.people_confirmed||0}</strong></div><div class="overview-stat"><span>${tr(L,"Adultos","Adults")}</span><strong>${s.adults_confirmed||0}</strong></div><div class="overview-stat"><span>${tr(L,"Crianças","Children")}</span><strong>${s.children_confirmed||0}</strong></div><div class="overview-stat"><span>${tr(L,"Aguardando","Pending")}</span><strong>${s.people_pending||0}</strong></div></div>
 <section class="card panel" style="margin-top:14px"><h3>${tr(L,"Previsão de público","Attendance estimate")}</h3><div class="overview-stats" style="margin-top:10px"><div class="overview-stat"><span>${tr(L,"Cadastrados","Registered")}</span><strong>${s.people_registered||0}</strong></div><div class="overview-stat"><span>${tr(L,"Não irão","Declined")}</span><strong>${s.people_no||0}</strong></div><div class="overview-stat"><span>${tr(L,"Confirmados + pendentes","Confirmed + pending")}</span><strong>${Number(s.people_confirmed||0)+Number(s.people_pending||0)}</strong></div></div><p class="subtle">${tr(L,"Projeção apenas dos cadastrados; não é presença garantida.","Registered guests only; not guaranteed attendance.")}</p></section>
 ${e.extra_fields?.child_age?`<section class="card panel" style="margin-top:14px"><div class="section-title"><h3>${tr(L,"Idade das crianças confirmadas","Ages of confirmed children")}</h3>${canManage?`<button type="button" class="btn secondary small" id="editAgeRanges">${tr(L,"Editar faixas","Edit ranges")}</button>`:""}</div><p class="subtle">${tr(L,"Faixas em anos completos. Somente crianças que vão à festa.","Age ranges in completed years. Confirmed children only.")}</p><div class="overview-stats" style="margin-top:12px">${(s.custom_child_age_bands||[["0-2","0–2"],["3-5","3–5"],["6-9","6–9"],["10-12","10–12"],["13-17","13–17"],["unknown","unknown"]].map(([key,label])=>({label,count:Number(s.child_age_bands?.[key]||0)}))).map(row=>`<div class="overview-stat"><span>${esc(row.label==="unknown"?tr(L,"Sem idade","Unknown"):row.label)}</span><strong>${Number(row.count||0)}</strong></div>`).join("")}</div></section>`:""}
  <section class="card panel progress-card" style="margin-top:14px"><div class="progress-head"><div><strong>${tr(L,`${pct}% da lista já respondeu`,`${pct}% of the guest list has responded`)}</strong><div class="subtle">${tr(L,`${s.people_registered||0} pessoa(s) cadastrada(s)`,`${s.people_registered||0} registered guest(s)`)}</div></div></div><div class="progress-track"><div class="progress-bar" style="--progress:${pct}%"></div></div></section>
 ${e.rsvp_mode==="list"?`<section class="guide-card" style="margin-top:14px"><div class="guide-icon">✦</div><div><h3>${tr(L,"Como funciona a lista?","How does the guest list work?")}</h3><p>${tr(L,"Cadastre as pessoas autorizadas. No convite, basta começar a digitar o nome e escolher a sugestão correta.","Add each authorized guest. On the invitation, they can start typing their name and select the correct suggestion.")} ${e.list_behavior==="flexible"?tr(L,"Nesta lista, também é possível acrescentar pessoas até o limite permitido.","This list also allows adding guests up to the permitted limit."):tr(L,"Nesta lista, somente os nomes cadastrados podem responder.","Only pre-registered names can RSVP on this list.")}</p></div></section>`:""}
 ${role==="admin"?`<div class="grid two" style="margin-top:14px"><section class="card panel"><h3>Link público</h3><div class="codebox">${esc(info.public_url)}</div><div class="actions" style="margin-top:9px"><button class="btn secondary small" id="cpub">Copiar</button></div></section><section class="card panel"><h3>Painel privado</h3><div class="codebox">${esc(info.client_url||"Indisponível")}</div><div class="actions" style="margin-top:9px"><button class="btn secondary small" id="ccli">Copiar</button></div></section></div>`:""}`;
 root.querySelector("#editAgeRanges")?.addEventListener("click",async()=>{
  const base=role==="admin"?`/api/admin/events/${encodeURIComponent(e.id)}`:`/api/client/${encodeURIComponent(location.pathname.split("/").filter(Boolean)[1]||"")}`;
  try{const d=await api(base+"/planning");const w=modal(tr(L,"Faixas etárias","Age ranges"),`<form><div class="field"><label>${tr(L,"Última idade de cada faixa, separada por vírgula","Upper age in each range, comma-separated")}</label><input required name="cutoffs" value="${esc(d.cutoffs.join(", "))}"></div><p class="subtle">${tr(L,"Ex.: 2, 5, 9, 12, 17. A primeira faixa começa em 0.","Example: 2, 5, 9, 12, 17. The first range starts at 0.")}</p><button class="btn">${tr(L,"Salvar faixas","Save ranges")}</button></form>`);w.querySelector("form").onsubmit=async ev=>{ev.preventDefault();const raw=String(new FormData(ev.currentTarget).get("cutoffs"));if(!/^\s*\d+(\s*,\s*\d+)*\s*$/.test(raw))return toast(tr(L,"Informe números separados por vírgula.","Use comma-separated numbers."),true);try{await api(base+"/planning/ages",{method:"POST",body:JSON.stringify({cutoffs:raw.split(",").map(Number)})});w.closeModal();role==="admin"?renderAdminEvent(e.id,"overview"):clientApp(decodeURIComponent(location.pathname.split("/").filter(Boolean)[1]||""),"overview");}catch(err){toast(err.message,true);}};}catch(err){toast(err.message,true);}
 });
 if(role==="admin"){root.querySelector("#cpub").onclick=()=>copy(info.public_url);root.querySelector("#ccli").onclick=()=>copy(info.client_url)}
}
async function guestsTab({root,event,role,eventId,token}){
 const L=role==="client"?eventLang(event):"pt-BR",p=safePerms(event),canManage=role==="admin"||p.manage_guests,canExport=role==="admin"||p.export_guests,base=role==="admin"?`/api/admin/events/${eventId}`:`/api/client/${encodeURIComponent(token)}`;
 root.innerHTML=`${event.rsvp_mode==="list"?`<section class="guide-card"><div class="guide-icon">✦</div><div><h3>${tr(L,"Lista fechada","Guest list")}</h3><p>${tr(L,"Cadastre cada adulto e criança pelo nome. Qualquer integrante poderá ser encontrado no convite.","Add every adult and child by name. Any family member can be found on the invitation.")}</p></div></section>`:""}
 <div class="section-title"><div><h2>${tr(L,"Convidados","Guests")}</h2><span class="meta">${tr(L,"Busca por família, responsável ou qualquer integrante.","Search by family, primary contact or any guest.")}</span></div><div class="actions">${canExport?`<button class="btn secondary small" id="export">${tr(L,"Exportar CSV","Export CSV")}</button><button class="btn secondary small" id="exportPdf">${tr(L,"Exportar PDF","Export PDF")}</button>`:""}${canManage?`<button class="btn secondary small" id="selectGuests">${tr(L,"Selecionar vários","Select multiple")}</button><button class="btn secondary small" id="bulk">${tr(L,"+ Adicionar vários","+ Add multiple")}</button><button class="btn secondary small" id="fileImport">Importar PDF / Excel / CSV</button><button class="btn secondary small" id="importHistory">Desfazer importação</button><button class="btn" id="add">${tr(L,"+ Cadastrar convidado/família","+ Add guest/family")}</button>`:""}</div></div>
 <div class="subtle" id="guestPeopleSummary" style="margin:8px 0"></div><div class="actions" id="guestPlanningTools" style="margin:8px 0"></div><p class="subtle" id="guestPlanningMessage" role="status"></p>
 <div class="toolbar"><div class="search-shell"><input id="search" placeholder="${tr(L,"Digite para buscar...","Type to search...")}" autocomplete="off"><button type="button" class="search-clear" id="clearSearch" aria-label="${tr(L,"Limpar busca","Clear search")}" title="${tr(L,"Limpar busca","Clear search")}" hidden>×</button></div><div class="segmented"><button class="active" data-filter=""><span>${tr(L,"Todos","All")}</span><b data-count="total">0</b></button><button data-filter="yes"><span>${tr(L,"Confirmados","Confirmed")}</span><b data-count="yes">0</b></button><button data-filter="pending"><span>${tr(L,"Aguardando","Pending")}</span><b data-count="pending">0</b></button><button data-filter="no"><span>${tr(L,"Não irão","Not attending")}</span><b data-count="no">0</b></button><button data-filter="duplicates"><span>${tr(L,"Possíveis duplicados","Possible duplicates")}</span><b data-count="duplicates">0</b></button></div></div>
 ${canManage?`<div class="bulk-selection" id="selectionBar" hidden><label class="bulk-selection-check"><input type="checkbox" id="selectVisible"> <span>${tr(L,"Selecionar todos exibidos","Select all shown")}</span></label><strong id="selectedCount">${tr(L,"0 selecionados","0 selected")}</strong><div class="actions"><button class="btn secondary small" type="button" id="selectCopies" hidden>${tr(L,"Selecionar repetições","Select copies")}</button><button class="btn secondary small" type="button" id="bulkAttendance" disabled>${tr(L,"Alterar presença","Change attendance")}</button><button class="btn danger small" type="button" id="deleteSelected" disabled>${tr(L,"Excluir selecionados","Delete selected")}</button><button class="btn secondary small" type="button" id="cancelSelection">${tr(L,"Cancelar","Cancel")}</button></div></div>`:""}
 <div id="guestList">${loading(L)}</div>`;
 const nominal=canManage&&event.rsvp_mode==="list"?await api(base+"/nominal").catch(()=>({enabled:false})):{enabled:false};
 if(nominal.enabled){
   const all=root.querySelector('[data-filter=""]');
   all.insertAdjacentHTML("beforebegin",`<button data-filter="distribution"><span>${tr(L,"Para enviar","To send")}</span><b data-count="distribution">0</b></button>`);
   all.classList.remove("active");root.querySelector('[data-filter="distribution"]').classList.add("active");
 }
 let q="",status="",duplicates=false,distribution=!!nominal.enabled,timer,selectionMode=false,currentGuests=[],refreshVersion=0;
 if(role==="client"&&event.rsvp_mode!=="list")for(const id of ["add","bulk","fileImport","importHistory"])root.querySelector("#"+id)?.remove();
 const selectedIds=new Set();
 const search=root.querySelector("#search"),clear=root.querySelector("#clearSearch");
 const updateCounts=counts=>{for(const [k,v] of Object.entries(counts||{})){const el=root.querySelector(`[data-count="${k}"]`);if(el)el.textContent=Number(v||0)}root.querySelector("#guestPeopleSummary").textContent=tr(L,`${counts.total||0} pessoas · ${counts.adults||0} adultos · ${counts.children||0} crianças · ${counts.families||0} famílias`,`${counts.total||0} people · ${counts.adults||0} adults · ${counts.children||0} children · ${counts.families||0} families`)};
 const updateSelection=()=>{
  if(!canManage)return;
  const bar=root.querySelector("#selectionBar"),count=root.querySelector("#selectedCount"),del=root.querySelector("#deleteSelected"),all=root.querySelector("#selectVisible"),copies=root.querySelector("#selectCopies");
  bar.hidden=!selectionMode;
  count.textContent=tr(L,`${selectedIds.size} selecionado(s)`,`${selectedIds.size} selected`);
  del.disabled=!selectedIds.size;root.querySelector("#bulkAttendance").disabled=!selectedIds.size;
  copies.hidden=!duplicates;
  const visibleIds=currentGuests.map(g=>g.id);
  all.checked=!!visibleIds.length&&visibleIds.every(id=>selectedIds.has(id));
  all.indeterminate=visibleIds.some(id=>selectedIds.has(id))&&!all.checked;
 };
 const renderList=()=>{
  root.querySelector("#guestList").innerHTML=guestCards(currentGuests,canManage,L,{selectionMode,selectedIds,nominal:nominal.enabled});
  if(canManage)bindGuestActions(root,{event,role,eventId,token,L,selectionMode,selectedIds,nominal,onSelectionChange:updateSelection,onChanged:refresh});
  updateSelection();planning.bind();
 };
 const refresh=async()=>{const v=++refreshVersion;try{const d=await api(`${base}/guests?q=${encodeURIComponent(q)}&status=${status}`);if(v!==refreshVersion)return;const marked=markPossibleDuplicateGuests(d.guests||[]),possible=marked.filter(g=>g.possible_duplicate);updateCounts({...d.counts,duplicates:possible.length});currentGuests=duplicates?possible:(d.guests||[]);if(nominal.enabled){const needs=g=>g.response_status==="pending"||g.members.some(m=>m.attendance_status==="pending");const queue=currentGuests.filter(needs);const counter=root.querySelector('[data-count="distribution"]');if(counter&&!status&&!duplicates&&!q)counter.textContent=queue.filter(g=>!g.nominal_whatsapp_opened_at).length;if(distribution)currentGuests=queue.sort((a,b)=>Number(!!a.nominal_whatsapp_opened_at)-Number(!!b.nominal_whatsapp_opened_at));}renderList();await planning.load();if(v===refreshVersion)planning.bind()}catch(e){if(v!==refreshVersion)return;root.querySelector("#guestList").innerHTML=`<div class="empty">${esc(e.message)}</div>`}};
 const planning=guestPlanning({root,event,base,canManage,canExport,L,api,modal,toast,esc,tr,attendanceLabel,refresh});
 const resetSelection=()=>{selectedIds.clear();updateSelection()};
 search.oninput=e=>{q=e.target.value;clear.hidden=!q;resetSelection();clearTimeout(timer);timer=setTimeout(refresh,220)};
 clear.onclick=()=>{q="";search.value="";clear.hidden=true;search.focus();resetSelection();refresh()};
 root.querySelectorAll("[data-filter]").forEach(b=>b.onclick=()=>{root.querySelectorAll("[data-filter]").forEach(x=>x.classList.remove("active"));b.classList.add("active");duplicates=b.dataset.filter==="duplicates";distribution=b.dataset.filter==="distribution";status=duplicates||distribution?"":b.dataset.filter;resetSelection();refresh()});
 if(canExport){
  root.querySelector("#export").onclick=()=>location.href=role==="admin"?`/api/admin/events/${eventId}/export.csv`:`/api/client/${encodeURIComponent(token)}/export.csv`;
  root.querySelector("#exportPdf").onclick=()=>planning.printList(()=>exportEventPdf({event,base}));
 }
 if(canManage){
  if(root.querySelector("#add"))root.querySelector("#add").onclick=()=>guestModal({event,role,eventId,token,onSaved:refresh});
  if(root.querySelector("#bulk"))root.querySelector("#bulk").onclick=()=>bulkModal({event,role,eventId,token,onSaved:refresh});
  if(root.querySelector("#fileImport"))root.querySelector("#fileImport").onclick=()=>openGuestImport({event,role,eventId,token,onSaved:refresh,api,toast,modal,esc});
  if(root.querySelector("#importHistory"))root.querySelector("#importHistory").onclick=()=>showImportHistory({base,api,modal,toast,onSaved:refresh}).catch(e=>toast(e.message,true));
  root.querySelector("#selectGuests").onclick=()=>{selectionMode=true;selectedIds.clear();renderList()};
  root.querySelector("#cancelSelection").onclick=()=>{selectionMode=false;selectedIds.clear();renderList()};
  root.querySelector("#selectVisible").onchange=e=>{currentGuests.forEach(g=>e.target.checked?selectedIds.add(g.id):selectedIds.delete(g.id));renderList()};
  root.querySelector("#selectCopies").onclick=()=>{currentGuests.filter(g=>g.possible_duplicate&&!g.suggested_keep).forEach(g=>selectedIds.add(g.id));renderList()};
  root.querySelector("#bulkAttendance").onclick=()=>planning.chooseBulk(currentGuests.filter(g=>selectedIds.has(g.id)));
  root.querySelector("#deleteSelected").onclick=async()=>{
   const ids=[...selectedIds];
   if(!ids.length)return;
   const selectedSuggestedKeep=currentGuests.some(g=>g.suggested_keep&&selectedIds.has(g.id));
   const warning=selectedSuggestedKeep?tr(L," Atenção: a seleção inclui pelo menos um cadastro sugerido para manter."," Warning: the selection includes at least one record suggested to keep."):"";
   if(!confirm(tr(L,`Excluir ${ids.length} convidado(s)? Eles irão para a lixeira e poderão ser restaurados.${warning}`,`Delete ${ids.length} guest(s)? They will go to the trash and can be restored.${warning}`)))return;
   const button=root.querySelector("#deleteSelected");button.disabled=true;
   try{const result=await deleteGuestsInSmallBatches(base,ids);selectedIds.clear();await refresh();if(result.failed.length)toast(tr(L,`${result.deleted} excluído(s) e ${result.failed.length} falharam. Tente novamente nos que restaram.`,`${result.deleted} deleted and ${result.failed.length} failed. Try the remaining records again.`),true);else toast(tr(L,`${result.deleted} convidado(s) excluído(s).`,`${result.deleted} guest(s) deleted.`))}catch(e){toast(e.message,true);button.disabled=false}
  };
 }
 await refresh();
}
function guestCards(guests,editable,L="pt-BR",options={}){
 if(!guests.length)return`<div class="empty">${tr(L,"Nenhum convidado encontrado.","No guests found.")}</div>`;
 const selectionMode=!!options.selectionMode,selectedIds=options.selectedIds||new Set();
 return`<div class="guest-list">${guests.map(g=>{
  const hasAdultLimit=g.max_adults_allowed!==null&&g.max_adults_allowed!==undefined&&String(g.max_adults_allowed)!=="";
  const hasChildLimit=g.max_children_allowed!==null&&g.max_children_allowed!==undefined&&String(g.max_children_allowed)!=="";
  const compositionLimit=hasAdultLimit||hasChildLimit;
  const limitChip=compositionLimit
   ?`<span class="chip">${tr(L,"máx.","max.")} ${Number(g.max_adults_allowed||0)}A + ${Number(g.max_children_allowed||0)}C</span>`
   :g.max_people_allowed?`<span class="chip">${tr(L,"limite","limit")} ${g.max_people_allowed}</span>`:"";
  return`<article class="guest-card${selectedIds.has(g.id)?" selected":""}" data-guest-card="${esc(g.id)}"><div class="guest-card-head"><div class="guest-card-title-wrap">${editable&&selectionMode?`<label class="guest-select"><input type="checkbox" data-select-guest="${esc(g.id)}" aria-label="${tr(L,"Selecionar","Select")} ${esc(g.group_label||g.primary_name)}" ${selectedIds.has(g.id)?"checked":""}><span></span></label>`:""}<div><div class="chips"><span class="status ${g.response_status}">${g.members.some(m=>m.attendance_status==="yes")&&g.members.some(m=>m.attendance_status!=="yes")?tr(L,"Confirmação parcial","Partial confirmation"):statusLabel(g.response_status,L)}</span><span class="chip">${g.members.length} ${tr(L,"pessoas","people")}</span>${limitChip}${g.possible_duplicate?`<span class="chip duplicate ${g.suggested_keep?"keep":"copy"}">${g.suggested_keep?tr(L,"Sugestão: manter","Suggested: keep"):tr(L,"Possível repetição","Possible copy")}</span>`:""}</div><h3 class="guest-card-name">${esc(g.group_label||g.primary_name)}</h3>${g.group_label?`<div class="guest-card-group">${tr(L,"Contato","Primary contact")}: ${esc(g.primary_name)}</div>`:""}</div></div><span class="subtle">${esc(sourceLabel(g.source,L))}</span></div>
 <div class="guest-card-members">${g.members.length?g.members.map(m=>`<div class="guest-member" data-planning-member="${esc(m.id)}"><span class="guest-member-icon">${m.person_type==="child"?"🧒":"👤"}</span><span class="guest-member-name">${esc(m.name)}${m.person_type==="child"&&m.child_age!=null?` <small>(${m.child_age} ${tr(L,"anos","years")})</small>`:""}</span><span class="badge ${m.attendance_status==="yes"?"good":m.attendance_status==="no"?"bad":"pending"}">${attendanceLabel(m.attendance_status,L)}</span></div>`).join(""):`<div class="subtle">${tr(L,"Nenhuma pessoa cadastrada.","No people registered.")}</div>`}</div>
 ${g.love_message?`<div class="notice" style="margin-top:10px">💌 ${esc(g.love_message)}</div>`:""}
 ${editable&&!selectionMode&&options.nominal?`<div class="nominal-distribution" style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0"><button type="button" class="btn small" style="background:${g.nominal_whatsapp_opened_at?"#777777":"#198754"};color:white;border-color:${g.nominal_whatsapp_opened_at?"#777777":"#198754"}" data-nominal-action="whatsapp" data-nominal-id="${esc(g.id)}" data-nominal-phone="${esc(g.phone||"")}" data-nominal-primary="${esc(g.primary_name)}">${g.nominal_whatsapp_opened_at?tr(L,"Reenviar no WhatsApp","Resend on WhatsApp"):tr(L,"Enviar no WhatsApp","Send on WhatsApp")}</button><button type="button" class="btn secondary small" data-nominal-action="copy" data-nominal-id="${esc(g.id)}">${tr(L,"Copiar link","Copy link")}</button><button type="button" class="btn secondary small" data-nominal-action="customize" data-nominal-id="${esc(g.id)}">${tr(L,"Personalizar nome","Customize name")}</button></div>`:""}
 <div class="guest-card-footer"><div class="guest-card-contact">${g.phone?`☎ ${esc(g.phone)}`:tr(L,"Sem telefone","No phone")}${g.responded_at?`<span class="response-time"> • ${esc(fmtResponseTime(g.responded_at,L))}</span>`:""}</div>${editable&&!selectionMode?`<div class="guest-card-actions"><button class="btn secondary small" data-edit='${esc(JSON.stringify(g))}'>${tr(L,"Editar","Edit")}</button><button class="btn danger small" data-delete="${g.id}" data-name="${esc(g.group_label||g.primary_name)}">${tr(L,"Excluir","Delete")}</button></div>`:""}</div></article>`}).join("")}</div>`;
}
function bindGuestActions(root,ctx){
 const L=ctx.L||"pt-BR";
 const changed=ctx.onChanged||(()=>ctx.role==="admin"?renderAdminEvent(ctx.eventId,"guests"):clientApp(ctx.token,"guests"));
 root.querySelectorAll("[data-nominal-action]").forEach(b=>b.onclick=async()=>{
   const action=b.dataset.nominalAction,base=ctx.role==="admin"?`/api/admin/events/${ctx.eventId}`:`/api/client/${encodeURIComponent(ctx.token)}`,endpoint=base+"/nominal/guests/"+encodeURIComponent(b.dataset.nominalId);
   const call=(action,extra={})=>api(endpoint,{method:"POST",body:JSON.stringify({action,...extra})});
   const tab=action==="whatsapp"?window.open("about:blank","_blank"):null;
   if(tab)tab.opener=null;
   b.disabled=true;
   try{
     const data=await call("link");
     if(!data.link)throw Error(tr(L,"Endereço do convite não configurado.","Invitation URL not configured."));
     if(action==="copy"){await navigator.clipboard.writeText(data.link);await call("copied");toast(tr(L,"Link copiado!","Link copied!"));}
     if(action==="whatsapp"){
       let phone=String(b.dataset.nominalPhone||"").replace(/\D/g,"");if(phone.length===10||phone.length===11)phone="55"+phone;
       const vars={nome:data.display_name,link:data.link,responsavel:b.dataset.nominalPrimary,evento:ctx.event.title||""};
       let message=String(ctx.nominal.message_template||"Olá, {nome}! 💌\n\nSeu convite especial: {link}").replace(/\{(nome|link|responsavel|evento)\}/g,(_,k)=>vars[k]||"");
       if(!message.includes(data.link))message+="\n\n"+data.link;
       const target="https://wa.me/"+phone+"?text="+encodeURIComponent(message);
       if(tab)tab.location.href=target;else location.href=target;
       await call("whatsapp");
       changed();
     }
     if(action==="customize"){
       const w=modal(tr(L,"Personalizar nome","Customize name"),`<form><div class="field"><label>${tr(L,"Nome exibido no convite","Name displayed on invitation")}</label><input name="display_name" maxlength="150" value="${esc(data.custom_name)}" placeholder="${esc(data.display_name)}"></div><p class="subtle">${tr(L,"Deixe vazio para usar o nome automático.","Leave empty to use the automatic name.")}</p><button class="btn">${tr(L,"Salvar","Save")}</button></form>`);
       w.querySelector("form").onsubmit=async ev=>{ev.preventDefault();try{await call("customize",{display_name:new FormData(ev.currentTarget).get("display_name")});w.closeModal();toast(tr(L,"Nome salvo!","Name saved!"));}catch(err){toast(err.message,true)}};
       const security=document.createElement("details");security.className="nominal-security";security.innerHTML=`<summary>${tr(L,"Segurança do link","Link security")}</summary><p class="subtle">${tr(L,"Substitua o link se ele foi compartilhado indevidamente. O anterior deixará de funcionar.","Replace the link if it was shared improperly. The previous link will stop working.")}</p><button type="button" class="btn danger small">${tr(L,"Gerar novo link","Generate new link")}</button>`;w.querySelector("form").after(security);
       security.querySelector("button").onclick=async ev=>{if(!confirm(tr(L,"Invalidar o link anterior e gerar outro?","Invalidate the previous link and generate another?")))return;const button=ev.currentTarget;button.disabled=true;try{await call("rotate");w.closeModal();toast(tr(L,"Novo link gerado. Envie novamente ao convidado.","New link generated. Send it to the guest again."));changed();}catch(err){toast(err.message,true);button.disabled=false}};

     }
   }catch(err){if(tab)tab.close();toast(err.message,true)}finally{b.disabled=false}
 });
 root.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>guestModal({...ctx,guest:JSON.parse(b.dataset.edit),onSaved:changed}));
 root.querySelectorAll("[data-delete]").forEach(b=>b.onclick=async()=>{if(!confirm(tr(L,`Excluir ${b.dataset.name}?`,`Delete ${b.dataset.name}?`)))return;const base=ctx.role==="admin"?`/api/admin/events/${ctx.eventId}`:`/api/client/${encodeURIComponent(ctx.token)}`;try{await api(`${base}/guests/${b.dataset.delete}`,{method:"DELETE",body:"{}"});toast(tr(L,"Convidado excluído.","Guest deleted."));changed()}catch(e){toast(e.message,true)}});
 root.querySelectorAll("[data-select-guest]").forEach(input=>input.onchange=()=>{input.checked?ctx.selectedIds.add(input.dataset.selectGuest):ctx.selectedIds.delete(input.dataset.selectGuest);input.closest(".guest-card")?.classList.toggle("selected",input.checked);ctx.onSelectionChange?.()})
}
function guestModal({event,role,eventId,token,guest=null,onSaved}){
 const creationRequestId=guest?null:newCreationRequestId();
 const L=role==="client"?eventLang(event):"pt-BR",isList=event.rsvp_mode==="list",isFlexible=isList&&event.list_behavior==="flexible";
 const hasSavedAdultLimit=guest?.max_adults_allowed!==null&&guest?.max_adults_allowed!==undefined&&String(guest.max_adults_allowed)!=="";
 const hasSavedChildLimit=guest?.max_children_allowed!==null&&guest?.max_children_allowed!==undefined&&String(guest.max_children_allowed)!=="";
 const simpleNew=!guest&&isList;
 const initialLimitMode=(simpleNew&&isFlexible)||hasSavedAdultLimit||hasSavedChildLimit?"composition":"total";
 const membersTitle=isFlexible?tr(L,"Quem já está incluído neste convite?","Who is already included in this invitation?"):isList?tr(L,"Quem está incluído neste convite?","Who is included in this invitation?"):tr(L,"Pessoas deste cadastro","People in this record");
 const membersHelp=isFlexible?tr(L,"Cadastre todas as pessoas que você já souber. O convidado poderá adicionar outras respeitando o limite definido abaixo. Uma pessoa por campo.","Add everyone you already know. The guest can add others while respecting the limit below. One person per field."):isList?tr(L,"Cadastre todas as pessoas desta família. Uma pessoa por campo.","Add every person in this family. One person per field."):tr(L,"Cadastre cada pessoa individualmente. Uma pessoa por campo.","Add each person individually. One person per field.");
 const subtitle=isFlexible?tr(L,"Na lista flexível, você pode limitar só o total ou separar quantas vagas são de adulto e de criança.","On a flexible list, you can limit only the total or set separate adult and child capacities."):isList?tr(L,"Esses nomes poderão ser encontrados na busca do convite.","These names will be searchable on the invitation."):tr(L,"Cadastre cada pessoa individualmente.","Add each person individually.");
 const flexibleLimitFields=isFlexible?`<div class="form-section"><h3>${tr(L,"Limite desta família","Family limit")}</h3><div class="field"><label>${tr(L,"Como deseja limitar?","How should this RSVP be limited?")}</label><select name="limit_mode" id="familyLimitMode"><option value="total" ${initialLimitMode==="total"?"selected":""}>${tr(L,"Somente total de pessoas","Total people only")}</option><option value="composition" ${initialLimitMode==="composition"?"selected":""}>${tr(L,"Separar adultos e crianças","Separate adults and children")}</option></select></div><div id="totalLimitFields"><div class="field"><label>${tr(L,"Máximo de pessoas no total","Maximum people in total")}</label><input name="max_people_allowed" id="familyLimit" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" spellcheck="false" placeholder="${event.max_people_per_rsvp?tr(L,`Padrão: ${event.max_people_per_rsvp}`,`Default: ${event.max_people_per_rsvp}`):tr(L,"Sem limite","No limit")}" value="${esc(initialLimitMode==="total"?(guest?.max_people_allowed??""):"")}"><small class="field-help">${tr(L,"Qualquer combinação de adultos e crianças. Inclui quem já está cadastrado.","Any combination of adults and children. Includes people already registered.")}</small></div></div><div id="compositionLimitFields"><div class="row"><div class="field"><label>${tr(L,"Máximo de adultos","Maximum adults")}</label><input name="max_adults_allowed" id="familyAdultLimit" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" spellcheck="false" value="${esc(hasSavedAdultLimit?guest.max_adults_allowed:"")}" placeholder="1"></div><div class="field"><label>${tr(L,"Máximo de crianças","Maximum children")}</label><input name="max_children_allowed" id="familyChildLimit" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" spellcheck="false" value="${esc(hasSavedChildLimit?guest.max_children_allowed:"")}" placeholder="1"></div></div><div class="notice" style="margin:0"><strong>${tr(L,"Exemplo: 1 adulto + 1 criança","Example: 1 adult + 1 child")}</strong><span>${tr(L,"Uma vaga de criança não vira vaga de adulto, e vice-versa.","A child spot cannot be used by an adult, and vice versa.")}</span></div></div><div id="familyLimitStatus" class="subtle" style="margin-top:10px"></div></div>`:!isList?`<div class="field"><label>${tr(L,"Limite desta família","Family limit")}</label><input name="max_people_allowed" id="familyLimit" type="number" min="1" max="100" placeholder="${event.max_people_per_rsvp?tr(L,`Padrão: ${event.max_people_per_rsvp}`,`Default: ${event.max_people_per_rsvp}`):tr(L,"Sem limite","No limit")}" value="${esc(guest?.max_people_allowed??"")}"><small class="field-help">${tr(L,"Deixe vazio para usar o limite padrão do evento.","Leave blank to use the event default limit.")}</small></div>`:"";
 const w=modal(guest?tr(L,"Editar confirmação","Edit RSVP"):tr(L,"Cadastrar convidado/família","Add guest/family"),`<form id="gf"><div class="field"><label>${tr(L,"Nome da família / grupo","Family / group name")}</label><input name="group_label" placeholder="${tr(L,"Ex.: Família Brito","e.g. Brito Family")}" value="${esc(guest?.group_label||"")}"></div><div class="field"><label>${tr(L,"Contato principal","Primary contact")}</label><input name="primary_name" id="primary" required value="${esc(guest?.primary_name||"")}"></div><div class="field"><label>${tr(L,"Telefone","Phone")}</label><input name="phone" value="${esc(guest?.phone||"")}"></div>${flexibleLimitFields}<div class="form-section"><h3>${membersTitle}</h3><p class="subtle" style="margin-bottom:12px">${membersHelp}</p><div id="members"></div><div class="actions"><button type="button" class="btn secondary small" id="aa">＋ ${tr(L,"Adicionar um adulto","Add an adult")}</button><button type="button" class="btn secondary small" id="ac">＋ ${tr(L,"Adicionar uma criança","Add a child")}</button></div></div><details><summary>${tr(L,"Informações opcionais","Optional information")}</summary><div style="margin-top:10px"><div class="field"><label>${tr(L,"Restrição alimentar","Dietary restrictions")}</label><input name="dietary" value="${esc(guest?.dietary||"")}"></div><div class="field"><label>${tr(L,"Observações","Notes")}</label><textarea name="notes">${esc(guest?.notes||"")}</textarea></div></div></details><button class="btn block large" style="margin-top:16px">${guest?tr(L,"Salvar alterações","Save changes"):tr(L,"Cadastrar família","Add family")}</button></form>`,subtitle,true);
 if(guest?.members?.length){
  const history=document.createElement("details");history.className="guest-history-details";
  history.innerHTML=`<summary>${tr(L,"Histórico de presença","Attendance history")}</summary><div class="field"><label>${tr(L,"Pessoa","Guest")}</label><select>${guest.members.map(m=>`<option value="${esc(m.id)}">${esc(m.name)}</option>`).join("")}</select></div><div data-history-results></div>`;
  w.querySelector("#gf").insertBefore(history,w.querySelector("#gf").lastElementChild);
  const select=history.querySelector("select"),result=history.querySelector("[data-history-results]");
  const base=role==="admin"?`/api/admin/events/${encodeURIComponent(eventId)}`:`/api/client/${encodeURIComponent(token)}`;
  let version=0;
  const fetchHistory=async()=>{const seq=++version;result.textContent=tr(L,"Carregando…","Loading…");try{const d=await api(base+"/planning/history?member="+encodeURIComponent(select.value));if(seq!==version)return;result.innerHTML=`<p class="subtle">${tr(L,"Registros desde a ativação do recurso.","Records since activation.")}</p>`+(d.history||[]).map(h=>`<p class="history-entry"><strong>${esc(h.previous_status?attendanceLabel(h.previous_status,L)+" → ":"")}${esc(attendanceLabel(h.new_status,L))}</strong><small>${esc(new Date(h.changed_at).toLocaleString(L))}</small></p>`).join("")+(!(d.history||[]).length?`<p class="subtle">${tr(L,"Nenhuma alteração registrada.","No changes recorded.")}</p>`:"");}catch(err){if(seq===version)result.textContent=err.message;}};
  history.addEventListener("toggle",()=>{if(history.open)fetchHistory();});select.onchange=fetchHistory;
 }
 const form=w.querySelector("#gf"),root=w.querySelector("#members"),primary=w.querySelector("#primary"),limitMode=w.querySelector("#familyLimitMode"),limitInput=w.querySelector("#familyLimit"),adultLimitInput=w.querySelector("#familyAdultLimit"),childLimitInput=w.querySelector("#familyChildLimit"),totalLimitFields=w.querySelector("#totalLimitFields"),compositionLimitFields=w.querySelector("#compositionLimitFields"),limitStatus=w.querySelector("#familyLimitStatus"),addAdult=w.querySelector("#aa"),addChild=w.querySelector("#ac");let touched=false,autoContactInput=null;
 const mode=()=>isFlexible?(limitMode?.value||"total"):"total";
 const totalLimit=()=>effectiveFamilyLimit(limitInput?.value,event.max_people_per_rsvp);
 const adultLimit=()=>mode()==="composition"?parseFamilyLimit(adultLimitInput?.value,{minimum:0}):null;
 const childLimit=()=>mode()==="composition"?parseFamilyLimit(childLimitInput?.value,{minimum:0}):null;
 const countType=type=>[...root.querySelectorAll(".mname")].filter(i=>i.dataset.type===type&&i.value.trim()).length;
 const rowCountType=type=>[...root.querySelectorAll(".mname")].filter(i=>i.dataset.type===type).length;
 const updateLimitStatus=()=>{
  if(isFlexible){
   const composition=mode()==="composition";
   if(totalLimitFields)totalLimitFields.style.display=composition?"none":"";
   if(compositionLimitFields)compositionLimitFields.style.display=composition?"":"none";
   if(composition){
    const a=adultLimit(),c=childLimit(),usedA=rowCountType("adult"),usedC=rowCountType("child");
    if(limitStatus)limitStatus.textContent=Number.isNaN(a)||Number.isNaN(c)?tr(L,"Use números inteiros de 0 a 100.","Use whole numbers from 0 to 100."):a===null||c===null?tr(L,"Informe o máximo de adultos e de crianças.","Enter both the adult and child limits."):tr(L,`${usedA}/${a} adulto(s) • ${usedC}/${c} criança(s) cadastrados.`,`${usedA}/${a} adults • ${usedC}/${c} children registered.`);
    if(addAdult)addAdult.disabled=a!==null&&(Number.isNaN(a)||usedA>=a);
    if(addChild)addChild.disabled=c!==null&&(Number.isNaN(c)||usedC>=c);
   }else{
    const limit=totalLimit(),count=root.children.length;
    if(limitStatus)limitStatus.textContent=Number.isNaN(limit)?tr(L,"Use um número inteiro de 1 a 100.","Use a whole number from 1 to 100."):limit?tr(L,`${count} de ${limit} pessoa(s) cadastrada(s).`,`${count} of ${limit} people registered.`):tr(L,`${count} pessoa(s) cadastrada(s) • sem limite.`,`${count} people registered • no limit.`);
    const full=Number.isNaN(limit)||!!limit&&count>=limit;if(addAdult)addAdult.disabled=full;if(addChild)addChild.disabled=full;
   }
  }
 };
 const canAddType=type=>{
  if(!isFlexible)return true;
  if(mode()==="composition"){
   const lim=type==="child"?childLimit():adultLimit();
   if(lim===null)return true;
   return rowCountType(type)<lim;
  }
  const lim=totalLimit();
  return !lim||root.children.length<lim;
 };
 const add=(type,m={})=>{
  if(!m.id&&!canAddType(type)){const label=type==="child"?tr(L,"crianças","children"):tr(L,"adultos","adults");return toast(tr(L,`O limite de ${label} desta família já foi atingido.`,`This family's ${label} limit has already been reached.`),true)}
  const row=document.createElement("div");row.className="members-editor";row.innerHTML=`<input type="hidden" class="mid" value="${esc(m.id||"")}"><div class="row"><div class="field"><label>${type==="child"?`🧒 ${tr(L,"Criança","Child")}`:`👤 ${tr(L,"Adulto","Adult")}`}</label><input class="mname" data-type="${type}" value="${esc(m.name||"")}" placeholder="${type==="child"?tr(L,"Nome completo da criança","Child's full name"):tr(L,"Nome completo do adulto","Adult's full name")}"></div><div class="field"><label>${tr(L,"Situação","Status")}</label><select class="mstatus"><option value="pending" ${!m.attendance_status||m.attendance_status==="pending"?"selected":""}>${tr(L,"Aguardando","Pending")}</option><option value="yes" ${m.attendance_status==="yes"?"selected":""}>${tr(L,"Vai","Attending")}</option><option value="no" ${m.attendance_status==="no"?"selected":""}>${tr(L,"Não vai","Not attending")}</option></select></div></div><button type="button" class="btn danger small rm">${tr(L,"Remover","Remove")}</button>`;if(type==="child"&&event.extra_fields?.child_age){row.querySelector(".mname").closest(".field").insertAdjacentHTML("beforeend",`<label>${tr(L,"Idade da criança (anos completos)","Child age (completed years)")}</label><input class="mchildage" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" value="${esc(m.child_age??"")}" placeholder="0–17">`)};row.querySelector(".mname").oninput=()=>{if(root.firstElementChild===row)touched=true;if(autoContactInput===row.querySelector(".mname"))autoContactInput=null;updateLimitStatus()};row.querySelector(".rm").onclick=()=>{row.remove();updateLimitStatus()};root.append(row);updateLimitStatus()
 };
 if(simpleNew){
   const group=form.querySelector('[name="group_label"]').closest(".field");
   form.querySelector("details").append(group);
   primary.closest(".field").querySelector("label").textContent=tr(L,"Nome do responsável","Primary guest name");
   primary.placeholder="Fernando Oliveira";
   const phone=form.querySelector('[name="phone"]');phone.type="tel";phone.closest(".field").querySelector("label").textContent=tr(L,"WhatsApp (opcional)","WhatsApp (optional)");
   const section=root.closest(".form-section");
   section.querySelector("h3").textContent=tr(L,"Quem mais está convidado?","Who else is invited?");
   section.querySelector("p").textContent=tr(L,"Se o convite for individual, não precisa adicionar ninguém.","For an individual invitation, no additional guests are needed.");
   form.lastElementChild.textContent=tr(L,"Salvar convidado","Save guest");
   if(isFlexible){
     limitMode.value="composition";limitMode.closest(".field").hidden=true;
     adultLimitInput.value="1";childLimitInput.value="0";
     section.hidden=true;
     adultLimitInput.closest(".field").querySelector("label").textContent=tr(L,"Adultos (incluindo o responsável)","Adults (including primary guest)");
     childLimitInput.closest(".field").querySelector("label").textContent=tr(L,"Crianças","Children");
   }
 }
 (guest?.members||[]).forEach(m=>add(m.person_type,m));if(!guest?.members?.length){add("adult");if(simpleNew){root.firstElementChild.hidden=true;autoContactInput=root.firstElementChild.querySelector(".mname");}}
 const memberKey=name=>String(name||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim();
 const syncPrimaryContact=()=>{
  // Existing records may intentionally have a different contact person: never rewrite them.
  if(guest)return true;
  if(!isList){const first=root.firstElementChild?.querySelector(".mname");if(first&&(!touched||!first.value.trim()))first.value=primary.value;return true;}
  const key=memberKey(primary.value),all=[...root.querySelectorAll(".mname")];
  if(!key)return true;
  const differentMatch=all.find(i=>i!==autoContactInput&&memberKey(i.value)===key);
  if(differentMatch){
   if(autoContactInput?.isConnected){
    autoContactInput.closest(".members-editor")?.remove();
    autoContactInput=null;
    updateLimitStatus();
   }
   return true;
  }
  if(autoContactInput?.isConnected&&autoContactInput.dataset.type==="adult"){
   autoContactInput.value=primary.value;
   updateLimitStatus();
   return true;
  }
  const first=all[0];
  if(first?.dataset.type==="adult"&&!touched){
   first.value=primary.value;
   autoContactInput=first;
   updateLimitStatus();
   return true;
  }
  if(!canAddType("adult"))return false;
  add("adult",{name:primary.value});
  autoContactInput=root.lastElementChild?.querySelector(".mname")||null;
  return !!autoContactInput;
 };
 primary.oninput=syncPrimaryContact;
 primary.onchange=syncPrimaryContact;
 addAdult.onclick=()=>add("adult");addChild.onclick=()=>add("child");
 if(limitMode)limitMode.onchange=updateLimitStatus;if(limitInput)limitInput.oninput=updateLimitStatus;if(adultLimitInput)adultLimitInput.oninput=updateLimitStatus;if(childLimitInput)childLimitInput.oninput=updateLimitStatus;updateLimitStatus();
 form.onsubmit=async ev=>{
  ev.preventDefault();
  if(!syncPrimaryContact()){scrollToProblem(primary);return toast(tr(L,"O contato principal também precisa ser incluído como adulto. Revise o limite de adultos ou de pessoas da família.","The primary contact must also be included as an adult. Review the family adult or total limit."),true)}
  const d=new FormData(form),members=[...root.children].map(r=>{const ageField=r.querySelector(".mchildage");return{id:r.querySelector(".mid").value||undefined,name:r.querySelector(".mname").value.trim(),person_type:r.querySelector(".mname").dataset.type,attendance_status:r.querySelector(".mstatus").value,is_preapproved:true,...(ageField?{child_age:ageField.value.trim()}:{})}}).filter(x=>x.name);
   for(const i of root.querySelectorAll(".mchildage")){const value=i.value.trim();if(value!==""&&!Number.isInteger(parseFamilyLimit(value,{minimum:0,maximum:17}))){scrollToProblem(i);return toast(tr(L,"Informe uma idade de 0 a 17 anos.","Enter an age from 0 to 17."),true)}}
  const body={group_label:d.get("group_label"),primary_name:d.get("primary_name"),phone:d.get("phone"),dietary:d.get("dietary"),notes:d.get("notes"),members};
  if(!guest)body.creation_request_id=creationRequestId;
  if(isFlexible&&mode()==="composition"){
   const a=adultLimit(),c=childLimit();
   if(!Number.isInteger(a)||!Number.isInteger(c)){scrollToProblem(!Number.isInteger(a)?adultLimitInput:childLimitInput);return toast(tr(L,"Informe limites inteiros de 0 a 100 para adultos e crianças.","Enter whole-number limits from 0 to 100 for adults and children."),true)}
   if((simpleNew&&a<1)||a+c<1){scrollToProblem(adultLimitInput);return toast(tr(L,"A família precisa permitir pelo menos uma pessoa.","The family must allow at least one person."),true)}
   const registeredA=countType("adult"),registeredC=countType("child");
   if(registeredA>a){scrollToProblem(adultLimitInput);return toast(tr(L,"O limite de adultos não pode ser menor que os adultos já cadastrados.","The adult limit cannot be lower than the adults already registered."),true)}
   if(registeredC>c){scrollToProblem(childLimitInput);return toast(tr(L,"O limite de crianças não pode ser menor que as crianças já cadastradas.","The child limit cannot be lower than the children already registered."),true)}
   body.max_adults_allowed=a;body.max_children_allowed=c;body.max_people_allowed=a+c;
  }else{
   const limit=totalLimit();
   if(isFlexible&&Number.isNaN(limit)){scrollToProblem(limitInput);return toast(tr(L,"Informe um limite inteiro de 1 a 100.","Enter a whole-number limit from 1 to 100."),true)}
   if(isFlexible&&limit&&members.length>limit){scrollToProblem(limitInput);return toast(tr(L,`Cadastre no máximo ${limit} pessoa(s) nesta família. O total inclui quem já está na lista.`,`Add at most ${limit} people to this family. The total includes those already on the list.`),true)}
   if(limitInput)body.max_people_allowed=d.get("max_people_allowed");
   if(isFlexible){body.max_adults_allowed=null;body.max_children_allowed=null}
  }
  const base=role==="admin"?`/api/admin/events/${eventId}`:`/api/client/${encodeURIComponent(token)}`;
  const submitButton=ev.submitter||form.querySelector('button[type="submit"],button:not([type])');
  if(submitButton?.disabled)return;
  if(submitButton)submitButton.disabled=true;
  try{
   await api(guest?`${base}/guests/${guest.id}`:`${base}/guests`,{method:guest?"PATCH":"POST",body:JSON.stringify(body)});
   w.closeModal();
   toast(guest?tr(L,"Alterações salvas.","Changes saved."):tr(L,"Convidado cadastrado.","Guest added."));
   onSaved?.();
  }catch(e){
   if(submitButton)submitButton.disabled=false;
   toast(e.message,true);
  }
 };
}
function bulkModal({event,role,eventId,token,onSaved}){
 const L=role==="client"?eventLang(event):"pt-BR";
 let requestSignature="",requestIds=[];
 const w=modal(tr(L,"Adicionar vários convidados","Add multiple guests"),`<form id="bf"><div class="notice"><strong>${tr(L,"Um nome por linha.","One name per line.")}</strong>${tr(L,"Cada nome entra como 1 adulto aguardando confirmação. Depois você pode editar e montar as famílias.","Each name is added as one adult with a pending RSVP. You can edit and group families afterward.")}</div><div class="field" style="margin-top:12px"><label>${tr(L,"Lista","List")}</label><textarea name="names" rows="12" required></textarea></div><button class="btn block large">${tr(L,"Cadastrar lista","Add list")}</button></form>`);
 w.querySelector("#bf").onsubmit=async ev=>{
  ev.preventDefault();
  const form=ev.currentTarget,button=ev.submitter||form.querySelector('button[type="submit"],button:not([type])');
  if(button?.disabled)return;
  const names=String(new FormData(form).get("names")||"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(!names.length)return toast(tr(L,"Informe pelo menos um nome.","Enter at least one name."),true);
  const signature=names.join("\n");
  if(signature!==requestSignature){
   requestSignature=signature;
   requestIds=names.map(()=>newCreationRequestId());
  }
  const rows=names.map((name,index)=>({creation_request_id:requestIds[index],primary_name:name,response_status:"pending",members:[{name,person_type:"adult",attendance_status:"pending",is_preapproved:true}]}));
  const base=role==="admin"?`/api/admin/events/${eventId}`:`/api/client/${encodeURIComponent(token)}`;
  if(button)button.disabled=true;
  try{
   const r=await api(`${base}/guests/bulk`,{method:"POST",body:JSON.stringify({rows})});
   w.closeModal();
   toast(tr(L,`${r.created.length} cadastrado(s)${r.failed.length?`, ${r.failed.length} falharam`:""}.`,`${r.created.length} added${r.failed.length?`, ${r.failed.length} failed`:""}.`),!!r.failed.length);
   onSaved?.();
  }catch(e){
   if(button)button.disabled=false;
   toast(e.message,true);
  }
 };
}

async function exportEventPdf({event,base}){
 const L=eventLang(event),win=window.open("","_blank");
 if(!win){
  toast(tr(L,"O navegador bloqueou a janela do PDF. Libere pop-ups para este site.","Your browser blocked the PDF window. Allow pop-ups for this site."),true);
  return;
 }


 win.document.open();
 win.document.write(`<!doctype html><html lang="${L==="en"?"en":"pt-BR"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${tr(L,"Preparando PDF...","Preparing PDF...")}</title><style>body{font-family:Arial,sans-serif;padding:28px;color:#4f2d2a;background:#fffaf7}p{color:#866e68}</style></head><body><h2>${tr(L,"Preparando o PDF...","Preparing the PDF...")}</h2><p>${tr(L,"Carregando convidados e mensagens.","Loading guests and messages.")}</p></body></html>`);
 win.document.close();


 try{
  const pdfAppearance=safeAppearance(event);
  const guestsData=await api(`${base}/guests?q=&status=`);
  let messages=[];


  try{
   const messagesData=await api(`${base}/messages?q=`);
   messages=messagesData.messages||[];
  }catch{
   messages=[];
  }


  const guests=guestsData.guests||[];
  const members=guests.flatMap(g=>(g.members||[]).map(m=>({...m,group_name:g.group_label||g.primary_name})));
  const peopleConfirmed=members.filter(m=>m.attendance_status==="yes").length;
  const adultsConfirmed=members.filter(m=>m.attendance_status==="yes"&&m.person_type==="adult").length;
  const childrenConfirmed=members.filter(m=>m.attendance_status==="yes"&&m.person_type==="child").length;
  const peoplePending=members.filter(m=>m.attendance_status==="pending").length;
  const peopleNo=members.filter(m=>m.attendance_status==="no").length;
  const statusText=s=>attendanceLabel(s,L);
  const statusSymbol=s=>s==="yes"?"✓":s==="no"?"×":"•";
  const statusClass=s=>s==="yes"?"yes":s==="no"?"no":"pending";


  const guestSections=guests.length
   ? guests.map(g=>`
      <section class="family">
       <div class="family-head">
        <div>
         <h3>${esc(g.group_label||g.primary_name)}</h3>
         ${g.group_label?`<div class="contact">${tr(L,"Responsável","Primary contact")}: ${esc(g.primary_name)}</div>`:""}
        </div>
        <span class="group-status ${statusClass(g.response_status)}">${esc(statusLabel(g.response_status,L))}</span>
       </div>
       <div class="people">
        ${(g.members||[]).length
         ? g.members.map(m=>`
           <div class="person">
            <div>
             <span class="symbol ${statusClass(m.attendance_status)}">${statusSymbol(m.attendance_status)}</span>
             <strong>${esc(m.name)}</strong>
             <small>${m.person_type==="child"?tr(L,"Criança","Child"):tr(L,"Adulto","Adult")}${m.person_type==="child"&&m.child_age!=null?` • ${m.child_age} ${tr(L,"anos","years")}`:""}</small>
            </div>
            <span class="person-status ${statusClass(m.attendance_status)}">${statusText(m.attendance_status)}</span>
           </div>`).join("")
         : `<div class="muted">${tr(L,"Nenhuma pessoa cadastrada.","No people registered.")}</div>`}
       </div>
       ${g.phone?`<div class="meta-line"><strong>${tr(L,"Telefone","Phone")}:</strong> ${esc(g.phone)}</div>`:""}
       ${g.dietary?`<div class="meta-line"><strong>${tr(L,"Restrição alimentar","Dietary restrictions")}:</strong> ${esc(g.dietary)}</div>`:""}
       ${g.notes?`<div class="meta-line"><strong>${tr(L,"Observações","Notes")}:</strong> ${esc(g.notes)}</div>`:""}
      </section>`).join("")
   : `<div class="empty">${tr(L,"Nenhum convidado cadastrado.","No guests registered.")}</div>`;


  const messageSections=messages.length
   ? messages.map(m=>`
      <article class="message">
       <div class="quote">“${esc(m.message)}”</div>
       <div class="message-author"><strong>${esc(m.name)}</strong>${m.responded_at?`<span> • ${esc(fmtDTLang(m.responded_at,L))}</span>`:""}</div>
      </article>`).join("")
   : `<div class="empty">${tr(L,"Nenhuma mensagem carinhosa registrada.","No messages have been submitted.")}</div>`;


  const html=`<!doctype html>
<html lang="${L==="en"?"en":"pt-BR"}">
<head>
 <meta charset="utf-8">
 <meta name="viewport" content="width=device-width,initial-scale=1">
 <title>${esc(event.title)} • ${tr(L,"Lista de presença","Guest list")}</title>
 <style>
  @page{size:A4;margin:14mm}
  *{box-sizing:border-box}
  body{margin:0;color:#4b302c;background:#fff;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.45}
  .page{max-width:900px;margin:0 auto}
  .header{padding:22px 24px;border:1px solid ${pdfAppearance.button_color}33;border-radius:20px;background:linear-gradient(135deg,${pdfAppearance.card_color},#ffffff)}
  .event-logo{display:block;max-width:110px;max-height:80px;object-fit:contain;margin:0 0 12px}
  .brand{font-family:Georgia,serif;font-size:14px;letter-spacing:.12em;text-transform:uppercase;color:${pdfAppearance.button_color}}
  h1{margin:8px 0 4px;font-family:Georgia,serif;font-size:30px;font-weight:500;color:${pdfAppearance.text_color}}
  .event-date{color:#806a64;font-size:12px}
  .stats{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:14px 0 22px}
  .stat{padding:12px 10px;border:1px solid #eadbd5;border-radius:13px;background:#fffaf7;text-align:center}
  .stat b{display:block;font-size:20px;color:${pdfAppearance.button_color}}
  .stat span{display:block;margin-top:3px;color:#8b746e;font-size:9px}
  h2{margin:26px 0 12px;padding-bottom:7px;border-bottom:1px solid ${pdfAppearance.button_color}44;font-family:Georgia,serif;font-size:20px;font-weight:500;color:${pdfAppearance.text_color}}
  .family{break-inside:avoid;margin:0 0 10px;padding:13px 14px;border:1px solid #eadbd5;border-radius:14px}
  .family-head{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;margin-bottom:8px}
  .family h3{margin:0;font-size:14px;color:#533530}
  .contact,.muted{color:#8b746e;font-size:9px}
  .group-status,.person-status{padding:4px 7px;border-radius:999px;font-size:8px;font-weight:700}
  .yes{color:#47705a}.no{color:#9d4e4e}.pending{color:#9a6c2d}
  .group-status.yes,.person-status.yes{background:#edf5ef}
  .group-status.no,.person-status.no{background:#f9eeee}
  .group-status.pending,.person-status.pending{background:#fbf3e5}
  .people{border-top:1px solid #f0e4df}
  .person{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid #f4ebe7}
  .person:last-child{border-bottom:0}
  .person strong{font-size:10px}
  .person small{margin-left:5px;color:#9a8580;font-size:8px}
  .symbol{display:inline-block;width:17px;font-weight:800}
  .meta-line{margin-top:5px;color:#715a54;font-size:9px}
  .message{break-inside:avoid;margin:0 0 10px;padding:15px 16px;border:1px solid #eadbd5;border-radius:14px;background:#fffaf7}
  .quote{font-family:Georgia,serif;font-size:13px;line-height:1.55;color:#604039}
  .message-author{margin-top:8px;color:#8b746e;font-size:9px}
  .footer{margin-top:26px;padding-top:10px;border-top:1px solid #eadbd5;color:#9a8580;font-size:8px;text-align:center}
  .empty{padding:16px;border:1px dashed #dcc7c0;border-radius:12px;color:#8b746e;text-align:center}
  .print-btn{position:fixed;right:18px;bottom:18px;padding:11px 16px;border:0;border-radius:12px;background:${pdfAppearance.button_color};color:${pdfAppearance.button_text_color};font-weight:700;box-shadow:0 8px 24px rgba(60,30,35,.2);cursor:pointer}
  @media print{.print-btn{display:none}.page{max-width:none}.family,.message{box-shadow:none}}
  @media(max-width:650px){.stats{grid-template-columns:repeat(2,1fr)}.stats .stat:first-child{grid-column:1/-1}}
 </style>
</head>
<body>
 <div class="page">
  <header class="header">
   ${pdfAppearance.logo_url?`<img class="event-logo" src="${esc(pdfAppearance.logo_url)}" alt="">`:""}
   <div class="brand">Libri RSVP</div>
   <h1>${esc(event.title)}</h1>
   <div class="event-date">${esc(fmtDateLang(event.event_date,L))}${event.event_time?` • ${esc(event.event_time)}`:""}</div>
  </header>
  <div class="stats">
   <div class="stat"><b>${peopleConfirmed}</b><span>${tr(L,"pessoas confirmadas","confirmed people")}</span></div>
   <div class="stat"><b>${adultsConfirmed}</b><span>${tr(L,"adultos","adults")}</span></div>
   <div class="stat"><b>${childrenConfirmed}</b><span>${tr(L,"crianças","children")}</span></div>
   <div class="stat"><b>${peoplePending}</b><span>${tr(L,"aguardando","pending")}</span></div>
   <div class="stat"><b>${peopleNo}</b><span>${tr(L,"não irão","not attending")}</span></div>
  </div>
  <h2>${tr(L,"Lista de presença","Guest list")}</h2>
  ${guestSections}
  <h2>${tr(L,"Mensagens dos convidados 💌","Guest messages 💌")}</h2>
  ${messageSections}
  <div class="footer">${tr(L,"Relatório gerado pelo Libri RSVP","Report generated by Libri RSVP")} • ${esc(fmtDTLang(new Date().toISOString(),L))}</div>
 </div>
 <button class="print-btn" onclick="window.print()">${tr(L,"Salvar / imprimir PDF","Save / print PDF")}</button>
</body>
</html>`;


  win.document.open();
  win.document.write(html);
  win.document.close();
  setTimeout(()=>{try{win.focus();win.print()}catch{}},500);
 }catch(e){
  win.document.open();
  win.document.write(`<p style="font-family:Arial;padding:24px">${tr(L,"Não foi possível preparar o PDF","Unable to prepare the PDF")}: ${esc(e.message)}</p>`);
  win.document.close();
  toast(e.message,true);
 }
}
async function messagesTab({root,event,role,eventId,token}){
 const L=role==="client"?eventLang(event):"pt-BR";
 if(role==="client"&&!safePerms(event).view_messages){root.innerHTML=`<div class="empty">${tr(L,"Mensagens não liberadas para este evento.","Messages are not available for this event.")}</div>`;return}
 const base=role==="admin"?`/api/admin/events/${eventId}`:`/api/client/${encodeURIComponent(token)}`;
 root.innerHTML=`<div class="section-title"><div><h2>${tr(L,"Mensagens 💌","Messages 💌")}</h2><span class="meta">${tr(L,"Recadinhos dos convidados em um lugar só.","Guest messages, all in one place.")}</span></div>${role==="admin"||safePerms(event).export_guests?`<button class="btn secondary small" id="exportMessages">${tr(L,"Exportar mensagens","Export messages")}</button>`:""}</div><div class="toolbar"><div class="search-shell"><input id="ms" placeholder="${tr(L,"Buscar...","Search...")}"></div></div><div id="ml">${loading(L)}</div>`;let timer;
 const refresh=async(q="")=>{const d=await api(`${base}/messages?q=${encodeURIComponent(q)}`);root.querySelector("#ml").innerHTML=d.messages.length?`<div class="message-grid">${d.messages.map(m=>`<article class="message-card"><blockquote>“${esc(m.message)}”</blockquote><footer><strong>${esc(m.name)}</strong> • ${esc(fmtDTLang(m.responded_at,L))}</footer></article>`).join("")}</div>`:`<div class="empty">${tr(L,"Ainda não há mensagens carinhosas.","There are no guest messages yet.")}</div>`};
 const exportButton=root.querySelector("#exportMessages");
 if(exportButton)exportButton.onclick=async()=>{
   exportButton.disabled=true;
   try{
     const d=await api(`${base}/messages?q=`);
     const cell=v=>{let x=String(v??"");if(/^[\s]*[=+@-]|^[\t\r\n]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"'};
     const rows=[[tr(L,"Nome","Name"),tr(L,"Mensagem","Message"),tr(L,"Data","Date")],...d.messages.filter(m=>String(m.message||"").trim()).map(m=>[m.name,m.message,m.responded_at?fmtDTLang(m.responded_at,L):""])];
     const blob=new Blob(["\uFEFF"+rows.map(row=>row.map(cell).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"});
     const href=URL.createObjectURL(blob),link=document.createElement("a");link.href=href;link.download="mensagens-"+String(event.slug||eventId).replace(/[^a-z0-9_-]/gi,"-")+".csv";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);
   }catch(e){toast(e.message,true)}finally{exportButton.disabled=false}
 };
 root.querySelector("#ms").oninput=e=>{clearTimeout(timer);timer=setTimeout(()=>refresh(e.target.value),220)};await refresh();
}
async function appearanceTab({root,event,role,eventId,token,allowAppearance,allowTexts}){
 const L=role==="client"?eventLang(event):"pt-BR";
 if(!allowAppearance&&!allowTexts){root.innerHTML=`<div class="empty">${tr(L,"Personalização bloqueada para este evento.","Customization is disabled for this event.")}</div>`;return}
 const a=safeAppearance(event),t=safeTexts(event),base=role==="admin"?`/api/admin/events/${eventId}`:`/api/client/${encodeURIComponent(token)}`;let media=[];
 if(allowAppearance){try{media=(await api(`${base}/media`)).media||[]}catch{}}
 root.innerHTML=`<div class="appearance-layout"><div class="appearance-controls">${allowAppearance?appearanceControls(event,a,media,L):""}${allowTexts?textControls(t,L):""}<div class="appearance-save-row"><span id="appearanceUnsaved" class="unsaved-indicator saved">${tr(L,"✓ Tudo salvo","✓ All changes saved")}</span><button class="btn large" id="saveAppearance">${tr(L,"Salvar personalização","Save customization")}</button></div></div><aside class="appearance-preview" id="appearancePreview"><div class="preview-floating-head"><div><h3>${tr(L,"Como o convidado verá","Guest preview")}</h3><span class="subtle">${tr(L,"Acompanha você durante a edição.","Stays visible while you edit.")}</span></div><div class="preview-actions"><a class="preview-real-link" href="/e/${encodeURIComponent(event.slug)}" target="_blank" rel="noopener" title="${tr(L,"Abrir confirmação real","Open live RSVP")}">↗ <span>${tr(L,"Abrir confirmação real","Open live RSVP")}</span></a>${event.rsvp_mode==="free"?`<button class="btn small secondary" type="button" id="previewInteractive">${tr(L,"Testar RSVP","Test RSVP")}</button>`:""}<button class="icon-btn" type="button" id="previewToggle" title="${tr(L,"Recolher prévia","Collapse preview")}">−</button><button class="icon-btn" type="button" id="previewExpand" title="${tr(L,"Ampliar prévia","Expand preview")}">⛶</button></div></div><div class="preview-wrap"><div id="preview"></div></div></aside></div>`;
 const state={event:clone(event),appearance:{...a},texts:{...t}},refresh=()=>root.querySelector("#preview").innerHTML=previewHtml(state);refresh();
 if(allowAppearance){
  root.querySelectorAll('input[type="color"],input[type="range"],select[name="background_type"],select[name="background_position"],select[name="background_x"],select[name="card_width"],select[name="card_style"]').forEach(i=>i.oninput=()=>{
   if(i.name==="background_type")state.event.background_type=i.value;else state.appearance[i.name]=i.type==="range"?Number(i.value):i.value;
   if(i.type==="color"){const hexField=root.querySelector(`[data-color-text="${i.name}"]`),hexLabel=root.querySelector(`[data-color-label="${i.name}"]`);if(hexField)hexField.value=i.value.toUpperCase();if(hexLabel)hexLabel.textContent=i.value.toUpperCase()}
   const o=root.querySelector(`[data-output="${i.name}"]`);if(o)o.textContent=["overlay_opacity","card_opacity"].includes(i.name)?`${Math.round(Number(i.value)*100)}%`:`${i.value}px`;refresh();setAppearanceDirty(true);
  });
  root.querySelectorAll("[data-color-text]").forEach(i=>{
   const sync=()=>{const hex=normalizeHex(i.value),colorName=i.dataset.colorText,picker=root.querySelector(`input[type="color"][name="${colorName}"]`),label=root.querySelector(`[data-color-label="${colorName}"]`);if(!hex||!picker)return false;i.value=hex;picker.value=hex;state.appearance[colorName]=hex;if(label)label.textContent=hex;refresh();return true};
   i.oninput=()=>{const hex=normalizeHex(i.value);if(!hex)return;const colorName=i.dataset.colorText,picker=root.querySelector(`input[type="color"][name="${colorName}"]`),label=root.querySelector(`[data-color-label="${colorName}"]`);if(picker)picker.value=hex;state.appearance[colorName]=hex;if(label)label.textContent=hex;refresh();setAppearanceDirty(true)};
   i.onblur=()=>{if(!sync()){const picker=root.querySelector(`input[type="color"][name="${i.dataset.colorText}"]`);if(picker)i.value=picker.value.toUpperCase()}};
  });
  root.querySelectorAll("[data-font]").forEach(b=>b.onclick=()=>{root.querySelectorAll("[data-font]").forEach(x=>x.classList.remove("active"));b.classList.add("active");root.querySelector('[name="font_style"]').value=b.dataset.font;state.appearance.font_style=b.dataset.font;refresh();setAppearanceDirty(true)});
  root.querySelectorAll("[data-upload]").forEach(i=>i.onchange=async()=>{const file=i.files?.[0];if(!file)return;if(appearanceDirty){i.value="";return toast(tr(L,"Salve as alterações atuais antes de enviar uma nova mídia.","Save your current changes before uploading new media."),true)}const fd=new FormData();fd.append("file",file);fd.append("kind",i.dataset.upload);const zone=i.closest(".upload-zone"),progress=zone?.querySelector("[data-upload-progress]"),bar=zone?.querySelector("[data-upload-bar]"),pct=zone?.querySelector("[data-upload-percent]");i.disabled=true;zone?.classList.add("uploading");if(progress)progress.hidden=false;if(pct)pct.textContent="0%";if(bar)bar.style.width="0%";try{const r=await uploadWithProgress(`${base}/media`,fd,n=>{if(bar)bar.style.width=`${n}%`;if(pct)pct.textContent=n>=100?tr(L,"Processando...","Processing..."):`${n}%`});if(bar)bar.style.width="100%";if(pct)pct.textContent=tr(L,"Concluído ✓","Done ✓");toast(tr(L,"Mídia enviada.","Media uploaded."));setAppearanceDirty(false);setTimeout(()=>appearanceTab({root,event:r.event,role,eventId,token,allowAppearance,allowTexts}),250)}catch(e){toast(e.message,true);i.disabled=false;zone?.classList.remove("uploading");if(progress)progress.hidden=true;i.value=""}});
  root.querySelectorAll("[data-delmedia]").forEach(b=>b.onclick=async()=>{if(appearanceDirty)return toast(tr(L,"Salve as alterações atuais antes de remover uma mídia.","Save your current changes before removing media."),true);if(!confirm(tr(L,"Remover esta mídia?","Remove this media?")))return;try{const r=await api(`${base}/media/${b.dataset.delmedia}`,{method:"DELETE",body:"{}"});toast(tr(L,"Mídia removida.","Media removed."));setAppearanceDirty(false);appearanceTab({root,event:r.event,role,eventId,token,allowAppearance,allowTexts})}catch(e){toast(e.message,true)}})
 }
 if(allowTexts)root.querySelectorAll('[name^="text_"]').forEach(i=>i.oninput=()=>{state.texts[i.name.replace("text_","")]=i.value;refresh();setAppearanceDirty(true)});
 if(allowAppearance)root.querySelectorAll('[name="invitation_url"],[name="calendar_location"],[name="calendar_end_time"]').forEach(i=>i.oninput=()=>setAppearanceDirty(true));
 
 root.querySelector("#saveAppearance").onclick=async()=>{const payload={};if(allowAppearance)payload.appearance_settings=collectAppearance(root,a),payload.background_type=root.querySelector('[name="background_type"]').value;if(allowTexts)payload.public_texts=collectTexts(root,t,L);try{await api(role==="admin"?`/api/admin/events/${eventId}`:`/api/client/${encodeURIComponent(token)}/event`,{method:"PATCH",body:JSON.stringify(payload)});toast(tr(L,"Personalização salva. ✨","Customization saved. ✨"));setAppearanceDirty(false);role==="admin"?renderAdminEvent(eventId,"appearance"):clientApp(token,"appearance")}catch(e){toast(e.message,true)}};
 
 const testPreview=root.querySelector("#previewInteractive");if(testPreview)testPreview.onclick=()=>{const draft={...event,background_type:allowAppearance?root.querySelector('[name="background_type"]').value:event.background_type,appearance_settings:allowAppearance?collectAppearance(root,a):a,public_texts:allowTexts?collectTexts(root,t,L):t};openInteractiveRsvpPreview(draft)};
 const previewAside=root.querySelector("#appearancePreview"),togglePreview=root.querySelector("#previewToggle"),expandPreview=root.querySelector("#previewExpand");
 togglePreview.onclick=()=>{previewAside.classList.toggle("preview-collapsed");togglePreview.textContent=previewAside.classList.contains("preview-collapsed")?"+":"−"};
 expandPreview.onclick=()=>{previewAside.classList.remove("preview-collapsed");previewAside.classList.toggle("preview-expanded");expandPreview.textContent=previewAside.classList.contains("preview-expanded")?"↘":"⛶"};
 setAppearanceDirty(false);
}
export function openInteractiveRsvpPreview(e){
 e={...e,accepting_rsvp:true};
 const L=eventLang(e),a=safeAppearance(e),dialog=document.createElement("dialog");dialog.className="rsvp-preview-dialog";
 const bar=document.createElement("div");bar.className="rsvp-preview-bar";
 const caption=document.createElement("strong");caption.textContent=tr(L,"Prévia interativa · nenhum registro real","Interactive preview · no real submission");
 const reset=document.createElement("button");reset.type="button";reset.textContent=tr(L,"Reiniciar","Restart");
 const close=document.createElement("button");close.type="button";close.textContent=tr(L,"Fechar","Close");close.onclick=()=>dialog.close();bar.append(caption,reset,close);
 const host=document.createElement("div");host.className="rsvp-preview-host";
 const render=()=>{host.innerHTML=publicMarkup(e);const page=host.querySelector(".public-page");for(const [k,v] of Object.entries({"--brand":a.button_color,"--brand-strong":a.button_color,"--event-primary":a.button_color,"--event-text":a.text_color,"--event-card":rgb(a.card_color),"--event-card-opacity":a.card_opacity,"--event-overlay":rgba(a.overlay_color,a.overlay_opacity),"--event-blur":a.card_blur+"px","--event-radius":a.card_radius+"px","--event-button-text":a.button_text_color}))page.style.setProperty(k,String(v));const flow=host.querySelector("#publicFlow");freeRsvp(e,{root:flow,preview:true})};
 reset.onclick=render;dialog.append(bar,host);document.body.append(dialog);dialog.addEventListener("close",()=>{dialog.remove()},{once:true});render();dialog.showModal();
}
function appearanceControls(e,a,media,L="pt-BR"){
 const upload=(kind,title,help,accept)=>`<label class="upload-zone"><input type="file" accept="${accept}" data-upload="${kind}"><span><span class="upload-icon">↑</span><strong>${title}</strong><small>${help}</small><span class="upload-progress" data-upload-progress hidden><span class="upload-progress-track"><span class="upload-progress-bar" data-upload-bar></span></span><small data-upload-percent>0%</small></span></span></label>`;
 const color=(n,l,v)=>`<div class="color-field"><input type="color" name="${n}" value="${esc(v)}"><span style="min-width:0;flex:1"><strong style="display:block;font-size:11px">${l}</strong><input type="text" inputmode="text" autocomplete="off" spellcheck="false" data-color-text="${n}" value="${esc(String(v||"").toUpperCase())}" aria-label="${tr(L,"Código HEX de","HEX code for")} ${esc(l)}" style="min-height:30px;margin-top:4px;padding:5px 8px;border-radius:9px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10px;text-transform:uppercase"><small class="subtle" data-color-label="${n}" style="display:none">${esc(String(v||"").toUpperCase())}</small></span></div>`;
 const range=(n,l,min,max,step,v,pct=false)=>`<div class="field" style="margin-top:12px"><label>${l}</label><div class="range-row"><input type="range" name="${n}" min="${min}" max="${max}" step="${step}" value="${v}"><output data-output="${n}">${pct?Math.round(Number(v)*100)+"%":v+"px"}</output></div></div>`;
 const font=(v,l,c)=>`<button type="button" class="font-option${c===v?" active":""}" data-font="${v}"><strong>${l}</strong><span class="sample ${v==="modern"?"font-modern":v==="classic"?"font-classic":v==="playful"?"font-soft":"font-elegant"}">Helena</span></button>`;
 return`<section class="card panel" style="margin-bottom:14px"><h3>${tr(L,"Fundo","Background")}</h3><div class="field"><label>${tr(L,"Tipo","Type")}</label><select name="background_type"><option value="none" ${e.background_type==="none"?"selected":""}>${tr(L,"Sem mídia","No media")}</option><option value="image" ${e.background_type==="image"?"selected":""}>${tr(L,"Imagem","Image")}</option><option value="video" ${e.background_type==="video"?"selected":""}>${tr(L,"Vídeo em loop","Looping video")}</option></select></div><div class="row"><div class="field"><label>${tr(L,"Posição vertical","Vertical position")}</label><select name="background_position"><option value="top" ${a.background_position==="top"?"selected":""}>${tr(L,"Topo","Top")}</option><option value="center" ${a.background_position==="center"?"selected":""}>${tr(L,"Centro","Center")}</option><option value="bottom" ${a.background_position==="bottom"?"selected":""}>${tr(L,"Inferior","Bottom")}</option></select></div><div class="field"><label>${tr(L,"Posição horizontal","Horizontal position")}</label><select name="background_x"><option value="left" ${a.background_x==="left"?"selected":""}>${tr(L,"Esquerda","Left")}</option><option value="center" ${a.background_x==="center"?"selected":""}>${tr(L,"Centro","Center")}</option><option value="right" ${a.background_x==="right"?"selected":""}>${tr(L,"Direita","Right")}</option></select></div></div><div class="grid two">${upload("background_image",tr(L,"Imagem de fundo","Background image"),tr(L,"JPG, PNG, WebP ou AVIF • até 10 MB","JPG, PNG, WebP or AVIF • up to 10 MB"),"image/jpeg,image/png,image/webp,image/avif")}${upload("background_video",tr(L,"Vídeo de fundo","Background video"),tr(L,"MP4 ou WebM • até 20 MB","MP4 or WebM • up to 20 MB"),"video/mp4,video/webm")}</div>${media.length?`<div class="section-title"><h3>${tr(L,"Mídias enviadas","Uploaded media")}</h3></div><div class="grid two">${media.map(m=>mediaHtml(m,L)).join("")}</div>`:""}</section>
 <section class="card panel" style="margin-bottom:14px"><h3>${tr(L,"Identidade do evento","Event identity")}</h3><div class="grid two">${upload("cover",tr(L,"Capa / detalhe superior","Cover / top detail"),tr(L,"Imagem opcional • até 10 MB","Optional image • up to 10 MB"),"image/jpeg,image/png,image/webp,image/avif")}${upload("logo",tr(L,"Monograma / logo","Monogram / logo"),tr(L,"Imagem opcional • até 10 MB","Optional image • up to 10 MB"),"image/jpeg,image/png,image/webp,image/avif")}</div></section>
 
 <section class="card panel" style="margin-bottom:14px"><h3>${tr(L,"Links e agenda","Links & calendar")}</h3><p class="subtle" style="margin-bottom:12px">${tr(L,"A URL do convite alimenta o botão de retorno. O endereço é usado somente no resumo e no evento de calendário.","The invitation URL powers the back button. The venue/address is used only in the confirmation summary and calendar event.")}</p><div class="field"><label>${tr(L,"URL do convite","Invitation URL")}</label><input type="url" name="invitation_url" value="${esc(a.invitation_url||"")}" placeholder="https://libriconvites.com.br/..."><small>${tr(L,"Usado no botão “Voltar ao convite”.","Used by the “Back to invitation” button.")}</small></div><div class="row"><div class="field"><label>${tr(L,"Local / endereço do evento","Event venue / address")}</label><input name="calendar_location" value="${esc(a.calendar_location||"")}" placeholder="${tr(L,"Ex.: Espaço Encanto, Rua...","e.g. Venue name, street...")}"><small>${tr(L,"Entra no Google Agenda, no arquivo .ics e no resumo após a confirmação.","Included in Google Calendar, the .ics file and the confirmation summary.")}</small></div><div class="field"><label>${tr(L,"Horário de término (opcional)","End time (optional)")}</label><input type="time" name="calendar_end_time" value="${esc(a.calendar_end_time||"")}"><small>${tr(L,"Se ficar vazio, a agenda considera 4 horas de evento.","If empty, the calendar uses a 4-hour duration.")}</small></div></div></section>
 <section class="card panel" style="margin-bottom:14px"><h3>${tr(L,"Cores e card","Colors & card")}</h3><div class="field"><label>${tr(L,"Largura do card no convite","RSVP card width")}</label><select name="card_width"><option value="narrow" ${a.card_width==="narrow"?"selected":""}>${tr(L,"Estreito • mostra mais o fundo","Narrow • shows more background")}</option><option value="medium" ${a.card_width==="medium"?"selected":""}>${tr(L,"Médio","Medium")}</option><option value="wide" ${a.card_width==="wide"?"selected":""}>${tr(L,"Largo • mais espaço para texto","Wide • more room for text")}</option></select></div><div class="color-grid">${color("background_color",tr(L,"Fundo","Background"),a.background_color)}${color("card_color","Card",a.card_color)}${color("text_color",tr(L,"Texto","Text"),a.text_color)}${color("muted_color",tr(L,"Texto secundário","Secondary text"),a.muted_color)}${color("button_color",tr(L,"Botão","Button"),a.button_color)}${color("button_text_color",tr(L,"Texto do botão","Button text"),a.button_text_color)}${color("overlay_color","Overlay",a.overlay_color)}</div>${range("overlay_opacity",tr(L,"Transparência do overlay","Overlay opacity"),0,.9,.01,a.overlay_opacity,true)}${range("card_opacity",tr(L,"Transparência do card","Card opacity"),.45,1,.01,a.card_opacity,true)}${range("card_blur",tr(L,"Desfoque do card","Card blur"),0,30,1,a.card_blur)}${range("card_radius",tr(L,"Arredondamento","Corner radius"),8,44,1,a.card_radius)}</section>
 <section class="card panel" style="margin-bottom:14px"><h3>${tr(L,"Tipografia","Typography")}</h3><div class="font-preview">${font("elegant",tr(L,"Elegante","Elegant"),a.font_style)}${font("delicate",tr(L,"Delicada","Delicate"),a.font_style)}${font("classic",tr(L,"Clássica","Classic"),a.font_style)}${font("modern",tr(L,"Moderna","Modern"),a.font_style)}${font("playful",tr(L,"Infantil suave","Soft playful"),a.font_style)}</div><input type="hidden" name="font_style" value="${a.font_style}"><div class="field" style="margin-top:12px"><label>${tr(L,"Estilo do card","Card style")}</label><select name="card_style"><option value="glass" ${a.card_style==="glass"?"selected":""}>${tr(L,"Translúcido","Translucent")}</option><option value="solid" ${a.card_style==="solid"?"selected":""}>${tr(L,"Sólido","Solid")}</option><option value="soft" ${a.card_style==="soft"?"selected":""}>${tr(L,"Suave","Soft")}</option></select></div></section>`;
}
function mediaHtml(m,L="pt-BR"){return`<div class="media-preview">${m.mime_type?.startsWith("video/")?`<video src="${esc(m.public_url)}" autoplay muted loop playsinline></video>`:`<img src="${esc(m.public_url)}" alt="">`}<span class="media-pill">${({background_image:tr(L,"Fundo","Background"),background_video:tr(L,"Vídeo","Video"),cover:tr(L,"Capa","Cover"),logo:"Logo"}[m.media_kind]||tr(L,"Mídia","Media"))}</span><div class="media-preview-actions"><button type="button" class="btn danger small" data-delmedia="${m.id}">${tr(L,"Remover","Remove")}</button></div></div>`}
function textControls(t,L="pt-BR"){
 const input=(k,l)=>`<div class="field"><label>${l}</label><input name="text_${k}" value="${esc(t[k])}"></div>`;
 const nameField=`<div class="field"><label>${tr(L,"Pergunta do nome (individual)","Name question (individual)")}</label><input name="text_name_label" value="${esc(t.name_label)}"><small>${tr(L,"Este campo identifica uma pessoa. Evite frases como “Quem vai?” ou outras que possam receber vários nomes.","This field identifies one person. Avoid questions such as “Who is coming?” that may invite multiple names.")}</small></div>`;
 return`<section class="card panel" style="margin-bottom:14px"><h3>${tr(L,"Textos do RSVP","RSVP text")}</h3>${input("eyebrow",tr(L,"Título pequeno","Eyebrow"))}<div class="field"><label>${tr(L,"Introdução","Introduction")}</label><textarea name="text_intro">${esc(t.intro)}</textarea></div>${nameField}<div class="row">${input("yes_button",tr(L,"Botão positivo","Yes button"))}${input("no_button",tr(L,"Botão negativo","No button"))}</div><div class="row">${input("lookup_label",tr(L,"Rótulo da busca","Search label"))}${input("lookup_placeholder",tr(L,"Texto dentro da busca","Search placeholder"))}</div>${input("message_label",tr(L,"Rótulo da mensagem","Message label"))}${input("message_placeholder",tr(L,"Placeholder da mensagem","Message placeholder"))}${input("decline_hint",tr(L,"Recado mostrado após clicar em “Não”","Message shown after selecting “No”"))}<div class="row">${input("success_title",tr(L,"Título após confirmar","Confirmation title"))}${input("success_message",tr(L,"Mensagem após confirmar","Confirmation message"))}</div><div class="row">${input("decline_title",tr(L,"Título após recusar","Decline title"))}${input("decline_message",tr(L,"Mensagem após recusar","Decline message"))}</div>${input("calendar_button",tr(L,"Botão de agenda","Calendar button"))}${input("back_button",tr(L,"Botão para voltar ao convite","Back-to-invitation button"))}${input("closed_title",tr(L,"Título quando encerrar","Closed RSVP title"))}</section>`;
}
function v2MediaSelect(name,current,media,L){const items=media.filter(m=>m.media_kind==="other"&&["image/png","image/webp"].includes(m.mime_type));const values=items.map(m=>({url:m.public_url,label:m.original_name||"Mídia"}));if(current&&!values.some(m=>m.url===current))values.unshift({url:current,label:tr(L,"Mídia atual","Current media")});return `<select name="${name}"><option value="">${tr(L,"Nenhum","None")}</option>${values.map(m=>`<option value="${esc(m.url)}" ${m.url===current?"selected":""}>${esc(m.label)}</option>`).join("")}</select>`}
function collectAppearance(root,f){const g=n=>root.querySelector(`[name="${n}"]`)?.value;return{...f,background_color:g("background_color"),card_color:g("card_color"),text_color:g("text_color"),muted_color:g("muted_color"),button_color:g("button_color"),button_text_color:g("button_text_color"),overlay_color:g("overlay_color"),overlay_opacity:Number(g("overlay_opacity")),card_opacity:Number(g("card_opacity")),card_blur:Number(g("card_blur")),card_radius:Number(g("card_radius")),font_style:g("font_style"),card_style:g("card_style"),background_position:g("background_position"),background_x:g("background_x"),card_width:g("card_width"),invitation_url:g("invitation_url")||"",calendar_location:g("calendar_location")||"",calendar_end_time:g("calendar_end_time")||""}}
function collectTexts(root,f,L=activeInterfaceLanguage){const r={...f},defaults=defaultTextsFor(L);Object.keys(defaults).forEach(k=>{const i=root.querySelector(`[name="text_${k}"]`);if(i)r[k]=i.value.trim()||defaults[k]});return r}
function previewHtml(s){
 const e=s.event,a=s.appearance,t=s.texts,op=a.card_style==="solid"?1:a.card_style==="soft"?Math.max(Number(a.card_opacity),.96):Number(a.card_opacity),pos=bgPositionCss(a.background_position,a.background_x),inset=previewInset(a.card_width),media=e.background_type==="video"&&e.background_video_url?`<video src="${esc(e.background_video_url)}" autoplay muted loop playsinline style="width:100%;height:100%;object-fit:cover;object-position:${pos}"></video>`:e.background_type==="image"&&e.background_image_url?`<img src="${esc(e.background_image_url)}" style="width:100%;height:100%;object-fit:cover;object-position:${pos}">`:"";
 return`<div class="preview-phone"><div class="preview-screen" style="background:${a.background_color}">${media}<div class="preview-overlay" style="background:${rgba(a.overlay_color,a.overlay_opacity)}"></div><div class="preview-card" style="left:${inset}px;right:${inset}px;background:rgba(${rgb(a.card_color)},${op});border-radius:${a.card_radius}px;backdrop-filter:blur(${a.card_blur}px)">${a.logo_url?`<img class="public-event-logo" src="${esc(a.logo_url)}" alt="">`:`<span class="eyebrow" style="color:${a.button_color}">${esc(t.eyebrow)}</span><h3 style="color:${a.text_color}">${esc(e.title)}</h3>`}<p style="color:${a.muted_color}">${esc(t.intro)}</p><button class="btn block" type="button" style="background:${a.button_color};color:${a.button_text_color};pointer-events:none">${esc(t.yes_button)}</button></div></div></div>`;
}
function adminSettings(root,info){
 const e=info.event;
 root.innerHTML=`<div class="grid two"><section class="card panel"><h3>Dados e regras</h3><div class="settings-list">${setting("Tipo",e.rsvp_mode==="list"?"Lista fechada":"Livre")}${setting("Comportamento",e.rsvp_mode==="list"?(e.list_behavior==="flexible"?"Flexível":"Estrita"):"Não se aplica")}${setting("Prazo",e.rsvp_deadline?fmtDate(e.rsvp_deadline):"Sem prazo")}${setting("Limite padrão",e.max_people_per_rsvp?`${e.max_people_per_rsvp} pessoa(s)`:"Sem limite")}</div><button class="btn" id="editSettings" style="margin-top:12px">Editar evento</button></section>
 <section class="card panel"><h3>Links</h3><div class="field"><label>Público</label><div class="codebox">${esc(info.public_url)}</div></div><div class="field"><label>Cliente</label><div class="codebox">${esc(info.client_url||"Indisponível")}</div></div><div class="actions"><button class="btn secondary small" id="cp">Copiar público</button><button class="btn secondary small" id="cc">Copiar cliente</button><button class="btn danger small" id="reset">Trocar link cliente</button></div></section></div>
 <section class="card panel" style="margin-top:14px"><h3>Ferramentas Libri</h3><div class="actions"><button class="btn secondary" id="dup">Duplicar evento</button><button class="btn secondary" id="history">Histórico</button><button class="btn secondary" id="trash">Lixeira</button>${!e.archived_at?`<button class="btn secondary" id="status">${e.status==="active"?"Pausar confirmações":"Reativar confirmações"}</button><button class="btn danger" id="archive">Arquivar</button>`:`<button class="btn" id="unarchive">Restaurar evento</button>`}</div></section>`;
 mountFeatureSettings({root,event:e,api,toast,modal}).catch(err=>toast(err.message,true));
 if(e.rsvp_mode==="list"){
   const panel=document.createElement("section");panel.className="card panel";panel.style.marginTop="14px";panel.innerHTML='<h3>Distribuição de convites</h3><p class="subtle">Configure os links exclusivos e a mensagem de cada família.</p><div class="subtle" data-nominal-loading>Carregando…</div>';root.append(panel);
   const endpoint="/api/admin/events/"+encodeURIComponent(e.id)+"/nominal";
   api(endpoint).then(d=>{
     panel.innerHTML=`<h3>Distribuição de convites</h3><form><label class="check"><input type="checkbox" name="enabled" ${d.enabled?"checked":""}> Ativar convite nominal</label><div data-nominal-fields><div class="field"><label>Endereço oficial do convite</label><input name="invite_url" type="url" placeholder="https://libriconvites.com.br/nome" value="${esc(d.invite_url||"")}"></div><div class="field"><label>Mensagem padrão do WhatsApp</label><textarea name="message_template" rows="5" maxlength="2000">${esc(d.message_template||"Olá, {nome}! 💌\n\nSeu convite especial: {link}")}</textarea><small class="field-help">Variáveis: {nome}, {responsavel}, {evento}, {link}.</small></div></div><button class="btn">Salvar distribuição</button></form>`;
     const form=panel.querySelector("form"),enabled=form.elements.enabled,fields=panel.querySelector("[data-nominal-fields]");
     const sync=()=>{fields.hidden=!enabled.checked;form.elements.invite_url.required=enabled.checked;};enabled.onchange=sync;sync();
     form.onsubmit=async ev=>{ev.preventDefault();const button=form.querySelector("button");button.disabled=true;try{await api(endpoint,{method:"PATCH",body:JSON.stringify({enabled:enabled.checked,invite_url:form.elements.invite_url.value,message_template:form.elements.message_template.value})});toast("Distribuição atualizada.");}catch(err){toast(err.message,true)}finally{button.disabled=false}};
   }).catch(err=>{panel.querySelector("[data-nominal-loading]").textContent=err.message;});
 }

 root.querySelector("#editSettings").onclick=()=>eventModal(e);root.querySelector("#cp").onclick=()=>copy(info.public_url);root.querySelector("#cc").onclick=()=>copy(info.client_url);
 root.querySelector("#reset").onclick=async()=>{if(!confirm("O link privado atual deixará de funcionar. Continuar?"))return;try{const r=await api(`/api/admin/events/${e.id}/client-link/reset`,{method:"POST",body:"{}"});toast("Novo link criado.");copy(r.client_url);renderAdminEvent(e.id,"settings")}catch(x){toast(x.message,true)}};
 root.querySelector("#dup").onclick=async()=>{if(!confirm("Duplicar configurações e aparência sem convidados?"))return;try{const r=await api(`/api/admin/events/${e.id}/duplicate`,{method:"POST",body:"{}"});toast("Evento duplicado.");renderAdminEvent(r.event.id)}catch(x){toast(x.message,true)}};
 root.querySelector("#history").onclick=()=>historyModal(e.id);root.querySelector("#trash").onclick=()=>trashModal(e.id);
 const st=root.querySelector("#status");if(st)st.onclick=async()=>{try{await api(`/api/admin/events/${e.id}/status`,{method:"POST",body:JSON.stringify({status:e.status==="active"?"inactive":"active"})});renderAdminEvent(e.id,"settings")}catch(x){toast(x.message,true)}};
 const ar=root.querySelector("#archive");if(ar)ar.onclick=async()=>{if(!confirm("Arquivar evento?"))return;await api(`/api/admin/events/${e.id}/archive`,{method:"POST",body:"{}"});renderAdminDashboard()};
 const un=root.querySelector("#unarchive");if(un)un.onclick=async()=>{await api(`/api/admin/events/${e.id}/unarchive`,{method:"POST",body:"{}"});renderAdminEvent(e.id,"settings")};
}
const setting=(l,v)=>`<div class="setting-card"><div><h4>${esc(l)}</h4><p>${esc(v)}</p></div></div>`;


async function historyModal(id){try{const d=await api(`/api/admin/events/${id}/audit?limit=200`),w=modal("Histórico",d.logs.length?`<div class="history-list">${d.logs.map(x=>`<div class="history-item"><strong>${esc(({event_created:"Evento criado",event_updated:"Evento editado",guest_created:"Convidado cadastrado",guest_updated:"Convidado editado",guest_deleted:"Convidado excluído",guest_bulk_deleted:"Convidados excluídos em lote",guest_restored:"Convidado restaurado",rsvp_submitted:"Confirmação enviada",media_uploaded:"Mídia enviada",media_deleted:"Mídia removida",event_duplicated:"Evento duplicado"}[x.action]||x.action))}</strong><div class="subtle">${esc(fmtDT(x.created_at))}</div></div>`).join("")}</div>`:`<div class="empty">Sem registros.</div>`)}catch(e){toast(e.message,true)}}
async function trashModal(id){try{const d=await api(`/api/admin/events/${id}/trash`),w=modal("Lixeira",d.guests.length?`<div class="guest-list">${d.guests.map(g=>`<article class="guest-card"><div class="guest-card-head"><div><h3>${esc(g.group_label||g.primary_name)}</h3><div class="subtle">${esc(fmtDT(g.deleted_at))}</div></div><button class="btn secondary small" data-rest="${g.id}">Restaurar</button></div></article>`).join("")}</div>`:`<div class="empty">Lixeira vazia.</div>`);w.querySelectorAll("[data-rest]").forEach(b=>b.onclick=async()=>{await api(`/api/admin/events/${id}/guests/${b.dataset.rest}/restore`,{method:"POST",body:"{}"});w.closeModal();toast("Restaurado.");renderAdminEvent(id,"guests")})}catch(e){toast(e.message,true)}}


async function clientApp(token,requested="overview"){
 try{
  const info=await api(`/api/client/${encodeURIComponent(token)}/event`),e=info.event,L=eventLang(e),p=safePerms(e);setActiveLanguage(L);
  const tabs=[["overview",tr(L,"Visão geral","Overview"),true],["guests",tr(L,"Convidados","Guests"),true],["messages",tr(L,"Mensagens","Messages"),p.view_messages],["appearance",tr(L,"Aparência","Appearance"),p.manage_appearance||p.manage_texts],["settings",tr(L,"Configurações","Settings"),p.manage_event_details]].filter(x=>x[2]),tab=tabs.some(x=>x[0]===requested)?requested:"overview";brand(e);
  app.innerHTML=`<main class="shell">${topbar("",L)}${eventHeader(e,true)}<div class="tabs-shell"><div class="tabs">${tabs.map(([k,l])=>`<button class="tab${tab===k?" active":""}" data-ctab="${k}">${l}</button>`).join("")}</div></div><div id="clientRoot">${loading(L)}</div></main>`;
  document.querySelectorAll("[data-ctab]").forEach(b=>b.onclick=()=>{if(b.dataset.ctab===tab||canLeaveAppearance())clientApp(token,b.dataset.ctab)});const root=document.querySelector("#clientRoot");
  if(tab==="guests")return guestsTab({root,event:e,role:"client",eventId:e.id,token});
  if(tab==="messages")return messagesTab({root,event:e,role:"client",eventId:e.id,token});
  if(tab==="appearance")return appearanceTab({root,event:e,role:"client",eventId:e.id,token,allowAppearance:p.manage_appearance,allowTexts:p.manage_texts});
  if(tab==="settings")return clientSettings(root,e,token);
  overview(root,e,info.summary,{},"client");
 }catch(err){app.innerHTML=`<main class="shell">${topbar("",activeInterfaceLanguage)}<section class="card panel"><h1>${tr(activeInterfaceLanguage,"Acesso indisponível","Access unavailable")}</h1><p>${esc(err.message)}</p></section></main>`}
}
function clientSettings(root,e,token){
 const L=eventLang(e);
 root.innerHTML=`<section class="card panel panel-narrow"><h3>${tr(L,"Dados do evento","Event details")}</h3><form id="cdf"><div class="row"><div class="field"><label>${tr(L,"Data","Date")}</label><input type="date" name="event_date" value="${esc(e.event_date||"")}"></div><div class="field"><label>${tr(L,"Horário","Time")}</label><input type="time" name="event_time" value="${esc(e.event_time||"")}"></div></div><div class="field"><label>${tr(L,"Mensagem inicial","Welcome message")}</label><textarea name="welcome_message">${esc(e.welcome_message||"")}</textarea></div><button class="btn">${tr(L,"Salvar","Save")}</button></form></section>`;
 root.querySelector("#cdf").onsubmit=async ev=>{ev.preventDefault();const d=new FormData(ev.currentTarget);try{await api(`/api/client/${encodeURIComponent(token)}/event`,{method:"PATCH",body:JSON.stringify({event_date:d.get("event_date"),event_time:d.get("event_time"),welcome_message:d.get("welcome_message")})});toast(tr(L,"Atualizado.","Updated."));clientApp(token,"settings")}catch(x){toast(x.message,true)}}
}
async function publicApp(slug){
 try{
  const d=await api(`/api/public/events/${encodeURIComponent(slug)}`),e=d.event,a=safeAppearance(e),t=safeTexts(e),L=eventLang(e);setActiveLanguage(L);
  syncPublicViewport();
  document.documentElement.style.setProperty("--brand",a.button_color);document.documentElement.style.setProperty("--brand-strong",a.button_color);document.documentElement.style.setProperty("--event-primary",a.button_color);document.documentElement.style.setProperty("--event-text",a.text_color);document.documentElement.style.setProperty("--event-card",rgb(a.card_color));document.documentElement.style.setProperty("--event-card-opacity",String(a.card_opacity));document.documentElement.style.setProperty("--event-overlay",rgba(a.overlay_color,a.overlay_opacity));document.documentElement.style.setProperty("--event-blur",`${a.card_blur}px`);document.documentElement.style.setProperty("--event-radius",`${a.card_radius}px`);document.documentElement.style.setProperty("--event-button-text",a.button_text_color);
  app.innerHTML=publicMarkup(e,a,t,L);
  if(!e.accepting_rsvp)return closedPublic(e);
  if(e.rsvp_mode==="list"){
    if(e.nominal_enabled){
      const token=new URLSearchParams(location.search).get("convite")||"";
      const root=document.querySelector("#publicFlow");
      if(!/^[a-f0-9]{48}$/.test(token)){root.innerHTML=`<div class="notice">${tr(L,"Abra o link exclusivo recebido dos anfitriões para confirmar sua presença.","Open your personal invitation link to RSVP.")}</div>`;return;}
      root.textContent=tr(L,"Carregando sua confirmação…","Loading your RSVP…");
      try{const result=await api(`/api/public/events/${encodeURIComponent(e.slug)}/lookup`,{method:"POST",body:JSON.stringify({nominal_token:token})});listRsvp(e,result.guest,token);}
      catch(err){root.innerHTML=`<div class="notice">${esc(tr(L,"Não foi possível abrir sua confirmação. Confira o link recebido ou fale com os anfitriões.","Unable to open your RSVP. Check your invitation link or contact the hosts."))}</div>`;}
    }else{e.extra_fields?.multi_guest_confirmation?multiGuestLookup(e):publicLookup(e)}
  }else{freeRsvp(e)}
 }catch(err){app.innerHTML=`<main class="public-page"><section class="public-card"><h1>${tr(activeInterfaceLanguage,"Convite indisponível","Invitation unavailable")}</h1><p>${esc(err.message)}</p></section></main>`}
}
function publicMarkup(e,a=safeAppearance(e),t=safeTexts(e),L=eventLang(e)){
  const cardOpacity=a.card_style==="solid"?1:a.card_style==="soft"?Math.max(Number(a.card_opacity),.96):Number(a.card_opacity),pos=bgPositionCss(a.background_position,a.background_x),media=e.background_type==="video"&&e.background_video_url?`<div class="public-media"><video class="public-bg-video" src="${esc(e.background_video_url)}" autoplay muted loop playsinline preload="metadata" style="object-position:${pos}"></video></div>`:e.background_type==="image"&&e.background_image_url?`<div class="public-media"><img class="public-bg-image" src="${esc(e.background_image_url)}" alt="" style="object-position:${pos}"></div>`:"";
  return `<main class="public-page${e.background_type!=="none"?" has-media":""}" style="background:${a.background_color}">${media}${e.background_type!=="none"?`<div class="public-overlay" style="background:${rgba(a.overlay_color,a.overlay_opacity)}"></div><div class="public-vignette"></div>`:""}
  <section class="public-card" style="width:${publicCardWidthCss(a.card_width)};background:rgba(${rgb(a.card_color)},${cardOpacity});color:${a.text_color};border-radius:${a.card_radius}px;backdrop-filter:blur(${a.card_style==="solid"?0:a.card_blur}px)">
  ${a.logo_url?`<img class="public-event-logo" src="${esc(a.logo_url)}" alt="">`:""}${a.cover_url?`<img src="${esc(a.cover_url)}" alt="" style="width:100%;max-height:190px;object-fit:cover;border-radius:18px;margin-bottom:16px">`:""}
  ${a.logo_url?"":`<div class="eyebrow">${esc(t.eyebrow)}</div><h1>${esc(e.title)}</h1>`}<div class="date" style="color:${a.muted_color}">${fmtDateLang(e.event_date,L)}${e.event_time?` • ${esc(e.event_time)}`:""}</div><p style="color:${a.muted_color}">${esc(e.welcome_message||t.intro)}</p>${e.rsvp_deadline?`<span class="chip" style="margin-bottom:14px">${tr(L,"Confirme até","RSVP by")} ${fmtDateLang(e.rsvp_deadline,L)}</span>`:""}<div id="publicFlow"></div></section></main>`;
}
function closedPublic(e){const L=eventLang(e),t=safeTexts(e);document.querySelector("#publicFlow").innerHTML=`<div class="success"><div class="bubble">♡</div><h2>${esc(t.closed_title)}</h2><p>${esc(translateServerMessage(e.closed_reason||tr(L,"O período de confirmação foi encerrado.","The RSVP period has ended."),L))}</p></div>`}
function publicLookup(e){
 const root=document.querySelector("#publicFlow"),t=safeTexts(e),L=eventLang(e);
 root.innerHTML=`<div class="notice" style="margin:16px 0">${tr(L,"Digite pelo menos 2 letras. As sugestões aparecem abreviadas para proteger a lista.","Type at least 2 letters. Suggestions are abbreviated to protect the guest list.")}</div><div class="field public-search"><label>${esc(t.lookup_label)}</label><input id="lookup" autocomplete="off" placeholder="${esc(t.lookup_placeholder)}"><div id="suggestions" class="public-search-results" style="display:none"></div></div>`;
 const input=root.querySelector("#lookup"),box=root.querySelector("#suggestions");
 input.oninput=()=>{const q=input.value.trim();clearTimeout(suggestTimer);if(q.length<2){box.style.display="none";return}suggestTimer=setTimeout(async()=>{try{const d=await api(`/api/public/events/${encodeURIComponent(e.slug)}/suggestions?q=${encodeURIComponent(q)}`);box.innerHTML=d.suggestions.length?d.suggestions.map(s=>`<button type="button" class="public-search-result" data-guest="${s.guest_id}"><span class="public-search-avatar">${s.person_type==="child"?"🧒":"👤"}</span><span><strong>${esc(s.display_name)}</strong><small>${tr(L,"Toque para abrir sua confirmação","Tap to open your RSVP")}</small></span></button>`).join(""):`<div class="search-result"><span class="subtle">${tr(L,"Nenhuma sugestão encontrada.","No matches found.")}</span></div>`;box.style.display="block";box.querySelectorAll("[data-guest]").forEach(b=>b.onclick=async()=>{b.disabled=true;try{const r=await api(`/api/public/events/${encodeURIComponent(e.slug)}/lookup`,{method:"POST",body:JSON.stringify({guest_id:b.dataset.guest})});listRsvp(e,r.guest)}catch(x){toast(x.message,true);b.disabled=false}})}catch(x){toast(x.message,true)}},220)};
}
function multiGuestLookup(e){
 const root=document.querySelector("#publicFlow"),t=safeTexts(e),L=eventLang(e),f=e.extra_fields||{};
 const picked=new Map(),qrCodes=[];
 let debounce,sequence=0,saving=false,confirmedYes=false;
 root.innerHTML=`<div class="notice" style="margin:16px 0"><strong>${tr(L,"Confirme várias pessoas da lista","RSVP for multiple people")}</strong><p>${tr(L,"Procure seu nome e depois os nomes de quem vai com você. Cada pessoa precisa estar cadastrada na lista.","Find your name, then add the others coming with you. Everyone must already be on the guest list.")}</p></div>
 <div class="field public-search"><label>${esc(t.lookup_label)}</label><input id="lookup" autocomplete="off" placeholder="${esc(t.lookup_placeholder)}"><div id="suggestions" class="public-search-results" style="display:none"></div></div>
 <div id="multiSelected" aria-live="polite"></div><div id="multiFeedback" aria-live="polite"></div>
 <form id="multiForm"><div style="position:absolute;left:-9999px"><input name="website" autocomplete="off" tabindex="-1"></div>
 ${f.phone?`<div class="field"><label>${tr(L,"Telefone de contato","Contact phone")}</label><input name="phone" inputmode="tel"></div>`:""}
 ${f.dietary?`<div class="field"><label>${tr(L,"Restrição alimentar","Dietary restrictions")}</label><input name="dietary"></div>`:""}
 ${f.notes?`<div class="field"><label>${tr(L,"Observações","Notes")}</label><textarea name="notes"></textarea></div>`:""}
 ${f.love_message!==false?`<div class="field"><label>${esc(t.message_label)}</label><textarea name="love_message" placeholder="${esc(t.message_placeholder)}"></textarea></div>`:""}
 <button class="btn block large" id="multiSubmit" type="submit" disabled>${tr(L,"Enviar confirmações","Submit RSVPs")}</button></form>`;
 const input=root.querySelector("#lookup"),suggestions=root.querySelector("#suggestions"),chosen=root.querySelector("#multiSelected"),feedback=root.querySelector("#multiFeedback"),form=root.querySelector("#multiForm"),submit=root.querySelector("#multiSubmit");
 const selectedEntries=()=>[...picked.values()];
 const pendingEntries=()=>selectedEntries().filter(entry=>entry.choices.size&&!["saved","waitlisted"].includes(entry.state));
 const render=()=>{
  chosen.innerHTML=picked.size?`<section class="members-editor"><h3>${tr(L,"Pessoas selecionadas","Selected people")} (${picked.size})</h3><p class="subtle">${tr(L,"Marque Vai ou Não vai para cada nome. Você pode continuar procurando outros nomes acima.","Choose Attending or Not attending for each person. You can search for more names above.")}</p>
  ${selectedEntries().map(entry=>`<div class="public-family multi-family" data-guest="${esc(entry.guest.id)}" style="margin:12px 0;padding:12px;border:1px solid rgba(120,120,120,.18);border-radius:14px">
    <div class="row" style="align-items:center;justify-content:space-between;gap:10px"><strong>${esc(entry.guest.group_label||entry.guest.primary_name)}</strong>${entry.state==="saved"||entry.state==="waitlisted"?`<small>${entry.state==="saved"?tr(L,"✓ Enviado","✓ Submitted"):tr(L,"Lista de espera","Waitlisted")}</small>`:`<button type="button" class="btn ghost small" data-remove="${esc(entry.guest.id)}">${tr(L,"Remover","Remove")}</button>`}</div>
    ${entry.guest.members.map(member=>`<div class="public-person multi-person" data-member="${esc(member.id)}" data-type="${esc(member.person_type)}">
      <div><span class="public-person-name">${esc(member.name)}</span><small>${member.person_type==="child"?tr(L,"Criança","Child"):tr(L,"Adulto","Adult")}${member.attendance_status==="yes"?` • ${tr(L,"já constava como presente","previously attending")}`:member.attendance_status==="no"?` • ${tr(L,"já constava como ausente","previously declined")}`:""}</small></div>
      <div class="member-attendance"><button type="button" class="yes ${entry.choices.get(member.id)==="yes"?"active":""}" data-choice="yes" ${entry.state==="saved"||entry.state==="waitlisted"||saving?"disabled":""}>✓ ${tr(L,"Vai","Attending")}</button><button type="button" class="no ${entry.choices.get(member.id)==="no"?"active":""}" data-choice="no" ${entry.state==="saved"||entry.state==="waitlisted"||saving?"disabled":""}>${tr(L,"Não vai","Not attending")}</button></div>
      ${f.child_age&&member.person_type==="child"&&entry.choices.get(member.id)==="yes"?`<div class="field public-age-field"><label>${tr(L,"Idade (anos completos)","Age in completed years")}</label><input data-age="${esc(member.id)}" inputmode="numeric" pattern="[0-9]*" maxlength="2" value="${esc(entry.ages.get(member.id)??member.child_age??"")}" placeholder="0–17" ${saving?"disabled":""}></div>`:""}
    </div>`).join("")}
    ${entry.error?`<p class="notice" style="margin-top:8px">${esc(entry.error)}</p>`:""}</div>`).join("")}</section>`:"";
  chosen.querySelectorAll("[data-remove]").forEach(button=>button.onclick=()=>{picked.delete(button.dataset.remove);render()});
  chosen.querySelectorAll("[data-choice]").forEach(button=>button.onclick=()=>{
   const card=button.closest("[data-guest]"),member=button.closest("[data-member]"),entry=picked.get(card.dataset.guest);
   if(!entry||saving)return;
   entry.choices.set(member.dataset.member,button.dataset.choice);
   entry.error="";
   render();
  });
  chosen.querySelectorAll("[data-age]").forEach(field=>field.oninput=()=>{
   const entry=picked.get(field.closest("[data-guest]").dataset.guest);
   if(entry)entry.ages.set(field.dataset.age,field.value);
  });
  submit.disabled=saving||pendingEntries().length===0;
  submit.textContent=saving?tr(L,"Enviando confirmações...","Submitting RSVPs..."):selectedEntries().some(entry=>entry.state==="failed")?tr(L,"Tentar novamente as pendentes","Retry pending RSVPs"):tr(L,"Enviar confirmações","Submit RSVPs");
 };
 input.oninput=()=>{
  const q=input.value.trim(),request=++sequence;
  clearTimeout(debounce);
  if(q.length<2){suggestions.style.display="none";return}
  debounce=setTimeout(async()=>{
   try{
    const data=await api(`/api/public/events/${encodeURIComponent(e.slug)}/suggestions?q=${encodeURIComponent(q)}`);
    if(request!==sequence)return;
    suggestions.innerHTML=data.suggestions.length?data.suggestions.map(s=>`<button type="button" class="public-search-result" data-guest="${esc(s.guest_id)}">
      <span class="public-search-avatar">${s.person_type==="child"?"🧒":"👤"}</span><span><strong>${esc(s.display_name)}</strong><small>${picked.has(s.guest_id)?tr(L,"Já selecionado","Already selected"):tr(L,"Adicionar à confirmação","Add to RSVP")}</small></span></button>`).join(""):`<div class="search-result"><span class="subtle">${tr(L,"Nenhum nome encontrado.","No matching name.")}</span></div>`;
    suggestions.style.display="block";
    suggestions.querySelectorAll("[data-guest]").forEach(button=>button.onclick=async()=>{
     const id=button.dataset.guest;
     if(picked.has(id)){input.value="";suggestions.style.display="none";toast(tr(L,"Essa pessoa já foi selecionada.","This person is already selected."));return}
     if(picked.size>=12){toast(tr(L,"Confirme até 12 cadastros por vez.","Select up to 12 guest records at a time."),true);return}
     button.disabled=true;
     try{
      const result=await api(`/api/public/events/${encodeURIComponent(e.slug)}/lookup`,{method:"POST",body:JSON.stringify({guest_id:id})});
      if(picked.has(result.guest.id))return;
      picked.set(result.guest.id,{guest:result.guest,choices:new Map(),ages:new Map(),state:"idle",error:""});
      input.value="";sequence++;suggestions.style.display="none";feedback.innerHTML="";
      render();
     }catch(error){toast(error.message,true);button.disabled=false}
    });
   }catch(error){if(request===sequence)toast(error.message,true)}
  },220);
 };
 form.onsubmit=async ev=>{
  ev.preventDefault();
  if(saving)return;
  const entries=pendingEntries();
  if(!entries.length){toast(tr(L,"Selecione pessoas e marque Vai ou Não vai.","Select names and choose Attending or Not attending."),true);return}
  // Validate all selections before any request, avoiding avoidable partial submissions.
  for(const entry of entries){
   for(const member of entry.guest.members){
    if(f.child_age&&member.person_type==="child"&&entry.choices.get(member.id)==="yes"){
     const age=entry.ages.get(member.id)??member.child_age??"";
     if(!Number.isInteger(parseFamilyLimit(age,{minimum:0,maximum:17}))){
      toast(tr(L,`Informe a idade de ${member.name} (0 a 17 anos).`,`Enter ${member.name}'s age (0 to 17).`),true);
      return;
     }
    }
   }
  }
  const values=new FormData(form);
  saving=true;render();feedback.innerHTML="";
  for(const entry of entries){
   try{
    const member_responses=[...entry.choices].map(([id,status])=>{
     const member=entry.guest.members.find(item=>item.id===id);
     return {id,attendance_status:status,...(f.child_age&&member?.person_type==="child"&&status==="yes"?{child_age:entry.ages.get(id)??member.child_age??""}:{})};
    });
    const result=await api(`/api/public/events/${encodeURIComponent(e.slug)}/rsvp`,{method:"POST",body:JSON.stringify({
     website:values.get("website"),guest_id:entry.guest.id,member_responses,new_members:[],
     phone:values.get("phone"),dietary:values.get("dietary"),notes:values.get("notes"),love_message:values.get("love_message")
    })});
    entry.state=result.waitlisted?"waitlisted":"saved";
    entry.error=result.waitlisted?result.message||tr(L,"Adicionado à lista de espera.","Added to the waitlist."):"";
    if(!result.waitlisted){
     qrCodes.push(...(result.qr||[]));
     if(result.guest?.members?.some(member=>member.attendance_status==="yes"))confirmedYes=true;
    }
   }catch(error){entry.state="failed";entry.error=error.message||tr(L,"Não foi possível enviar esta resposta.","Could not submit this RSVP.")}
  }
  saving=false;
  const failed=selectedEntries().filter(entry=>entry.state==="failed");
  if(failed.length){
   feedback.innerHTML=`<div class="notice" style="margin:12px 0"><strong>${tr(L,"Algumas respostas não foram enviadas.","Some RSVPs were not submitted.")}</strong><p>${tr(L,"As linhas marcadas como enviadas já foram salvas. Revise os erros e use Tentar novamente para as pendentes.","Entries marked Submitted are saved. Review the errors and retry pending entries.")}</p>${qrCodes.map(q=>`<p><a href="${esc(q.url)}" target="_blank" rel="noopener">${esc(q.name)}: ${tr(L,"abrir QR","open QR")}</a></p>`).join("")}</div>`;
   render();return;
  }
  const waitlisted=selectedEntries().filter(entry=>entry.state==="waitlisted");
  if(waitlisted.length){
   root.innerHTML=`<div class="success"><h2>${tr(L,"Respostas registradas","Responses recorded")}</h2><p>${tr(L,"Algumas pessoas foram encaminhadas à lista de espera e ainda não estão confirmadas.","Some people were placed on the waitlist and are not yet confirmed.")}</p>
    ${waitlisted.map(entry=>`<p><strong>${esc(entry.guest.primary_name)}</strong>: ${esc(entry.error)}</p>`).join("")}
    ${qrCodes.map(q=>`<p><a class="btn secondary block" href="${esc(q.url)}" target="_blank" rel="noopener">${esc(q.name)}: ${tr(L,"abrir QR","open QR")}</a></p>`).join("")}
    ${safeAppearance(e).invitation_url?`<a class="btn ghost block" href="${esc(safeAppearance(e).invitation_url)}">${tr(L,"Voltar ao convite","Back to invitation")}</a>`:""}</div>`;
   return;
  }
  success(e,confirmedYes?"yes":"no",qrCodes);
 };
 render();
}
function listRsvp(e,g,nominalToken=null){
 const root=document.querySelector("#publicFlow"),f=e.extra_fields||{},t=safeTexts(e),L=eventLang(e),flex=g.list_behavior==="flexible";
 const hasAdultLimit=g.max_adults_allowed!==null&&g.max_adults_allowed!==undefined&&String(g.max_adults_allowed)!=="";
 const hasChildLimit=g.max_children_allowed!==null&&g.max_children_allowed!==undefined&&String(g.max_children_allowed)!=="";
 const composition=flex&&(hasAdultLimit||hasChildLimit),adultLimit=composition?Number(g.max_adults_allowed||0):null,childLimit=composition?Number(g.max_children_allowed||0):null,limit=composition?adultLimit+childLimit:(Number(g.effective_limit||0)||null);
 root.innerHTML=`<div class="public-family"><div class="public-family-title">${esc(g.group_label||g.primary_name)}</div><p class="subtle">${tr(L,"Marque individualmente quem poderá comparecer.","Select each person who will attend.")}</p>${flex&&(limit||composition)?`<div id="limitStatus" class="notice" style="margin:10px 0 12px"></div>`:""}<div id="existing">${g.members.map(m=>`<div class="public-person" data-member="${m.id}" data-type="${m.person_type}" data-status="${m.attendance_status}"><div><span class="public-person-name">${esc(m.name)}</span><small>${m.person_type==="child"?tr(L,"Criança","Child"):tr(L,"Adulto","Adult")}</small></div><div class="member-attendance"><button type="button" class="yes ${m.attendance_status==="yes"?"active":""}" data-choice="yes">✓ ${tr(L,"Vai","Attending")}</button><button type="button" class="no ${m.attendance_status==="no"?"active":""}" data-choice="no">${tr(L,"Não vai","Not attending")}</button></div></div>`).join("")}</div></div>
 ${flex?`<div class="members-editor"><h3>${tr(L,"Adicionar alguém","Add someone")}</h3><p class="subtle">${composition?tr(L,"Adicione uma pessoa por campo. As vagas de adulto e criança são separadas.","Add one person per field. Adult and child spots are separate."):tr(L,"Adicione uma pessoa por campo. As pessoas já cadastradas também contam dentro do limite.","Add one person per field. People already registered also count toward the limit.")}</p><div id="newMembers"></div><div class="actions"><button type="button" class="btn secondary small" id="na">＋ ${tr(L,"Adicionar um adulto","Add an adult")}</button><button type="button" class="btn secondary small" id="nc">＋ ${tr(L,"Adicionar uma criança","Add a child")}</button></div></div>`:""}
 <form id="lrf"><div style="position:absolute;left:-9999px"><input name="website" autocomplete="off"></div>${f.phone?`<div class="field"><label>${tr(L,"Telefone","Phone")}</label><input name="phone" inputmode="tel"></div>`:""}${f.dietary?`<div class="field"><label>${tr(L,"Restrição alimentar","Dietary restrictions")}</label><input name="dietary"></div>`:""}${f.notes?`<div class="field"><label>${tr(L,"Observações","Notes")}</label><textarea name="notes"></textarea></div>`:""}${f.love_message!==false?`<div class="field"><label>${esc(t.message_label)}</label><textarea name="love_message" placeholder="${esc(t.message_placeholder)}"></textarea></div>`:""}<button class="btn block large">${tr(L,"Enviar confirmação","Submit RSVP")}</button>${nominalToken?"":`<button type="button" class="btn ghost block" id="backLookup">← ${tr(L,"Procurar outro nome","Search another name")}</button>`}</form>`;
 if(f.child_age)root.querySelectorAll('[data-member][data-type="child"]').forEach(row=>{const member=g.members.find(m=>m.id===row.dataset.member);row.classList.add("with-age");row.insertAdjacentHTML("beforeend",`<div class="field public-age-field" ${row.dataset.status==="yes"?"":"hidden"}><label>${tr(L,"Idade (anos completos)","Age (completed years)")}</label><input class="childage" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" value="${esc(member?.child_age??"")}" placeholder="0–17"></div>`)});
 const newRoot=flex?root.querySelector("#newMembers"):null,limitStatus=flex?root.querySelector("#limitStatus"):null,addAdult=flex?root.querySelector("#na"):null,addChild=flex?root.querySelector("#nc"):null;
 const yesExistingCount=type=>[...root.querySelectorAll("[data-member]")].filter(r=>r.dataset.status==="yes"&&(!type||r.dataset.type===type)).length;
 const reservedNewCount=type=>newRoot?[...newRoot.querySelectorAll(".newname")].filter(i=>!type||i.dataset.type===type).length:0;
 const usedSlots=type=>yesExistingCount(type)+reservedNewCount(type);
 const updateLimitUI=()=>{
  if(!flex)return;
  const used=usedSlots(),usedA=usedSlots("adult"),usedC=usedSlots("child");
  if(limitStatus){
   if(composition){
    const remainingA=Math.max(0,adultLimit-usedA),remainingC=Math.max(0,childLimit-usedC);
    limitStatus.innerHTML=`<strong>${tr(L,`${used} de ${limit} vaga(s) usada(s)`,`${used} of ${limit} spots used`)}</strong><span>${tr(L,`Adultos: ${usedA}/${adultLimit} • Crianças: ${usedC}/${childLimit}`,`Adults: ${usedA}/${adultLimit} • Children: ${usedC}/${childLimit}`)}</span><span class="subtle" style="display:block;margin-top:3px">${tr(L,`Restam ${remainingA} vaga(s) de adulto e ${remainingC} de criança.`,`Remaining: ${remainingA} adult and ${remainingC} child spots.`)}</span>`;
   }else if(limit){
    const remaining=Math.max(0,limit-used);
    limitStatus.innerHTML=`<strong>${tr(L,`${used} de ${limit} vaga(s) usada(s)`,`${used} of ${limit} spots used`)}</strong><span>${tr(L,remaining===1?"Resta 1 vaga.":`Restam ${remaining} vagas.`,remaining===1?"1 spot remaining.":`${remaining} spots remaining.`)}</span>`;
   }
  }
  if(addAdult)addAdult.disabled=composition?usedA>=adultLimit:!!limit&&used>=limit;
  if(addChild)addChild.disabled=composition?usedC>=childLimit:!!limit&&used>=limit;
 };
 const canConfirmType=type=>{
  if(!flex)return true;
  if(limit&&usedSlots()>=limit)return false;
  if(composition){
   const typeLimit=type==="child"?childLimit:adultLimit;
   return usedSlots(type)<typeLimit;
  }
  return true;
 };
 root.querySelectorAll("[data-member]").forEach(row=>row.querySelectorAll("[data-choice]").forEach(b=>b.onclick=()=>{
  const next=b.dataset.choice,current=row.dataset.status||"pending",type=row.dataset.type;
  if(next==="yes"&&current!=="yes"&&!canConfirmType(type)){
   const msg=composition?(type==="child"?tr(L,`O limite é de ${childLimit} criança(s). Uma vaga de adulto não pode ser usada por criança.`,`The limit is ${childLimit} children. An adult spot cannot be used by a child.`):tr(L,`O limite é de ${adultLimit} adulto(s). Uma vaga de criança não pode ser usada por adulto.`,`The limit is ${adultLimit} adults. A child spot cannot be used by an adult.`)):tr(L,`O limite desta confirmação é ${limit} pessoa(s), contando quem já está cadastrado.`,`This RSVP is limited to ${limit} people, including pre-registered guests.`);
   return toast(msg,true)
  }
  row.querySelectorAll("[data-choice]").forEach(x=>x.classList.remove("active"));b.classList.add("active");row.dataset.status=next;const ageField=row.querySelector(".public-age-field");if(ageField)ageField.hidden=next!=="yes";updateLimitUI()
 }));
 const addNew=type=>{
  if(!newRoot)return;
  if(!canConfirmType(type)){
   const msg=composition?(type==="child"?tr(L,`Todas as ${childLimit} vaga(s) de criança já estão ocupadas.`,`All ${childLimit} child spots are already in use.`):tr(L,`Todas as ${adultLimit} vaga(s) de adulto já estão ocupadas.`,`All ${adultLimit} adult spots are already in use.`)):tr(L,`Todas as ${limit} vagas desta confirmação já estão ocupadas.`,`All ${limit} spots on this RSVP are already in use.`);
   return toast(msg,true)
  }
  const r=document.createElement("div");r.className="member-editor-row";r.innerHTML=`<div class="member-type-badge">${type==="child"?`🧒 ${tr(L,"Criança","Child")}`:`👤 ${tr(L,"Adulto","Adult")}`}</div><input class="newname" data-type="${type}" placeholder="${type==="child"?tr(L,"Nome completo da criança","Child's full name"):tr(L,"Nome completo do adulto","Adult's full name")}"><button type="button" class="btn danger small rm">×</button>`;if(type==="child"&&f.child_age){r.insertAdjacentHTML("beforeend",`<div class="field public-age-field"><label>${tr(L,"Idade (anos completos)","Age (completed years)")}</label><input class="newchildage" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" placeholder="0–17"></div>`)};r.querySelector(".rm").onclick=()=>{r.remove();updateLimitUI()};newRoot.append(r);updateLimitUI()
 };
 if(flex){addAdult.onclick=()=>addNew("adult");addChild.onclick=()=>addNew("child");updateLimitUI()}
 if(!nominalToken)root.querySelector("#backLookup").onclick=()=>publicLookup(e);
 const listForm=root.querySelector("#lrf");bindInvalidScroll(listForm);
 listForm.onsubmit=async ev=>{
  ev.preventDefault();
  const d=new FormData(ev.currentTarget),responses=[...root.querySelectorAll("[data-member]")].map(r=>({id:r.dataset.member,person_type:r.dataset.type,attendance_status:r.dataset.status||"pending",...(f.child_age&&r.dataset.type==="child"&&r.dataset.status==="yes"?{child_age:r.querySelector(".childage")?.value.trim()??""}:{})})),newInputs=flex?[...newRoot.querySelectorAll(".newname")]:[],blankInput=newInputs.find(i=>!i.value.trim());
  if(blankInput){scrollToProblem(blankInput);return toast(tr(L,"Preencha ou remova os campos de acompanhante que ficaram vazios.","Fill in or remove any empty companion fields."),true)}
  const newMembers=flex?newInputs.map(i=>({name:i.value.trim(),person_type:i.dataset.type,attendance_status:"yes",...(f.child_age&&i.dataset.type==="child"?{child_age:i.closest(".member-editor-row")?.querySelector(".newchildage")?.value.trim()??""}:{})})):[];
   if(f.child_age){for(const m of [...responses,...newMembers]){if(m.person_type==="child"&&m.attendance_status==="yes"&&!Number.isInteger(parseFamilyLimit(m.child_age,{minimum:0,maximum:17}))){const i=m.id?root.querySelector(`[data-member="${m.id}"] .childage`):newRoot?.querySelector(".newchildage");if(i)scrollToProblem(i);return toast(tr(L,"Informe a idade de cada criança confirmada (0 a 17 anos).","Enter each confirmed child age (0 to 17)."),true)}}}
  const confirmedA=responses.filter(x=>x.attendance_status==="yes"&&g.members.find(m=>m.id===x.id)?.person_type!=="child").length+newMembers.filter(x=>x.person_type==="adult").length;
  const confirmedC=responses.filter(x=>x.attendance_status==="yes"&&g.members.find(m=>m.id===x.id)?.person_type==="child").length+newMembers.filter(x=>x.person_type==="child").length;
  const confirmed=confirmedA+confirmedC;
  if(composition&&confirmedA>adultLimit){scrollToProblem(limitStatus);return toast(tr(L,`Esta confirmação permite no máximo ${adultLimit} adulto(s).`,`This RSVP allows at most ${adultLimit} adults.`),true)}
  if(composition&&confirmedC>childLimit){scrollToProblem(limitStatus);return toast(tr(L,`Esta confirmação permite no máximo ${childLimit} criança(s).`,`This RSVP allows at most ${childLimit} children.`),true)}
  if(limit&&flex&&confirmed>limit){scrollToProblem(limitStatus);return toast(tr(L,`Limite de ${limit} pessoa(s), contando quem já está cadastrado.`,`Limit of ${limit} people, including pre-registered guests.`),true)}
  if(!responses.some(x=>x.attendance_status==="yes"||x.attendance_status==="no")&&!newMembers.length){scrollToProblem(root.querySelector(".public-family"));return toast(tr(L,"Marque quem vai ou não vai.","Select who is attending or not attending."),true)}

  const b=ev.submitter||listForm.querySelector('button[type="submit"],button:not([type])');
  const payload={website:d.get("website"),guest_id:g.id,member_responses:responses,new_members:newMembers,
    phone:d.get("phone"),dietary:d.get("dietary"),notes:d.get("notes"),love_message:d.get("love_message")};
  const sendConfirmation=async(allowHomonym=false)=>{
    if(b)b.disabled=true;
    try{
      const r=await api(`/api/public/events/${encodeURIComponent(e.slug)}/rsvp`,{method:"POST",
        body:JSON.stringify({...payload,allow_homonym:allowHomonym,...(nominalToken?{nominal_token:nominalToken}:{})})});
      if(r.waitlisted){root.innerHTML='<div class="success"><h2>Lista de espera</h2><p>'+esc(r.message)+'</p></div>';return}
      const yes=r.guest.members?.some(m=>m.attendance_status==="yes");
      success(e,yes?"yes":"no",r.qr||[]);
    }catch(x){
      if(b)b.disabled=false;
      if(x.code==="NAME_IN_ANOTHER_CONFIRMATION"&&!allowHomonym){
        const popup=modal(tr(L,"Nome igual em outra família","Same name in another family"),
          `<p>${tr(L,"Já existe uma pessoa com esse nome em outra confirmação. Se forem pessoas diferentes, você pode continuar normalmente.","Someone with this name is already registered in another family. If they are different people, you can continue.")}</p>
          <p class="subtle">${tr(L,"Confira o nome antes de prosseguir para evitar incluir a mesma pessoa duas vezes.","Please check the name to avoid accidentally registering the same person twice.")}</p>
          <div class="actions" style="margin-top:16px"><button type="button" class="btn secondary" data-homonym-back>${tr(L,"Voltar e conferir","Go back and check")}</button><button type="button" class="btn" data-homonym-yes>${tr(L,"É outra pessoa, continuar","Different person, continue")}</button></div>`);
        popup.querySelector("[data-homonym-back]").onclick=()=>popup.closeModal();
        popup.querySelector("[data-homonym-yes]").onclick=()=>{popup.closeModal();sendConfirmation(true)};
        return;
      }
      toast(x.message,true);
    }
  };
  // Strict lists cannot add new people, but pre-registered members may still be unanswered.
  // Ask for a final review only when somebody is attending and someone else is pending.
  const unanswered=!flex?pendingRegisteredMembers(g.members,responses):[];
  if(!flex&&confirmed>0&&unanswered.length>0){
    const names=unanswered.slice(0,5).map(m=>esc(m.name)).join(", ");
    const more=unanswered.length>5
      ?tr(L,` e mais ${unanswered.length-5}`,` and ${unanswered.length-5} more`):"";
    const popup=modal(tr(L,"Você esqueceu de confirmar alguém?","Did you forget anyone?"),
      `<p>${tr(L,"Ainda falta responder por","There is still no answer for")} <strong>${unanswered.length} ${tr(L,unanswered.length===1?"pessoa cadastrada":"pessoas cadastradas",unanswered.length===1?"registered person":"registered people")}</strong> ${tr(L,"nesta família.","in this family.")}</p>
      <p class="subtle">${tr(L,"Sem resposta:","Unanswered:")} ${names}${esc(more)}.</p>
      <p>${tr(L,"Deseja revisar quem vai ou não vai, ou enviar somente as respostas que já marcou?","Would you like to review who is attending, or send only the answers you have selected?")}</p>
      <div class="actions" style="margin-top:16px">
        <button type="button" class="btn secondary" data-review-registered>${tr(L,"Revisar convidados","Review guests")}</button>
        <button type="button" class="btn" data-confirm-registered>${tr(L,"Confirmar assim mesmo","Confirm selected")}</button>
      </div>`);
    popup.querySelector("[data-review-registered]").onclick=()=>{
      popup.closeModal();
      const pending=root.querySelector(`[data-member="${unanswered[0].id}"]`);
      if(pending)scrollToProblem(pending);
    };
    popup.querySelector("[data-confirm-registered]").onclick=()=>{popup.closeModal();sendConfirmation()};
    return;
  }
  const remaining=flex?flexibleRemainingSlots({composition,adultLimit,childLimit,limit,
    confirmedAdults:confirmedA,confirmedChildren:confirmedC}):{total:0};
  if(flex&&confirmed>0&&remaining.total>0){
    const parts=[];
    if(composition){
      if(remaining.adults>0)parts.push(tr(L,`${remaining.adults} ${remaining.adults===1?"adulto":"adultos"}`,`${remaining.adults} ${remaining.adults===1?"adult":"adults"}`));
      if(remaining.children>0)parts.push(tr(L,`${remaining.children} ${remaining.children===1?"criança":"crianças"}`,`${remaining.children} ${remaining.children===1?"child":"children"}`));
    }else{
      parts.push(tr(L,`${remaining.total} ${remaining.total===1?"pessoa":"pessoas"}`,`${remaining.total} ${remaining.total===1?"person":"people"}`));
    }
    const popup=modal(tr(L,"Faltou alguém na confirmação?","Anyone else coming?"),
      `<p>${tr(L,"Você ainda pode incluir","You can still include")} <strong>${esc(parts.join(tr(L," e "," and ")))}</strong> ${tr(L,"nesta confirmação.","in this RSVP.")}</p>
      <p class="subtle">${tr(L,"Deseja adicionar essas pessoas ou enviar somente as presenças selecionadas?","Would you like to add more people or confirm only those already selected?")}</p>
      <div class="actions" style="margin-top:16px">
        <button type="button" class="btn secondary" data-add-people>${tr(L,"Adicionar pessoas","Add people")}</button>
        <button type="button" class="btn" data-confirm-selected>${tr(L,"Confirmar assim mesmo","Confirm selected")}</button>
      </div>`);
    popup.querySelector("[data-add-people]").onclick=()=>{
      popup.closeModal();
      const pending=root.querySelector('[data-member][data-status="pending"]');
      scrollToProblem(pending||newRoot?.closest(".members-editor")||newRoot);
    };
    popup.querySelector("[data-confirm-selected]").onclick=()=>{popup.closeModal();sendConfirmation()};
    return;
  }
  await sendConfirmation();
 };
}
function freeRsvp(e,{root=document.querySelector("#publicFlow"),preview=false}={}){
 const f=e.extra_fields||{},t=safeTexts(e),L=eventLang(e),limit=Number(e.max_people_per_rsvp||0)||null;
 const creationRequestId=newCreationRequestId();
 const companionGate=limit===1
  ?`<div class="notice" style="margin:0"><strong>${tr(L,"Confirmação individual","Individual RSVP")}</strong><div class="subtle" style="margin-top:4px">${tr(L,"Este convite permite confirmar apenas uma pessoa.","This invitation allows only one attendee.")}</div></div>`
  :`<div class="members-editor"><h3>${tr(L,"Você vai levar acompanhante?","Will you bring anyone with you?")}</h3><div class="choice" id="companionChoice"><button type="button" data-c="no">${tr(L,"Não, só eu","No, just me")}</button><button type="button" data-c="yes">${tr(L,"Sim, vou levar","Yes, I will")}</button></div><input type="hidden" name="has_companion" value=""><div id="companionSection" style="display:none"><div style="margin-top:16px"><h3>${tr(L,"Quem vai com você?","Who is coming with you?")}</h3><p class="subtle">${tr(L,"Adicione uma pessoa por campo.","Add one person per field.")}</p></div><div id="freeMembers"></div><div class="actions"><button type="button" class="btn secondary small" id="fa">＋ ${tr(L,"Adicionar um adulto","Add an adult")}</button><button type="button" class="btn secondary small" id="fc">＋ ${tr(L,"Adicionar uma criança","Add a child")}</button></div></div></div>`;
 root.innerHTML=`<form id="frf"><div style="position:absolute;left:-9999px"><input name="website" autocomplete="off"></div><div class="field"><label>${esc(t.name_label)}</label><input id="fp" name="primary_name" required autocomplete="name" placeholder="${tr(L,"Digite seu nome completo","Enter your full name")}"></div><div class="choice"><button type="button" data-r="yes">${esc(t.yes_button)}</button><button type="button" data-r="no">${esc(t.no_button)}</button></div><div id="declineHint" class="decline-hint" style="display:none">${esc(t.decline_hint)}</div><input type="hidden" name="response_status" value=""><div id="freeSection" style="display:none">${companionGate}</div>${f.phone?`<div class="field"><label>${tr(L,"Telefone","Phone")}</label><input name="phone"></div>`:""}${f.dietary?`<div id="attendeeOnlyDietary" class="attendee-only" style="display:none"><div class="field"><label>${tr(L,"Restrição alimentar","Dietary restrictions")}</label><input name="dietary"></div></div>`:""}${f.notes?`<div class="field"><label>${tr(L,"Observações","Notes")}</label><textarea name="notes"></textarea></div>`:""}${f.love_message!==false?`<div class="field"><label>${esc(t.message_label)}</label><textarea name="love_message" placeholder="${esc(t.message_placeholder)}"></textarea></div>`:""}<button class="btn block large">${tr(L,"Enviar confirmação","Submit RSVP")}</button></form>`;
 const form=root.querySelector("#frf"),status=form.querySelector('[name="response_status"]'),declineHint=root.querySelector("#declineHint"),attendeeDietary=root.querySelector("#attendeeOnlyDietary"),section=root.querySelector("#freeSection"),mr=root.querySelector("#freeMembers"),companionStatus=form.querySelector('[name="has_companion"]'),companionSection=root.querySelector("#companionSection");
 const add=type=>{if(!mr)return;if(limit&&1+mr.children.length>=limit)return toast(tr(L,`Limite de ${limit} pessoa(s).`,`Limit of ${limit} people.`),true);const r=document.createElement("div");r.className="member-editor-row";r.innerHTML=`<div class="member-type-badge">${type==="child"?`🧒 ${tr(L,"Criança","Child")}`:`👤 ${tr(L,"Adulto","Adult")}`}</div><input class="fname" data-type="${type}" placeholder="${type==="child"?tr(L,"Nome completo da criança","Child's full name"):tr(L,"Nome completo do adulto","Adult's full name")}"><button type="button" class="btn danger small rm">×</button>`;if(type==="child"&&f.child_age){r.insertAdjacentHTML("beforeend",`<div class="field public-age-field"><label>${tr(L,"Idade (anos completos)","Age (completed years)")}</label><input class="fchildage" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" placeholder="0–17"></div>`)};r.querySelector(".rm").onclick=()=>r.remove();if(form.classList.contains("rsvp-v2-wizard")){r.querySelector(".fname").setAttribute("aria-label",type==="child"?tr(L,"Nome completo da criança","Child full name"):tr(L,"Nome completo do adulto","Adult full name"));r.querySelector(".rm").setAttribute("aria-label",tr(L,"Remover acompanhante","Remove companion"));if(root.closest(".rsvp-v2-art-icons")){const badge=r.querySelector(".member-type-badge");badge.textContent=type==="child"?tr(L,"Criança","Child"):tr(L,"Adulto","Adult");const icon=document.createElement("span");icon.className="rsvp-v2-art-icon rsvp-v2-icon-"+type;icon.setAttribute("aria-hidden","true");badge.prepend(icon)}r.querySelector(".fchildage")?.setAttribute("aria-label",tr(L,"Idade da criança","Child age"))}mr.append(r)};
 const adultButton=root.querySelector("#fa"),childButton=root.querySelector("#fc");if(adultButton)adultButton.onclick=()=>add("adult");if(childButton)childButton.onclick=()=>add("child");
 root.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{root.querySelectorAll("[data-c]").forEach(x=>x.classList.remove("active"));b.classList.add("active");companionStatus.value=b.dataset.c;if(companionSection){companionSection.style.display=b.dataset.c==="yes"?"":"none";companionSection.querySelectorAll("input,button").forEach(n=>n.disabled=b.dataset.c!=="yes")}});
 root.querySelectorAll("[data-r]").forEach(b=>b.onclick=()=>{root.querySelectorAll("[data-r]").forEach(x=>x.classList.remove("active"));b.classList.add("active");status.value=b.dataset.r;const yes=status.value==="yes";section.style.display=yes?"":"none";if(mr)mr.querySelectorAll("input,button").forEach(n=>n.disabled=!yes||companionStatus?.value!=="yes");if(attendeeDietary)attendeeDietary.style.display=yes?"":"none";declineHint.style.display=yes?"none":"";if(yes&&!form.classList.contains("rsvp-v2-wizard"))setTimeout(()=>{try{section.scrollIntoView({behavior:"smooth",block:"nearest"})}catch{}},80)});
 bindInvalidScroll(form);
 form.onsubmit=async ev=>{ev.preventDefault();const d=new FormData(form),primaryName=String(d.get("primary_name")||"").trim();if(!status.value){scrollToProblem(root.querySelector(".choice"));return toast(tr(L,"Escolha se você poderá comparecer.","Please choose whether you will attend."),true)}if(status.value==="yes"&&limit!==1&&!companionStatus?.value){scrollToProblem(root.querySelector("#companionChoice"));return toast(tr(L,"Informe se você vai levar acompanhante.","Please tell us whether you are bringing anyone."),true)}const companions=status.value==="yes"&&companionStatus?.value==="yes"&&mr?[...mr.querySelectorAll(".fname")].map(i=>({name:i.value.trim(),person_type:i.dataset.type,attendance_status:"yes",...(f.child_age&&i.dataset.type==="child"?{child_age:i.closest(".member-editor-row")?.querySelector(".fchildage")?.value.trim()??""}:{})})).filter(x=>x.name):[];if(f.child_age){for(const m of companions){if(m.person_type==="child"&&!Number.isInteger(parseFamilyLimit(m.child_age,{minimum:0,maximum:17}))){scrollToProblem(mr.querySelector(".fchildage"));return toast(tr(L,"Informe a idade de cada criança (0 a 17 anos).","Enter each child age (0 to 17)."),true)}}}if(status.value==="yes"&&companionStatus?.value==="yes"&&!companions.length){scrollToProblem(companionSection);return toast(tr(L,"Adicione pelo menos um acompanhante.","Add at least one companion."),true)}const members=status.value==="yes"?[{name:primaryName,person_type:"adult",attendance_status:"yes"},...companions]:[];if(limit&&members.length>limit){scrollToProblem(section);return toast(tr(L,`Limite de ${limit} pessoa(s).`,`Limit of ${limit} people.`),true)}const response=status.value;if(form.dataset.sending==="1")return;form.dataset.sending="1";const locked=[...form.querySelectorAll("button,input,textarea,select")].filter(n=>!n.disabled);locked.forEach(n=>n.disabled=true);form.setAttribute("aria-busy","true");const send=form.classList.contains("rsvp-v2-wizard")?form.querySelector(".rsvp-v2-panel:not([hidden]) button:not([type])"):null;const sendLabel=send?.textContent;const inlineError=form.querySelector(".rsvp-v2-step-error");if(inlineError)inlineError.textContent="";if(send)send.textContent=tr(L,"Enviando…","Sending…");if(preview){success(e,response,[],{root,preview:true});return}try{const r=await api(`/api/public/events/${encodeURIComponent(e.slug)}/rsvp`,{method:"POST",body:JSON.stringify({creation_request_id:creationRequestId,website:d.get("website"),primary_name:primaryName,response_status:response,members,phone:d.get("phone"),dietary:response==="yes"?d.get("dietary"):"",notes:d.get("notes"),love_message:d.get("love_message")})});if(r.waitlisted){root.innerHTML='<div class="success"><h2>Lista de espera</h2><p>'+esc(r.message)+'</p></div>';return;}success(e,response,r.qr||[],{root})}catch(x){toast(x.message,true);locked.forEach(n=>n.disabled=false);form.removeAttribute("aria-busy");if(send)send.textContent=sendLabel;if(inlineError)inlineError.textContent=tr(L,"Não foi possível enviar. Seus dados continuam preenchidos. Tente novamente.","Could not send. Your answers are preserved. Please try again.");delete form.dataset.sending}};
}
function success(e,status,qr=[],{root=document.querySelector("#publicFlow"),preview=false}={}){
 const t=safeTexts(e),a=safeAppearance(e),yes=status==="yes";
 const details=yes&&e.event_date
  ?`<div class="success-event-summary">
      <strong>${esc(fmtDateLang(e.event_date,eventLang(e)))}${e.event_time?` • ${esc(e.event_time)}`:""}</strong>
      ${a.calendar_location?`<span>${esc(a.calendar_location)}</span>`:""}
    </div>`
  :"";
 const calendar=!preview&&yes&&e.event_date
  ?`<button class="btn block" type="button" id="successCalendar">📅 ${esc(t.calendar_button)}</button>`
  :"";
 const back=!preview&&a.invitation_url
  ?`<a class="btn ghost block" href="${esc(a.invitation_url)}">← ${esc(t.back_button)}</a>`
  :"";


 root.innerHTML=`<div class="success"><div class="bubble">${yes?"✓":"♡"}</div><h2>${esc(yes?t.success_title:t.decline_title)}</h2><p>${esc(yes?t.success_message:t.decline_message)}</p>${details}<div class="success-actions">${calendar}${back}</div>${qr.length?`<div class="notice" style="margin-top:18px"><strong>QR de entrada</strong><p>Guarde seu QR para apresentar na recepção.</p>${qr.map(q=>`<div><strong>${esc(q.name)}</strong><a class="btn secondary block" href="${esc(q.url)}" target="_blank" rel="noopener">Abrir meu QR</a></div>`).join("")}</div>`:""}</div>`;


 root._libriExperience?.complete(status);
 // Optional contract for future hosts; existing invitation HTML is untouched.
 if(root._libriExperience&&!preview&&window.parent!==window&&new URLSearchParams(location.search).get("rsvpClose")==="1"&&document.referrer){try{const origin=new URL(document.referrer).origin;if(origin!=="null"){const close=document.createElement("button");close.type="button";close.className="rsvp-v2-back rsvp-v2-return";close.textContent=tr(eventLang(e),"← Voltar ao convite","← Return to invitation");close.onclick=()=>window.parent.postMessage({type:"libri:rsvp:close",version:1},origin);root.querySelector(".success-actions")?.append(close)}}catch{}}
 if(preview){const p=document.createElement("p");p.textContent=tr(eventLang(e),"Prévia: nenhuma resposta foi registrada.","Preview: no response was recorded.");root.append(p)}
 const calendarBtn=root.querySelector("#successCalendar");
 if(calendarBtn)calendarBtn.onclick=()=>openCalendarMenu(e);
}