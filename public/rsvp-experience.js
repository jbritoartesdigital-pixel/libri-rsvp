// RSVP V2: contrato de dados e apresentação opt-in. Sem dependências externas.
const one=(v,options,fallback)=>options.includes(v)?v:fallback;
const number=(v,min,max,fallback)=>typeof v==="number"&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
const color=(v,fallback)=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v)?v:fallback;
const object=v=>v&&typeof v==="object"&&!Array.isArray(v)?v:{};
const url=v=>{try{const u=new URL(v);return u.protocol==="https:"&&!u.username&&!u.password&&u.hostname==="midia.libriconvites.com.br"?u.href:""}catch{return ""}};
export function normalizeExperience(value){
 const x=object(value);if(x.enabled!==true||x.version!==2)return {version:2,enabled:false};
 const b=object(x.button),m=object(x.mascot),s=object(x.sound),e=object(x.effects);
 return {version:2,enabled:true,button:{material:one(b.material,["denim","leather","wood","crystal","gold","jelly","plain"],"plain"),stitching:b.stitching===true,depth:number(b.depth,0,7,5),radius:number(b.radius,8,28,15),edge_color:color(b.edge_color,"#624b47")},
 ambient:(Array.isArray(x.ambient)?x.ambient:[]).slice(0,3).map(v=>{const a=object(v);return{type:one(a.type,["cloud","star","petal","bubble"],"cloud"),count:Math.floor(number(a.count,0,8,5)),duration_seconds:number(a.duration_seconds,10,60,22),opacity:number(a.opacity,0,.8,.4)}}),
 mascot:{enabled:m.enabled===true,source:url(m.source),poster:url(m.poster),size:number(m.size,60,140,104),reaction:one(m.reaction,["bounce","sway"],"bounce")},
 sound:{enabled:s.enabled===true,click:one(s.click,["toy_click","chime","wood","bubble"],"toy_click"),volume:number(s.volume,0,.3,.15)},
 effects:{particle:one(e.particle,["star","petal","bubble","none"],"none")},progress:{style:one(x.progress?.style,["stars","dots"],"dots")}};
}
export function mountExperience(root,event){
 const x=normalizeExperience(event.appearance_settings?.experience);
 if(!x.enabled||event.rsvp_mode!=="free"||!root)return null;
 const page=root.closest(".public-page"),card=root.closest(".public-card");
 if(!page||!card)return null;
 page.classList.add("rsvp-v2","rsvp-v2-"+x.button.material);if(x.button.stitching)page.classList.add("rsvp-v2-stitched");
 page.style.setProperty("--v2-depth",x.button.depth+"px");page.style.setProperty("--v2-radius",x.button.radius+"px");page.style.setProperty("--v2-edge",x.button.edge_color);
 const el=(tag,cls)=>{const n=document.createElement(tag);n.className=cls;return n};
 const sky=el("div","rsvp-v2-sky");sky.setAttribute("aria-hidden","true");page.prepend(sky);
 let count=0;for(const a of x.ambient)for(let i=0;i<a.count&&count<18;i++,count++){
 const p=el("span",a.type==="cloud"?"rsvp-v2-cloud":"rsvp-v2-float");
 p.textContent=a.type==="cloud"?"":({star:"✦",petal:"❀",bubble:"○"}[a.type]);
 for(const [k,v] of Object.entries({"--top":(8+i*21%82)+"%","--left":(8+i*31%80)+"%","--size":(a.type==="cloud"?65+i*31%90:14+i*7%18)+"px","--opacity":a.opacity*(.65+(i%3)*.16),"--duration":a.duration_seconds+i*3+"s","--delay":-(i+1)*a.duration_seconds/Math.max(1,a.count)+"s"}))p.style.setProperty(k,String(v));sky.append(p);
 }
 let mascot=null,timer;
 if(x.mascot.enabled&&(x.mascot.source||x.mascot.poster)){
 mascot=el("div","rsvp-v2-mascot");mascot.setAttribute("aria-hidden","true");mascot.style.setProperty("--v2-mascot-size",x.mascot.size+"px");const img=el("img","rsvp-v2-idle");img.alt="";img.src=x.mascot.source||x.mascot.poster;
 img.onerror=()=>{if(x.mascot.poster&&img.src!==x.mascot.poster)img.src=x.mascot.poster;else mascot.hidden=true};mascot.append(img);card.insertBefore(mascot,root);
 }
 const en=event.appearance_settings?.interface_language==="en";
 let enabled=x.sound.enabled,ctx;
 try{if(sessionStorage.getItem("libri-rsvp-v2-sound")==="off")enabled=false}catch{}
 const tone=(kind="click")=>{if(!enabled||!x.sound.volume)return;try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return;ctx=ctx||new A();ctx.resume().catch(()=>{});const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain(),f=kind==="success"?1050:({toy_click:580,chime:1150,wood:240,bubble:710}[x.sound.click]);o.type=x.sound.click==="chime"?"sine":"triangle";o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.72,t+.09);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(x.sound.volume*.23,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+.13);o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.14)}catch{}};
 if(x.sound.enabled){const sound=el("button","rsvp-v2-sound");sound.type="button";const update=()=>{sound.textContent=enabled?"♪":"×";sound.setAttribute("aria-pressed",String(enabled));sound.setAttribute("aria-label",enabled?(en?"Mute effects":"Silenciar efeitos"):(en?"Enable effects":"Ativar efeitos"))};update();sound.onclick=()=>{enabled=!enabled;try{sessionStorage.setItem("libri-rsvp-v2-sound",enabled?"on":"off")}catch{}update();if(enabled)tone()};card.prepend(sound)}
 const react=(kind)=>{if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 if(mascot){clearTimeout(timer);mascot.classList.remove("rsvp-v2-bounce","rsvp-v2-sway","rsvp-v2-celebrate");void mascot.offsetWidth;mascot.classList.add(kind==="success"?"rsvp-v2-celebrate":kind==="neutral"||x.mascot.reaction==="sway"?"rsvp-v2-sway":"rsvp-v2-bounce");timer=setTimeout(()=>mascot.classList.remove("rsvp-v2-bounce","rsvp-v2-sway","rsvp-v2-celebrate"),750)}
 if(kind==="neutral"||x.effects.particle==="none")return;card.querySelectorAll(".rsvp-v2-spark").forEach(n=>n.remove());for(let i=0;i<(kind==="success"?9:4);i++){const p=el("span","rsvp-v2-spark");p.textContent={star:"★",petal:"❀",bubble:"○"}[x.effects.particle];p.setAttribute("aria-hidden","true");p.style.setProperty("--x",Math.cos(i*2.4)*85+"px");p.style.setProperty("--y",Math.sin(i*2.4)*65+"px");card.append(p);setTimeout(()=>p.remove(),750)}
 };
 root.addEventListener("click",ev=>{const b=ev.target.closest("button");if(!b||b.disabled)return;tone();if(b.dataset.r)react(b.dataset.r==="yes"?"advance":"neutral");else if(b.dataset.c)react(b.dataset.c==="yes"?"advance":"neutral")});
 return{advance(positive){react(positive?"advance":"neutral")},complete(status){if(status==="yes"){tone("success");react("success")}else react("neutral")}};
}
