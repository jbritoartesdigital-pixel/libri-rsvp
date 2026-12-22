// V2 visual override: never changes event rules or original appearance.
import {validateArt,artAsset} from "./rsvp-art-config.js";
import {RSVP_V2_GLOBAL_ENABLED} from "./rsvp-flags.js";
const obj=v=>v&&typeof v==="object"&&!Array.isArray(v)?v:{};
const colors=["background_color","card_color","text_color","muted_color","button_color","button_text_color","overlay_color"];
const numbers={overlay_opacity:[0,.9],card_opacity:[.45,1],card_blur:[0,30],card_radius:[8,44]};
const enums={font_style:["elegant","classic","modern","delicate","playful"],card_style:["solid","glass","soft"],background_position:["top","center","bottom"],background_x:["left","center","right"],card_width:["narrow","medium","wide"]};
const texts=["eyebrow","intro","yes_button","no_button","message_label","message_placeholder","success_title","success_message","decline_title","decline_message","decline_hint","name_label","calendar_button","back_button"];
const mediaUrl=v=>{try{const u=new URL(v);return u.protocol==="https:"&&u.hostname==="midia.libriconvites.com.br"&&!u.username&&!u.password&&!u.port&&/\.(webp|png|jpg|jpeg|avif|mp4|webm)$/i.test(u.pathname)?u.href:""}catch{return ""}};
const image=v=>{const s=mediaUrl(v);return s&&/\.(webp|png|jpg|jpeg|avif)(?:[?#]|$)/i.test(s)?s:""};
export function normalizeTheme(value){
 const v=obj(value),a=obj(v.appearance_settings),t=obj(v.public_texts),appearance_settings={},public_texts={};
 for(const k of colors)if(typeof a[k]==="string"&&/^#[0-9a-f]{6}$/i.test(a[k]))appearance_settings[k]=a[k];
 for(const [k,[min,max]] of Object.entries(numbers))if(typeof a[k]==="number"&&Number.isFinite(a[k])&&a[k]>=min&&a[k]<=max)appearance_settings[k]=a[k];
 for(const [k,values] of Object.entries(enums))if(values.includes(a[k]))appearance_settings[k]=a[k];
 for(const k of ["logo_url","cover_url"])if(image(a[k])||a[k]==="")appearance_settings[k]=image(a[k]);
 for(const k of texts)if(typeof t[k]==="string")public_texts[k]=t[k].trim().slice(0,k.includes("message")||k==="intro"?500:120);
 const bg=v.background_type,background_image_url=image(v.background_image_url),video=mediaUrl(v.background_video_url),background_video_url=video&&/\.(mp4|webm)(?:[?#]|$)/i.test(video)?video:"";
 return {appearance_settings,public_texts,...(bg==="none"||bg==="image"&&background_image_url||bg==="video"&&background_video_url?{background_type:bg}:{}),...(background_image_url?{background_image_url}:{}),...(background_video_url?{background_video_url}:{})};
}
export function applyRsvpTheme(event){
 if(!RSVP_V2_GLOBAL_ENABLED)return event;
 const x=event?.appearance_settings?.experience;if(event?.rsvp_mode!=="free"||event.accepting_rsvp===false||x?.version!==2||x.enabled!==true||!x.theme)return event;
 const t=normalizeTheme(x.theme);
 return {...event,...(t.background_type?{background_type:t.background_type}:{}),...(t.background_image_url?{background_image_url:t.background_image_url}:{}),...(t.background_video_url?{background_video_url:t.background_video_url}:{}),appearance_settings:{...event.appearance_settings,...t.appearance_settings},public_texts:{...event.public_texts,...t.public_texts}};
}
export function themeReferences(value,url){return value&&typeof value==="object"&&Object.values(value).some(v=>v===url||themeReferences(v,url))}
export function assetNames(value,depth=0){if(depth>14)throw Error("JSON muito aninhado");if(typeof value==="string"&&value.startsWith("asset:"))return [value.slice(6)];if(value&&typeof value==="object")return Object.values(value).flatMap(v=>assetNames(v,depth+1));return []}
const resolveAliases=(value,media,depth=0)=>{if(depth>14)throw Error("JSON muito aninhado");if(typeof value==="string"&&value.startsWith("asset:")){const name=value.slice(6),matches=media.filter(m=>m.original_name===name&&!m.deleted_at);if(matches.length!==1)throw Error(matches.length?"Nome duplicado: "+name:"Envie o arquivo: "+name);return matches[0].public_url}if(Array.isArray(value))return value.map(v=>resolveAliases(v,media,depth+1));if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).filter(([k])=>!["__proto__","prototype","constructor"].includes(k)).map(([k,v])=>[k,resolveAliases(v,media,depth+1)]));return value};
export function prepareTheme(raw,media=[],normalizeExperience){
 const v=resolveAliases(raw,media),ap=obj(v.appearance_settings),experience=obj(ap.experience);
 if(experience.version!==undefined&&experience.version!==2)throw Error("Versão de experiência incompatível.");
 const flat={...v,appearance_settings:Object.fromEntries(Object.entries(ap).filter(([k])=>k!=="experience"))};
 const source=experience.theme?obj(experience.theme):flat,theme=normalizeTheme(source);
 for(const [k,val] of Object.entries(obj(source.appearance_settings))){if(k==="experience"||["interface_language","invitation_url","calendar_location","calendar_end_time"].includes(k))continue;if(!(k in theme.appearance_settings)||typeof val==="number"&&theme.appearance_settings[k]!==val)throw Error("Aparência inválida: "+k)}
 if(source.background_type!==undefined&&source.background_type!==theme.background_type)throw Error("Informe o arquivo de fundo correspondente.");
 const art=validateArt(experience.art);if(art.errors.length)throw Error(art.errors.join("\n"));
 const owned=new Set(media.filter(m=>!m.deleted_at).map(m=>m.public_url));
 for(const src of [...art.assets,experience.mascot?.source,experience.mascot?.poster,theme.appearance_settings.logo_url,theme.appearance_settings.cover_url,theme.background_image_url,theme.background_video_url])if(src&&src.startsWith("https://midia.libriconvites.com.br/")&&!owned.has(src))throw Error("Mídia não consta no evento: "+src);
 for(const k of ["source","poster"])if(experience.mascot?.[k]&&!image(experience.mascot[k]))throw Error("Imagem de personagem inválida: "+k);
 return {experience:normalizeExperience({...experience,version:2,enabled:true,theme}),warnings:art.warnings,assets:art.assets};
}
export function visualPatch(current,experience){return {appearance_settings:{...current.appearance_settings,experience}}}
