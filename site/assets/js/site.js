/* Genex UK — site behaviour. Progressive enhancement only: every page works without this file. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Visit statistics (Umami, no cookies). Loaded only when the build sets STATS_URL and STATS_ID (see Dockerfile),
     so previews and local copies count nothing. The script itself only counts on the live hostnames and
     respects the browser's Do Not Track setting. If the stats server is down the page is unaffected. */
  const stats = (window.GENEX_CFG || {}).stats;
  /* Crawler guard (30 Nov 2026): a crawler working through the old WordPress site's addresses was counted as
     thousands of visitors. Two kinds of view are never counted: the not-found page (told apart by its canonical
     link, because it is served at whatever address was asked for) and any address carrying the old site's
     ?e= parameter, which nothing on this site uses. */
  const canonical = document.querySelector('link[rel="canonical"]');
  const notFound = !!canonical && /\/404\.html$/.test(canonical.getAttribute('href') || '');
  const oldSiteAddress = new URLSearchParams(location.search).has('e');
  const statsOn = !!(stats && stats.url && stats.id) && !notFound && !oldSiteAddress;
  const early = [];                       // events fired before the stats script has loaded
  const send = (name, props) => { try { window.umami.track(name, props); } catch (e) { /* statistics must never break the page */ } };
  if (statsOn) {
    const s = document.createElement('script');
    s.defer = true; s.src = stats.url.replace(/\/$/, '') + '/script.js';
    s.dataset.websiteId = stats.id;
    s.dataset.domains = 'genexuk.co.uk,www.genexuk.co.uk';
    s.dataset.doNotTrack = 'true';
    s.dataset.excludeSearch = 'true';     // never record what follows the ? in an address
    s.onload = () => { if (window.umami) early.splice(0).forEach(([n, p]) => send(n, p)); };
    document.head.appendChild(s);
  }
  /* Event hook: every call site uses track(); events go to Umami, queued until it has loaded */
  window.track = (name, props = {}) => {
    (window.dataLayer = window.dataLayer || []).push({ event: name, ...props });
    if (window.umami) send(name, props);
    else if (statsOn && early.length < 20) early.push([name, props]);
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href*="rfq"], a[href^="tel:"], a[href^="mailto:"]');
    if (a) track('cta_click', { href: a.getAttribute('href'), where: a.closest('section,header,footer')?.className.split(' ')[0] || 'page' });
  });

  /* Year */
  document.querySelectorAll('[data-year]').forEach(el => el.textContent = new Date().getFullYear());

  /* Sticky header state */
  const header = document.querySelector('.header');
  if (header) {
    const onScroll = () => header.classList.toggle('is-stuck', scrollY > 40);
    onScroll(); addEventListener('scroll', onScroll, { passive: true });
  }

  /* Close the mobile menu on link tap / Escape */
  const toggle = document.querySelector('.nav-toggle');
  if (toggle) {
    toggle.addEventListener('click', e => { if (e.target.closest('.nav-panel a')) toggle.open = false; });
    addEventListener('keydown', e => { if (e.key === 'Escape' && toggle.open) { toggle.open = false; toggle.querySelector('summary').focus(); } });
    toggle.addEventListener('toggle', () => document.documentElement.style.overflow = toggle.open ? 'hidden' : '');
  }

  /* Mega menus: hover on desktop, click/keyboard everywhere */
  const mms = [...document.querySelectorAll('.has-mm')];
  const closeAll = except => mms.forEach(li => { if (li !== except) { li.classList.remove('is-open'); li.querySelector('.mm-btn').setAttribute('aria-expanded', 'false'); } });
  mms.forEach(li => {
    const btn = li.querySelector('.mm-btn');
    btn.addEventListener('click', () => { const open = !li.classList.contains('is-open'); closeAll(li); li.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', String(open)); });
    li.addEventListener('mouseenter', () => btn.setAttribute('aria-expanded', 'true'));
    li.addEventListener('mouseleave', () => { if (!li.classList.contains('is-open')) btn.setAttribute('aria-expanded', 'false'); });
  });
  document.addEventListener('click', e => { if (!e.target.closest('.has-mm')) closeAll(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') { const open = document.querySelector('.has-mm.is-open .mm-btn'); closeAll(); open && open.focus(); } });

  /* Hero headline rise */
  const hero = document.querySelector('.hero');
  if (hero) requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add('is-ready')));

  /* Reveal system */
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll('[data-reveal]').forEach(el => { el.style.setProperty('--d', el.dataset.revealDelay || 0); io.observe(el); });

  /* Showstopper: the hero runs a progressive die — one station per stroke, on a loop */
  const press = document.querySelector('[data-press]');
  if (press) {
    const feats = [...press.querySelectorAll('.st-feat, .st-part-final')];
    const stations = [...press.querySelectorAll('[data-station]')];
    const hls = [...press.querySelectorAll('[data-hl]')];
    const pips = [...press.querySelectorAll('.pip')];
    const descs = [...press.querySelectorAll('[data-desc]')];
    const stage = press.querySelector('.press__stage');
    const svg = press.querySelector('.story__svg');
    const strokeEl = press.querySelector('[data-stroke]');
    const XS = [100, 260, 420, 580, 740, 920];
    let step = -1, strokes = 0, hitTimer, loopTimer, resumeTimer, visible = true, hovering = false, userHold = false, paused = false;
    let mode = 'svg', ctl = null;   // 'svg' | '3d' | 'video'

    const pan = () => {
      if (!svg || innerWidth > 700) { if (svg) svg.style.transform = ''; return; }
      const w = svg.getBoundingClientRect().width, view = stage.clientWidth;
      const x = XS[Math.max(0, step - 1)] / 1000 * w;
      const max = w - view + 32;
      svg.style.transform = `translateX(${-Math.min(max, Math.max(0, x - view / 2))}px)`;
    };
    /* pips + description only (used by every mode) */
    const setUI = s => {
      pips.forEach((pp, i) => { pp.classList.toggle('is-on', i + 1 === s); pp.classList.toggle('is-done', mode === 'svg' && i + 1 < s); pp.setAttribute('aria-pressed', String(i + 1 === s)); });
      descs.forEach(d => d.classList.toggle('is-on', +d.dataset.desc === Math.max(1, s)));
    };
    const countStroke = () => { strokes++; if (strokeEl) strokeEl.textContent = String(strokes).padStart(4, '0'); };
    const set = s => {
      step = s;
      feats.forEach(f => f.classList.toggle('is-shown', +f.dataset.op <= s));
      stations.forEach(st => st.classList.toggle('is-active', +st.dataset.station === s));
      hls.forEach(h => h.classList.toggle('is-active', +h.dataset.hl === s));
      setUI(s);
      if (s >= 1 && s <= 5 && !reduce && mode !== 'video') {
        countStroke();
        press.dataset.hit = '1'; clearTimeout(hitTimer); hitTimer = setTimeout(() => press.dataset.hit = '0', 200);
      }
      pan();
    };
    const running = () => mode !== '3d' && !reduce && !paused && visible && !hovering && !userHold && !document.hidden;
    const tick = () => {
      clearTimeout(loopTimer);
      if (!running()) return;
      const next = step >= 6 ? 0 : step + 1;
      set(next);
      loopTimer = setTimeout(tick, next === 6 ? 3200 : next === 0 ? 450 : 1350);
    };
    const resume = () => { clearTimeout(loopTimer); loopTimer = setTimeout(tick, 900); };

    pips.forEach((pp, i) => pp.addEventListener('click', () => {
      userHold = true; clearTimeout(loopTimer); clearTimeout(resumeTimer);
      press.querySelector('[data-descs]')?.setAttribute('aria-live', 'polite');
      if (mode === '3d') { ctl.focus(i); track('press_step', { op: i + 1, mode }); return; }
      set(i + 1); track('press_step', { op: i + 1, mode });
      resumeTimer = setTimeout(() => { userHold = false; resume(); }, 9000);
    }));
    if (matchMedia('(hover: hover)').matches) {
      press.addEventListener('mouseenter', () => { hovering = true; clearTimeout(loopTimer); });
      press.addEventListener('mouseleave', () => { hovering = false; resume(); });
    }
    new IntersectionObserver(es => { visible = es[0].isIntersecting; visible ? resume() : clearTimeout(loopTimer); }, { threshold: 0.2 }).observe(press);
    document.addEventListener('visibilitychange', () => document.hidden ? clearTimeout(loopTimer) : resume());
    addEventListener('resize', pan);

    const pauseBtn = press.querySelector('[data-pause]');
    if (pauseBtn) {
      if (reduce) pauseBtn.hidden = true;
      pauseBtn.addEventListener('click', () => {
        paused = !paused;
        pauseBtn.textContent = paused ? 'Play' : 'Pause';
        pauseBtn.setAttribute('aria-pressed', String(paused));
        if (mode === '3d') { paused ? ctl.pause() : ctl.resume(); return; }
        paused ? clearTimeout(loopTimer) : resume();
      });
    }
    if (reduce) set(6); else { set(0); loopTimer = setTimeout(tick, 1100); }

    /* Upgrade path: real footage (data-video) → real-time 3D → SVG strip (already running) */
    const saveData = navigator.connection && navigator.connection.saveData;
    const canGL = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } };
    const boot3d = () => {
      if (reduce || saveData || innerWidth < 640 || !canGL()) return;
      const go = () => import('/assets/js/press3d.js').then(m => {
        ctl = m.start(press, { onFocus: i => setUI(i + 1), onStroke: countStroke });
        if (!ctl) return;
        mode = '3d'; clearTimeout(loopTimer);
        if (paused) ctl.pause();
        track('press_mode', { mode: '3d' });
      }).catch(() => { /* stay on the SVG strip */ });
      ('requestIdleCallback' in window) ? requestIdleCallback(go, { timeout: 2500 }) : setTimeout(go, 1200);
    };
    const videoSrc = press.dataset.video;
    if (videoSrc && !reduce && !saveData) {
      const v = document.createElement('video');
      Object.assign(v, { muted: true, loop: true, playsInline: true, autoplay: true, preload: 'metadata' });
      v.className = 'press__video'; v.setAttribute('aria-hidden', 'true');
      if (press.dataset.poster) v.poster = press.dataset.poster;
      v.addEventListener('playing', () => { mode = 'video'; press.classList.add('press--video'); track('press_mode', { mode: 'video' }); }, { once: true });
      v.addEventListener('error', () => { v.remove(); boot3d(); }, { once: true });
      v.src = videoSrc;
      stage.prepend(v);
      if (pauseBtn) pauseBtn.addEventListener('click', () => { if (mode === 'video') paused ? v.pause() : v.play(); });
    } else {
      boot3d();
    }
  }

  /* v2 hero: real footage (data-video) → full-bleed 3D die (desktop) → still image */
  const hero2 = document.querySelector('[data-hero]');
  if (hero2) {
    const media = hero2.querySelector('.hero2__media');
    const live = hero2.querySelector('[data-live]');
    const pauseBtn2 = hero2.querySelector('[data-hero-pause]');
    const saveData2 = navigator.connection && navigator.connection.saveData;
    let ctl2 = null, paused2 = false, vid = null;
    const showLive = () => { if (live) live.hidden = false; };
    const boot3d2 = () => {
      if (reduce || saveData2 || innerWidth < 900) return;
      try { if (!document.createElement('canvas').getContext('webgl2')) return; } catch (e) { return; }
      const go = () => import('/assets/js/press3d.js').then(m => {
        ctl2 = m.start(hero2, { fill: true });
        if (ctl2) { showLive('Live: progressive tool, 5 stations'); track('press_mode', { mode: '3d-hero' }); }
      }).catch(() => {});
      ('requestIdleCallback' in window) ? requestIdleCallback(go, { timeout: 2500 }) : setTimeout(go, 1200);
    };
    /* phones get a lighter cut of the reel; reduced motion / data saver keep the still and the Watch button */
    if (hero2.dataset.video && !reduce && !saveData2) {
      vid = document.createElement('video');
      Object.assign(vid, { muted: true, loop: true, playsInline: true, autoplay: true, preload: 'metadata' });
      /* iOS only autoplays when these are attributes, not just properties */
      ['muted', 'playsinline', 'autoplay', 'loop'].forEach(a => vid.setAttribute(a, ''));
      vid.setAttribute('aria-hidden', 'true');
      if (hero2.dataset.poster) vid.poster = hero2.dataset.poster;
      vid.addEventListener('playing', () => { hero2.classList.add('is-video'); showLive('Filmed at Genex, Walsall'); }, { once: true });
      vid.addEventListener('error', () => { vid.remove(); vid = null; boot3d2(); }, { once: true });
      vid.src = (innerWidth < 700 && hero2.dataset.videoMobile) || hero2.dataset.video;
      media.prepend(vid);
      /* autoplay can be refused (Low Power Mode, energy saver): keep the poster; the Watch button still works */
      const tryPlay = vid.play(); if (tryPlay) tryPlay.catch(() => {});
    } else boot3d2();
    pauseBtn2 && pauseBtn2.addEventListener('click', () => {
      paused2 = !paused2;
      pauseBtn2.textContent = paused2 ? 'Play' : 'Pause'; pauseBtn2.setAttribute('aria-pressed', String(paused2));
      if (ctl2) paused2 ? ctl2.pause() : ctl2.resume();
      if (vid) paused2 ? vid.pause() : vid.play();
    });
  }


  /* Metal pressings page: interactive 3D progression tool, loaded only when scrolled into view on a capable desktop */
  const die = document.querySelector('[data-die]');
  if (die && !reduce && innerWidth >= 700 && !(navigator.connection && navigator.connection.saveData)) {
    const io2 = new IntersectionObserver(es => {
      if (!es[0].isIntersecting) return;
      io2.disconnect();
      try { if (!document.createElement('canvas').getContext('webgl2')) return; } catch (e) { return; }
      import('/assets/js/press3d.js').then(m => {
        const ctl = m.start(die, {});
        if (!ctl) return;
        const b = die.querySelector('[data-die-pause]'); let paused = false;
        if (b) { b.hidden = false; b.addEventListener('click', () => { paused = !paused; paused ? ctl.pause() : ctl.resume(); b.textContent = paused ? 'Play' : 'Pause'; b.setAttribute('aria-pressed', String(paused)); }); }
        track('press_mode', { mode: '3d-pressings-page' });
      }).catch(() => {});
    }, { rootMargin: '200px' });
    io2.observe(die);
  }

  /* Film band: the reel only downloads and plays while it's on screen (and never under reduced motion / data saver) */
  document.querySelectorAll('[data-autoplay]').forEach(fig => {
    const v = fig.querySelector('video');
    if (!v || reduce || (navigator.connection && navigator.connection.saveData)) return;
    new IntersectionObserver(es => {
      if (es[0].isIntersecting) {
        if (!v.src) { v.src = v.dataset.src; v.addEventListener('playing', () => fig.classList.add('is-playing'), { once: true }); }
        v.play().catch(() => {});
      } else v.pause();
    }, { threshold: 0.35 }).observe(fig);
  });

  /* Video cards open in a modal player with sound and controls */
  const vmodal = document.querySelector('[data-vmodal]');
  if (vmodal && typeof vmodal.showModal === 'function') {
    const mv = vmodal.querySelector('video');
    const close = () => { mv.pause(); vmodal.close(); };
    document.querySelectorAll('button[data-video]').forEach(b => b.addEventListener('click', () => {
      mv.src = b.dataset.video; vmodal.querySelector('[data-vmodal-title]').textContent = b.dataset.title || '';
      vmodal.showModal(); mv.play().catch(() => {}); track('video_open', { src: b.dataset.video });
    }));
    vmodal.querySelector('[data-vmodal-close]').addEventListener('click', close);
    vmodal.addEventListener('click', e => { if (e.target === vmodal) close(); });
    vmodal.addEventListener('close', () => mv.pause());
  } else {
    document.querySelectorAll('button[data-video]').forEach(b => b.addEventListener('click', () => { location.href = b.dataset.video; }));
  }

  /* Concern form: quality or environmental concerns are stored in the Supabase 'concerns' table
     (attachments in the private 'concern-files' bucket) and emailed to the quality team by the
     notify-enquiries function. See supabase/setup.sql and supabase/functions/notify-enquiries. */
  const cform = document.querySelector('[data-concern]');
  if (cform) {
    /* Attachments: photos and documents. These limits mirror the storage rules in supabase/setup.sql
       (the server is the real gate) and keep the notification email under mailbox size limits. */
    const CF_OK = /\.(jpe?g|png|webp|heic|heif|pdf|docx?|xlsx?)$/i, CF_MAX = 5, CF_TOTAL = 20971520;
    const cfile = cform.querySelector('input[type=file]'), clist = cform.querySelector('[data-files]'), cferr = cform.querySelector('[data-fileerr]');
    const cfiles = () => cfile ? [...cfile.files].filter(f => f && f.name && f.size) : [];
    const fileProblem = () => {
      const fs = cfiles();
      if (fs.length > CF_MAX) return 'Add up to ' + CF_MAX + ' files.';
      const bad = fs.find(f => !CF_OK.test(f.name));
      if (bad) return bad.name + ' is a file type we can\'t take. Use JPG, PNG, HEIC, PDF, Word or Excel.';
      if (fs.reduce((n, f) => n + f.size, 0) > CF_TOTAL) return 'Those files are over 20 MB in total. Send fewer or smaller files.';
      return '';
    };
    const check = f => {
      const i = f.querySelector('input, select, textarea'); if (!i) return true;
      /* the database counts trimmed text, so the browser check must too */
      if (i.name === 'details') i.setCustomValidity(i.value.trim().length < 10 ? 'Tell us a little more' : '');
      if (i.type === 'file') { const m = fileProblem(); i.setCustomValidity(m); if (cferr) cferr.textContent = m; }
      const ok = i.disabled || i.checkValidity(); f.classList.toggle('is-invalid', !ok); i.setAttribute('aria-invalid', String(!ok)); return ok;
    };
    cform.querySelectorAll('.field').forEach(f => f.querySelector('input, select, textarea')?.addEventListener('blur', () => check(f)));
    if (cfile && clist) {
      const drop = cfile.closest('.drop');
      ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, () => drop.classList.add('is-over')));
      ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, () => drop.classList.remove('is-over')));
      cfile.addEventListener('change', () => {
        clist.innerHTML = '';
        cfiles().forEach(f => {
          const li = document.createElement('li'); li.innerHTML = '<span></span><span></span>';
          li.children[0].textContent = f.name;
          li.children[1].textContent = f.size > 1048576 ? (f.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(f.size / 1024)) + ' KB';
          clist.append(li);
        });
        check(cfile.closest('.field'));
      });
    }
    cform.setAttribute('novalidate', '');
    cform.addEventListener('submit', async e => {
      e.preventDefault();
      const bad = [...cform.querySelectorAll('.field')].filter(f => !check(f));
      if (bad.length) { bad[0].querySelector('input, select, textarea').focus(); return; }
      const btn = cform.querySelector('[type=submit]');
      if (btn.getAttribute('aria-busy') === 'true') return;   /* already sending: Enter in a field must not send it twice */
      btn.setAttribute('aria-busy', 'true'); cform.querySelector('[data-neterr]').hidden = true;
      try {
        const cfg = window.GENEX_CFG || {}, fd = new FormData(cform);
        const spam = !!(fd.get('website_url') || '').toString().trim();   /* bots get the success screen; nothing is sent */
        if (!spam && cfg.supabaseUrl && cfg.supabaseAnonKey) {
          const val = k => (fd.get(k) || '').toString().trim() || null;
          const anon = fd.get('anonymous') !== null;   /* anonymous reports never carry contact details */
          const base = cfg.supabaseUrl.replace(/\/$/, '');
          const auth = { apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + cfg.supabaseAnonKey };
          /* Attachments go up first, into one random folder per report; the row then lists their paths.
             The public key can only add files: it cannot list, read or replace them. */
          const folder = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)), paths = [];
          for (const [n, file] of cfiles().entries()) {
            const path = folder + '/' + (n + 1) + '-' + file.name.replace(/[^\w.\-]+/g, '_').slice(-100);
            const up = await fetch(base + '/storage/v1/object/concern-files/' + path, {
              method: 'POST', headers: { ...auth, 'x-upsert': 'false', 'Content-Type': file.type || 'application/octet-stream' }, body: file
            });
            if (!up.ok) throw new Error('upload ' + up.status);
            paths.push(path);
          }
          const row = { kind: val('kind'), details: val('details'), reference: val('reference'), name: anon ? null : val('name'), company: anon ? null : val('company'), email: anon ? null : val('email'), phone: anon ? null : val('phone'), anonymous: anon, source: location.href.slice(0, 500), status: 'new' };
          if (paths.length) row.files = paths;
          const res = await fetch(base + '/rest/v1/concerns', {
            method: 'POST',
            headers: { ...auth, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
            body: JSON.stringify(row)
          });
          if (!res.ok) throw new Error('insert ' + res.status);
        } else if (!spam) {
          /* No backend configured. Only a build that says it is a demo may show success without sending;
             the live site must show the error with the phone and email fallback. */
          if (cfg.demo !== true) throw new Error('no backend configured');
          await new Promise(r => setTimeout(r, 700));
        }
        track('concern_submit', { kind: fd.get('kind') });
        cform.hidden = true;
        const ok = document.querySelector('[data-concern-ok]'); ok.classList.add('is-shown'); ok.setAttribute('tabindex', '-1'); ok.focus();
      } catch (err) {
        btn.removeAttribute('aria-busy'); cform.querySelector('[data-neterr]').hidden = false;
      }
    });
    /* "Report anonymously" makes the contact fields optional */
    const anon = cform.querySelector('[name=anonymous]');
    /* anonymous: contact fields are switched off (disabled fields aren't validated or sent) */
    const syncAnon = () => {
      cform.querySelectorAll('[data-contact] .field').forEach(f => {
        const i = f.querySelector('input'); i.disabled = anon.checked; f.classList.toggle('is-off', anon.checked);
        if (anon.checked) { f.classList.remove('is-invalid'); i.removeAttribute('aria-invalid'); }
      });
      /* nobody to contact on an anonymous report, so the "within 24 hours" promise comes off */
      const note = cform.querySelector('[data-reply-note]'); if (note) note.hidden = anon.checked;
    };
    /* the browser can bring the tick back (Back button, a reloaded tab) without a change event */
    if (anon) { anon.addEventListener('change', syncAnon); syncAnon(); addEventListener('pageshow', syncAnon); }
  }

  /* Supabase: upload drawings to the private 'rfq-files' bucket, then insert the RFQ row.
     The anon key can only INSERT (see supabase/setup.sql); it cannot read anything back. */
  async function submitToSupabase(form, cfg) {
    const base = cfg.supabaseUrl.replace(/\/$/, '');
    const auth = { apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + cfg.supabaseAnonKey };
    const fd = new FormData(form);
    if ((fd.get('website_url') || '').toString().trim()) return;   /* spam trap filled: drop silently */
    const files = fd.getAll('files').filter(f => f && f.name && f.size);
    /* Mirrors the server-side rules in supabase/setup.sql (the server is the real gate) */
    const ALLOWED = /\.(step|stp|igs|iges|x_t|dxf|dwg|pdf|zip)$/i;
    if (files.length > 10) throw new Error('too many files');
    for (const f of files) {
      if (!ALLOWED.test(f.name) || f.size > 52428800) throw new Error('file type or size: ' + f.name);
    }
    const folder = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36));
    const paths = [];
    for (const [n, file] of files.entries()) {
      /* numbered, so two files whose names clean up to the same text can't collide and fail the upload */
      const safe = file.name.replace(/[^\w.\-]+/g, '_').slice(-100);
      const path = `${folder}/${n + 1}-${safe}`;
      const up = await fetch(`${base}/storage/v1/object/rfq-files/${path}`, {
        method: 'POST', headers: { ...auth, 'x-upsert': 'false', 'Content-Type': file.type || 'application/octet-stream' }, body: file
      });
      if (!up.ok) throw new Error('upload ' + up.status);
      paths.push(path);
    }
    const val = k => (fd.get(k) || '').toString().trim() || null;
    const row = {
      name: val('name'), company: val('company'), email: val('email'), phone: val('phone'), country: val('country'),
      /* optional on the form, but the database column is required: say plainly that none was given */
      part: val('part'), annual_volume: val('volume') || 'Not given', prototype_qty: val('protoqty'), material: val('material'),
      finish: val('finish'), stages: fd.getAll('stage').map(String), ppap: val('ppap'), needed_by: val('sop'),
      notes: val('notes'), nda_requested: fd.get('nda') !== null, files: paths, source: location.href.slice(0, 500), status: 'new'
    };
    const res = await fetch(`${base}/rest/v1/rfqs`, {
      method: 'POST', headers: { ...auth, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(row)
    });
    if (!res.ok) throw new Error('insert ' + res.status);
  }

  /* RFQ form: drop zone, on-blur validation, designed states */
  const form = document.querySelector('[data-rfq]');
  if (form) {
    const drop = form.querySelector('.drop');
    const fileInput = drop?.querySelector('input[type=file]');
    const list = form.querySelector('[data-files]');
    const fmt = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
    const renderFiles = () => {
      list.innerHTML = '';
      [...fileInput.files].forEach(f => {
        const li = document.createElement('li');
        li.innerHTML = '<span></span><span></span>';
        li.children[0].textContent = f.name; li.children[1].textContent = fmt(f.size);
        list.append(li);
      });
    };
    if (drop && fileInput) {
      ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, () => drop.classList.add('is-over')));
      ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, () => drop.classList.remove('is-over')));
      fileInput.addEventListener('change', renderFiles);
    }

    const validate = field => {
      const input = field.querySelector('input, select, textarea');
      if (!input) return true;
      const ok = input.checkValidity();
      field.classList.toggle('is-invalid', !ok);
      input.setAttribute('aria-invalid', String(!ok));
      return ok;
    };
    form.querySelectorAll('.field').forEach(f => {
      const input = f.querySelector('input, select, textarea');
      input?.addEventListener('blur', () => validate(f));
      input?.addEventListener('input', () => f.classList.contains('is-invalid') && validate(f));
    });

    form.setAttribute('novalidate', '');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const fields = [...form.querySelectorAll('.field')];
      const bad = fields.filter(f => !validate(f));
      if (bad.length) { bad[0].querySelector('input, select, textarea').focus(); track('rfq_error', { count: bad.length }); return; }
      const btn = form.querySelector('[type=submit]');
      if (btn.getAttribute('aria-busy') === 'true') return;   /* already sending: don't send the same request twice */
      btn.setAttribute('aria-busy', 'true');
      try {
        /* Sends to Supabase when configured. With no backend, only a build that says it is a demo
           (config.js demo: true, preview and local only) may show success; the live site shows the error. */
        const cfg = window.GENEX_CFG || {};
        if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
          await submitToSupabase(form, cfg);
        } else if (form.dataset.endpoint) {
          const res = await fetch(form.dataset.endpoint, { method: 'POST', body: new FormData(form) });
          if (!res.ok) throw new Error(res.status);
        } else {
          if (cfg.demo !== true) throw new Error('no backend configured');
          await new Promise(r => setTimeout(r, 900));
        }
        track('rfq_submit', { stages: [...form.querySelectorAll('[name=stage]:checked')].map(i => i.value).join(',') });
        form.hidden = true;
        const ok = document.querySelector('[data-success]');
        ok.classList.add('is-shown'); ok.setAttribute('tabindex', '-1'); ok.focus();
      } catch (err) {
        btn.removeAttribute('aria-busy');
        const msg = form.querySelector('[data-neterr]');
        if (!msg.dataset.base) msg.dataset.base = msg.innerHTML;
        /* a file broke a rule: say which, so the visitor doesn't think the site is down */
        const m = String((err && err.message) || '');
        if (m === 'too many files') msg.textContent = 'Please attach no more than 10 files. Nothing you typed is lost.';
        else if (m.indexOf('file type or size: ') === 0) msg.textContent = 'We can\'t take "' + m.slice(19) + '". Files must be STEP, IGES, X_T, DXF, DWG, PDF or ZIP, and under 50 MB each. Nothing you typed is lost.';
        else msg.innerHTML = msg.dataset.base;
        msg.hidden = false;
      }
    });
  }
})();
