/* MAX SPATIAL CRAFT — main.js */

// ── CURSOR (tylko dekoracja; systemowy kursor pozostaje widoczny) ──
var cur  = document.getElementById('cur');
var curf = document.getElementById('curf');
var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var finePointer  = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
if (cur && curf && (reduceMotion || !finePointer)) { cur.style.display = 'none'; curf.style.display = 'none'; }
else if (cur && curf) {
  var mx=0, my=0, fx=0, fy=0;
  document.addEventListener('mousemove', function(e){ mx=e.clientX; my=e.clientY; cur.style.left=mx+'px'; cur.style.top=my+'px'; });
  (function tick(){ fx+=(mx-fx)*.12; fy+=(my-fy)*.12; curf.style.left=fx+'px'; curf.style.top=fy+'px'; requestAnimationFrame(tick); })();
}

// ── NAV SCROLL ──────────────────────────────────────
var nav = document.getElementById('nav');
if (nav) window.addEventListener('scroll', function(){ nav.classList.toggle('scrolled', window.scrollY > 40); });

// ── HAMBURGER (dostępny z klawiatury i czytnika ekranu) ──
var hbg = document.getElementById('hbg');
var mob = document.getElementById('mob');
if (hbg && mob) {
  hbg.setAttribute('aria-label', 'Otwórz menu');
  hbg.setAttribute('aria-expanded', 'false');
  hbg.setAttribute('aria-controls', 'mob');
  mob.setAttribute('aria-label', 'Menu mobilne');
  function setMenu(open) {
    hbg.classList.toggle('open', open);
    mob.classList.toggle('open', open);
    hbg.setAttribute('aria-expanded', open ? 'true' : 'false');
    hbg.setAttribute('aria-label', open ? 'Zamknij menu' : 'Otwórz menu');
  }
  hbg.addEventListener('click', function(){ setMenu(!mob.classList.contains('open')); });
  mob.querySelectorAll('.mob-link').forEach(function(l){ l.addEventListener('click', function(){ setMenu(false); }); });
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && mob.classList.contains('open')) { setMenu(false); hbg.focus(); } });
}

// ── SCROLL REVEAL ────────────────────────────────────
var ro = new IntersectionObserver(function(entries){
  entries.forEach(function(e){ if(e.isIntersecting) e.target.classList.add('in'); });
}, { threshold: 0.08, rootMargin: '0px 0px -50px 0px' });
document.querySelectorAll('.rv').forEach(function(el){ if (reduceMotion) el.classList.add('in'); else ro.observe(el); });

// ── ACTIVE NAV LINK ──────────────────────────────────
var pg = location.pathname.split('/').pop() || 'index.html';
document.querySelectorAll('.nav-link').forEach(function(l){
  var h = l.getAttribute('href');
  l.classList.toggle('active', h===pg || (pg===''&&h==='index.html'));
});

// ── CONTACT FORM — prawdziwa wysyłka do /api/contact (wcześniej formularz na Usługach udawał wysłanie) ──
document.querySelectorAll('form.cf-form').forEach(function(form){
  var ok  = form.querySelector('.cf-ok');
  var err = form.querySelector('.cf-err');
  var btn = form.querySelector('button[type=submit]');
  var label = btn ? btn.textContent : '';
  form.addEventListener('submit', function(e){
    e.preventDefault();
    if (ok) ok.classList.remove('show');
    if (err) err.textContent = '';
    if (!form.checkValidity()) { form.reportValidity(); return; }
    var fd = new FormData(form), data = {};
    fd.forEach(function(v, k){ data[k] = typeof v === 'string' ? v : ''; });
    var ack = form.querySelector('[name=privacyAck]');
    data.privacyAck = !!(ack && ack.checked);
    if (btn) { btn.textContent = 'Wysyłanie…'; btn.disabled = true; }
    fetch('/api/contact', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(data) })
      .then(function(r){ return r.json(); })
      .then(function(json){
        if (json.success) { form.reset(); if (ok) ok.classList.add('show'); }
        else if (err) err.textContent = json.error || 'Nie udało się wysłać. Spróbuj ponownie.';
      })
      .catch(function(){ if (err) err.textContent = 'Problem z połączeniem. Napisz na maxspatialcraft@gmail.com.'; })
      .then(function(){ if (btn) { btn.textContent = label; btn.disabled = false; } });
  });
});

// ── PORTFOLIO IMAGE MODAL ─────────────────────────
var imageModal = document.getElementById('imageModal');
var imageModalImg = document.getElementById('imageModalImg');
var imageModalClose = document.getElementById('imageModalClose');
if (imageModal && imageModalImg && imageModalClose) {
  var modalOpener = null;
  document.querySelectorAll('.pd-browser img').forEach(function(img){
    img.setAttribute('tabindex', '0');
    img.setAttribute('role', 'button');
    img.addEventListener('keydown', function(e){ if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); img.click(); } });
    img.addEventListener('click', function(){
      modalOpener = img;
      imageModal.hidden = false;
      imageModal.classList.add('open');
      imageModalImg.src = img.src;
      imageModalImg.alt = img.alt || '';
      document.body.style.overflow = 'hidden';
      imageModalClose.focus();
    });
  });

  function closeImageModal(){
    imageModal.classList.remove('open');
    imageModalImg.src = '';
    imageModal.hidden = true;
    document.body.style.overflow = '';
    if (modalOpener) modalOpener.focus();
  }

  imageModalClose.addEventListener('click', closeImageModal);
  imageModal.addEventListener('click', function(e){ if (e.target === imageModal) closeImageModal(); });
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && imageModal.classList.contains('open')) closeImageModal(); });
}
