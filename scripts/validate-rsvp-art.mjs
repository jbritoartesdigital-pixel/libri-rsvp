import {readFileSync,existsSync} from "node:fs";
import {resolve} from "node:path";
import {validateArt} from "../public/rsvp-art-config.js";
const files=process.argv.slice(2);if(!files.length){console.error("Uso: node scripts/validate-rsvp-art.mjs evento.json");process.exit(1)}
let failed=false;
for(const file of files){try{const data=JSON.parse(readFileSync(file,"utf8"));const art=data.appearance_settings?.experience?.art;const r=validateArt(art);for(const w of r.warnings)console.warn(file,w);for(const asset of r.assets){if(asset.startsWith("/")){if(!existsSync(resolve("public",asset.slice(1))))r.errors.push("Imagem ausente: "+asset)}else{try{const res=await fetch(asset,{method:"GET",signal:AbortSignal.timeout(10000)});const type=res.headers.get("content-type")||"";if(!res.ok||!type.startsWith("image/"))r.errors.push("Imagem indisponível: "+asset);await res.body?.cancel()}catch{r.errors.push("Imagem inacessível: "+asset)}}}if(r.errors.length){failed=true;console.error(file,r.errors.join("\n"))}else console.log(file,"OK:",r.assets.length,"imagens, "+r.warnings.length+" avisos")}catch(e){failed=true;console.error(file,e.message)}}
if(failed)process.exitCode=1;
