(() => {
  const P = {
    target: ['M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20', 'M12 6a6 6 0 1 0 0 12 6 6 0 1 0 0-12', 'M12 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4'],
    flame: ['M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z'],
    trophy: ['M6 9H4.5a2.5 2.5 0 0 1 0-5H6', 'M18 9h1.5a2.5 2.5 0 0 0 0-5H18', 'M4 22h16', 'M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22', 'M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22', 'M18 2H6v7a6 6 0 0 0 12 0V2Z'],
    phone: ['M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z'],
    trend: ['M22 7 13.5 15.5 8.5 10.5 2 17', 'M16 7h6v6'],
    rocket: ['M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z', 'm12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z', 'M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0', 'M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5']
  };
  const EMPILHADEIRAS = {
    contrabalancada: { w: 99, h: 70, d: [
      'M25 8v54', 'M31 8v54', 'M25 8h6', 'M20.5 36h4.5v28h-4.5z', 'M20.5 61.5H4.2a1.4 1.4 0 0 0 0 2.8h16.3',
      'M36 45 39.5 14', 'M37.5 14h34', 'M70 14l2.2 27', 'M36 45h46c6 0 10 4 10 10v3a2.5 2.5 0 0 1-2.5 2.5H85',
      'M25 59a12 12 0 0 1 24 0', 'M49 59h14', 'M63 60a11 11 0 0 1 22 0', 'M80 34h11a5 5 0 0 1 0 10H80a5 5 0 0 1 0-10z',
      'M29 59a8 8 0 1 0 16 0 8 8 0 1 0-16 0', 'M67 60a7 7 0 1 0 14 0 7 7 0 1 0-14 0',
      'M28 12v50', 'M25 22h6', 'M25 46h6', 'M37.5 14c-1.8 0-3 1.2-3.4 2.8', 'M72.8 14l2.3 27',
      'M35.5 45l3.5-6h6', 'M44 39l4-9', 'M43.5 31.5a5.5 1.8 -24 1 0 10 -4.5a5.5 1.8 -24 1 0 -10 4.5z',
      'M51 44.5h12a1.5 1.5 0 0 0 1.5-1.5v-1.5H51z', 'M62 41.5l2.4-11.5h3.4l-2 11.5',
      'M85.5 34v10', 'M96 37v-3h2', 'M86 51h4', 'M86 54.5h4',
      'M34 59a3 3 0 1 0 6 0 3 3 0 1 0-6 0', 'M71.5 60a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0'] },
    patolada: { w: 72, h: 80, d: [
      'M22 4v68', 'M30 4v68', 'M22 4h8', 'M30 50h4.5v24H30', 'M30 71.5H3.4a1.3 1.3 0 0 0 0 2.6H34.5',
      'M34.5 46h17.5a8 8 0 0 1 8 8v18H34.5z', 'M54 46.5 62.5 29', 'M58.5 27.5l8.5 5', 'M60 72h9.5',
      'M45 75a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0', 'M6 76.2a1.9 1.9 0 1 0 3.8 0 1.9 1.9 0 1 0-3.8 0',
      'M26 8v62', 'M22 16h8', 'M22 32h8', 'M22 48h8', 'M22 64h8', 'M30 68.5H8',
      'M38.5 53h11', 'M38.5 57h7.5', 'M34.5 63h25.5', 'M60 25.5c1.6-1.6 5.6-.6 6.6 2.6', 'M66 72v-3',
      'M47 75a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0'] }
  };
  const NIVEL = {
    bronze: { metal: ['#ffd9b5', '#c27a43', '#6b3818'], corpo: 0xc27a43, esm: ['#d69a6c', '#a5683a', '#5e3215'] },
    prata: { metal: ['#ffffff', '#cdd2d8', '#7c838b'], corpo: 0xcdd2d8, esm: ['#e9ecef', '#aab1b8', '#6d747c'] },
    ouro: { metal: ['#fff9e6', '#efc56a', '#b0802e'], corpo: 0xefc56a, esm: ['#f8dd9a', '#d9a845', '#8f6418'] },
    lenda: { metal: ['#fff9e6', '#efc56a', '#b0802e'], corpo: 0xefc56a, esm: null },
    unica: { metal: ['#5a5d63', '#1b1c1f', '#0b0b0c'], corpo: 0x1d1e21, esm: ['#2b2117', '#120f0c', '#050505'] }
  };
  function registrar(el, id) {
    if (!id || TIPO[id] || el.dataset.paths === undefined) return;
    try { P[id] = JSON.parse(el.dataset.paths || '[]'); } catch { P[id] = []; }
    TIPO[id] = { forma: el.dataset.forma || 'circulo', cores: ['#8DB8C2', '#2B6B78', '#16424B'], emp: 'contrabalancada', texto: el.dataset.texto || null };
    const mes = /^ins:mes-([a-z]{3})/.exec(id), ano = /^ins:ano-completo/.test(id);
    if (mes && MESES[mes[1]]) Object.assign(TIPO[id], { forma: 'selo', rotulo: mes[1].toUpperCase(), cores: ESTACAO[MESES[mes[1]]], sazonal: true });
    if (ano) Object.assign(TIPO[id], { forma: 'escudo', rotulo: 'ANO' });
  }
  const ESTACAO = { verao: ['#ffd98a', '#f08a24', '#8e3b10'], outono: ['#f2b38a', '#c0582c', '#5e230f'], inverno: ['#eef2f4', '#93a1ab', '#3e4850'], primavera: ['#d4ec9f', '#6aa33a', '#284d14'] };
  const MESES = { jan: 'verao', fev: 'verao', mar: 'outono', abr: 'outono', mai: 'outono', jun: 'inverno', jul: 'inverno', ago: 'inverno', set: 'primavera', out: 'primavera', nov: 'primavera', dez: 'verao' };
  const nivelDe = el => el.dataset.nivel ?? (el.dataset.ganha === '1' ? 'ouro' : '');
  const TIPO = {
    target: { forma: 'circulo', cores: ['#8DB8C2', '#2B6B78', '#16424B'], emp: 'contrabalancada' },
    flame: { forma: 'gota', cores: ['#ffd27a', '#f05a28', '#8e1b10'], emp: 'patolada' },
    trophy: { forma: 'hexagono', cores: ['#ffe3a1', '#e0a21b', '#7a4f00'], emp: 'contrabalancada' },
    phone: { forma: 'escudo', cores: ['#9fe0b6', '#2f9e66', '#11502e'], emp: 'patolada' },
    trend: { forma: 'losango', cores: ['#ffcf9e', '#d9661f', '#6b2a07'], emp: 'patolada' },
    rocket: { forma: 'selo', cores: ['#ffe9c7', '#c96a12', '#4a2400'], emp: 'contrabalancada' }
  };
  let N = 1024;
  let carregando = null, R = null, cena = null, cam = null;
  const ambientes = new WeakMap();
  const fotos = new Map();

  function carregar() {
    if (window.THREE) return Promise.resolve();
    return carregando ??= new Promise((ok, erro) => {
      const s = document.createElement('script');
      s.src = '/lib/three/three.min.js';
      s.onload = ok; s.onerror = erro;
      document.head.appendChild(s);
    });
  }

  function forma(nome) {
    const s = new THREE.Shape();
    if (nome === 'circulo') s.absarc(0, 0, 1, 0, Math.PI * 2, false);
    else if (nome === 'hexagono') { for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3, r = 1.04; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); }
    else if (nome === 'gota') { s.moveTo(0, 1.08); s.bezierCurveTo(.25, .78, .95, .2, .95, -.18); s.bezierCurveTo(.95, -.72, .5, -1, 0, -1); s.bezierCurveTo(-.5, -1, -.95, -.72, -.95, -.18); s.bezierCurveTo(-.95, .2, -.25, .78, 0, 1.08); }
    else if (nome === 'escudo') { s.moveTo(-.9, .95); s.lineTo(.9, .95); s.quadraticCurveTo(.98, .95, .98, .85); s.lineTo(.98, .1); s.bezierCurveTo(.98, -.55, .45, -.85, 0, -1.05); s.bezierCurveTo(-.45, -.85, -.98, -.55, -.98, .1); s.lineTo(-.98, .85); s.quadraticCurveTo(-.98, .95, -.9, .95); }
    else if (nome === 'losango') { const r = 1.08, k = .14; s.moveTo(-k, r - k); s.quadraticCurveTo(0, r, k, r - k); s.lineTo(r - k, k); s.quadraticCurveTo(r, 0, r - k, -k); s.lineTo(k, -r + k); s.quadraticCurveTo(0, -r, -k, -r + k); s.lineTo(-r + k, -k); s.quadraticCurveTo(-r, 0, -r + k, k); s.closePath(); }
    else { const n = 14; for (let i = 0; i <= n * 8; i++) { const a = i / (n * 8) * Math.PI * 2, r = .95 + .07 * Math.cos(a * n); const x = Math.cos(a + Math.PI / 2) * r, y = Math.sin(a + Math.PI / 2) * r; i ? s.lineTo(x, y) : s.moveTo(x, y); } }
    return s;
  }

  function caminho(ctx, sh, esc) {
    ctx.beginPath();
    sh.getPoints(96).forEach((p, i) => { const x = N / 2 + p.x * esc * N / 2, y = N / 2 - p.y * esc * N / 2; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.closePath();
  }

  function largura(sh, esc, yPx) {
    const ps = sh.getPoints(160).map(p => [N / 2 + p.x * esc * N / 2, N / 2 - p.y * esc * N / 2]), xs = [];
    for (let i = 0; i < ps.length; i++) { const [x1, y1] = ps[i], [x2, y2] = ps[(i + 1) % ps.length]; if ((y1 - yPx) * (y2 - yPx) <= 0 && y1 !== y2) xs.push(x1 + (yPx - y1) / (y2 - y1) * (x2 - x1)); }
    return xs.length < 2 ? 0 : Math.max(...xs) - Math.min(...xs);
  }

  function caber(ctx, texto, peso, tam, familia, maxW) {
    let t = tam; ctx.font = `${peso} ${t}px ${familia}`;
    while (ctx.measureText(texto).width > maxW && t > tam * .45) { t *= .94; ctx.font = `${peso} ${t}px ${familia}`; }
    return t;
  }

  function chanfro(ctx, desenhar, [sombra, corpo, luz, fio], larg, passo) {
    ctx.save(); ctx.translate(passo, passo); desenhar(ctx, sombra, larg * 1.25); ctx.restore();
    desenhar(ctx, corpo, larg);
    ctx.save(); ctx.translate(-passo * .55, -passo * .55); desenhar(ctx, luz, larg * .38); ctx.restore();
    desenhar(ctx, fio, larg * .12);
  }

  function texturas(icone, nivel, verso, alta) {
    N = alta ? 2048 : 1024; const e = N / 1024;
    const t = TIPO[icone] || TIPO.target, sh = forma(t.forma), cinza = !nivel;
    const cor = document.createElement('canvas'), orm = document.createElement('canvas'), alt = document.createElement('canvas');
    [cor, orm, alt].forEach(c => { c.width = c.height = N; });
    const c = cor.getContext('2d'), o = orm.getContext('2d'), h = alt.getContext('2d');
    const nv = NIVEL[nivel] || NIVEL.ouro, enamel = nivel === 'lenda';
    const metal = cinza ? ['#e2e4e7', '#a7abb0', '#6a6e73'] : nv.metal;
    const gm = c.createLinearGradient(0, 0, N, N); gm.addColorStop(0, metal[0]); gm.addColorStop(.5, metal[1]); gm.addColorStop(1, metal[2]);
    c.fillStyle = gm; c.fillRect(0, 0, N, N);
    o.fillStyle = cinza ? 'rgb(0,60,255)' : 'rgb(0,26,255)'; o.fillRect(0, 0, N, N);
    h.fillStyle = '#d0d0d0'; h.fillRect(0, 0, N, N);
    if (!verso) {
      const esmalte = cinza ? ['#8e9399', '#6c7177', '#4b4f54'] : (enamel || t.sazonal) ? t.cores : nv.esm;
      caminho(c, sh, .8);
      const ge = c.createRadialGradient(N * .42, N * .36, 20 * e, N / 2, N / 2, N * .5);
      ge.addColorStop(0, esmalte[0]); ge.addColorStop(.55, esmalte[1]); ge.addColorStop(1, esmalte[2]); c.fillStyle = ge; c.fill();
      c.save(); caminho(c, sh, .8); c.clip(); c.strokeStyle = '#fff';
      c.globalAlpha = cinza ? .05 : enamel ? .1 : .16; c.lineWidth = 1.6 * e;
      for (let i = 0; i < 180; i++) { c.beginPath(); c.moveTo(N / 2, N / 2); const a = i / 180 * Math.PI * 2; c.lineTo(N / 2 + Math.cos(a) * N, N / 2 + Math.sin(a) * N); c.stroke(); }
      c.globalAlpha = cinza ? .05 : enamel ? .09 : .14; c.lineWidth = 1.2 * e; for (let r = 24 * e; r < N / 2; r += 12 * e) { c.beginPath(); c.arc(N / 2, N / 2, r, 0, Math.PI * 2); c.stroke(); }
      const vinheta = c.createRadialGradient(N / 2, N / 2, N * .18, N / 2, N / 2, N * .42); vinheta.addColorStop(0, 'rgba(0,0,0,0)'); vinheta.addColorStop(1, 'rgba(0,0,0,.28)');
      c.globalAlpha = 1; c.fillStyle = vinheta; c.fillRect(0, 0, N, N);
      c.restore();
      caminho(o, sh, .8); o.fillStyle = cinza ? 'rgb(0,150,0)' : enamel ? 'rgb(0,40,0)' : 'rgb(0,95,230)'; o.fill();
      caminho(h, sh, .8); h.fillStyle = '#5a5a5a'; h.fill();
      const sombra = cinza ? 'rgba(0,0,0,.55)' : 'rgba(45,22,0,.6)', luz = cinza ? 'rgba(255,255,255,.5)' : 'rgba(255,248,225,.6)';
      const gi = c.createLinearGradient(N * .2, N * .15, N * .8, N * .85); gi.addColorStop(0, metal[0]); gi.addColorStop(.45, metal[1]); gi.addColorStop(.55, metal[0]); gi.addColorStop(1, metal[2]);
      const aro = (ctx, traco, larg) => { caminho(ctx, sh, .8); ctx.lineWidth = larg; ctx.strokeStyle = traco; ctx.lineJoin = 'round'; ctx.stroke(); };
      chanfro(c, aro, [sombra, gi, luz, 'rgba(255,255,255,.2)'], 16 * e, 3.5 * e);
      aro(h, '#e6e6e6', 22 * e); aro(h, '#ffffff', 12 * e); aro(o, 'rgb(0,22,255)', 16 * e);
      const filete = (ctx, traco, larg, dx) => { ctx.save(); ctx.translate(dx, dx); caminho(ctx, sh, .7); ctx.lineWidth = larg; ctx.strokeStyle = traco; ctx.stroke(); ctx.restore(); };
      filete(c, sombra, 2.4 * e, 1.5 * e); filete(c, 'rgba(255,255,255,.55)', 1.6 * e, -1 * e); filete(h, '#7a7a7a', 3 * e, 0);
      const k = N * .03;
      const icone2 = t.texto
        ? (ctx, traco, larg) => {
            ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${N * .28}px Inter, sans-serif`;
            ctx.lineJoin = 'round'; ctx.lineWidth = larg * k * .35; ctx.strokeStyle = traco; ctx.fillStyle = traco;
            ctx.strokeText(t.texto, N / 2, N / 2 - N * .02); ctx.fillText(t.texto, N / 2, N / 2 - N * .02); ctx.restore();
          }
        : (ctx, traco, larg) => {
            const ki = t.rotulo ? N * .017 : k; ctx.save(); ctx.translate(N / 2 - 12 * ki, N / 2 - 12 * ki - (t.rotulo ? N * .1 : N * .03)); ctx.scale(ki, ki);
            ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = larg; ctx.strokeStyle = traco;
            (P[icone] || P.target).forEach(d => ctx.stroke(new Path2D(d))); ctx.restore();
          };
      const gIcone = c.createLinearGradient(N * .32, N * .3, N * .68, N * .7);
      if (nivel === 'unica') { gIcone.addColorStop(0, '#9fe7f5'); gIcone.addColorStop(.55, '#55D8F2'); gIcone.addColorStop(1, '#6FE6C1'); }
      else { gIcone.addColorStop(0, metal[1]); gIcone.addColorStop(.55, metal[2]); gIcone.addColorStop(1, metal[1]); }
      chanfro(c, icone2, [sombra, gIcone, cinza ? 'rgba(255,255,255,.45)' : 'rgba(255,248,225,.5)', 'rgba(255,255,255,.22)'], 2.4, .2 * k);
      if (t.rotulo) {
        const rot = (ctx, traco, larg) => {
          ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${N * .15}px Inter, sans-serif`;
          ctx.lineJoin = 'round'; ctx.lineWidth = larg * k * .2; ctx.strokeStyle = traco; ctx.fillStyle = traco;
          ctx.strokeText(t.rotulo, N / 2, N * .71); ctx.fillText(t.rotulo, N / 2, N * .71); ctx.restore();
        };
        chanfro(c, rot, [sombra, gIcone, cinza ? 'rgba(255,255,255,.45)' : 'rgba(255,248,225,.5)', 'rgba(255,255,255,.22)'], 2.4, .15 * k);
        rot(h, '#c4c4c4', 2); rot(h, '#ffffff', 1); rot(o, 'rgb(0,45,255)', 1.4);
      }
      icone2(h, '#8a8a8a', 3.1); icone2(h, '#c4c4c4', 2.4); icone2(h, '#ececec', 1.6); icone2(h, '#ffffff', .9);
      icone2(o, 'rgb(0,70,255)', 2.6); icone2(o, 'rgb(0,45,255)', 1.2);
    } else {
      const E = EMPILHADEIRAS[t.emp], k = N * .085 / Math.max(E.w, E.h * 1.2);
      const empilhadeira = (ctx, traco) => {
        ctx.save(); ctx.translate(N / 2 - E.w * k / 2, N * .735); ctx.scale(k, k);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 2.6; ctx.strokeStyle = traco;
        E.d.forEach(d => ctx.stroke(new Path2D(d))); ctx.restore();
      };
      empilhadeira(c, cinza ? 'rgba(40,43,47,.6)' : 'rgba(60,35,0,.55)'); empilhadeira(h, '#a8a8a8');
      const linhas = [['OMNIFLOW · COMPRAS', 700, .05, 'Inter, sans-serif', .3], [(verso.nome || '').toUpperCase(), 800, .085, 'Inter, sans-serif', .45],
        [verso.linha || '', 600, .05, 'Inter, sans-serif', .55], [verso.quem || '', 600, .045, 'Inter, sans-serif', .645],
        [verso.data || '', 700, .036, 'Inter, sans-serif', .705]];
      const tamanhos = linhas.map(([texto, peso, s, familia, y]) => {
        const meio = N * y - N * s * .35, maxW = Math.min(largura(sh, .82, meio - N * s * .4), largura(sh, .82, meio + N * s * .4)) * .78;
        return caber(c, texto, peso, N * s, familia, maxW);
      });
      const grava = (ctx, fill) => {
        ctx.save(); ctx.textAlign = 'center'; ctx.fillStyle = fill;
        linhas.forEach(([texto, peso, , familia, y], i) => { ctx.font = `${peso} ${tamanhos[i]}px ${familia}`; ctx.fillText(texto, N / 2, N * y); });
        ctx.restore();
      };
      o.fillStyle = 'rgb(0,115,135)'; o.fillRect(0, 0, N, N);
      const borda = (ctx, traco, larg, dx) => { ctx.save(); ctx.translate(dx, dx); caminho(ctx, sh, .82); ctx.lineWidth = larg; ctx.strokeStyle = traco; ctx.stroke(); ctx.restore(); };
      borda(c, 'rgba(0,0,0,.35)', 8 * e, 2 * e); borda(c, 'rgba(255,255,255,.4)', 3 * e, -2 * e); borda(h, '#ffffff', 10 * e, 0);
      c.save(); c.translate(1.6 * e, 1.6 * e); grava(c, 'rgba(255,255,255,.4)'); c.restore();
      grava(c, cinza ? 'rgba(40,43,47,.6)' : 'rgba(60,35,0,.55)'); grava(h, '#a8a8a8');
    }
    const tx = cv => { const x = new THREE.CanvasTexture(cv); x.anisotropy = 16; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; return x; };
    const map = tx(cor); map.colorSpace = THREE.SRGBColorSpace;
    return { map, orm: tx(orm), bump: tx(alt) };
  }

  function uvPlano(geo) {
    const p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 1) / 2, (p.getY(i) + 1) / 2);
    uv.needsUpdate = true;
  }

  function medalha(icone, nivel, verso, alta) {
    const t = TIPO[icone] || TIPO.target, g = new THREE.Group(), sh = forma(t.forma), prof = .1, bev = .07, cinza = !nivel, nv = NIVEL[nivel] || NIVEL.ouro;
    const corpo = new THREE.ExtrudeGeometry(sh, { depth: prof, bevelEnabled: true, bevelThickness: bev, bevelSize: .06, bevelSegments: 8, curveSegments: 96 });
    corpo.translate(0, 0, -prof / 2);
    g.add(new THREE.Mesh(corpo, new THREE.MeshPhysicalMaterial({ color: cinza ? 0xa7abb0 : nv.corpo, metalness: 1, roughness: cinza ? .2 : .08, clearcoat: 1, clearcoatRoughness: .05 })));
    const z = prof / 2 + bev + .002, faceGeo = new THREE.ShapeGeometry(sh, 96); uvPlano(faceGeo);
    const fa = texturas(icone, nivel, null, alta);
    const lenda = nivel === 'lenda';
    const frente = new THREE.Mesh(faceGeo, new THREE.MeshPhysicalMaterial({ map: fa.map, roughnessMap: fa.orm, metalnessMap: fa.orm, bumpMap: fa.bump, bumpScale: 6, metalness: 1, roughness: 1, clearcoat: cinza ? .2 : 1, clearcoatRoughness: .12, iridescence: lenda ? .9 : 0, iridescenceIOR: 1.6, iridescenceThicknessRange: [200, 700] }));
    frente.position.z = z; frente.scale.setScalar(.985); g.add(frente);
    if (verso) {
      const ve = texturas(icone, nivel, verso, alta);
      const tras = new THREE.Mesh(faceGeo.clone(), new THREE.MeshPhysicalMaterial({ map: ve.map, roughnessMap: ve.orm, metalnessMap: ve.orm, bumpMap: ve.bump, bumpScale: 2.5, metalness: 1, roughness: 1, clearcoat: .4 }));
      tras.position.z = -z; tras.rotation.y = Math.PI; tras.scale.setScalar(.985); g.add(tras);
    }
    return g;
  }

  function ambiente(renderer) {
    if (ambientes.has(renderer)) return ambientes.get(renderer);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#d9d4cf'); g.addColorStop(.45, '#8f8780'); g.addColorStop(.55, '#7a726b'); g.addColorStop(1, '#5a544f');
    x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
    const luz = (cx, cy, w, h, cor, a) => { const r = x.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h)); r.addColorStop(0, cor); r.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = a; x.fillStyle = r; x.fillRect(cx - w, cy - h, w * 2, h * 2); x.globalAlpha = 1; };
    x.save(); x.shadowColor = '#fff'; x.shadowBlur = 6; x.fillStyle = '#ffffff'; x.fillRect(150, 70, 260, 34); x.fillRect(640, 120, 200, 26); x.fillRect(470, 20, 18, 200); x.fillStyle = '#fff3e0'; x.fillRect(60, 250, 120, 18); x.fillRect(860, 300, 110, 16); x.restore();
    luz(250, 120, 160, 70, '#ffffff', 1); luz(760, 170, 120, 90, '#ffd9b0', .9); luz(520, 60, 260, 40, '#ffffff', .7); luz(90, 330, 100, 80, '#2B6B78', .5); luz(900, 380, 120, 60, '#ffffff', .35);
    const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer); const env = pm.fromEquirectangular(t).texture; pm.dispose(); ambientes.set(renderer, env);
    return env;
  }

  function palco(renderer) {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3; renderer.outputColorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Scene(); s.environment = ambiente(renderer);
    const sol = new THREE.DirectionalLight(0xffffff, 2.4); sol.position.set(2, 3, 4); s.add(sol);
    s.add(new THREE.AmbientLight(0xffffff, .7));
    const contra = new THREE.DirectionalLight(0xffd2a8, 1.2); contra.position.set(-3, -1, 2); s.add(contra);
    const tras = new THREE.DirectionalLight(0xffffff, 2); tras.position.set(-1.5, 2, -4); s.add(tras);
    const c = new THREE.PerspectiveCamera(30, 1, .1, 50); c.position.set(0, 0, 5.2);
    return { s, c };
  }

  function foto(icone, nivel) {
    const k = icone + ':' + (nivel || '');
    if (fotos.has(k)) return fotos.get(k);
    if (!R) { R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); ({ s: cena, c: cam } = palco(R)); R.setPixelRatio(1); R.setSize(224, 224, false); }
    R.toneMappingExposure = nivel ? 1.45 : 1.3;
    const g = medalha(icone, nivel, null); g.rotation.set(-.12, -.32, 0); cena.add(g);
    R.render(cena, cam); const url = R.domElement.toDataURL('image/png'); cena.remove(g);
    fotos.set(k, url);
    return url;
  }

  const fila = []; let rodando = false, vigia = null;

  function desenhar(el) {
    if (el.dataset.feita || !el.isConnected) return;
    el.dataset.feita = '1';
    registrar(el, el.dataset.medalha);
    const img = document.createElement('img'); img.alt = ''; img.draggable = false; img.decoding = 'async';
    img.src = foto(el.dataset.medalha, nivelDe(el));
    el.replaceChildren(img);
  }

  async function processar() {
    if (rodando) return;
    rodando = true;
    while (fila.length) {
      const inicio = performance.now();
      while (fila.length && performance.now() - inicio < 12) { try { desenhar(fila.shift()); } catch { } }
      await new Promise(r => setTimeout(r, 16));
    }
    rodando = false;
  }

  async function preencher(root) {
    const alvos = [...(root || document).querySelectorAll('[data-medalha]:not([data-feita]):not([data-fila])')];
    if (!alvos.length) return;
    try { await carregar(); if (document.fonts?.ready) await document.fonts.ready; } catch { return; }
    vigia ??= new IntersectionObserver(entradas => {
      for (const e of entradas) if (e.isIntersecting) { vigia.unobserve(e.target); fila.push(e.target); }
      processar();
    }, { rootMargin: '240px' });
    for (const el of alvos) { el.dataset.fila = '1'; vigia.observe(el); }
  }

  async function montar(el) {
    if (!el || el.dataset.feita) return;
    el.dataset.feita = '1';
    try { await carregar(); if (document.fonts?.ready) await document.fonts.ready; } catch { return; }
    if (!el.isConnected) return;
    registrar(el, el.dataset.medalha3d);
    let verso = null; try { verso = JSON.parse(el.dataset.verso || 'null'); } catch { }
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    const { s, c } = palco(renderer);
    const nivel = nivelDe(el);
    renderer.setPixelRatio(Math.min(devicePixelRatio * 1.5, 3)); if (nivel) renderer.toneMappingExposure = 1.45;
    const g = medalha(el.dataset.medalha3d, nivel, verso || { nome: '', linha: '', quem: '' }, true);
    s.add(g); el.prepend(renderer.domElement);
    const ajustar = () => { const l = el.clientWidth; if (l) renderer.setSize(l, l, false); };
    ajustar();
    const ro = new ResizeObserver(ajustar); ro.observe(el);
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let alvoY = 0, alvoX = 0, vel = 0, arrasto = false, ux = 0, uy = 0, entrando = !calmo, t0 = performance.now();
    g.rotation.y = calmo ? 0 : -Math.PI * 2;
    el.addEventListener('pointerdown', e => { arrasto = true; ux = e.clientX; uy = e.clientY; el.setPointerCapture(e.pointerId); entrando = false; });
    el.addEventListener('pointermove', e => { if (!arrasto) return; const dx = e.clientX - ux, dy = e.clientY - uy; ux = e.clientX; uy = e.clientY; vel = dx * .012; alvoY += vel; alvoX = Math.max(-.7, Math.min(.7, alvoX + dy * .008)); });
    el.addEventListener('pointerup', () => { arrasto = false; });
    el.addEventListener('pointercancel', () => { arrasto = false; });
    const virar = () => { entrando = false; alvoY = Math.round(alvoY / Math.PI) * Math.PI + Math.PI; };
    el.addEventListener('dblclick', virar);
    el._virar = virar;
    const quadro = t => {
      if (!el.isConnected) { ro.disconnect(); renderer.dispose(); return; }
      const dt = Math.min(.05, (t - t0) / 1000); t0 = t;
      if (entrando) { g.rotation.y += (0 - g.rotation.y) * Math.min(1, dt * 3.2); if (Math.abs(g.rotation.y) < .002) entrando = false; }
      else {
        if (!arrasto) { alvoY += vel; vel *= .92; alvoX *= .94; }
        const balanco = calmo || arrasto || Math.abs(vel) > .001 ? 0 : Math.sin(t / 1400) * .08;
        g.rotation.y += (alvoY + balanco - g.rotation.y) * Math.min(1, dt * 8);
        g.rotation.x += (alvoX - g.rotation.x) * Math.min(1, dt * 8);
      }
      if (!calmo) g.position.y = Math.sin(t / 1100) * .03;
      renderer.render(s, c);
      requestAnimationFrame(quadro);
    };
    requestAnimationFrame(quadro);
  }

  function virar(el) { el?._virar?.(); }

  window.omniMedalhas = { preencher, montar, virar };
})();
