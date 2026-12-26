 'use strict';
const {catalog,fit,exclude,models,outside,types}=JSON.parse(document.getElementById("vehicle-data").textContent);
const partKinds=Object.keys(types);
const urlType=partKinds.find(id=>types[id].slug===new URL(location.href).searchParams.get('type'));
let category=urlType||'CAF';

const $=id=>document.getElementById(id), esc=v=>String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])), uniq=a=>[...new Set(a)],item=k=>catalog.find(p=>p.sku===k),unknown='Other / not sure';
const timeIn=(y,span)=>{let [lo,hi]=span.split('–');return span.endsWith('+')?y>=parseInt(span):+y>=+lo&&+y<=+(hi||lo)};
const pretty=txt=>txt.replace(/(\d\d\d\d)–(\d\d)(\d\d)/g,'$1–$3').replace(/–$/,' (start year)');
const normalize=t=>t.trim().toUpperCase().replace(/[\s–—-]/g,'');
function partMatch(text,kind=category){
 const n=normalize(text);
 if(!n)return null;
 const hits=catalog.filter(p=>p.category===kind&&[p.sku,p.gtin,...p.refs].filter(Boolean).some(z=>normalize(z)===n));
 return hits.length===1?hits[0]:null;
}
function matchCabin([make,model,y,trim]){
 let r=fit.find(v=>v[1]===make&&v[2]===model&&v[3]===+y&&v[5]===trim);
 if(r)return {kind:'pending',sku:r[0],series:r[4],id:r[6]};
 const alias={'2 Series Coupe':'2 Series','4 Series Coupe':'4 Series','4 Series Gran Coupe':'4 Series','4 Series Cabriolet':'4 Series','M4 Coupe':'M4','M4 Cabriolet':'M4'};
 r=exclude.find(v=>v[1]===make&&v[2]===(alias[model]||model)&&!(model==='4 Series Gran Coupe'&&y<2015)&&timeIn(y,v[3]));
 if(r)return {kind:'excluded',sku:r[0],series:r[4],id:r[5],range:pretty(r[3])};
 r=models.find(v=>v[1]===make&&v[2]===model&&timeIn(y,v[3]));
 if(r)return {kind:'reference',sku:r[0],series:r[4],note:r[5]};
 return {kind:'unknown'}
}
// Only explicitly approved fitment rules can produce results.
const rules={CAF:matchCabin};
const selectPart=(vehicle,kind=category)=>Object.hasOwn(rules,kind)?rules[kind](vehicle):{kind:'planned'};
let extraAnswers=[];

let active=null,number='',choice=null,tab='car',compare='';
function carName(){if(!active)return '';const [a,m,y,t]=active;return [y,a,m,t===unknown||t===m?'':t.startsWith(m+' ')?t.slice(m.length):t].filter(Boolean).join(' ')}
function clearCar(){compare='';active=null;number='';choice=null;tab='car';extraAnswers=[]}
function setCar(v){
 active=v;number='';choice=selectPart(v);tab='car';
 if(compare&&choice.sku!==partMatch(compare)?.sku)choice={kind:'mismatch',sku:partMatch(compare)?.sku};
}
function numberSearch(v){
 compare='';number=v;active=null;tab='part';
 const product=partMatch(v);
 choice=product?{kind:'number',sku:product.sku}:{kind:rules[category]?'unknown':'planned'};
}
const opts=(values,v,blank)=>`<option value="">${blank}</option>`+uniq(values).map(s=>`<option ${s==v?'selected':''}>${esc(s)}</option>`).join('');
const fleet=[...fit,...exclude,...models,['','BMW','iX3'],...Object.entries(outside).flatMap(([make,names])=>names.map(m=>['',make,m]))];
const years=Array.from({length:25},(_,i)=>2027-i);
function update(c=0,p=[]){
 if(!c){$('year').innerHTML=opts(years,p[2],'Year');$('make').innerHTML=opts(uniq(fleet.map(z=>z[1])).sort().concat(unknown),p[0],'Make')}
 let a=$('make').value,y=+$('year').value;
 if(c<2){$('model').disabled=!a;$('model').innerHTML=opts(fleet.filter(z=>z[1]===a&&!['2 Series','4 Series','M4'].includes(z[2])).map(z=>z[2]).sort().concat(unknown),p[1],'Model')}
 let m=$('model').value,ts=fit.filter(z=>z[1]===a&&z[2]===m&&z[3]===y).map(z=>z[5]);
 if(m==='X3'&&y>=2018&&y<=2024){ts.push('sDrive30i');if(y>=2020)ts.push('xDrive30e')}
 if(m==='X3'&&y>=2025)ts.push('30 xDrive');
 let sel=p[3]||(!ts.length&&m?unknown:'');if(p[3]&&p[3]!==unknown)ts.push(p[3]);
 $('trim').innerHTML=opts(ts.concat(unknown),sel,'Trim');$('trim').disabled=!(m&&y);
}
function tip(c){
 if(c.kind==='planned')return 'No vehicle matches or products are published for this category yet. You can ask about future coverage.';

 if(c.kind==='unknown'&&active&&outside[active[0]]?.includes(active[1]))return 'The '+active[0]+' '+active[1]+' is outside the current vehicle list for '+(active[0]==='BMW'?'VT-CAF-2001C1':'VT-CAF-2002C1')+'. Please send your original part number for a manual check.';
 if(c.kind==='mismatch')return 'We cannot link this number to the vehicle you selected. Please confirm both before ordering.';
 if(c.kind==='number'){
  let p=item(c.sku),j=p.refs.findIndex(t=>normalize(t)===normalize(number));
  if(j>=0&&((p.sku==='VT-CAF-2001C1'&&j===2)||(p.sku==='VT-CAF-2002C1'&&j>=3)))return 'This is a cross-reference only. Check the original equipment and filter housing with support before ordering.';
  return 'The number appears in our catalogue. Check the year, trim and original equipment before choosing a filter.'
 }
 if(c.kind==='excluded')return `This filter does not fit the ${c.series} generation (${c.range}). If your vehicle is an import or has a different body code, ask us to check it.`;
 if(c.kind==='reference')return 'This entry covers the model and year only. Ask us to verify the trim, original number and equipment.'+(c.note?' Check this condition too — '+c.note+'.':'');
 if(c.kind==='unknown')return active?'We have no confirmed match for this combination. Please check with us before using a part listed for another trim or year.':'We could not verify that number. Check the suffix or ask us to help identify the part.';
 if(['V13','V14'].includes(c.id)&&+active[2]===2015)return 'For this 2015 model, check the build date, climate control equipment and the full original part number, including any suffix.';
 if(c.id==='B09'&&+active[2]===2026)return 'Please confirm the edition and original part number before ordering.';
 if(c.id==='B05'&&+active[2]===2019)return 'Check that this is a G20 sedan. The Touring and Gran Turismo use different body codes.';
 return 'Your trim is listed. Confirm the original filter number and climate control equipment with us before ordering.'
}


const page=document.body.dataset.page,base=document.body.dataset.base,hash=location.hash.slice(1),installing=page==='install';
const partURL=p=>base+'parts/'+p.sku.toLowerCase()+'/';
// Four-digit links from the first site are cabin-only aliases, never identifiers.
const byLink=value=>item(/^\d{4}$/.test(value)?'VT-CAF-'+value+'C1':value);
const oldPaths={fit:'fitment/',catalogue:'products/',install:'guides/',story:'our-story/',support:'support/',F:'fitment/',S:'support/'};
if(page==='home'){
 const oldProduct=hash.startsWith('product/')&&byLink(hash.split('/')[1]);
 if(Object.hasOwn(oldPaths,hash)) location.replace(base+oldPaths[hash]);
 if(oldProduct)location.replace(partURL(oldProduct));
}
const burger=$('burger');
function menu(on){burger.setAttribute('aria-expanded',String(on));$('nav').classList.toggle('open',on)}
burger.onclick=()=>menu(!$('nav').classList.contains('open'));
document.querySelectorAll('a[href="#finder"]').forEach(link=>link.addEventListener('click',()=>{
  $(tab==='car'?(rules[category]?'year':'ask-year'):'number')?.focus({preventScroll:true});
 }));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('nav').classList.contains('open')){menu(false);burger.focus()}});
document.addEventListener('click',e=>{if(!e.target.closest('header')||e.target.closest('nav a'))menu(false)});
const requested=/^(part|check)-/.test(hash)?byLink(hash.replace(/^[^-]+-/,'')):null;
const keyName='veritrim-multi-fit-v1';
const typeQuery=()=>'?type='+types[category].slug;
function updateLinks(){
 const contextual=page.startsWith('family-')||page.startsWith('guide-')||installing||item(page)||$('part-type');
 if(!contextual)return;
 // Carry the category on direct links, without putting personal details in URLs.
 for(const a of document.querySelectorAll('a[href]')){
  const link=new URL(a.href);
  if(link.origin!==location.origin||!link.pathname.endsWith('/support/')||link.hash==='#returns')continue;
  link.search=typeQuery();
  if(item(page)&&!link.hash.startsWith('#part-'))link.hash='part-'+page;
  a.href=link.href;
 }
 if(page.startsWith('family-')||page.startsWith('guide-')){
  const a=document.querySelector('#nav a[href*="fitment/"]');
  if(a)a.search=typeQuery();
 }
}
function persist(){
 try{
  if(active||partMatch(number)||partMatch(compare)||category!=='CAF'){
   sessionStorage.setItem(keyName,JSON.stringify({
    type:category,vehicle:active,number:partMatch(number)?number:'',reference:partMatch(compare)?compare:'',
    details:active?extraAnswers:[]
   }));
  }else sessionStorage.removeItem(keyName)
 }catch{}
}
try{
 const state=JSON.parse(sessionStorage.getItem(keyName)||'{}');
 const inferred=page.startsWith('guide-')||page.startsWith('family-')?page.split('-')[1]:null;
 category=requested?.category||item(page)?.category||inferred||(installing?'CAF':urlType)||(partKinds.includes(state.type)?state.type:'CAF');
 const {vehicle:v,reference:x,number:n,details}=state;
 if(state.type===category){
  if(typeof x==='string'&&x&&partMatch(x))compare=x;
  if(Array.isArray(v)&&v.length===4&&v.every(a=>typeof a==='string'&&a.length<100)){
   setCar(v);
   if(Array.isArray(details))extraAnswers=types[category].fields.map((f,i)=>typeof details[i]==='string'?details[i].slice(0,45):'');
  }else if(typeof n==='string'&&n&&partMatch(n))numberSearch(n);
 }
}catch{clearCar()}
if(page==='fit'&&requested&&hash.startsWith('check-')){
 if(choice?.sku!==requested.sku||choice?.kind==='mismatch')clearCar();
 compare=requested.sku;
 if(active)setCar(active);else {tab='car';choice=null;number=''}
 persist()
}
updateLinks();
function guide(){
 const valid=active&&['reference','pending'].includes(choice.kind);
 return `<div class="guidebox"><h3>${valid?'Vehicle instructions':active?'Check the part first':'Choose your vehicle first'}</h3><p>${!active?'Search by vehicle to check for instructions.':valid?'We don’t have a verified step-by-step guide for this vehicle yet. Use the vehicle service instructions or ask us to check the filter location, fasteners and airflow direction.':choice.kind==='excluded'?'Do not install this part on the generation shown.':'Ask us to verify the part before fitting it.'}</p>
 ${valid&&['G01','F97','G02','F98','G20'].includes(choice.series)?`<p>BMW advises switching to recirculation before inserting the filter to protect the fresh air flap. <a href="https://static.nhtsa.gov/odi/tsbs/2021/MC-10202475-9999.pdf" target="_blank" rel="noreferrer">Read the BMW service bulletin</a></p>`:''}</div>`
}
const statusText={planned:'Planned category',mismatch:'Number needs checking',pending:'Check before ordering',excluded:'Not for this generation',unknown:'No confirmed match',number:'Part number found',reference:'Model reference only'};
function showResult(focus=false){
 if(!choice){$('reply').replaceChildren();return}
 const c=choice,p=item(c.sku),ok=p&&!['excluded','mismatch'].includes(c.kind);
 $('reply').innerHTML=`<section id="answer" tabindex="-1" class="${c.kind}">
 <div><span class="status">${c.kind==='excluded'?'<span class="cross">✕</span> ':''}${statusText[c.kind]}</span>
 <h2>${esc((c.kind==='planned'?types[category].name+' · ':'')+(carName()||number))}</h2>
 ${p?`<div class="resultdata"><span>${c.kind==='excluded'?'Excluded part':c.kind==='mismatch'?'Number checked':'Catalogue reference'}</span> <b class="mono">${esc(c.kind==='mismatch'?compare:p.sku)}</b>${c.series?' · '+esc(c.series):''}</div>`:''}
 ${compare&&c.kind!=='mismatch'&&compare!==p?.sku?`<p>Original number · <b class="mono">${esc(compare)}</b></p>`:''}
 <p>${esc(tip(c))}</p>${installing?guide():''}</div><div class="resultactions">
 ${c.kind==='number'?'<button class="btn" id="crosscheck">Check against my vehicle</button>':''}
 ${ok&&!installing?`<a class="btn" href="${partURL(p)}">View part details →</a>`:''}
 <a class="${ok&&!installing?'textlink':'btn'}" href="${base}support/${typeQuery()}${installing?'#installation':'#contact'}">${installing?'Request instructions':'Ask about fit'}</a>${ok&&!installing&&active?`<a href="${base}guides/install-cabin-air-filter/#finder">Installation help</a>`:''}
 ${c.kind==='planned'?`<a href="${base}products/${types[category].slug}/">Category details</a>`:''}
 <button class="link" id="clear">Start over</button></div></section>`;
 if(focus){$('answer').focus({preventScroll:true});$('answer').scrollIntoView({block:'nearest'})}
}
function showFields(){
 const c=types[category],pending=!rules[category],byPart=tab==='part';
 if($('part-type'))$('part-type').value=category;
 const enquiry=pending&&!byPart;
 $('enquiry-fields').hidden=!enquiry;
 for(const input of $('enquiry-fields').querySelectorAll('select,input'))input.disabled=!enquiry;
 if(enquiry)fillVehicle(active||[]);
 $('fields').hidden=byPart||pending;
 if(pending)for(const field of $('fields').querySelectorAll('select'))field.disabled=true;
 updateLinks();
 $('lookup').classList.toggle('future',pending);
 $('extra').hidden=!pending;
 $('extra').innerHTML=pending?`<div class="future-info"><div><b>${c.name} · Planned</b><p>No catalogue matches yet. Prepare a question about this category.</p></div><a href="${base}products/${c.slug}/">Category details</a></div>`+
 (!byPart?`<div class="more-fields">${c.fields.map(([label,options],i)=>`<label>${label}${Array.isArray(options)?`<select class="specific">${opts(options,extraAnswers[i],'Not sure')}</select>`:`<input class="specific" maxlength="45" placeholder="${options}" value="${esc(extraAnswers[i]||'')}">`}</label>`).join('')}</div>`:''):'';
 $('number').placeholder=pending?'Original part number':'e.g. 5Q0 819 644 A';
 $('verb').textContent=pending?'Ask about coverage':byPart?'Look up part':installing?'Find guide':'Check fit';
}
function readVehicle(kind=category){
 return ['make','model','year','trim'].map(k=>$(rules[kind]?k:'ask-'+k).value.trim());
}
function fillVehicle(v){
 if(rules[category]){
  // Only restore a typed vehicle from another category if it is in the cabin catalogue.
  const [a,m,y,t]=v;
  const valid=fit.some(r=>r[1]===a&&r[2]===m&&r[3]===+y&&r[5]===t);
  update(0,[a,m,y,valid?t:'']);return;
 }
 $('ask-year').innerHTML=opts(years,v[2],'Year');
 for(const [k,i] of [['make',0],['model',1],['trim',3]])$('ask-'+k).value=v[i]===unknown?'':v[i]||'';
}
function mode(t){
 tab=t;
 const byPart=tab==='part';
 document.querySelectorAll('[data-mode]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.mode===tab)));
 $('fields').hidden=byPart;$('byref').hidden=!byPart;$('number').disabled=!byPart;
 showFields();
 if(byPart){$('number').value=number;document.querySelectorAll('#fields select').forEach(s=>s.disabled=true)}
 else if(rules[category]){$('make').disabled=$('year').disabled=false;update(0,active||[])}
 $('compare').hidden=!compare;
 $('compare').innerHTML=compare?`Checking <b class="mono">${esc(compare)}</b><button type="button" class="link" id="remove">Clear number</button>`:'';
 $('err').textContent='';showResult()
}
function switchMode(next,focus=true){
 clearCar();persist();mode(next);
 if(focus)$(next==='car'?(rules[category]?'year':'ask-year'):'number').focus()
}
if($('lookup')){
 if($('part-type')){
  $('part-type').onchange=event=>{
   const prev=readVehicle();
   const current=tab;
   clearCar();category=event.target.value;
   const address=new URL(location.href);
   address.searchParams.set('type',types[category].slug);
   if(address.hash.startsWith('#check-'))address.hash='finder';
   history.replaceState(null,'',address);
   persist();mode(current);
   if(current==='car')fillVehicle(prev);
  };
 }
 const linkedMode=()=>document.getElementById(location.hash.slice(1))?.dataset.mode;
 function followLookupLink(){
  const next=linkedMode();
  if(next&&next!==tab)switchMode(next,false);
 }
 mode(tab);
 followLookupLink();
 window.addEventListener('hashchange',followLookupLink);
 // Clicking the same link after a manual tab switch does not fire hashchange.
 if(page==='fit')document.querySelectorAll('a[href*="-search"]').forEach(a=>{
  a.addEventListener('click',()=>{if(a.href===location.href)followLookupLink()});
 });
 $('year').onchange=()=>update(2);$('make').onchange=()=>update(1);$('model').onchange=()=>update(2);
 $('lookup').oninput=e=>{if(e.target.id==='part-type')return;active=choice=null;number='';$('err').textContent='';persist();showResult()};
 $('lookup').onsubmit=e=>{
  e.preventDefault();
  if(tab==='car'){
   const v=readVehicle();
   if(!v[0]||!v[1]){$('err').textContent='Please include the make and model.';return}
   setCar(v);
   extraAnswers=[...document.querySelectorAll('.specific')].map(el=>el.value.trim());
  }
  else {
   const n=$('number').value.trim();
   if(!/^[a-z0-9\s–—-]+$/i.test(n)||normalize(n).length<4||normalize(n).length===17&&!partMatch(n)){
    $('err').textContent='Enter a part number only. For a VIN check, use the support form.';return}
   numberSearch(n)
  }
  persist();
  if(choice.kind==='planned'){
   // Only store an unverified OE enquiry in this tab for the immediate handoff.
   if(tab==='part'){
    try{sessionStorage.setItem(keyName+'-question',JSON.stringify([category,number]))}catch{}
   }
   location.assign(base+'support/'+typeQuery()+'#contact');
   return
  }
  showResult(true);
 };
 $('finder').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.mode&&b.dataset.mode!==tab)switchMode(b.dataset.mode);
  if(b.id==='clear')switchMode('car');
  if(b.id==='crosscheck'){compare=number;number='';choice=null;active=null;persist();mode('car');$('year').focus()}
  if(b.id==='remove'){compare='';if(active)setCar(active);persist();mode('car')}
 });
}
if($('list')){
 const brand=$('brand'),query=$('query'),cards=[...document.querySelectorAll('.product')];
 function listParts(){
  const make=brand.value,q=normalize(query.value);
  let count=0;
  for(const card of cards){
   const p=item(card.dataset.part);
   const names=uniq([...fit,...models].filter(r=>r[0]===p.sku&&(!make||r[1]===make)).map(r=>r[2]));
   const label=[...p.title.split(' · '),p.sku,p.gtin,...p.refs,...names].filter(Boolean);
   const exact=partMatch(query.value,p.category);
   const visible=names.length>0&&(!q||(exact?exact.sku===p.sku:label.some(l=>normalize(l).includes(q))));
   card.hidden=!visible;if(visible)count++;
   if(!card.dataset.orig)card.dataset.orig=card.querySelector('.lineup').textContent;
   card.querySelector('.lineup').textContent=make?names.slice(0,5).join(', ')+(names.length>5?' and more':''):card.dataset.orig
  }
  $('count').textContent=count+(count===1?' filter':' filters');$('empty').hidden=count>0
 }
 if([...brand.options].some(o=>o.value===hash))brand.value=hash;
 brand.onchange=query.oninput=listParts;
 $('reset').onclick=()=>{brand.value=query.value='';listParts();brand.focus()};
 window.addEventListener('pageshow',listParts);listParts()
}
if(item(page)){
 const groupSearch=$('modelSearch');
 function filterModels(){
  const q=normalize(groupSearch.value);
  let count=0;
  for(const group of document.querySelectorAll('.fitrows details')){
   const fullGroup=normalize(group.querySelector('summary').textContent).includes(q);
   let match=false;
   for(const row of group.querySelectorAll('.pairline')){
    row.hidden=!(fullGroup||normalize(row.textContent).includes(q));
    if(!row.hidden)match=true
   }
   group.hidden=!match;
   group.open=!!q&&match;
   if(match)count++
  }
  $('noModel').hidden=count>0
 }
 groupSearch.oninput=filterModels;
 if(groupSearch.value)filterModels();
 if(choice?.sku===page){
  const status=$('myfit');
  status.textContent=[carName()||number,statusText[choice.kind],tip(choice)].filter(Boolean).join(' · ');
  if(['excluded','mismatch'].includes(choice.kind))status.classList.add('negative');
  if(active){
   const title=active[0]+' '+active[1]+(choice.series?' · '+choice.series:'');
   document.querySelectorAll('.fitrows details').forEach(el=>{if(el.dataset.group===title||(!el.dataset.group&&el.querySelector('summary').textContent===active[0]))el.open=true})
  }
  document.querySelectorAll('[data-oe]').forEach(el=>el.classList.toggle('match',normalize(el.dataset.oe)===normalize(number||compare)))
 }
 if(choice&&choice.sku!==page&&active){
  $('myfit').textContent='Your last lookup was for '+carName()+'. Check this part separately before ordering.'
 }
}
if(installing&&hash.startsWith('part-')&&requested&&choice?.sku!==requested.sku){
 clearCar();compare=requested.sku;mode('car');persist()
}
if(page==='support'){
 const form=$('contact'),topic=$('topic'),msg=$('msg'),fb=$('feedback');
 const control=$('support-type'),hint=$('type-hint'),currentCategory=category;
 const ref=requested||(choice?.sku&&item(choice.sku))||partMatch(compare);
 const context=!requested||requested.sku===choice?.sku?[carName()||number,choice?.series,compare]:[];
 let question='';
 try{
  const raw=sessionStorage.getItem(keyName+'-question');
  sessionStorage.removeItem(keyName+'-question');
  if(raw){const [forType,t]=JSON.parse(raw);if(forType===category&&!active&&urlType===category&&typeof t==='string')question=t.slice(0,38)}
 }catch{}
 const extras=types[category].fields.map(([name],i)=>extraAnswers[i]?name+' — '+extraAnswers[i]:'');
 const details=uniq([...context,ref?.sku,...extras,question].filter(Boolean)).join(' / ');
 if(urlType||requested||details||hash==='installation')control.value=types[category].name;
 let previous='';
 function topicChange(){
  const index=topic.selectedIndex,order=[2,3,4].includes(index);
  $('orderbox').hidden=form.elements.order_number.disabled=!order;
  $('vinbox').hidden=form.elements.VIN.disabled=order||index===5;
  const id=control.selectedOptions[0]?.dataset.kind,c=types[id],pending=!!c&&!rules[id];
  hint.hidden=!c||order;
  hint.textContent=c?(pending?'Planned category. ':'')+c.help:'';
  if(!msg.value||msg.value===previous){
   const specific=id===currentCategory?details:'';
   const ask=index===1?'Can you help me find installation information?':pending?'Do you plan to offer '+c.name.toLowerCase()+' for this vehicle?':'Can you check which part fits my vehicle?';
   previous=msg.value=index>1||!c?'':[ask,c.name,specific+(specific&&choice?.kind==='excluded'?' (generation excluded)':'')].filter(Boolean).join('\n')
  }
 }
 control.onchange=topicChange;
 if(hash==='installation')topic.selectedIndex=1;
 if(hash==='installation'||requested)requestAnimationFrame(()=>form.scrollIntoView({block:'start'}));
 topic.onchange=topicChange;topicChange();
 $('returnReq').onclick=()=>{topic.selectedIndex=3;topicChange();topic.focus()};
 $('copy').onclick=async()=>{if(!msg.value.trim()){msg.focus();return}
 try{await navigator.clipboard.writeText(msg.value);fb.textContent='Copied to your clipboard.'}catch{msg.select();fb.textContent='Select Copy to copy the message.'}};
 form.onsubmit=async e=>{
  e.preventDefault();if($('send').disabled)return;
  if(msg.value.trim().length<10||form.elements.name.value.trim().length<2){fb.textContent='Please include your name and a short description.';return}
  $('send').disabled=true;fb.textContent='Sending your message…';
  const fields=new FormData(form);
  form.querySelectorAll('input,select,textarea').forEach(el=>el.disabled=true);
  try{
   const response=await fetch(form.action,{method:'POST',body:fields,headers:{Accept:'application/json'},referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
   if(!response.ok)throw Error();const result=await response.json();
   if(![true,'true'].includes(result.success))throw Error();
   form.reset();previous='';fb.textContent='Your message was sent. Please check your email for our reply.';fb.focus()
  }catch{
   fb.innerHTML='We couldn’t confirm delivery. Your message is still here. Please copy it and <a href="https://veritrimparts.com/support/" target="_blank" rel="noreferrer">open the main support form</a>.';fb.focus()
  }finally{
   form.querySelectorAll('input,select,textarea').forEach(el=>el.disabled=false);
   topicChange();$('send').disabled=false
  }
 }
}
