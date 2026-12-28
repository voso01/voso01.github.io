(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const base = document.body.dataset.base;
  const store = {
    get: k => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  // Các bản web trên cùng tên miền (/vuichoi, /v2) dùng chung localStorage: luôn đổi link tập về bản đang mở
  const here = u => { const m = /\/v\/[a-z]{1,7}$/.exec(u); return m ? base + m[0] : ''; }; // bỏ link 8 ký tự của bản v2 thử nghiệm
  const history = () => store.get('xgt').map(x => ({ ...x, u: here(x.u) })).filter(x => x.u);
  const watched = () => [...new Set(store.get('xgts').map(here).filter(Boolean))];
  const el = (t, props = {}, ...kids) => { const n = Object.assign(document.createElement(t), props); n.append(...kids); return n; };

  // Ảnh nhỏ cạnh tên phim (Xem tiếp, gợi ý): thiếu hoặc lỗi thì hiện chữ cái đầu
  const thumb = (src, name) => {
    const t = el('span', { className: 'thumb', textContent: (name.trim()[0] || 'X').toUpperCase() });
    t.setAttribute('aria-hidden', 'true');
    if (src) {
      const i = el('img', { alt: '' });
      i.onerror = () => i.remove();
      i.src = src;
      t.append(i);
    }
    return t;
  };

  // Ảnh thiếu hoặc lỗi: hiện tên phim thay cho áp phích
  const bad = p => { p.classList.add('none'); $('img', p)?.remove(); };
  document.querySelectorAll('.pic').forEach(p => {
    const i = $('img', p);
    if (!i || (i.complete && !i.naturalWidth && i.loading !== 'lazy')) return bad(p);
    i.addEventListener('error', () => bad(p));
  });

  // Trang được cache nên giờ tương đối tính ở trình duyệt
  document.querySelectorAll('time[datetime]').forEach(t => {
    const m = Math.round((Date.now() - new Date(t.dateTime)) / 6e4);
    if (m < 0 || m > 10080) return;
    t.textContent = m < 60 ? `${Math.max(1, m)} phút trước` : m < 1440 ? `${Math.floor(m / 60)} giờ trước` : `${Math.floor(m / 1440)} ng� y trước`;
  });

  // Menu: đóng khi bấm ra ngo� i hoặc Esc
  const menus = document.querySelectorAll('.nav details');
  const closeMenus = keep => menus.forEach(d => { if (d !== keep) d.open = false; });
  document.addEventListener('click', e => { closeMenus(e.target.closest('.nav details')); if (!e.target.closest('.search')) box.hidden = true; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeMenus(); box.hidden = true; } });

  // Nút menu trên điện thoại
  $('#menu').addEventListener('click', e => {
    const open = $('#nav').classList.toggle('open');
    e.currentTarget.setAttribute('aria-expanded', open);
  });

  // Ô quảng cáo trên player che nút xem: bấm một lần l�  tắt ô v�  mở phim
  $('.over button')?.addEventListener('click', e => { e.target.closest('.over').remove(); $('.start')?.click(); });

  // Gợi ý tìm kiếm
  const q = $('#q'), box = $('#suggest');
  let timer, ctl, on = -1;
  q.addEventListener('input', () => {
    clearTimeout(timer); ctl?.abort();
    const v = q.value.trim();
    if (v.length < 2) { box.hidden = true; return; }
    timer = setTimeout(async () => {
      ctl = new AbortController();
      try {
        const r = await fetch(`${base}/goi-y?q=${encodeURIComponent(v.toLowerCase())}`, { signal: ctl.signal });
        const list = r.ok ? await r.json() : [];
        on = -1;
        box.replaceChildren(...list.map(f => el('a', { href: f.u }, thumb(f.i, f.n), el('span', { textContent: f.n }), el('small', { textContent: f.l }))));
        box.hidden = !list.length;
      } catch {}
    }, 180);
  });
  q.addEventListener('keydown', e => {
    const a = [...box.children];
    if (box.hidden || !a.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      on = (on + (e.key === 'ArrowDown' ? 1 : -1) + a.length) % a.length;
      a.forEach((x, i) => x.classList.toggle('on', i === on));
    } else if (e.key === 'Enter' && on >= 0) { e.preventDefault(); location.href = a[on].href; }
  });

  // Player: máy tính bấm nút mới xin vé v�  nạp phim; điện thoại (≤800px) tự nạp
  let fr = $('iframe[data-play]');
  if (fr) {
    const start = $('.start'), label = $('b', start), phone = matchMedia('(max-width:800px)').matches;
    const svs = [...document.querySelectorAll('.pick [data-sv]')];
    let sv = '1', turn = 0;
    try { if (svs.length && sessionStorage.getItem('sv') === '2') sv = '2'; } catch {}
    const load = async (n = 0, t = ++turn) => {
      try {
        const r = await fetch(`${base}/nguon/${fr.dataset.play}`, { headers: { 'X-XGT': '1' }, cache: 'no-store' });
        if (!r.ok) throw 0;
        if (t !== turn) return; // đã bấm đổi server khác
        const u = (await r.json()).u + (sv === '2' ? '/2' : '');
        if (t !== turn) return;
        if (fr.src) { const x = fr.cloneNode(); x.src = u; fr.replaceWith(x); fr = x; } else fr.src = u;
        fr.hidden = false;
        start.remove();
        if (!phone) fr.focus();
      } catch {
        if (t !== turn) return;
        if (n < 2) return setTimeout(load, 1500, n + 1, t);
        const b = el('button', { type: 'button', className: 'btn', textContent: 'Tải lại phim' });
        b.onclick = () => location.reload();
        const p = el('p', {}, 'Chưa tải được phim. ', b);
        if (start.isConnected) { fr.remove(); start.replaceWith(p); } else fr.replaceWith(p);
        $('.pick')?.remove();
      }
    };
    start.addEventListener('click', () => { label.textContent = 'Đang tải phim…'; load(); }, { once: true });
    if (phone) start.click();
    // Server 1 / Server 2: nhớ lựa chọn tới khi đóng tab
    const mark = () => svs.forEach(b => b.setAttribute('aria-pressed', b.dataset.sv === sv));
    mark();
    svs.forEach(b => b.addEventListener('click', () => {
      if (b.dataset.sv === sv) return;
      sv = b.dataset.sv;
      try { sessionStorage.setItem('sv', sv); } catch {}
      mark();
      start.isConnected && label.textContent === 'Bấm để xem phim' ? start.click() : load();
    }));
  }

  // Nhớ tập đang xem, chỉ lưu trên máy người xem
  const w = $('.night');
  if (w) {
    const d = w.dataset;
    store.set('xgt', [{ f: d.film, n: d.name, e: d.ep, u: d.url, i: d.img }, ...history().filter(x => x.f !== d.film)].slice(0, 12));
    store.set('xgts', [d.url, ...watched().filter(x => x !== d.url)].slice(0, 400));
    const cur = $('.eps [aria-current]'), ul = cur?.closest('ul');
    if (ul) ul.scrollTop = cur.offsetTop - ul.offsetTop - ul.clientHeight / 2;
  }
  const seen = new Set(watched());
  if (seen.size) document.querySelectorAll('.eps li a').forEach(a => { if (seen.has(a.getAttribute('href'))) a.classList.add('seen'); });

  const play = $('#play'), last = play && history().find(x => x.f === $('.film').dataset.film);
  if (last) { play.href = last.u; $('span', play).textContent = `Xem tiếp tập ${last.e}`; }

  const res = $('#resume'), items = history();
  if (res && items.length) {
    $('.resume').append(...items.slice(0, 4).map(x => el('li', {}, el('a', { href: x.u }, thumb(x.i, x.n), el('span', {}, el('b', { textContent: x.n }), el('small', { textContent: `Tập ${x.e}` }))))));
    res.hidden = false;
    $('#resume-clear').onclick = () => { store.set('xgt', []); store.set('xgts', []); res.hidden = true; };
  }

  
})();
