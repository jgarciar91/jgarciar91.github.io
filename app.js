(() => {
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* Divide un texto en letras sin perderlo para lectores de pantalla */
  function split(el) {
    const words = el.textContent.trim().split(/\s+/);
    const sr = document.createElement('span');
    sr.className = 'sr';
    sr.textContent = words.join(' ');
    const vis = document.createElement('span');
    vis.setAttribute('aria-hidden', 'true');
    let i = 0;
    words.forEach((w, n) => {
      const word = document.createElement('span');
      word.className = 'word';
      for (const c of w) {
        const ch = document.createElement('span');
        ch.className = 'ch';
        ch.textContent = c;
        ch.style.setProperty('--i', i++);
        word.append(ch);
      }
      if (n) vis.append(' ');
      vis.append(word);
    });
    el.replaceChildren(sr, vis);
  }
  $$('.rise, .fill').forEach(split);

  /* Aparición al entrar en pantalla */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  const watch = () => $$('.rise, .fade').forEach(e => io.observe(e));

  /* Animaciones de proyecto: se cargan al acercarse y solo se mueven a la vista; un clic las pausa */
  $$('.anim video').forEach(v => {
    if (still) { v.controls = true; return; }
    let stop = false;
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !stop) v.play().catch(err => { if (err.name !== 'AbortError') v.controls = true; });
      else v.pause();
    }, { rootMargin: '200px 0px' }).observe(v);
    v.addEventListener('click', () => { stop = !v.paused; stop ? v.pause() : v.play(); });
  });

  /* Cargador: solo en la primera visita de la sesión */
  function start() {
    document.body.classList.add('ready');
    watch();
  }
  const loader = $('.loader');
  if (loader && root.classList.contains('loading')) {
    const pics = $$('img', loader);
    const ready = Promise.all(pics.map(p => p.decode().catch(() => {})));
    Promise.race([ready, new Promise(r => setTimeout(r, 2500))]).then(() => {
      let n = 0;
      pics[0].classList.add('on');
      const t = setInterval(() => {
        n++;
        if (n < pics.length) { pics[n].classList.add('on'); return; }
        clearInterval(t);
        loader.classList.add('out');
        start();
        setTimeout(() => root.classList.remove('loading'), 700);
      }, 260);
    });
  } else start();

  /* Al cambiar de idioma se vuelve al mismo punto de la página */
  try {
    const at = +sessionStorage.at;
    sessionStorage.removeItem('at');
    if (at > 0) {
      const back = () => scrollTo({ top: at * (root.scrollHeight - innerHeight), behavior: 'instant' });
      back();
      const y = scrollY;
      /* Al terminar de cargar puede cambiar la altura; no se mueve si la persona ya se ha desplazado */
      if (document.readyState !== 'complete') addEventListener('load', () => { if (Math.abs(scrollY - y) < 2) back(); }, { once: true });
    }
  } catch (_) {}

  /* Desplazamiento suave con rueda */
  let target = scrollY, moving = false;
  const max = () => root.scrollHeight - innerHeight;
  function glide() {
    const d = target - scrollY;
    if (Math.abs(d) < 1) { scrollTo(0, target); moving = false; return; }
    const step = d * .12;
    scrollTo(0, scrollY + (Math.abs(step) < 1 ? Math.sign(d) : step));
    requestAnimationFrame(glide);
  }
  function go(y) {
    target = clamp(y, 0, max());
    if (still) return scrollTo(0, target);
    if (!moving) { moving = true; requestAnimationFrame(glide); }
  }
  const plane = $('.plane');
  if (mouse && !still && !plane) {
    addEventListener('wheel', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || root.classList.contains('loading')) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      const k = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1;
      go((moving ? target : scrollY) + e.deltaY * k);
    }, { passive: false });
    ['keydown', 'pointerdown', 'touchstart'].forEach(t => addEventListener(t, () => { target = scrollY; }, { passive: true }));
  }

  /* Enlaces: anclas suaves y fundido entre páginas */
  const topOf = el => el.getBoundingClientRect().top + scrollY;
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (a.closest('.lang')) try { sessionStorage.at = scrollY / Math.max(1, max()); } catch (_) {}
    if (a.dataset.next) {
      e.preventDefault();
      const list = $('.cases'), n = +a.dataset.next;
      const items = $$('.case');
      return go(n < items.length ? topOf(list) + n * items[0].offsetHeight : topOf($('#resultados')));
    }
    if (url.pathname === location.pathname && url.hash) {
      const el = url.hash === '#inicio' ? document.body : $(url.hash);
      if (!el) return;
      e.preventDefault();
      history.pushState(null, '', url.hash);
      if (!el.hasAttribute('tabindex')) el.tabIndex = -1;
      el.focus({ preventScroll: true });
      return go(url.hash === '#inicio' ? 0 : topOf(el));
    }
    if (still || url.pathname === location.pathname) return;
    e.preventDefault();
    root.classList.add('leaving');
    setTimeout(() => { location.href = url.href; }, 340);
  });
  addEventListener('pageshow', e => { if (e.persisted) root.classList.remove('leaving'); });

  /* Formas orgánicas de luz difusa: nacen al dejar la portada y se colocan sobre «Qué hago» (WebGL) */
  (function orbs() {
    const cv = $('.orbs');
    const gl = cv && cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return;
    const FRAG = `
      precision highp float;
      uniform vec3 b[3]; uniform float t, power, edge, H;
      /* Anillo irregular y muy difuso: el borde da la luz y el interior queda como hueco oscuro */
      float haze(vec2 p, vec3 o, float s) {
        vec2 q = p - o.xy;
        float a = atan(q.y, q.x), len = length(q);
        float r = o.z * (1. + .13 * sin(2. * a + t * .42 + s) + .085 * sin(3. * a - t * .33 + s * 2.3));
        float d = (len - r) / o.z / .41;
        return exp(-d * d) * (.42 + .58 * (.5 + .5 * sin(a + s * 1.7 + t * .16)));
      }
      void main() {
        vec2 p = gl_FragCoord.xy;
        float g = power * (1. - (1. - haze(p, b[0], 1.2)) * (1. - haze(p, b[1], 3.9)) * (1. - haze(p, b[2], 5.6)));
        vec4 c = vec4(mix(vec3(.05, .2, .62), vec3(.41, .68, .98), smoothstep(.15, .85, g)) * g, g);
        /* Se apaga antes de llegar al texto de la sección */
        c *= 1. - smoothstep(edge - .15, edge, 1. - p.y / H);
        float n = fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - .5;
        gl_FragColor = clamp(c + vec4(vec3(n / 200.) * c.a, 0.), 0., 1.);
      }`;
    const sh = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn('orbs', gl.getProgramInfoLog(pr)); return; }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a');
    gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
    const uB = gl.getUniformLocation(pr, 'b'), uT = gl.getUniformLocation(pr, 't');
    const uS = gl.getUniformLocation(pr, 'power'), uE = gl.getUniformLocation(pr, 'edge'), uH = gl.getUniformLocation(pr, 'H');
    const top = $('.top'), hero = $('.hero');
    let w = 0, h = 0, k = 1, mx = 0, my = 0, x = 0, y = 0;
    function size() {
      k = Math.min(devicePixelRatio || 1, 1.5);
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * k; cv.height = h * k;
      gl.viewport(0, 0, cv.width, cv.height);
    }
    function draw(ms) {
      const s = ms / 1000, hh = hero.clientHeight, p = clamp(scrollY / hh), m = p * p * (3 - 2 * p);
      x += (mx - x) * .05; y += (my - y) * .05;
      /* Centro y radio de cada forma: en la portada (a) y ya como luz en «Qué hago» (z) */
      const small = w < 800;
      const a = small
        ? [[w * .56, hh - 205, w * .235], [w * 1.0, hh - 95, w * .36], [w * -.08, hh * .5, w * .2]]
        : [[w * .7, hh * .5, w * .135], [w * .97, hh * .84, w * .15], [w * .06, hh * .9, w * .1]];
      const z = small
        ? [[w * .58, h * .24, w * .25], [w * .86, h * .07, w * .33], [w * .14, h * .13, w * .3]]
        : [[w * .52, h * .05, w * .14], [w * .88, h * .12, w * .15], [w * .12, h * .14, w * .14]];
      gl.uniform3fv(uB, a.flatMap((o, i) => {
        const [cx, cy, r] = o.map((v, j) => v + (z[i][j] - v) * m);
        return [
          (cx + Math.sin(s * .21 + i * 2) * r * .12 + x * (14 + i * 10)) * k,
          (h - (cy + Math.cos(s * .17 + i) * r * .1 + y * (14 + i * 10))) * k,
          r * k];
      }));
      const on = clamp((p - .04) / .5);
      gl.uniform1f(uS, on * on * (3 - 2 * on)); /* la portada queda limpia: la luz nace al bajar */
      gl.uniform1f(uE, 1 - p + (small ? .33 : .37) + (1 - p) * .3);
      gl.uniform1f(uH, cv.height);
      gl.uniform1f(uT, s);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    size();
    addEventListener('resize', () => { size(); if (still) draw(4000); });
    if (still) { addEventListener('scroll', () => draw(4000), { passive: true }); return draw(4000); }
    if (mouse) addEventListener('pointermove', e => { mx = e.clientX / w - .5; my = e.clientY / h - .5; }, { passive: true });
    (function loop(ms) {
      if (top.getBoundingClientRect().bottom > 0) draw(ms || 0);
      requestAnimationFrame(loop);
    })();
  })();

  /* Efectos ligados al desplazamiento */
  const fills = still ? [] : $$('.fill').map(el => ({ el, chars: $$('.ch', el), last: -1 }));
  const deep = $('.deep'), deepImgs = deep ? $$('img', deep) : [];
  const ims = still ? [] : $$('.im img');
  const lenses = still ? [] : $$('.lens');
  const heroTitle = $('.hero-title'), heroPhoto = $('.hero-photo'), what = $('.what'), heroFoot = $('.hero-foot'), heroPin = $('.hero-pin');
  function frame() {
    const vh = innerHeight;
    root.classList.toggle('at-top', !!$('.hero') && scrollY < 40);
    root.classList.toggle('at-end', !!$('.foot') && scrollY > root.scrollHeight - vh - 60);
    for (const f of fills) {
      const r = (f.el.closest('[data-pin]') || f.el).getBoundingClientRect();
      if (r.top > vh * 1.2 || (r.bottom < -vh && f.last === 1)) continue;
      const pin = f.el.closest('[data-pin]');
      const p = pin ? clamp((vh * .62 - r.top) / (vh * .95)) : clamp((vh * .88 - r.top) / (vh * .55));
      if (p === f.last) continue;
      f.last = p;
      const n = f.chars.length, edge = 10;
      f.chars.forEach((c, i) => c.style.setProperty('--o', clamp((p * (n + edge) - i) / edge, .13, 1).toFixed(2)));
    }
    if (what) what.style.setProperty('--veil', clamp(scrollY / vh * 3).toFixed(3));
    if (heroPin) {
      const o = clamp(1.05 - scrollY / vh * 2.2);
      heroPin.style.opacity = o;
      heroPin.style.visibility = o ? '' : 'hidden';
    }
    if (!still) {
      if (heroTitle) {
        const p = Math.min(scrollY / vh, 1.1); /* con tope, para que un salto rápido también deje el estado final */
        heroTitle.style.transform = `translateY(${p * -9}vh)`;
        heroPhoto.style.opacity = 1 - p * .6;
        heroFoot.style.opacity = clamp(1 - p * 5);
      }
      if (deep) {
        const r = deep.getBoundingClientRect();
        if (r.top < vh && r.bottom > 0) for (const i of deepImgs) i.style.transform = `translateY(${r.top * i.dataset.z}px)`;
      }
      for (const l of lenses) {
        const r = l.getBoundingClientRect();
        if (r.top < vh && r.bottom > 0) l.style.setProperty('--p', (.18 + .82 * clamp((vh - r.top) / (vh * .5 + r.height * .5))).toFixed(3));
      }
      for (const i of ims) {
        const r = i.parentElement.getBoundingClientRect();
        if (r.top < vh && r.bottom > 0) i.style.transform = `scale(${1 + .07 * clamp(r.top / vh)})`;
      }
    }
  }
  let queued = false;
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; frame(); }); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  frame();

  /* Pase de imágenes en cada proyecto visible */
  const live = new Set();
  const vis = new IntersectionObserver(es => es.forEach(e => live[e.isIntersecting ? 'add' : 'delete'](e.target)), { threshold: .3 });
  $$('.shot').forEach(s => vis.observe(s));
  if (!still) setInterval(() => live.forEach(s => {
    const p = $$(':scope > img', s), n = p.findIndex(x => x.classList.contains('on'));
    p[n].classList.remove('on');
    p[(n + 1) % p.length].classList.add('on');
  }), 2600);

  /* Brillo de las tarjetas */
  if (mouse) $$('.chip').forEach(c => {
    c.addEventListener('pointermove', e => {
      const r = c.getBoundingClientRect();
      c.style.setProperty('--mx', e.clientX - r.left + 'px');
      c.style.setProperty('--my', e.clientY - r.top + 'px');
    });
    c.addEventListener('pointerleave', () => { c.style.removeProperty('--mx'); c.style.removeProperty('--my'); });
  });

  /* Archivo: mosaico infinito que se arrastra */
  if (plane) {
    const tiles = $$('.tile'), cols = 8, rows = Math.floor(tiles.length / cols);
    let w, h, g, W, H, x = 0, y = 0, vx = 0, vy = 0, held = false, px, py, dist = 0, idle = 0;
    const mod = (a, n) => ((a % n) + n) % n;
    const size = () => {
      g = innerWidth < 800 ? 18 : 32;
      w = Math.max(210, innerWidth / 4.8, (innerHeight / (rows - 1) - g) / .75);
      h = w * .75; W = cols * (w + g); H = rows * (h + g);
      tiles.forEach(t => { t.style.width = w + 'px'; t.style.height = h + 'px'; });
    };
    const draw = () => tiles.forEach((t, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      const X = mod(c * (w + g) + x + w + g, W) - w - g;
      const Y = mod(r * (h + g) + (c % 2) * h * .35 + y + h + g, H) - h - g;
      t.style.transform = `translate3d(${X}px, ${Y}px, 0)`;
    });
    const loop = () => {
      if (!held) {
        x += vx; y += vy; vx *= .94; vy *= .94;
        if (!still && ++idle > 40 && !plane.matches(':hover') && !plane.contains(document.activeElement)) { x -= .4; y -= .25; }
      }
      draw();
      requestAnimationFrame(loop);
    };
    plane.addEventListener('pointerdown', e => { if (e.button) return; held = true; dist = 0; vx = vy = 0; px = e.clientX; py = e.clientY; });
    addEventListener('pointermove', e => {
      if (!held) return;
      const dx = e.clientX - px, dy = e.clientY - py;
      px = e.clientX; py = e.clientY; dist += Math.abs(dx) + Math.abs(dy);
      if (dist > 6) plane.classList.add('drag');
      x += dx; y += dy; vx = dx; vy = dy; idle = 0;
    });
    const drop = () => { held = false; setTimeout(() => plane.classList.remove('drag')); };
    addEventListener('pointerup', drop);
    addEventListener('pointercancel', drop);
    plane.addEventListener('dragstart', e => e.preventDefault());
    plane.addEventListener('click', e => { if (dist > 6) { e.preventDefault(); e.stopPropagation(); } }, true);
    addEventListener('wheel', e => { if (e.ctrlKey) return; e.preventDefault(); x -= e.deltaX; y -= e.deltaY; vx = vy = 0; idle = 0; }, { passive: false });
    plane.addEventListener('focusin', e => {
      if (!e.target.matches(':focus-visible')) return;
      const r = e.target.getBoundingClientRect();
      x += innerWidth / 2 - r.left - w / 2; y += innerHeight / 2 - r.top - h / 2; vx = vy = 0;
    });
    addEventListener('resize', size);
    size(); loop();
  }
})();
