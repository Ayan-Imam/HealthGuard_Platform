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
    $$('[data-status="heart"]').forEach(el=>el.textContent=data.heart.port_open?'Port 5000 reachable':'Launch standalone app');
    if($('#activeCount'))$('#activeCount').textContent=`${Number(data.kidney.ready)+Number(data.cancer.ready)}/2`;
    if($('#platformStatus'))$('#platformStatus').textContent='Online';
  }catch(error){$$('[data-status]').forEach(el=>el.textContent='Status unavailable');if($('#platformStatus'))$('#platformStatus').textContent='Unavailable';}
}
updateStatus();
if($$('[data-status]').length)setInterval(updateStatus,30000);
const form=$('#predictForm');
const moduleName=document.body.dataset.module;
let metadata=null;
const charts={};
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
    for(const [key,value] of Object.entries(metadata.defaults)){
      const input=form.elements.namedItem(key);if(!input)continue;
      const options=metadata.categories[key];
      if(options)input.value=options[Math.round(value)];
      else input.value=String(Number(Number(value).toPrecision(6)));
    }
    $('#sampleNotice').textContent='Demo values loaded from training medians. These do not represent a real patient.';
    $('#result').hidden=true;
  });
  form.addEventListener('reset',()=>{$('#result').hidden=true;$('#formError').textContent='';$('#sampleNotice').textContent='';});
}
function makeChart(id,config){
  charts[id]?.destroy();
  charts[id]=new Chart(document.getElementById(id),config);
}
function renderGauge(result){
  $('#scoreValue').textContent=`${result.probability.toFixed(0)}%`;
  makeChart('gaugeChart',{type:'doughnut',data:{datasets:[{data:[result.probability,100-result.probability],backgroundColor:['#191970','#efedf5'],borderWidth:0,borderRadius:8}]},options:{responsive:true,maintainAspectRatio:false,cutout:'80%',plugins:{legend:{display:false},tooltip:{enabled:false}}}});
}
