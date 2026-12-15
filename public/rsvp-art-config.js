// Independent event art controls. No arbitrary CSS, HTML or executable JSON.
const obj=v=>v&&typeof v==="object"&&!Array.isArray(v)?v:{};
const num=(v,min,max,d)=>typeof v==="number"&&Number.isFinite(v)?Math.min(max,Math.max(min,v)):d;
const pick=(v,choices,d)=>choices.includes(v)?v:d;
const steps=["0","1","2","3","done","confirmed","declined"];
const actions=["next","yes","no","companion_yes","companion_no","submit","calendar","adult","child","back"];
const motions=["none","fade","rise","pop","sway","float","pulse"];
const reactions=["advance","yes","no","companion_yes","companion_no","success","decline"];
export const artAsset=v=>{
 if(typeof v!=="string"||v.length>500)return "";
 if(/^\/(?:toy-assets|pilot|rsvp-assets)\/[a-zA-Z0-9_/-]+\.(?:webp|png|jpg|jpeg|svg)$/i.test(v)&&!v.includes("//"))return v;
 try{const u=new URL(v);return u.protocol==="https:"&&u.hostname==="midia.libriconvites.com.br"&&!u.username&&!u.password&&!u.port&&/\.(?:webp|png|jpg|jpeg|svg)$/i.test(u.pathname)?u.href:""}catch{return ""}
};
const motion=v=>{const a=obj(v);return {type:pick(a.type,motions,"none"),duration:num(a.duration,120,4000,450),delay:num(a.delay,0,2000,0)}};
const geometry=(v,d={x:50,y:50,width:18,height:18})=>{const a=obj(v);return {x:num(a.x,0,100,d.x),y:num(a.y,0,100,d.y),width:num(a.width,2,100,d.width),height:num(a.height,2,100,d.height)}};
const skin=v=>{const a=obj(v);return {src:artAsset(a.src),slice:num(a.slice,1,200,65),edge:num(a.edge,2,30,13),color:typeof a.color==="string"&&/^#[0-9a-f]{6}$/i.test(a.color)?a.color:""}};
export function normalizeArt(value){
 const a=obj(value),entry=obj(a.entry),progress=obj(a.progress),final=obj(a.final);
 return {enabled:a.enabled===true,compatibility_toyroom:a.compatibility_toyroom===true,
 layers:(Array.isArray(a.layers)?a.layers:[]).slice(0,16).map((v,i)=>{const l=obj(v),g=geometry(l.mobile);return {id:"layer-"+i,src:artAsset(l.src),poster:artAsset(l.poster),plane:pick(l.plane,["background","behind","front"],"background"),mobile:g,desktop:geometry(l.desktop,g),steps:Array.isArray(l.steps)?l.steps.filter(s=>steps.includes(String(s))).map(String):[],opacity:num(l.opacity,0,1,1),entry:motion(l.entry),idle:motion(l.idle),reactions:Object.fromEntries(reactions.map(k=>[k,motion(obj(l.reactions)[k])]))}}).filter(l=>l.src),
 buttons:Object.fromEntries(actions.map(k=>[k,skin(obj(a.buttons)[k])])),frame:skin(a.frame),
 progress:{src:artAsset(progress.src),current_src:artAsset(progress.current_src),complete_src:artAsset(progress.complete_src),size:num(progress.size,14,36,19)},
 entry:Object.fromEntries(["monogram","card"].map(k=>[k,motion(entry[k])])),
 final:{badge:artAsset(final.badge),decline_badge:artAsset(final.decline_badge),badge_size:num(final.badge_size,56,140,88),badge_entry:motion(final.badge_entry),particle:artAsset(final.particle),particle_count:Math.round(num(final.particle_count,0,18,12)),particle_radius:num(final.particle_radius,20,110,65)}};
}
export function validateArt(value){
 const a=obj(value),errors=[],warnings=[],assets=new Set();
 const checkAsset=(v,p,required=false)=>{if(v===undefined||v===""){if(required)errors.push(p+": imagem obrigatória");return}const s=artAsset(v);if(!s)errors.push(p+": caminho de imagem inválido");else assets.add(s)};
 const bounded=(v,min,max,p)=>{if(v!==undefined&&(typeof v!=="number"||!Number.isFinite(v)||v<min||v>max))errors.push(p+": deve estar entre "+min+" e "+max)};
 const checkMotion=(v,p)=>{if(v===undefined)return;const m=obj(v);if(!motions.includes(m.type))errors.push(p+".type: movimento inválido");bounded(m.duration,120,4000,p+".duration");bounded(m.delay,0,2000,p+".delay")};
 const checkSkin=(v,p)=>{if(v===undefined)return;const s=obj(v);if(s.src===""&&s.slice!==undefined&&s.edge!==undefined)return;checkAsset(s.src,p+".src",true);bounded(s.slice,1,200,p+".slice");bounded(s.edge,2,30,p+".edge");if(s.color!==undefined&&!/^#[0-9a-f]{6}$/i.test(s.color))errors.push(p+".color: cor inválida")};
 if(a.enabled!==true)return {errors,warnings,assets:[]};
 if(a.layers!==undefined&&(!Array.isArray(a.layers)||a.layers.length>16))errors.push("layers: máximo de 16 camadas");
 for(const [i,l] of (Array.isArray(a.layers)?a.layers:[]).entries()){
  const p="layers["+i+"]";if(!l||typeof l!=="object"){errors.push(p+": objeto obrigatório");continue}checkAsset(l.src,p+".src",true);checkAsset(l.poster,p+".poster");
  if(l.plane!==undefined&&!["background","behind","front"].includes(l.plane))errors.push(p+".plane: camada inválida");
  if(l.steps!==undefined&&(!Array.isArray(l.steps)||l.steps.some(s=>!steps.includes(String(s)))))errors.push(p+".steps: etapa inválida");
  bounded(l.opacity,0,1,p+".opacity");checkMotion(l.entry,p+".entry");checkMotion(l.idle,p+".idle");
  for(const [k,v] of Object.entries(obj(l.reactions))){if(!reactions.includes(k))errors.push(p+".reactions."+k+": ação inválida");checkMotion(v,p+".reactions."+k)}
  for(const k of ["mobile","desktop"]){if(l[k]===undefined)continue;const g=obj(l[k]);for(const n of ["x","y"])bounded(g[n],0,100,p+"."+k+"."+n);for(const n of ["width","height"])bounded(g[n],2,100,p+"."+k+"."+n);const q=geometry(g);if(q.x-q.width/2<0||q.x+q.width/2>100||q.y-q.height/2<0||q.y+q.height/2>100)warnings.push(p+"."+k+": borda excede área; posição será limitada");}
 }
 for(const [k,v] of Object.entries(obj(a.buttons))){if(!actions.includes(k))errors.push("buttons."+k+": ação inválida");checkSkin(v,"buttons."+k)}checkSkin(a.frame,"frame");
 for(const k of ["src","current_src","complete_src"])checkAsset(obj(a.progress)[k],"progress."+k);bounded(obj(a.progress).size,14,36,"progress.size");
 for(const [k,v] of Object.entries(obj(a.entry))){if(!["monogram","card"].includes(k))errors.push("entry."+k+": alvo inválido");checkMotion(v,"entry."+k)}
 for(const k of ["badge","decline_badge","particle"])checkAsset(obj(a.final)[k],"final."+k);bounded(obj(a.final).badge_size,56,140,"final.badge_size");bounded(obj(a.final).particle_count,0,18,"final.particle_count");bounded(obj(a.final).particle_radius,20,110,"final.particle_radius");checkMotion(obj(a.final).badge_entry,"final.badge_entry");
 return {errors,warnings,assets:[...assets]};
}
const reduce=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
const cssUrl=s=>"url("+JSON.stringify(s)+")";
const frames={fade:[{opacity:0},{opacity:1}],rise:[{opacity:0,transform:"translateY(8px)"},{opacity:1,transform:"none"}],pop:[{opacity:0,transform:"scale(.9)"},{opacity:1,transform:"scale(1.04)"},{opacity:1,transform:"none"}],sway:[{transform:"none"},{transform:"rotate(5deg)"},{transform:"none"}],float:[{transform:"none"},{transform:"translateY(-6px)"},{transform:"none"}],pulse:[{transform:"none"},{transform:"scale(1.04)"},{transform:"none"}]};
const play=(node,m,loop=false)=>{if(!node||reduce()||!frames[m?.type])return null;return node.animate(frames[m.type],{duration:m.duration,delay:m.delay,easing:"ease-in-out",iterations:loop?Infinity:1})};
function artSkin(node,s){if(!node||!s?.src)return;node.classList.add("rsvp-v2-custom-skin");node.style.setProperty("border",s.edge+"px solid transparent","important");node.style.setProperty("border-image",cssUrl(s.src)+" "+s.slice+" fill / "+s.edge+"px / 0 stretch","important");node.style.setProperty("background","none","important");if(s.color)node.style.setProperty("color",s.color,"important")}
export function mountArt(page,card,root,raw){
 const a=normalizeArt(raw);if(!a.enabled)return null;
 const layers=[],timers=[],animations=[];const keep=a=>{if(a)animations.push(a);return a};
 const start=(node,m)=>keep(play(node,m));
 const update=(step)=>{for(const l of layers){const visible=!l.cfg.steps.length||l.cfg.steps.includes(step)||step==="confirmed"&&l.cfg.steps.includes("done")||step==="declined"&&l.cfg.steps.includes("done");if(l.node.hidden&&visible)start(l.img,l.cfg.entry);l.node.hidden=!visible;l.idle?.[visible?"play":"pause"]()}};
 for(const cfg of a.layers){const n=document.createElement("div");n.className="rsvp-v2-custom-layer rsvp-v2-plane-"+cfg.plane;n.setAttribute("aria-hidden","true");n.dataset.artLayer=cfg.id;n.hidden=true;for(const mode of ["mobile","desktop"])for(const k of ["x","y","width","height"])n.style.setProperty("--art-"+mode+"-"+k,cfg[mode][k]+"%");n.style.opacity=cfg.opacity;const im=document.createElement("img");im.alt="";im.decoding="async";im.fetchPriority="low";im.src=reduce()&&cfg.poster?cfg.poster:cfg.src;im.onerror=()=>{if(cfg.poster&&im.getAttribute("src")!==cfg.poster)im.src=cfg.poster;else n.style.display="none"};n.append(im);(cfg.plane==="background"?page:card).append(n);layers.push({cfg,node:n,img:im,idle:keep(play(im,cfg.idle,true))})}
 if(a.frame.src){root.classList.add("rsvp-v2-custom-frame");root.style.setProperty("--art-frame",cssUrl(a.frame.src));root.style.setProperty("--art-frame-slice",String(a.frame.slice));root.style.setProperty("--art-frame-edge",a.frame.edge+"px")}
 const selectors={next:"[data-wizard=next]",yes:"[data-r=yes]",no:"[data-r=no]",companion_yes:"[data-c=yes]",companion_no:"[data-c=no]",submit:".rsvp-v2-panel button:not([type]),.rsvp-v2-panel button[type=submit]",calendar:"#successCalendar",adult:"#fa",child:"#fc",back:"[data-wizard=back]"};
 const buttons=()=>{for(const [k,sel] of Object.entries(selectors))root.querySelectorAll(sel).forEach(n=>artSkin(n,a.buttons[k]))};
 const progress=node=>{const s=node.classList.contains("on")?a.progress.complete_src||a.progress.src:node.classList.contains("current")?a.progress.current_src||a.progress.src:a.progress.src;if(s){node.classList.add("rsvp-v2-custom-progress");node.style.setProperty("background-image",cssUrl(s),"important");node.style.setProperty("width",a.progress.size+"px","important");node.style.setProperty("height",a.progress.size+"px","important")}};
 const reaction=kind=>{for(const l of layers)if(!l.node.hidden){const m=l.cfg.reactions[kind];if(m?.type!=="none"){l.idle?.pause();const anim=start(l.img,m);if(anim)anim.finished.then(()=>{if(!l.node.hidden)l.idle?.play()},()=>{})}}};
 const complete=status=>{update(status==="yes"?"confirmed":"declined");buttons();const badge=root.querySelector(".success .bubble"),src=status==="yes"?a.final.badge:a.final.decline_badge;if(badge&&src){badge.classList.add("rsvp-v2-custom-badge");badge.style.setProperty("background",cssUrl(src)+" center/contain no-repeat","important");badge.style.setProperty("width",a.final.badge_size+"px","important");badge.style.setProperty("height",a.final.badge_size+"px","important");start(badge,a.final.badge_entry)}reaction(status==="yes"?"success":"decline")};
 return {config:a,update,buttons,progress,reaction,complete,enter(){start(card.querySelector(".rsvp-v2-monogram")||card.querySelector(".public-event-logo"),a.entry.monogram);start(root,a.entry.card)},destroy(){for(const a of animations)a.cancel();for(const t of timers)clearTimeout(t);for(const l of layers)l.node.remove()}};
}
