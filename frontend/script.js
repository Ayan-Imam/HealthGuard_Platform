"use strict";
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const navToggle = $('#navToggle');
navToggle?.addEventListener('click', () => {
  const open = $('#navLinks').classList.toggle('open');
  navToggle.setAttribute('aria-expanded', String(open));
});
$$('.nav-links a').forEach(a => { if (a.pathname === location.pathname) a.setAttribute('aria-current','page'); });
const reveal = new IntersectionObserver(entries => entries.forEach(entry => {
  if (entry.isIntersecting) { entry.target.classList.add('in-view'); reveal.unobserve(entry.target); }
}), {threshold:.1});
$$('.sk-reveal').forEach(element => reveal.observe(element));
const backTop = $('#backTop');
window.addEventListener('scroll', () => { if (backTop) backTop.hidden = scrollY < 400; }, {passive:true});
backTop?.addEventListener('click', () => window.scrollTo({top:0,behavior:'smooth'}));
const counterObserver = new IntersectionObserver(entries => entries.forEach(entry => {
  if (!entry.isIntersecting) return;
  const el=entry.target, target=Number(el.dataset.count), start=performance.now();
  const tick = now => { const progress = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min((now-start)/900,1); el.textContent = Math.round(target*progress); if(progress<1)requestAnimationFrame(tick); };
  requestAnimationFrame(tick); counterObserver.unobserve(el);
}));
$$('[data-count]').forEach(el=>counterObserver.observe(el));
async function readJSON(url,options={}) {
  const response=await fetch(url,{...options,signal:AbortSignal.timeout(15000)});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error || 'Request failed. Please try again.');
  return data;
}
async function updateStatus(){
  if(!$$('[data-status]').length)return;
  try{
    const data=await readJSON('/api/status');
    for(const name of ['kidney','cancer']){
      $$(`[data-status="${name}"]`).forEach(el=>el.textContent=data[name].ready?'Model ready':'Training required');
      $$(`[data-accuracy="${name}"]`).forEach(el=>el.textContent=data[name].ready?`${(100*data[name].accuracy).toFixed(2)}% held-out accuracy`:'Not evaluated');
    }
    $$('[data-status="heart"]').forEach(el=>el.textContent=data.heart.ready?'Model ready':'Model unavailable');
    if($('#activeCount'))$('#activeCount').textContent=`${Number(data.kidney.ready)+Number(data.cancer.ready)+Number(data.heart.ready)}/3`;
    if($('#platformStatus'))$('#platformStatus').textContent='Online';
  }catch(error){$$('[data-status]').forEach(el=>el.textContent='Status unavailable');if($('#platformStatus'))$('#platformStatus').textContent='Unavailable';}
}
updateStatus();
if($$('[data-status]').length)setInterval(updateStatus,30000);
const form=$('#predictForm');
const moduleName=document.body.dataset.module;
let metadata=null;
const charts={};
let formRevision=0;
form?.addEventListener("input",()=>{formRevision++;$("#result").hidden=true;});
const names={age:'Age',bp:'Blood pressure',sg:'Specific gravity',al:'Albumin',su:'Urine sugar',rbc:'Red blood cells',pc:'Pus cells',pcc:'Pus cell clumps',ba:'Bacteria',bgr:'Random blood glucose',bu:'Blood urea',sc:'Serum creatinine',sod:'Sodium',pot:'Potassium',hemo:'Hemoglobin',pcv:'Packed cell volume',wc:'White blood cells',rc:'Red blood cell count',htn:'Hypertension',dm:'Diabetes mellitus',cad:'Coronary artery disease',appet:'Appetite',pe:'Pedal edema',ane:'Anemia'};
function label(key){return names[key]||key.replace(/^mean /,'').replace(/^./,c=>c.toUpperCase());}
function fmt(value){return Number(value).toLocaleString(undefined,{maximumFractionDigits:4});}
if(form){
  readJSON(`/api/metadata/${moduleName}`).then(data=>{
    metadata=data;
    $('#modelAccuracy').textContent=`${(data.metrics.accuracy*100).toFixed(2)}%`;
    $$('[data-model-accuracy]').forEach(el=>el.textContent=`${(data.metrics.accuracy*100).toFixed(2)}%`);
    $$('[data-reference]').forEach(el=>{const band=data.reference[el.dataset.reference];if(band)el.textContent=`Dataset reference: ${fmt(band[0])}–${fmt(band[1])}`;});
    $('#sampleButton').disabled=false;
  }).catch(error=>{$('#formError').textContent=error.message;});
  $('#sampleButton').addEventListener('click',()=>{
    if(!metadata)return;
    formRevision++;
    for(const [key,value] of Object.entries(metadata.defaults)){
      const input=form.elements.namedItem(key);if(!input)continue;
      const options=metadata.categories[key];
      if(options)input.value=options[Math.round(value)];
      else input.value=String(Number(Number(value).toPrecision(6)));
    }
    $('#sampleNotice').textContent='Demo values loaded from training medians. These do not represent a real patient.';
    $('#result').hidden=true;
  });
  form.addEventListener('reset',()=>{formRevision++;$('#result').hidden=true;$('#formError').textContent='';$('#sampleNotice').textContent='';});
}
function makeChart(id,config){
  charts[id]?.destroy();
  charts[id]=new Chart(document.getElementById(id),config);
}
function renderGauge(result){
  $('#scoreValue').textContent=`${result.probability.toFixed(1)}%`;
  makeChart('gaugeChart',{type:'doughnut',data:{datasets:[{data:[result.probability,100-result.probability],backgroundColor:[(moduleName==='kidney'?result.prediction===1:result.prediction===0)?'#e74c3c':'#27ae60','#efedf5'],borderWidth:0,borderRadius:8}]},options:{responsive:true,maintainAspectRatio:false,cutout:'74%',plugins:{legend:{display:false},tooltip:{enabled:false}}}});
}
function renderRadar(values,result){
  const keys=moduleName==='kidney'?['sc','hemo','bp','bu','bgr','sod']:['mean radius','mean texture','mean perimeter','mean area','mean concavity','mean compactness'];
  const patient=keys.map(key=>{const band=result.reference[key],mid=(band[0]+band[1])/2;return Math.min(250,Math.max(0,Number(values[key])/Math.max(mid,.00001)*100));});
  makeChart('radarChart',{type:'radar',data:{labels:keys.map(label),datasets:[{label:'Submitted (capped at 250)',data:patient,borderColor:'#191970',backgroundColor:'#19197022',pointRadius:5,pointBackgroundColor:'#191970',pointBorderColor:'#fff',pointBorderWidth:2},{label:'Reference midpoint = 100',data:keys.map(()=>100),borderColor:'#27ae60',backgroundColor:'#27ae6010',borderDash:[5,5],pointRadius:4}]},options:{responsive:true,maintainAspectRatio:false,scales:{r:{min:0,max:250,ticks:{stepSize:50}}},plugins:{legend:{position:'bottom',labels:{font:{size:11}}}}}});
}
function renderPolar(result){
  const ranked=Object.entries(result.feature_importances).sort((a,b)=>b[1]-a[1]).slice(0,8);
  makeChart('polarChart',{type:'polarArea',data:{labels:ranked.map(([key])=>label(key)),datasets:[{data:ranked.map(([,value])=>value*100),backgroundColor:['#19197033','#FBA50433','#8e44ad33','#e67e2233','#27ae6033','#5c6bc033','#e74c3c33','#9c8acb33'],borderColor:['#191970','#FBA504','#8e44ad','#e67e22','#27ae60','#5c6bc0','#e74c3c','#9c8acb'],borderWidth:1.5}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'bottom',labels:{font:{size:11}}}}}});
}
function comparison(key,value,result){
  const band=result.reference[key];
  const options=metadata?.categories[key];
  const numeric=options?options.indexOf(value):Number(value);
  const outside=numeric<band[0]||numeric>band[1];
  return {outside,range:options?options.filter((_,index)=>index>=band[0]&&index<=band[1]).join(' / '):`${fmt(band[0])}–${fmt(band[1])}`};
}
function renderRiskAreas(values,result){
  const root=$('#riskAreasList');root.replaceChildren();
  const ranked=Object.entries(result.feature_importances).filter(([key])=>key in values).sort((a,b)=>b[1]-a[1]).slice(0,6);
  for(const [key,weight] of ranked){
    const outside=comparison(key,values[key],result).outside;
    const item=document.createElement('div');item.className=`risk-item ${outside?'outside':'within'}`;
    const heading=document.createElement('div');heading.className='risk-title';
    const title=document.createElement('strong');title.textContent=label(key);
    const score=document.createElement('span');score.className='factor-badge';score.textContent=outside?'Outside reference':'Within reference';
    heading.append(title,score);
    const bar=document.createElement('div');bar.className='bar';const fill=document.createElement('span');fill.style.width=`${weight/ranked[0][1]*100}%`;bar.append(fill);
    const note=document.createElement('small');note.textContent=`Submitted: ${values[key]} · Reference: ${comparison(key,values[key],result).range} · Model weight: ${(weight*100).toFixed(1)}%`;
    item.append(heading,bar,note);root.append(item);
  }
}
function renderTable(values,result){
  const body=$('#submittedTableBody');body.replaceChildren();
  for(const [key,value] of Object.entries(values)){
    const comparisonResult=comparison(key,value,result);
    const row=document.createElement('tr');
    for(const text of [label(key),String(value),comparisonResult.range]){const cell=document.createElement('td');cell.textContent=text;row.append(cell);}
    row.children[1].className=`flag ${comparisonResult.outside?'outside':''}`;row.children[1].title=comparisonResult.outside?'Outside dataset reference':'Within dataset reference';body.append(row);
  }
}
form?.addEventListener('submit',async event=>{
  event.preventDefault();if(!form.reportValidity())return;
  const submittedRevision=formRevision;
  const submit=$('#submitButton');submit.disabled=true;submit.textContent='Analysing measurements…';$('#formError').textContent='';$('#result').hidden=true;
  try{
    if(!metadata)metadata=await readJSON(`/api/metadata/${moduleName}`);
    const values=Object.fromEntries(new FormData(form));
    const result=await readJSON(`/predict-${moduleName}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});
    if(submittedRevision!==formRevision)return;
    $('#result').hidden=false;
    const high=moduleName==='kidney'?result.prediction===1:result.prediction===0;
    $('#scoreExplanation').textContent=`The model returned a ${result.probability.toFixed(1)}% score for ${moduleName==='kidney'?'CKD':'malignancy'}, with a classification of ${result.label}.`;
    $('#scoreValue').style.color=high?'#e74c3c':'#27ae60';
    $('#verdict').textContent=`Model classification: ${result.label}`;$('#verdict').className=`verdict ${high?'high':''}`;
    $('#scoreValue').textContent=`${result.probability.toFixed(1)}%`;
    renderRiskAreas(values,result);renderTable(values,result);
    if(typeof Chart==='undefined')$('#chartError').textContent='Charts could not load from the CDN. The score and measurements remain available below.';
    else{$('#chartError').textContent='';renderGauge(result);renderRadar(values,result);renderPolar(result);}
    $('#result').scrollIntoView({behavior:'smooth'});$('#resultHeading').focus({preventScroll:true});
  }catch(error){$('#formError').textContent=error.name==='TimeoutError'?'Request timed out. Please try again.':error.message;}
  finally{submit.disabled=false;submit.textContent=`Analyse ${moduleName==='kidney'?'Kidney':'Cancer'} Risk`;}
});

