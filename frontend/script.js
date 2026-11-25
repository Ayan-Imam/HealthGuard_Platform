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
