import {mountArt,normalizeArt} from "./rsvp-art-config.js";
import {normalizeTheme} from "./rsvp-theme.js";
import {RSVP_V2_GLOBAL_ENABLED} from "./rsvp-flags.js";
// RSVP V2: contrato de dados e apresentação opt-in. Sem dependências externas.
const one=(v,options,fallback)=>options.includes(v)?v:fallback;
const number=(v,min,max,fallback)=>typeof v==="number"&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
const color=(v,fallback)=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v)?v:fallback;
const object=v=>v&&typeof v==="object"&&!Array.isArray(v)?v:{};
const url=v=>{try{const u=new URL(v);return u.protocol==="https:"&&!u.username&&!u.password&&(u.hostname==="midia.libriconvites.com.br"||(typeof location!=="undefined"&&u.origin===location.origin&&["/preview-mascot.svg","/pilot/miguel/woody-animated.webp","/pilot/miguel/woody-poster.webp"].includes(u.pathname)))?u.href:""}catch{return ""}};
export function normalizeExperience(value){
 const x=object(value);if(x.version!==2)return {version:2,enabled:false};
 const b=object(x.button),m=object(x.mascot),s=object(x.sound),e=object(x.effects),v=object(x.visual);
 return {version:2,enabled:x.enabled===true,...(x.art!==undefined?{art:normalizeArt(x.art)}:{}),...(x.theme!==undefined?{theme:normalizeTheme(x.theme)}:{}),button:{material:one(b.material,["denim","leather","wood","crystal","gold","jelly","plain"],"plain"),stitching:b.stitching===true,depth:number(b.depth,0,7,5),radius:number(b.radius,8,28,15),edge_color:color(b.edge_color,"#624b47")},
 ambient:(Array.isArray(x.ambient)?x.ambient:[]).slice(0,3).map(v=>{const a=object(v);return{type:one(a.type,["cloud","star","petal","bubble","glint"],"cloud"),count:Math.floor(number(a.count,0,8,5)),duration_seconds:number(a.duration_seconds,10,60,22),opacity:number(a.opacity,0,.8,.4)}}),
 mascot:{enabled:m.enabled===true,source:url(m.source),poster:url(m.poster),size:number(m.size,60,140,104),reaction:one(m.reaction,["bounce","sway"],"bounce"),placement:one(m.placement,["default","seated"],"default"),seat_overlap:number(m.seat_overlap,20,70,48),logo_width:number(m.logo_width,120,240,190)},
 sound:{enabled:s.enabled===true,click:one(s.click,["toy_click","chime","wood","bubble"],"toy_click"),volume:number(s.volume,0,.3,.15)},
 effects:{particle:one(e.particle,["star","petal","bubble","none"],"none"),polish:e.polish===true},visual:{enabled:v.enabled===true,glow_color:color(v.glow_color,"#ffffff"),typeface:one(v.typeface,["rounded","serif","modern","system"],"system"),surface:one(v.surface,["paper","wood","fabric","gold","crystal","pearl","minimal"],"paper"),lighting:v.lighting!==false,parallax:v.parallax!==false,icons:v.icons!==false,ticket:v.ticket!==false,reveal:v.reveal!==false},texts:Object.fromEntries(["attendance","name","companions","finish"].map(k=>[k,typeof x.texts?.[k]==="string"?x.texts[k].trim().slice(0,100):""])),progress:{style:one(x.progress?.style,["stars","dots"],"dots")}};
}
export function mountExperience(root,event){
 if(!RSVP_V2_GLOBAL_ENABLED)return null;
 const x=normalizeExperience(event.appearance_settings?.experience);
 if(!x.enabled||event.rsvp_mode!=="free"||!root)return null;
 const page=root.closest(".public-page"),card=root.closest(".public-card");
 if(!page||!card)return null;
 page.classList.add("rsvp-v2","rsvp-v2-"+x.button.material);if(x.button.stitching)page.classList.add("rsvp-v2-stitched");if(x.effects.polish)page.classList.add("rsvp-v2-polished");if(x.visual.enabled){page.classList.add("rsvp-v2-art","rsvp-v2-font-"+x.visual.typeface,"rsvp-v2-surface-"+x.visual.surface);for(const k of ["lighting","parallax","icons","ticket","reveal"])if(x.visual[k])page.classList.add("rsvp-v2-art-"+k);const a=event.appearance_settings||{};page.style.setProperty("--rsvp-art-ink",color(a.text_color,"#24446d"));page.style.setProperty("--rsvp-art-card",color(a.card_color,"#fffdf3"));page.style.setProperty("--rsvp-art-accent",color(a.button_color,"#2c609a"));page.style.setProperty("--rsvp-art-bg",color(a.background_color,"#d7edfc"));page.style.setProperty("--rsvp-art-glow",x.visual.glow_color);}
 page.style.setProperty("--v2-depth",x.button.depth+"px");page.style.setProperty("--v2-radius",x.button.radius+"px");page.style.setProperty("--v2-edge",x.button.edge_color);
 const el=(tag,cls)=>{const n=document.createElement(tag);n.className=cls;return n};
 const hero=el("header","rsvp-v2-hero"),copy=el("div","rsvp-v2-hero-copy");
 const logo=card.querySelector(".public-event-logo");if(logo)hero.append(logo);
 for(const node of [...card.children]){if(node.matches(".eyebrow,h1,.date,p,.chip"))copy.append(node)}hero.append(copy);card.insertBefore(hero,root);
 const artConfig=normalizeArt(event.appearance_settings?.experience?.art);const toy=artConfig.enabled&&artConfig.compatibility_toyroom;if(toy){if(logo){const brand=el("div","rsvp-v2-monogram");logo.alt=event.title||"";brand.append(logo);card.insertBefore(brand,hero);card.classList.add("rsvp-v2-has-logo")}page.classList.add("rsvp-v2-toyroom");const decor=el("div","rsvp-v2-toys");decor.setAttribute("aria-hidden","true");for(const letter of ["A","B","C"]){const cube=el("span","rsvp-v2-cube");cube.textContent=letter;decor.append(cube)}for(const item of ["cactus","star-ball","rocket","horseshoe"]){const img=el("img","rsvp-v2-prop rsvp-v2-prop-"+item);img.fetchPriority="low";img.src="/toy-assets/"+item+".webp";img.alt="";img.decoding="async";decor.append(img)}page.append(decor);}
 if(x.visual.enabled&&x.visual.lighting){const glow=el("div","rsvp-v2-art-glow");glow.setAttribute("aria-hidden","true");page.prepend(glow)}
 const sky=el("div","rsvp-v2-sky");sky.setAttribute("aria-hidden","true");page.prepend(sky);
 let count=0;for(const a of x.ambient)for(let i=0;i<a.count&&count<18;i++,count++){
 const p=el("span",a.type==="cloud"?"rsvp-v2-cloud":a.type==="glint"?"rsvp-v2-glint":"rsvp-v2-float");
 p.textContent=a.type==="cloud"||a.type==="glint"?"":({star:"✦",petal:"❀",bubble:"○"}[a.type]);if(x.visual.enabled&&x.visual.parallax){p.classList.add(i%2?"rsvp-v2-depth-near":"rsvp-v2-depth-far")}
 for(const [k,v] of Object.entries({"--top":(8+(a.type==="glint"?count:i)*21%82)+"%","--left":(8+(a.type==="glint"?count:i)*31%80)+"%","--size":(a.type==="cloud"?96+i*37%52:a.type==="glint"?2+count*5%8:12+i*7%15)+"px","--opacity":a.opacity*(.78+(i%3)*.10),"--duration":a.duration_seconds+i*1.8+"s","--delay":-(i+1)*a.duration_seconds/Math.max(1,a.count)+"s"}))p.style.setProperty(k,String(v));sky.append(p);
 }
 let mascot=null,timer;
 if(x.mascot.enabled&&(x.mascot.source||x.mascot.poster)){
 mascot=el("div","rsvp-v2-mascot");mascot.setAttribute("aria-hidden","true");mascot.style.setProperty("--v2-mascot-size",x.mascot.size+"px");const img=el("img","rsvp-v2-idle");img.alt="";img.decoding="async";img.fetchPriority="low";const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;img.src=reduce?(x.mascot.poster||""):(x.mascot.source||x.mascot.poster);if(reduce&&!x.mascot.poster)mascot.hidden=true;
 img.onerror=()=>{if(x.mascot.poster&&img.src!==x.mascot.poster)img.src=x.mascot.poster;else mascot.hidden=true};if(x.mascot.source.endsWith("/woody-animated.webp"))mascot.classList.add("rsvp-v2-mascot-animated");mascot.append(img);hero.append(mascot);hero.classList.add("has-mascot");card.classList.add("rsvp-v2-has-mascot");
 if(!toy&&x.mascot.placement==="seated"){page.classList.add("rsvp-v2-seated");page.style.setProperty("--seat-overlap",x.mascot.seat_overlap+"px");page.style.setProperty("--seat-logo-width",x.mascot.logo_width+"px");}
 }
 const art=mountArt(page,card,root,event.appearance_settings?.experience?.art);
 const en=event.appearance_settings?.interface_language==="en";
 let enabled=x.sound.enabled,ctx;
 try{if(sessionStorage.getItem("libri-rsvp-v2-sound")==="off")enabled=false}catch{}
 // Short damped acoustic transients instead of descending electronic beeps.
 const tone=(kind="click")=>{
  if(!enabled||!x.sound.volume)return;
  try{
   const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
   ctx=ctx||new A();ctx.resume().catch(()=>{});
   const rate=ctx.sampleRate,duration=kind==="success"?(x.effects.polish?.42:.28):kind==="medal"?.16:.075;
   const buffer=ctx.createBuffer(1,Math.ceil(rate*duration),rate),out=buffer.getChannelData(0);
   const elegant=x.sound.click==="chime";
   for(let i=0;i<out.length;i++){
    const t=i/rate;
    if(kind==="success"){
     const note=(start,f)=>{const u=t-start;return u<0?0:Math.min(1,u/.006)*Math.exp(-u/0.052)*(Math.sin(2*Math.PI*f*u)+.22*Math.sin(2*Math.PI*f*2.01*u))};
     out[i]=.32*note(0,elegant?659:523)+.26*note(.064,elegant?880:659)+(x.effects.polish?.20*note(.14,elegant?1047:784):0);
    }else if(kind==="medal"){
     const env=Math.min(1,t/.008)*Math.exp(-t/.043);out[i]=.22*env*(Math.sin(2*Math.PI*784*t)+.18*Math.sin(2*Math.PI*1568*t));
    }else{
     const f=elegant?850:220;
     const env=Math.min(1,t/.002)*Math.exp(-t/(elegant?.018:.012));
     out[i]=env*(.48*Math.sin(2*Math.PI*f*t)+.13*Math.sin(2*Math.PI*f*1.72*t)+(Math.random()*2-1)*.06*Math.exp(-t/.004));
    }
   }
   const player=ctx.createBufferSource(),gain=ctx.createGain();player.buffer=buffer;gain.gain.value=Math.min(.12,x.sound.volume*.65);player.connect(gain);gain.connect(ctx.destination);player.start();
  }catch{}
 };
 // R5: sound effects on tap only; the invitation owns the music controls.
 const react=(kind)=>{if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 if(mascot&&x.mascot.placement!=="seated"&&!mascot.classList.contains("rsvp-v2-mascot-animated")){clearTimeout(timer);mascot.classList.remove("rsvp-v2-bounce","rsvp-v2-sway","rsvp-v2-celebrate");void mascot.offsetWidth;mascot.classList.add(kind==="success"?"rsvp-v2-celebrate":kind==="neutral"||x.mascot.reaction==="sway"?"rsvp-v2-sway":"rsvp-v2-bounce");timer=setTimeout(()=>mascot.classList.remove("rsvp-v2-bounce","rsvp-v2-sway","rsvp-v2-celebrate"),750)}
 if(toy){const prop=page.querySelector(kind==="success"?".rsvp-v2-prop-rocket":".rsvp-v2-prop-star-ball");if(kind!=="neutral"&&prop){prop.animate(kind==="success"?[{transform:"translateY(0) rotate(12deg)",opacity:1,offset:0},{transform:"translateY(4px) rotate(12deg)",opacity:1,offset:.12},{transform:"translate(20px,-85vh) rotate(8deg)",opacity:0,offset:1}]:[{transform:"translateY(0) rotate(0)"},{transform:"translateY(-18px) rotate(15deg)"},{transform:"translateY(0) rotate(0)"}],{duration:kind==="success"?1050:420,easing:"ease-out",fill:kind==="success"?"forwards":"none"})}}if(kind!=="success"||(x.effects.particle==="none"&&!art?.config.final.particle))return;card.querySelectorAll(".rsvp-v2-spark").forEach(n=>n.remove());for(let i=0;i<(art?.config.final.particle?art.config.final.particle_count:(x.effects.polish?12:9));i++){const p=el("span","rsvp-v2-spark");p.textContent={star:"★",petal:"❀",bubble:"○"}[x.effects.particle]||"";if(art?.config.final.particle){p.classList.add("rsvp-v2-custom-particle");p.style.backgroundImage="url("+JSON.stringify(art.config.final.particle)+")";}p.setAttribute("aria-hidden","true");p.style.setProperty("--x",Math.cos(i*2.4)*(art?.config.final.particle?art.config.final.particle_radius:85)+"px");p.style.setProperty("--y",Math.sin(i*2.4)*(art?.config.final.particle?art.config.final.particle_radius:65)+"px");if(x.effects.polish){p.style.setProperty("--spark-delay",(i%3)*35+"ms");p.style.setProperty("--size",(14+i%4*3)+"px")}if(toy){const medal=root.querySelector(".success .bubble");if(medal){const m=medal.getBoundingClientRect(),c=card.getBoundingClientRect();p.style.left=(m.left+m.width/2-c.left)+"px";p.style.top=(m.top+m.height/2-c.top)+"px"}}card.append(p);setTimeout(()=>p.remove(),1050)}
 };
 root.addEventListener("click",ev=>{const b=ev.target.closest("button");if(!b||b.disabled)return;tone();if(b.dataset.r)art?.reaction(b.dataset.r);if(b.dataset.c)art?.reaction("companion_"+b.dataset.c);if(b.dataset.r)react(b.dataset.r==="yes"?"advance":"neutral")},true);
 const viewport=window.visualViewport;let keyboardTimer;const editable=()=>root.contains(document.activeElement)&&document.activeElement.matches("input:not([type=hidden]):not([type=checkbox]):not([type=radio]),textarea");const keyboard=()=>{clearTimeout(keyboardTimer);const active=editable();page.classList.toggle("rsvp-v2-editing",active);if(!active)return;keyboardTimer=setTimeout(()=>{if(!editable())return;const field=document.activeElement,box=field.getBoundingClientRect(),height=viewport?.height||window.innerHeight,top=viewport?.offsetTop||0;if(box.bottom>top+height-65||box.top<top+12)field.scrollIntoView({block:"center",behavior:"auto"})},160)};if(x.effects.polish){root.addEventListener("focusin",keyboard);root.addEventListener("focusout",keyboard);viewport?.addEventListener("resize",keyboard,{passive:true});window.addEventListener("resize",keyboard,{passive:true})}
 const controller={art,polish:x.effects.polish,medal(){if(toy)tone("medal")},advance(positive){art?.reaction("advance");react(positive?"advance":"neutral")},complete(status){page.dataset.rsvpStep="done";page.classList.toggle("rsvp-v2-confirmed",status==="yes");art?.complete(status);if(status==="yes"){tone("success");react("success")}else react("neutral")},destroy(){art?.destroy();clearTimeout(timer);clearTimeout(keyboardTimer);root.removeEventListener("focusin",keyboard);root.removeEventListener("focusout",keyboard);viewport?.removeEventListener("resize",keyboard);window.removeEventListener("resize",keyboard);if(ctx&&ctx.state!=="closed")ctx.close().catch(()=>{});document.removeEventListener("visibilitychange",visibility);observer?.disconnect()}};
 const visibility=()=>{page.classList.toggle("rsvp-v2-paused",document.hidden||!page.isConnected)};
 document.addEventListener("visibilitychange",visibility);
 const observer=typeof IntersectionObserver==="function"?new IntersectionObserver(entries=>{page.classList.toggle("rsvp-v2-paused",document.hidden||!entries[0]?.isIntersecting)}):null;
 observer?.observe(page);
 mountWizard(root,event,controller,x.progress.style);if(x.visual.enabled&&x.visual.icons){for(const [id,kind] of [["fa","adult"],["fc","child"]]){const button=root.querySelector("#"+id);if(button){button.textContent=button.textContent.replace(/^\s*＋\s*/,"");const icon=el("span","rsvp-v2-art-icon rsvp-v2-icon-"+kind);icon.setAttribute("aria-hidden","true");button.prepend(icon)}}}
 art?.buttons();art?.enter();return controller;
}

const xText=(event,key,fallback)=>normalizeExperience(event.appearance_settings?.experience).texts?.[key]||fallback;
function mountWizard(root,event,controller,progressStyle){
 const form=root.querySelector("#frf"),name=form?.querySelector("#fp"),choice=form?.querySelector(".choice"),companions=form?.querySelector("#freeSection"),decline=form?.querySelector("#declineHint");
 if(!form||!name||!choice||!companions||!decline)return;
 const nameField=name.closest(".field");if(!nameField)return;
 const en=event.appearance_settings?.interface_language==="en",tr=(pt,enText)=>en?enText:pt;
 const nodes=[...form.children],limit=Number(event.max_people_per_rsvp||0)||null;
 const make=(tag,cls,txt)=>{const n=document.createElement(tag);n.className=cls;if(txt)n.textContent=txt;return n};
 const panels=[xText(event,"name",tr("Qual é o seu nome?","What's your name?")),xText(event,"attendance",tr("Você vem celebrar?","Will you celebrate with us?")),xText(event,"companions",tr("Quem vem com você?","Who is coming with you?")),xText(event,"finish",tr("Tudo pronto?","Ready to send?"))].map(title=>{const p=make("section","rsvp-v2-panel");const h=make("h2","rsvp-v2-step-title",title);h.tabIndex=-1;p.append(h);return p});
 panels[0].append(nameField);panels[1].append(choice);panels[2].append(companions);panels[3].append(decline);
 for(const n of nodes){if([nameField,choice,companions,decline].includes(n)||n.matches('input[type="hidden"]')||n.querySelector('[name="website"]'))continue;panels[3].append(n)}
 const duplicateLabel=nameField.querySelector("label");if(duplicateLabel){duplicateLabel.textContent=tr("Nome completo","Full name");duplicateLabel.htmlFor=name.id;duplicateLabel.classList.add("rsvp-v2-name-label")}
 const gateTitle=companions.querySelector(".members-editor > h3");if(gateTitle)gateTitle.classList.add("rsvp-v2-gate-title");
 const progress=make("div","rsvp-v2-progress");progress.setAttribute("role","status");form.prepend(progress);
 const status=form.querySelector('[name="response_status"]'),companionChoice=companions.querySelector('[name="has_companion"]');
 let step=0,previousStep=-1,editingCompanions=false;const gate=companions.querySelector("#companionChoice"),editor=companions.querySelector("#companionSection"),companionTitle=panels[2].querySelector("h2");const syncCompanions=()=>{if(!gate||!editor)return;gate.hidden=editingCompanions;editor.hidden=!editingCompanions;companionTitle.textContent=editingCompanions?tr("Quem vem com você?","Who is coming with you?"):xText(event,"companions",tr("Vai levar alguém?","Will you bring anyone?"));panels[2].querySelector("[data-wizard=next]").hidden=!editingCompanions;};const scene=root.closest(".public-page");const available=()=>status.value==="no"||limit===1?[0,1,3]:[0,1,2,3];
 const nav=(p,action,label,secondary=false)=>{const b=make("button",secondary?"rsvp-v2-back":"btn block large",label);b.type="button";b.dataset.wizard=action;p.append(b);return b};
 nav(panels[0],"next",tr("Continuar","Continue"));nav(panels[1],"back",tr("← Voltar","← Back"),true);
 nav(panels[2],"next",tr("Continuar","Continue"));nav(panels[2],"back",tr("← Voltar","← Back"),true);
 nav(panels[3],"back",tr("← Voltar","← Back"),true);
 const summary=make("div","rsvp-v2-review");const summaryLabel=make("strong","",tr("Sua resposta","Your response"));const summaryNames=make("div","rsvp-v2-review-names");const edit=make("button","rsvp-v2-review-edit",tr("Corrigir","Edit"));edit.type="button";edit.dataset.wizard="review-edit";summary.append(summaryLabel,summaryNames,edit);panels[3].insertBefore(summary,panels[3].children[1]||null);const error=make("p","rsvp-v2-step-error");error.setAttribute("role","alert");form.append(...panels,error);
 const show=(focus=false)=>{const oldHeight=root.getBoundingClientRect().height;syncCompanions();const direction=step>=previousStep?1:-1;const motion=focus&&!matchMedia("(prefers-reduced-motion: reduce)").matches;form.querySelectorAll(".rsvp-v2-exit-ghost").forEach(n=>n.remove());if(motion&&controller.polish&&previousStep>=0&&previousStep!==step){const old=panels[previousStep],r=old.getBoundingClientRect(),fr=form.getBoundingClientRect();if(r.width&&r.height){const ghost=old.cloneNode(true);ghost.className="rsvp-v2-exit-ghost";ghost.inert=true;ghost.setAttribute("aria-hidden","true");ghost.querySelectorAll("[id],[name]").forEach(n=>{n.removeAttribute("id");n.removeAttribute("name")});ghost.querySelectorAll("input,textarea,button,select").forEach(n=>n.disabled=true);Object.assign(ghost.style,{position:"absolute",left:(r.left-fr.left)+"px",top:(r.top-fr.top)+"px",width:r.width+"px",pointerEvents:"none",zIndex:"1"});form.append(ghost);ghost.animate([{opacity:.35,transform:"translateX(0)"},{opacity:0,transform:"translateX("+(-direction*12)+"px)"}],{duration:145,easing:"ease-out"}).finished.then(()=>ghost.remove(),()=>ghost.remove())}}if(scene){scene.dataset.rsvpStep=String(step);scene.dataset.rsvpCompanions=editingCompanions?"editor":"choice";}controller.art?.update(String(step));if(step===3){const attending=status.value==="yes";const names=[name.value.trim(),...(attending&&companionChoice?.value==="yes"?[...companions.querySelectorAll(".fname")].map(n=>n.value.trim()).filter(Boolean):[])];summaryLabel.textContent=attending?tr("Presença de "+names.length+" pessoa(s)","Attending: "+names.length):tr("Não poderá comparecer","Unable to attend");summaryNames.replaceChildren(...names.map(n=>make("div","",n)));const msg=panels[3].querySelector("[name=love_message]");if(msg){const label=msg.closest(".field")?.querySelector("label");if(label)label.textContent=tr("Recadinho (opcional)","Message (optional)");}if(!attending)panels[3].querySelector("h2").textContent=tr("Quer deixar um recadinho?","Would you like to leave a message?");else panels[3].querySelector("h2").textContent=xText(event,"finish",tr("Tudo pronto?","Ready to send?"));}const all=available();panels.forEach((p,i)=>p.hidden=i!==step);error.textContent="";progress.replaceChildren(...all.map(i=>{const earned=i<step;const v=make("span",earned?"on":i===step?"current":"",progressStyle==="stars"?"★":"●");if(earned&&i===previousStep&&previousStep<step)v.classList.add("rsvp-v2-earned");v.setAttribute("aria-hidden","true");controller.art?.progress(v);return v}));progress.setAttribute("aria-label",tr("Etapa ","Step ")+(all.indexOf(step)+1)+tr(" de "," of ")+all.length);if(previousStep>=0&&step>previousStep)controller.medal();previousStep=step;const send=panels[3].querySelector("button:not([type])");if(send)send.textContent=status.value==="no"?tr("Enviar resposta","Send response"):tr("Confirmar presença","Confirm attendance");if(focus){if(motion&&controller.polish){root.getAnimations().filter(a=>a.id==="rsvp-card-resize").forEach(a=>a.cancel());const h=root.getBoundingClientRect().height;if(Math.abs(h-oldHeight)>4){const anim=root.animate([{height:oldHeight+"px"},{height:h+"px"}],{duration:180,easing:"ease-out"});anim.id="rsvp-card-resize"}}if(motion)panels[step].animate(controller.polish?[{opacity:.12,transform:"translateX("+(direction*12)+"px)"},{opacity:1,transform:"translateX(0)"}]:[{opacity:.15,transform:"translateY(4px)"},{opacity:1,transform:"translateY(0)"}],{duration:260,easing:"ease-out"});panels[step].querySelector("h2").focus({preventScroll:true});root.closest(".public-card")?.scrollTo({top:0,behavior:"auto"});root.closest(".public-page")?.scrollTo({top:0,behavior:"auto"})}};
 const fail=(message,field)=>{error.textContent=message;field?.focus();return false};
 const validate=()=>{
 if(step===0&&!name.value.trim())return fail(tr("Informe seu nome completo.","Enter your full name."),name);
 if(step===2&&status.value==="yes"&&limit!==1){
 if(!companionChoice?.value)return fail(tr("Informe se você vai levar acompanhante.","Tell us whether you are bringing anyone."),companions.querySelector("button"));
 if(companionChoice.value==="yes"){
 const names=[...companions.querySelectorAll(".fname")];if(!names.length)return fail(tr("Adicione pelo menos um acompanhante.","Add at least one companion."),companions.querySelector("#fa"));
 const blank=names.find(i=>!i.value.trim());if(blank)return fail(tr("Preencha o nome ou remova o campo.","Enter a name or remove the field."),blank);
 if(event.extra_fields?.child_age){const age=[...companions.querySelectorAll(".fchildage")].find(i=>!/^[0-9]{1,2}$/.test(i.value.trim())||Number(i.value)>17);if(age)return fail(tr("Informe a idade da criança (0 a 17).","Enter the child's age (0 to 17)."),age)}
 }}
 return true};
 const next=()=>{if(!validate())return;const all=available();step=all[Math.min(all.length-1,all.indexOf(step)+1)];show(true);controller.advance(status.value!=="no")};
 form.addEventListener("click",ev=>{const b=ev.target.closest("button");if(!b)return;if(b.dataset.r&&step===1){editingCompanions=false;step=available()[2];show(true)}else if(b.dataset.c&&step===2){if(b.dataset.c==="no"){editingCompanions=false;next()}else{editingCompanions=true;show(true)}}else if(b.dataset.wizard==="review-edit"){step=0;editingCompanions=false;show(true)}else if(b.dataset.wizard==="next")next();else if(b.dataset.wizard==="back"){if(step===2&&editingCompanions){editingCompanions=false;show(true);return}const all=available();step=all[Math.max(0,all.indexOf(step)-1)];if(step===2)editingCompanions=companionChoice?.value==="yes";show(true)}});
 form.addEventListener("submit",ev=>{if(step!==3){ev.preventDefault();ev.stopImmediatePropagation();if(step===0||(step===2&&editingCompanions))next()}},true);
 form.classList.add("rsvp-v2-wizard");show();
}
