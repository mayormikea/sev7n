// Scroll reveal and the glowing particle globe
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!calm) {
    const seen = new IntersectionObserver(list => list.filter(x => x.isIntersecting).forEach((x, i) => {
      x.target.animate([{ opacity: 0, translate: '0 28px' }, { opacity: 1, translate: '0 0' }], { duration: 1100, delay: i * 110, easing: "cubic-bezier(.16,1,.3,1)", fill: 'backwards' });
      seen.unobserve(x.target);
    }), { threshold: 0.15 });
    document.querySelectorAll('section h2, section .glass-card:not(a)').forEach(el => seen.observe(el));
  }
  const c = document.getElementById('orb'); if (!c) return;
  const g = c.getContext('2d'), S = 800, N = 900;
  const q = Math.min(devicePixelRatio || 1, 2);
  c.width = c.height = S * q;
  g.scale(q, q);
  const dots = Array.from({ length: N }, (_, i) => {
    const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
  let visible = true;
  new IntersectionObserver(e => visible = e[0].isIntersecting).observe(c);
  const draw = t => {
    if (!calm) requestAnimationFrame(draw);
    if (!visible) return;
    g.clearRect(0, 0, S, S);
    g.globalCompositeOperation = 'lighter';
    const turn = t / 6000, cos = Math.cos(turn), sin = Math.sin(turn);
    for (const [x, y, z] of dots) {
      const depth = (z * cos - x * sin + 1) / 2;
      const wave = 1 + .09 * Math.sin(y * 7 + t / 700) * Math.cos(x * 5 + t / 900);
      g.fillStyle = `hsla(${225 + (y + 1) * 45},95%,68%,${.12 + depth * .8})`;
      g.beginPath();
      g.arc(S / 2 + (x * cos + z * sin) * 260 * wave, S / 2 + y * 260 * wave, .8 + depth * 2, 0, 7);
      g.fill();
    }
    g.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = `hsla(${235 + i * 35},95%,65%,.35)`;
      g.beginPath();
      g.ellipse(S / 2, S / 2, 350, 90 + i * 35, turn * (i + 1) / 2 + i, 0, 5);
      g.stroke();
    }
  };
  requestAnimationFrame(draw);
})();

// Soft light that follows the pointer across cards
document.addEventListener('pointermove', e => {
  const card = e.target.closest?.('.glass-card'); if (!card) return;
  const r = card.getBoundingClientRect();
  card.style.setProperty('--x', `${e.clientX - r.left}px`);
  card.style.setProperty('--y', `${e.clientY - r.top}px`);
}, { passive: true });

// The globe glides gently toward the pointer
(() => {
  const orb = document.getElementById('mark');
  if (!orb || matchMedia('(prefers-reduced-motion: reduce), (pointer: coarse)').matches) return;
  let tx = 0, ty = 0, x = 0, y = 0, frame = 0, last = 0;
  const glide = now => {
    const k = 1 - Math.exp(-Math.min(now - last, 50) / 280); last = now;
    x += (tx - x) * k; y += (ty - y) * k;
    orb.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
    frame = Math.abs(tx - x) + Math.abs(ty - y) > .1 ? requestAnimationFrame(glide) : 0;
  };
  addEventListener('pointermove', e => {
    tx = (e.clientX / innerWidth - .5) * 36; ty = (e.clientY / innerHeight - .5) * 36;
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(glide); }
  }, { passive: true });
})();

// iOS-style nav: the highlight slides to the section on screen
(() => {
  const nav = document.querySelector('header.fixed nav'); if (!nav) return;
  const icons = {
    home: 'M3 11l9-8 9 8M5 10v10h14V10', about: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v6M12 7h.01',
    roster: 'M9 4a4 4 0 100 8 4 4 0 000-8zM2 21c0-8 14-8 14 0M17 5a3 3 0 010 6M18 15c3 1 4 3 4 6',
    matches: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', shop: 'M5 8h14l-1 13H6zM9 9V6a3 3 0 016 0v3'
  };
  const ids = Object.keys(icons), top = [...nav.querySelectorAll('a')];
  nav.insertAdjacentHTML('afterbegin', '<span class="ios-pill" aria-hidden="true"></span>');
  document.body.insertAdjacentHTML('beforeend', `<div class="ios-tabs" role="navigation" aria-label="Sections"><i aria-hidden="true"></i>${ids.map(id => `<a href="#${id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[id]}"/></svg>${id[0].toUpperCase() + id.slice(1)}</a>`).join('')}</div>`);
  const tabs = [...document.querySelectorAll('.ios-tabs a')], pill = nav.querySelector('.ios-pill'), blob = document.querySelector('.ios-tabs i');
  let now = 0;
  const select = i => {
    now = i;
    [top, tabs].forEach(list => list.forEach((a, n) => a.classList.toggle('on', n === i)));
    pill.style.width = `${top[i].offsetWidth}px`;
    pill.style.transform = `translateX(${top[i].offsetLeft}px)`;
    blob.style.transform = `translateX(${i * 100}%)`;
  };
  const watch = new IntersectionObserver(list => list.forEach(x => x.isIntersecting && select(ids.indexOf(x.target.id))), { rootMargin: '-45% 0px -50% 0px' });
  ids.forEach(id => watch.observe(document.getElementById(id)));
  addEventListener('resize', () => select(now));
  document.fonts.ready.then(() => select(now));
})();
