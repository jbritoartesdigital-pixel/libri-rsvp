// Public RSVP V2: real public files, local fake API, no production access.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
const artifact=resolve('.artifacts/rsvp-v2');mkdirSync(artifact,{recursive:true});
const preset=JSON.parse(readFileSync('examples/rsvp-v2-brinquedos.json','utf8'));
const payloads=[];let failNext=false,waitlist=false;
const event={...preset,id:'fixture',slug:'teste',title:'Festa de teste',event_date:'2027-06-01',status:'active',accepting_rsvp:true,rsvp_mode:'free',background_type:'none',max_people_per_rsvp:4,extra_fields:{child_age:true,dietary:true,love_message:true}};
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;
 const send=(status,body,ct='application/json; charset=utf-8')=>{res.writeHead(status,{'content-type':ct,'cache-control':'no-store'});res.end(body)};
 if(p==='/api/public/events/teste'||p==='/api/public/events/piloto-infantil')return send(200,JSON.stringify({event}));
 if(p==='/api/public/events/teste/rsvp'&&req.method==='POST'){
  let body='';for await(const chunk of req)body+=chunk;payloads.push(JSON.parse(body));
  if(failNext){failNext=false;return send(503,JSON.stringify({error:'Falha fictícia'}))}
  return send(200,JSON.stringify(waitlist?{waitlisted:true,message:'Aguardando vaga'}:{ok:true,qr:[]}));
 }
 if(p==='/frame')return send(200,'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><iframe title="RSVP" style="width:100%;height:720px;border:0" src="/e/teste?embed=1"></iframe>','text/html');
 if(p.startsWith('/api/'))return send(501,JSON.stringify({error:'Fixture only'}));
 const path=p.startsWith('/e/')?'/index.html':p;
 if(path.includes('..')||!/^\/[a-zA-Z0-9_./-]+$/.test(path))return send(404,'not found','text/plain');
 try{return send(200,readFileSync((path==='/convite-miguel.html'||path.startsWith('/pilot/miguel/')?'tests/fixtures':'public')+path),mime[extname(path)]||'application/octet-stream')}catch{return send(404,'not found','text/plain')}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const base='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({channel:'chrome',headless:true});
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'pt-BR',reducedMotion:'reduce'});
 await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith(base+'/'))return r.continue();const m=u.match(/^https:\/\/midia\.libriconvites\.com\.br\/pilot\/miguel\/(woody-(?:animated|poster)\.webp)$/);if(m)return r.fulfill({status:200,contentType:'image/webp',body:readFileSync('tests/fixtures/pilot/miguel/'+m[1])});return r.abort()});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const panel=scope=>scope.locator('.rsvp-v2-panel:visible');
 const next=scope=>panel(scope).locator('[data-wizard=next]').click();
 const submit=scope=>panel(scope).locator('button:not([type])').click();
 async function open(){await page.goto(base+'/e/teste');await page.locator('.rsvp-v2-wizard').waitFor()}
 event.appearance_settings.logo_url='/pilot/miguel/monogram.webp';
 event.appearance_settings.experience.mascot={enabled:true,source:'https://midia.libriconvites.com.br/pilot/miguel/woody-animated.webp',poster:'https://midia.libriconvites.com.br/pilot/miguel/woody-poster.webp',size:112,reaction:'bounce'};
 await open();
 for(const file of ['woody-animated','woody-poster']){
 const dims=await page.evaluate(async file=>{const i=new Image();i.src='/pilot/miguel/'+file+'.webp';await i.decode();return [i.naturalWidth,i.naturalHeight]},file);assert.deepEqual(dims,[366,600]);}
 const animated=await page.request.get(base+'/pilot/miguel/woody-animated.webp');assert.ok((await animated.body()).includes(Buffer.from('ANIM')));
 assert.equal(await page.locator('.rsvp-v2-polished').count(),1);assert.equal(await page.locator('.rsvp-v2-art.rsvp-v2-surface-paper').count(),1);
 await page.locator('.rsvp-v2-monogram img').evaluate(im=>im.decode());
 assert.equal(await page.locator('.rsvp-v2-monogram img').evaluate(im=>im.naturalWidth),461);
 assert.match(await panel(page).locator('[data-wizard=next]').evaluate(b=>getComputedStyle(b).borderImageSource),/button-denim\.webp/);
 for(const name of ['button-denim','button-red','button-wood','button-leather']){const img=await page.evaluate(async name=>{const i=new Image();i.src='/toy-assets/ui/'+name+'-wide.webp';await i.decode();return [i.naturalWidth,i.naturalHeight]},name);assert.ok(img[0]>=430&&img[0]/img[1]>3.4);}
 assert.equal(await page.locator('.rsvp-v2-sound').count(),0);
 for(const name of ["block-a","block-b","block-c","cactus","cloud-01","cloud-02","cowboy-hat","horseshoe","rocket","sheriff-star","sparkle","star-ball"]){
 const response=await page.request.get(base+'/toy-assets/'+name+'.webp');assert.equal(response.status(),200);assert.equal((await response.body()).subarray(8,12).toString(),'WEBP');
 const dims=await page.evaluate(async name=>{const im=new Image();im.src='/toy-assets/'+name+'.webp';await im.decode();return [im.naturalWidth,im.naturalHeight]},name);
 assert.ok(dims[0]>=220&&dims[1]>=170,'Original-resolution asset '+name+': '+dims.join('x'));
 }
 assert.equal(await page.locator('.rsvp-v2-hat').count(),0);
 const mascot=await page.locator('.rsvp-v2-mascot-animated').boundingBox();assert.ok(mascot&&mascot.width>=90&&mascot.height>=145&&mascot.x+mascot.width<=391);
 const formBox=await page.locator('#publicFlow').boundingBox();assert.ok(formBox&&formBox.width>=245&&formBox.height>=264&&formBox.height<304);assert.ok(Math.abs(mascot.x-(formBox.x+formBox.width)+12)<=2);
 await page.screenshot({path:artifact+'/01-entrada.png',animations:'disabled'});
 assert.equal(await panel(page).locator('#fp').isVisible(),true);await next(page);
 assert.match(await page.locator('.rsvp-v2-step-error').textContent(),/nome/i);
 await panel(page).locator('#fp').fill('Convidado fictício');await next(page);
 const stepTwoBox=await page.locator('#publicFlow').boundingBox();assert.ok(Math.abs(stepTwoBox.y-formBox.y)<2);await panel(page).locator('[data-wizard=back]').click();assert.equal(await panel(page).locator('#fp').inputValue(),'Convidado fictício');await next(page);
 assert.match(await panel(page).locator('[data-r=yes]').evaluate(b=>getComputedStyle(b).borderImageSource),/button-red\.webp/);
 assert.match(await panel(page).locator('[data-r=no]').evaluate(b=>getComputedStyle(b).borderImageSource),/button-wood\.webp/);
 await panel(page).locator('[data-r=yes]').click();
 assert.equal(await panel(page).locator('[data-wizard=next]').isVisible(),false);await panel(page).locator('[data-c=no]').click();await panel(page).locator('button:not([type])').waitFor();await panel(page).locator('[data-wizard=back]').click();
 assert.match(await panel(page).locator('[data-c=yes]').evaluate(b=>getComputedStyle(b).borderImageSource),/button-leather\.webp/);
 await panel(page).locator('[data-c=yes]').click();assert.equal(await panel(page).locator('#companionChoice').isVisible(),false);assert.equal(await panel(page).locator('#fa .rsvp-v2-art-icon').count(),1);assert.equal(await panel(page).locator('[data-wizard=next]').isVisible(),true);await panel(page).locator('#fc').click();
 await panel(page).locator('.fname').fill('Criança fictícia');await panel(page).locator('.fchildage').fill('18');await next(page);
 assert.match(await page.locator('.rsvp-v2-step-error').textContent(),/idade/i);
 await panel(page).locator('.fchildage').fill('5');await next(page);assert.match(await panel(page).locator('.rsvp-v2-review').textContent(),/Criança fictícia/);
 await page.screenshot({path:artifact+'/02-finalizar.png',animations:'disabled'});
 failNext=true;await submit(page);await page.waitForFunction(()=>document.querySelector('#frf')?.dataset.sending!=='1');
 assert.equal(payloads.length,1);await submit(page);await page.locator('#publicFlow .success').waitFor();
 assert.equal(payloads.length,2);assert.equal(payloads[0].creation_request_id,payloads[1].creation_request_id);assert.equal(payloads[1].members.length,2);assert.equal(String(payloads[1].members[1].child_age),'5');
 assert.match(await page.locator('#successCalendar').evaluate(b=>getComputedStyle(b).borderImageSource),/button-wood\.webp/);
 await page.screenshot({path:artifact+'/03-confirmado.png',animations:'disabled'});
 await page.goto(base+'/convite-miguel.html');await page.locator('#openRsvp').click();const modalFrame=page.frameLocator('#rsvpFrame');await modalFrame.locator('.rsvp-v2-wizard').waitFor();assert.equal(await page.locator('#modalRsvp').isVisible(),true);assert.equal(await page.locator('#rsvpFrame').getAttribute('src'),'/e/piloto-infantil?embed=1&rev=14');await page.screenshot({path:artifact+'/04-modal.png',animations:'disabled'});await modalFrame.locator('#fp').focus();await page.setViewportSize({width:390,height:450});await modalFrame.locator('#fp').fill('Teste de teclado');assert.equal(await modalFrame.locator('.rsvp-v2-editing').count(),1);await next(modalFrame);await panel(modalFrame).locator('[data-r=yes]').waitFor();await page.setViewportSize({width:390,height:844});await page.locator('#closeRsvp').click();assert.equal(await page.locator('#modalRsvp').isVisible(),false);assert.equal(await page.locator('#rsvpFrame').getAttribute('src'),null);
 await page.goto(base+'/frame');const frame=page.frameLocator('iframe');await frame.locator('.rsvp-v2-wizard').waitFor();
 await panel(frame).locator('#fp').fill('Recusa fictícia');await next(frame);await panel(frame).locator('[data-r=no]').click();assert.equal(await panel(frame).locator('#freeSection').count(),0);await submit(frame);await frame.locator('#publicFlow .success').waitFor();assert.equal(payloads[2].response_status,'no');assert.deepEqual(payloads[2].members,[]);
 waitlist=true;event.max_people_per_rsvp=1;await open();await panel(page).locator('#fp').fill('Individual fictício');await next(page);await panel(page).locator('[data-r=yes]').click();await submit(page);await page.getByText('Lista de espera',{exact:true}).waitFor();assert.equal(payloads[3].members.length,1);
 event.max_people_per_rsvp=4;const independent=JSON.parse(JSON.stringify(event.appearance_settings));event.appearance_settings.experience.art.layers=[{src:'/toy-assets/sparkle.webp',plane:'front',mobile:{x:90,y:10,width:10,height:10},desktop:{x:85,y:20,width:12,height:12},steps:['0']}];event.appearance_settings.experience.art.frame={src:'/toy-assets/ui/button-wood.webp',slice:65,edge:8};event.appearance_settings.experience.visual.surface='gold';event.appearance_settings.experience.visual.typeface='serif';await open();assert.equal(await page.locator('.rsvp-v2-art.rsvp-v2-surface-gold.rsvp-v2-font-serif').count(),1);assert.equal(await page.locator('.rsvp-v2-custom-layer:visible').count(),1);assert.equal(await page.locator('.rsvp-v2-custom-frame').count(),1);assert.equal(await page.locator('.rsvp-v2-custom-progress').count(),4);await panel(page).locator('#fp').fill('Camadas fictícias');await next(page);assert.equal(await page.locator('.rsvp-v2-custom-layer:visible').count(),0);event.appearance_settings=independent;
 event.appearance_settings.experience.enabled=false;await page.goto(base+'/e/teste');await page.locator('#frf').waitFor();assert.equal(await page.locator('.rsvp-v2-wizard').count(),0);assert.deepEqual(errors,[]);
 console.log('RSVP V2: public renderer, mobile, iframe, validation, retry, waitlist, legacy passed');
 await ctx.close();
}finally{await browser?.close();await new Promise(ok=>server.close(ok))}
