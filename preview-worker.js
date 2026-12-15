// Isolated visual pilot. No database, storage, real events or production API.
import toy from './examples/rsvp-v2-brinquedos.json';
import elegant from './examples/rsvp-v2-elegante.json';
import classic from './examples/piloto-classico.json';
import cinematic from './examples/piloto-cinematografico.json';
const eventFor=(slug,origin)=>{
 const isToy=slug==='piloto-infantil',preset=isToy?toy:slug==='piloto-classico'?classic:slug==='piloto-cinematografico'?cinematic:elegant;
 return {...preset,id:'preview-only',slug,title:isToy?'Miguel, 5 anos':'Uma celebração especial',event_date:'2027-06-01',event_time:'16:00',rsvp_mode:'free',status:'active',accepting_rsvp:true,background_type:'none',max_people_per_rsvp:4,extra_fields:{child_age:true,love_message:true},appearance_settings:{...preset.appearance_settings,logo_url:isToy?origin+'/pilot/miguel/monogram.webp':origin+'/preview-monogram.svg',experience:{...preset.appearance_settings.experience,mascot:isToy?{enabled:true,source:origin+'/pilot/miguel/woody-animated.webp',poster:origin+'/pilot/miguel/woody-poster.webp',size:112,reaction:'bounce'}:preset.appearance_settings.experience.mascot}}};
};
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
export default {async fetch(request,env){
 const url=new URL(request.url),p=url.pathname;
 const match=p.match(/^\/api\/public\/events\/(piloto-infantil|piloto-elegante|piloto-classico|piloto-cinematografico)(\/rsvp)?$/);
 if(match){
  if(!match[2]&&request.method==='GET')return json({event:eventFor(match[1],url.origin)});
  if(match[2]&&request.method==='POST')return json({ok:true,qr:[]});
  return json({error:'Método indisponível'},405);
 }
 if(p.startsWith('/api/'))return json({error:'Ambiente de prévia: nenhum dado real disponível.'},404);
 if(request.method!=='GET'&&request.method!=='HEAD')return json({error:'Método indisponível'},405);
 if(p==='/'||p==='/piloto')url.pathname='/rsvp-v2-preview.html';
 else if(/^\/e\/(piloto-infantil|piloto-elegante|piloto-classico|piloto-cinematografico)\/?$/.test(p))url.pathname='/index.html';
 else if(p.startsWith('/e/'))return new Response('Evento inexistente',{status:404});
 const response=await env.ASSETS.fetch(new Request(url,request));
 const headers=new Headers(response.headers);headers.set('X-Robots-Tag','noindex, nofollow');headers.set('Cache-Control','no-store');
 return new Response(response.body,{status:response.status,headers});
}};