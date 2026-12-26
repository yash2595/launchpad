/* Ajaia Docs — presentation layer only.
   Typing demo, counters, scroll reveals, cursor glow, card tilt and the
   small feature demos. No document logic lives here; store.js owns that. */
(function () {
  'use strict';
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(pointer: fine)').matches;

  /* ---- scroll progress + cursor glow ---- */
  var bar = document.getElementById('scroll-progress');
  var glow = document.getElementById('cursor-glow');
  var ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    window.requestAnimationFrame(function () {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? window.scrollY / max : 0) + ')';
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  if (glow && finePointer && !reduced) {
    var gx = -400, gy = -400, tx = gx, ty = gy;
    document.addEventListener('mousemove', function (e) { tx = e.clientX; ty = e.clientY; glow.classList.add('on'); });
    (function loop() {
      gx += (tx - gx) * 0.08; gy += (ty - gy) * 0.08;
      glow.style.transform = 'translate(' + (gx - 260) + 'px,' + (gy - 260) + 'px)';
      window.requestAnimationFrame(loop);
    })();
  }

  /* ---- live typing demo in the hero mock ---- */
  var typed = document.getElementById('typed-line');
  if (typed) {
    var lines = [
      'Sharing has two roles: can edit, can view.',
      'Autosaved just now — refresh and it stays.',
      'Kabir opened it read-only. Exactly as set.',
      'Uploaded notes.md → now fully editable.'
    ];
    if (reduced) { typed.textContent = lines[0]; }
    else {
      var li = 0, ci = 0, deleting = false;
      (function type() {
        var line = lines[li];
        ci += deleting ? -1 : 1;
        typed.textContent = line.slice(0, ci);
        var wait = deleting ? 22 : 46 + Math.random() * 55;
        if (!deleting && ci === line.length) { deleting = true; wait = 2100; }
        else if (deleting && ci === 0) { deleting = false; li = (li + 1) % lines.length; wait = 420; }
        window.setTimeout(type, wait);
      })();
    }
  }

  /* ---- animated counters ---- */
  document.querySelectorAll('[data-count]').forEach(function (el) {
    var target = parseInt(el.getAttribute('data-count'), 10);
    var suffix = el.getAttribute('data-suffix') || '';
    if (reduced || !target) { el.textContent = target + suffix; return; }
    var start = null;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / 1300, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))) + suffix;
      if (p < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  });

  /* ---- scroll reveals ---- */
  var revealEls = document.querySelectorAll('.scroll-reveal');
  if ('IntersectionObserver' in window && !reduced) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.14 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---- spotlight + tilt on cards (delegated, survives re-renders) ---- */
  if (finePointer && !reduced) {
    document.addEventListener('mousemove', function (e) {
      var card = e.target.closest && e.target.closest('.doc-card, .b-card');
      document.querySelectorAll('.tilting').forEach(function (c) {
        if (c !== card) { c.classList.remove('tilting'); c.style.transform = ''; }
      });
      if (!card) return;
      var r = card.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      card.style.setProperty('--mx', (px * 100) + '%');
      card.style.setProperty('--my', (py * 100) + '%');
      card.classList.add('tilting');
      card.style.transform = 'translateY(-6px) perspective(800px) rotateX(' +
        ((0.5 - py) * 5).toFixed(2) + 'deg) rotateY(' + ((px - 0.5) * 6).toFixed(2) + 'deg)';
    });
    document.addEventListener('mouseleave', function () {
      document.querySelectorAll('.tilting').forEach(function (c) {
        c.classList.remove('tilting'); c.style.transform = '';
      });
    }, true);
  }

  /* ---- interactive feature demos ---- */
  // 01: formatting toggles on a sample line
  var sample = document.getElementById('demo-sample');
  document.querySelectorAll('[data-demo-fmt]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!sample) return;
      sample.classList.toggle('fmt-' + btn.getAttribute('data-demo-fmt'));
      btn.classList.toggle('active');
    });
  });
  // 02: markdown sample converts on click
  var convertBtn = document.getElementById('demo-convert');
  var convertOut = document.getElementById('demo-convert-out');
  if (convertBtn && convertOut) {
    var converted = false;
    convertBtn.addEventListener('click', function () {
      converted = !converted;
      convertOut.innerHTML = converted
        ? '<h4>Roadmap</h4><p><b>Ship</b> the sharing model first.</p>'
        : '<code># Roadmap<br>**Ship** the sharing model first.</code>';
      convertBtn.textContent = converted ? 'Show raw .md' : 'Convert to document →';
      convertOut.classList.remove('pop'); void convertOut.offsetWidth; convertOut.classList.add('pop');
    });
  }
  // 03: role switcher demo
  var roleDoc = document.getElementById('demo-role-doc');
  var roleNote = document.getElementById('demo-role-note');
  var roleNotes = {
    owner: 'Owner — full control, can share and delete.',
    edit: 'Can edit — typing works, sharing stays with the owner.',
    view: 'Can view — read-only, enforced in the store logic.'
  };
  document.querySelectorAll('[data-demo-role]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('[data-demo-role]').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      var role = btn.getAttribute('data-demo-role');
      if (roleDoc) {
        roleDoc.setAttribute('data-role', role);
        roleDoc.querySelector('.demo-role-text').textContent =
          role === 'view' ? 'Product notes — locked for editing 🔒' : 'Product notes — type here, it saves itself…';
      }
      if (roleNote) roleNote.textContent = roleNotes[role];
    });
  });

  /* ---- magnetic primary buttons ---- */
  if (finePointer && !reduced) {
    document.querySelectorAll('.btn-primary').forEach(function (btn) {
      btn.addEventListener('mousemove', function (e) {
        var r = btn.getBoundingClientRect();
        btn.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * 0.14) + 'px,' +
          ((e.clientY - r.top - r.height / 2) * 0.22 - 2) + 'px)';
      });
      btn.addEventListener('mouseleave', function () { btn.style.transform = ''; });
    });
  }
})();
