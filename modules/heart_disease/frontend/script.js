"use strict";

// Feature metadata
const FEATURE_LABELS = {
  age:"Age", sex:"Biological Sex", cp:"Chest Pain Type",
  trestbps:"Resting Blood Pressure", chol:"Serum Cholesterol",
  fbs:"Fasting Blood Sugar", restecg:"Resting ECG",
  thalach:"Max Heart Rate", exang:"Exercise Angina",
  oldpeak:"Oldpeak (ST Depression)", slope:"ST Slope",
  ca:"Major Vessels", thal:"Thalassemia"
};
const FEATURE_KEYS = Object.keys(FEATURE_LABELS);

const HEALTHY_REF = {
  age:45, sex:"-", cp:"0", trestbps:120, chol:200,
  fbs:"0", restecg:"0", thalach:155, exang:"0",
  oldpeak:0, slope:"0", ca:"0", thal:"0"
};

// Radar: 6 metrics, each scored 0-100 (100 = best health)
const RADAR_METRICS = [
  { label:"Heart Rate",       patientScore:v=>Math.min(100,(v.thalach/200)*100),          healthy:78  },
  { label:"Blood Pressure",   patientScore:v=>Math.max(0,((250-v.trestbps)/160)*100),     healthy:81  },
  { label:"Cholesterol",      patientScore:v=>Math.max(0,((580-v.chol)/480)*100),          healthy:80  },
  { label:"ST Depression",    patientScore:v=>Math.max(0,((10-v.oldpeak)/10)*100),         healthy:100 },
  { label:"Vessel Health",    patientScore:v=>Math.max(0,((4-v.ca)/4)*100),                healthy:100 },
  { label:"Age Factor",       patientScore:v=>Math.max(20, 100-(v.age*0.72)),              healthy:68  },
];

// Risk area definitions
const RISK_DEFS = [
  { key:"cp",      label:"Chest Pain Type",    riskFn:v=>v.cp===0?85:v.cp===1?55:v.cp===2?30:15,   note:"Typical angina (Type 0) strongly associates with heart disease in this dataset." },
  { key:"thal",    label:"Thalassemia",         riskFn:v=>v.thal===1?80:v.thal===3?65:v.thal===2?40:10, note:"Fixed defect is a key indicator in the Random Forest model." },
  { key:"ca",      label:"Major Vessels",       riskFn:v=>(v.ca/4)*100,                             note:"More fluoroscopy-coloured vessels correlates with higher risk." },
  { key:"oldpeak", label:"ST Depression",       riskFn:v=>Math.min(100,(v.oldpeak/6)*100),          note:"Higher ST depression during exercise suggests myocardial ischaemia." },
  { key:"thalach", label:"Max Heart Rate",      riskFn:v=>Math.max(0,100-(v.thalach/200)*100),      note:"Lower maximum heart rate achieved is a warning indicator." },
  { key:"exang",   label:"Exercise Angina",     riskFn:v=>v.exang===1?75:10,                        note:"Angina induced by exercise is a direct cardiac warning sign." },
];

// DOM helpers
const $ = id => document.getElementById(id);
const mk = tag => document.createElement(tag);

// Chart instances
let gaugeInst=null, radarInst=null, polarInst=null;

// ── Scroll Reveal ──────────────────────────────────────────────
function initScrollReveal() {
  const revealEls = document.querySelectorAll(".sk-reveal");
  if (!revealEls.length) return;
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add("in-view");
        obs.unobserve(e.target);
      }
    });
  }, { threshold: 0.12 });
  revealEls.forEach(el => obs.observe(el));
}

// ── Animated Counter ──────────────────────────────────────────
function initCounters() {
  const els = document.querySelectorAll(".fact-num[data-count]");
  if (!els.length) return;
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const target = parseInt(e.target.getAttribute("data-count"), 10);
      let start = 0;
      const dur = 1800;
      const step = Math.ceil(target / (dur / 16));
      const timer = setInterval(() => {
        start = Math.min(start + step, target);
        e.target.textContent = start;
        if (start >= target) clearInterval(timer);
      }, 16);
      obs.unobserve(e.target);
    });
  }, { threshold: 0.5 });
  els.forEach(el => obs.observe(el));
}

// ── Navbar ─────────────────────────────────────────────────────
function initNavbar() {
  const toggle = $("navToggle");
  const links  = $("navLinks");
  if (toggle && links) {
    toggle.addEventListener("click", () => {
      links.classList.toggle("open");
    });
  }
  // Active link on scroll
  const sections = document.querySelectorAll("section[id], div[id]");
  window.addEventListener("scroll", () => {
    let cur = "";
    sections.forEach(s => {
      if (window.scrollY >= s.offsetTop - 120) cur = s.id;
    });
    document.querySelectorAll(".sk-navbar-links a").forEach(a => {
      a.classList.toggle("active", a.getAttribute("href") === "#" + cur);
    });
  });
}

// ── Back to Top ───────────────────────────────────────────────
function initBackToTop() {
  const btn = $("backToTop");
  if (!btn) return;
  window.addEventListener("scroll", () => {
    btn.classList.toggle("visible", window.scrollY > 400);
  });
  btn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
}

// ── Gauge (Doughnut) ──────────────────────────────────────────
function renderGauge(prob, isRisk) {
  if (gaugeInst) gaugeInst.destroy();
  const ctx = $("gaugeChart").getContext("2d");
  const color = isRisk ? "#e74c3c" : "#27ae60";
  gaugeInst = new Chart(ctx, {
    type: "doughnut",
    data: { datasets: [{ data: [prob, 100-prob], backgroundColor: [color, "rgba(25,25,112,0.06)"], borderColor: [color, "transparent"], borderWidth: [2,0], borderRadius: [8,0], hoverOffset: 0 }] },
    options: {
      responsive: true, maintainAspectRatio: true, cutout: "72%",
      animation: { animateRotate: true, duration: 1200, easing: "easeOutQuart" },
      plugins: { legend: { display: false }, tooltip: { enabled: false } }
    }
  });
  const el = $("gaugePct");
  el.textContent = prob.toFixed(1) + "%";
  el.className = "gauge-pct " + (isRisk ? "high" : "low");
}

// ── Radar Chart ───────────────────────────────────────────────
function renderRadar(vals) {
  if (radarInst) radarInst.destroy();
  const ctx = $("radarChart").getContext("2d");
  const patient = RADAR_METRICS.map(m => Math.round(m.patientScore(vals)));
  const healthy = RADAR_METRICS.map(m => m.healthy);
  radarInst = new Chart(ctx, {
    type: "radar",
    data: {
      labels: RADAR_METRICS.map(m => m.label),
      datasets: [
        { label: "This Patient", data: patient,
          backgroundColor: "rgba(25,25,112,0.12)", borderColor: "#191970", borderWidth: 2.5,
          pointBackgroundColor: "#191970", pointBorderColor: "#fff", pointBorderWidth: 1.5, pointRadius: 5, pointHoverRadius: 7 },
        { label: "Healthy Baseline", data: healthy,
          backgroundColor: "rgba(39,174,96,0.08)", borderColor: "#27ae60", borderWidth: 2,
          pointBackgroundColor: "#27ae60", pointBorderColor: "#fff", pointBorderWidth: 1.5, pointRadius: 4, pointHoverRadius: 6, borderDash: [5,4] }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: true,
      animation: { duration: 1000, easing: "easeOutQuart" },
      scales: { r: {
        min: 0, max: 100,
        ticks: { stepSize: 25, display: false, backdropColor: "transparent" },
        grid: { color: "rgba(25,25,112,0.08)" },
        angleLines: { color: "rgba(25,25,112,0.08)" },
        pointLabels: { color: "#726D7B", font: { size: 11, family: "'Heebo', sans-serif" } }
      }},
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${c.raw}/100` } }
      }
    }
  });
}

// ── Polar Area (Feature Importance) ──────────────────────────
function renderPolar(importances) {
  if (polarInst) polarInst.destroy();
  const ctx = $("polarChart").getContext("2d");
  const sorted = Object.entries(importances).sort((a,b) => b[1]-a[1]);
  const labels = sorted.map(([k]) => FEATURE_LABELS[k] || k);
  const data   = sorted.map(([,v]) => parseFloat((v*100).toFixed(2)));
  const pal = ["#191970","#e74c3c","#FBA504","#27ae60","#8e44ad","#2980b9","#e67e22","#1abc9c","#c0392b","#f39c12","#2c3e50","#16a085","#d35400"];
  polarInst = new Chart(ctx, {
    type: "polarArea",
    data: {
      labels,
      datasets: [{ data, hoverOffset: 6,
        backgroundColor: pal.map(c => c + "30"),
        borderColor: pal, borderWidth: 1.5,
        hoverBackgroundColor: pal.map(c => c + "55") }]
    },
    options: {
      responsive: true, maintainAspectRatio: true,
      animation: { duration: 1000, easing: "easeOutQuart" },
      scales: { r: { grid: { color: "rgba(25,25,112,0.07)" }, ticks: { display: false, backdropColor: "transparent" } }},
      plugins: {
        legend: {
          display: true, position: "bottom",
          labels: { color: "#726D7B", font: { size: 9, family: "'Heebo', sans-serif" }, boxWidth: 10, padding: 8,
            generateLabels(chart) {
              return chart.data.labels.map((lbl, i) => ({
                text: lbl, fillStyle: chart.data.datasets[0].borderColor[i],
                strokeStyle: chart.data.datasets[0].borderColor[i], lineWidth: 0
              }));
            }
          }
        },
        tooltip: { callbacks: { label: c => ` Importance: ${c.raw.toFixed(1)}%` } }
      }
    }
  });
}

// ── Risk Areas ────────────────────────────────────────────────
function renderRiskAreas(vals, importances) {
  const list = $("riskAreasList");
  list.innerHTML = "";
  const scored = RISK_DEFS.map(d => {
    const risk = d.riskFn(vals);
    const imp  = (importances[d.key] || 0) * 100;
    return { ...d, risk, imp, score: risk*0.7+imp*3 };
  }).sort((a,b) => b.score - a.score);

  scored.forEach(item => {
    const tier = item.risk >= 65 ? "critical" : item.risk >= 35 ? "warning" : "good";
    const tag  = tier === "critical" ? "High Risk" : tier === "warning" ? "Elevated" : "Normal";
    const div  = mk("div");
    div.className = `risk-area-item ${tier}`;
    div.innerHTML = `
      <div class="risk-area-top">
        <span class="risk-area-name">${item.label}</span>
        <span class="risk-area-tag ${tier}">${tag}</span>
      </div>
      <div class="risk-area-bar-track">
        <div class="risk-area-bar-fill" style="width:0" data-pct="${item.risk}"></div>
      </div>
      <div class="risk-area-vals">
        <span>${item.note}</span>
        <span>Weight: ${item.imp.toFixed(1)}%</span>
      </div>`;
    list.appendChild(div);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      div.querySelector(".risk-area-bar-fill").style.width = item.risk + "%";
    }));
  });
}

// ── Submitted Table ───────────────────────────────────────────
function renderTable(rawVals) {
  const tbody = $("submittedTableBody");
  tbody.innerHTML = "";
  const numComp = {
    age:{ ref:45, worse:v=>v>50 },
    trestbps:{ ref:120, worse:v=>v>130 },
    chol:{ ref:200, worse:v=>v>240 },
    thalach:{ ref:155, worse:v=>v<130 },
    oldpeak:{ ref:0, worse:v=>v>1 }
  };
  FEATURE_KEYS.forEach(k => {
    const tr = mk("tr");
    const c = numComp[k];
    let flag = "";
    if (c) { const pv = parseFloat(rawVals[k]); flag = c.worse(pv) ? "flag-bad" : "flag-ok"; }
    tr.innerHTML = `<td>${FEATURE_LABELS[k]}</td><td class="val-patient ${flag}">${rawVals[k]}</td><td class="val-healthy">${HEALTHY_REF[k]}</td>`;
    tbody.appendChild(tr);
  });
}

// ── Render Result ─────────────────────────────────────────────
function renderResult(data, rawVals) {
  const { prediction, probability, feature_importances } = data;
  const isRisk = prediction === 1;
  const numVals = {};
  FEATURE_KEYS.forEach(k => { numVals[k] = parseFloat(rawVals[k]); });

  $("verdictBadge").className = "verdict-badge " + (isRisk ? "high" : "low");
  $("verdictBadge").textContent = isRisk ? "⚠  Heart Disease Risk Detected" : "✓  No Heart Disease Detected";
  $("verdictText").textContent = isRisk
    ? `The model estimates a ${probability.toFixed(1)}% probability of heart disease based on the entered clinical profile.`
    : `The model estimates only a ${probability.toFixed(1)}% probability — within the lower-risk range.`;

  renderGauge(probability, isRisk);
  renderRadar(numVals);
  renderPolar(feature_importances);
  renderRiskAreas(numVals, feature_importances);
  renderTable(rawVals);

  const panel = $("resultCard");
  panel.hidden = false;
  panel.classList.add("reveal");
  setTimeout(() => panel.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
}

// ── Validation ────────────────────────────────────────────────
const VALIDATORS = {
  age:      v => v>=1 && v<=120 ? null : "Enter a valid age (1–120).",
  trestbps: v => v>=60 && v<=250 ? null : "Value must be 60–250 mm Hg.",
  chol:     v => v>=100 && v<=600 ? null : "Value must be 100–600 mg/dL.",
  thalach:  v => v>=50 && v<=250 ? null : "Value must be 50–250 bpm.",
  oldpeak:  v => v>=0 && v<=10 ? null : "Value must be 0–10."
};
function validateField(k, raw) { if (raw===""||raw===null) return "Required."; if (VALIDATORS[k]) return VALIDATORS[k](parseFloat(raw)); return null; }
function showFieldError(k, msg) {
  const inp = document.getElementById(k) || document.querySelector(`[name="${k}"]`);
  const e = $("err-" + k);
  if (inp) inp.classList.toggle("invalid", !!msg);
  if (e) { e.textContent = msg || ""; e.classList.toggle("visible", !!msg); }
}
function clearAllErrors() { FEATURE_KEYS.forEach(k => showFieldError(k, null)); $("globalError").hidden = true; }
function getFormValues() { const v = {}; FEATURE_KEYS.forEach(k => { const el = document.getElementById(k) || document.querySelector(`[name="${k}"]`); v[k] = el ? el.value : ""; }); return v; }
function validateAll(vals) { let ok = true; FEATURE_KEYS.forEach(k => { const e = validateField(k, vals[k]); if (e) { showFieldError(k, e); ok = false; } }); return ok; }

function setLoading(on) {
  $("predictBtn").disabled = on;
  $("spinner").hidden = !on;
  $("predictBtn").querySelector(".btn-label").textContent = on ? "Analysing…" : "Analyse My Risk";
  $("predictBtn").querySelector(".btn-icon").style.display = on ? "none" : "";
}

// ── Submit ────────────────────────────────────────────────────
$("predictionForm").addEventListener("submit", async e => {
  e.preventDefault(); clearAllErrors();
  const raw = getFormValues();
  if (!validateAll(raw)) {
    const f = document.querySelector("input.invalid, select.invalid");
    if (f) f.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  const payload = {};
  FEATURE_KEYS.forEach(k => { payload[k] = parseFloat(raw[k]); });
  setLoading(true); $("resultCard").hidden = true;
  try {
    const resp = await fetch("/predict", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || `Server error ${resp.status}`);
    renderResult(data, raw);
  } catch (err) {
    const ge = $("globalError");
    ge.textContent = "⚠ " + (err.message.includes("fetch") ? "Cannot reach server. Is Flask running on port 5000?" : err.message);
    ge.hidden = false;
  } finally { setLoading(false); }
});

$("resetBtn").addEventListener("click", () => {
  clearAllErrors(); $("resultCard").hidden = true;
  $("resultCard").classList.remove("reveal");
  window.scrollTo({ top: 0, behavior: "smooth" });
});

FEATURE_KEYS.forEach(k => {
  const el = document.getElementById(k) || document.querySelector(`[name="${k}"]`);
  if (el) {
    el.addEventListener("input",  () => showFieldError(k, null));
    el.addEventListener("change", () => showFieldError(k, null));
  }
});

// ── Init ──────────────────────────────────────────────────────
initScrollReveal();
initCounters();
initNavbar();
initBackToTop();
