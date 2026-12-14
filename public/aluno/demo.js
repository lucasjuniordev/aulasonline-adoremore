// Ver e ouvir: toca a demonstração de um exercício (os passos vêm de src/demos.js, no data-demo).
// O desenho acende passo a passo e o som sai no andamento certo, com o clique do metrônomo quando o exercício pede.
// Toca um passo por vez: Pausar congela o som e o desenho onde estão, Continuar segue do mesmo passo,
// e as setas mostram um passo de cada vez (com o som dele) para ver um detalhe com calma.
(() => {
  const ICO = (id) => `<svg class="ico ico--txt" aria-hidden="true"><use href="/icones.svg#${id}"/></svg>`;
  let atual = null; // { demo, ctx, d, i: próximo passo, tocando, timer, fim: hora (performance.now) em que o passo atual acaba, resta }

  // Os sons reais (sons.js) só baixam quando o aluno pede a primeira demonstração.
  let carregando = null;
  const sons = () => (carregando ||= window.SONS ? Promise.resolve() : new Promise((ok) => {
    const s = document.createElement('script');
    s.src = '/aluno/sons.js'; s.onload = ok; s.onerror = ok;
    document.head.append(s);
  }));
  async function prepararBancos(d) {
    await sons();
    if (!window.SONS) return;
    const nomes = new Set();
    for (const p of d.passos) for (const s of p.s || []) {
      if (s.m != null) nomes.add(window.SONS.banco);
      else if (s.p !== 'palma' && s.p !== 'bumbo') nomes.add('bateria');
    }
    // não espera para sempre: sem rede, toca o som gerado
    await Promise.race([Promise.all([...nomes].map((n) => window.SONS.carregar(n))), new Promise((ok) => setTimeout(ok, 5000))]);
  }

  // Sons gerados, para quando o banco não chegou.
  function bip(ctx, t, freq, dur, vol, tipo = 'triangle') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function ruido(ctx, t, vol) {
    const n = Math.floor(ctx.sampleRate * 0.09), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
    const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 1400; g.gain.value = vol;
    s.buffer = buf; s.connect(f).connect(g).connect(ctx.destination); s.start(t);
  }
  function som(ctx, s, t) {
    const vol = s.v ?? 1;
    if (s.m != null) { if (!window.SONS?.nota(ctx, s.m, t, { dur: s.d || 1.2, vol })) bip(ctx, t, 440 * 2 ** ((s.m - 69) / 12), s.d || 1, 0.3 * vol); }
    else if (s.p === 'palma' || !window.SONS?.peca(ctx, s.p, t, { vol })) ruido(ctx, t, 0.9 * vol);
  }

  function mostrar(demo, p) {
    const svg = demo.querySelector('.dm-svg');
    svg.querySelectorAll('.on').forEach((el) => el.classList.remove('on'));
    svg.querySelectorAll('.dm-p text, .dm-tecla text').forEach((t) => { t.textContent = ''; });
    void svg.getBoundingClientRect(); // recomeça a animação quando a mesma parte toca de novo
    for (const k of p.on || []) svg.querySelectorAll(`[data-k="${CSS.escape(k)}"]`).forEach((el) => {
      el.classList.add('on');
      const txt = el.querySelector('text');
      if (p.d?.[k] && txt) txt.textContent = p.d[k];
    });
    demo.querySelector('.demo__leg').textContent = p.r || '';
    // teclado que rola: deixa a primeira tecla acesa à vista
    const rolar = demo.querySelector('.dm-rolar'), acesa = rolar?.querySelector('.on');
    if (acesa) {
      const r = rolar.getBoundingClientRect(), t = acesa.getBoundingClientRect();
      if (t.left < r.left || t.right > r.right) rolar.scrollTo({ left: rolar.scrollLeft + t.left - r.left - r.width / 3, behavior: 'smooth' });
    }
  }

  const seg = (d) => 60 / d.bpm;
  // Toca o passo i agora (som, clique do metrônomo e desenho).
  function passo(a, i) {
    const p = a.d.passos[i], t = a.ctx.currentTime + 0.03, s = seg(a.d);
    (p.s || []).forEach((x, k) => som(a.ctx, x, t + (p.e || 0) * k));
    if (a.d.clique) {
      const ini = a.d.passos.slice(0, i).reduce((x, q) => x + q.b, 0);
      for (let b = Math.ceil(ini - 1e-9); b < ini + p.b - 1e-9; b++) bip(a.ctx, t + (b - ini) * s, b % 4 ? 1000 : 1500, 0.04, 0.12, 'square');
    }
    mostrar(a.demo, p);
    a.demo.querySelector('.demo__conta').textContent = `${i + 1} de ${a.d.passos.length}`;
  }
  function seguir(a) {
    if (atual !== a || !a.tocando) return;
    if (a.i >= a.d.passos.length) return terminar(a);
    const p = a.d.passos[a.i];
    passo(a, a.i++);
    const ms = p.b * seg(a.d) * 1000;
    a.fim = performance.now() + ms;
    a.timer = setTimeout(() => seguir(a), ms);
  }
  function botoes(a) {
    const b = a.demo.querySelector('.demo__tocar');
    b.innerHTML = a.tocando ? `${ICO('pausar')} Pausar` : a.i >= a.d.passos.length ? `${ICO('tocar')} Tocar de novo` : a.i ? `${ICO('tocar')} Continuar` : `${ICO('tocar')} Tocar`;
    b.setAttribute('aria-pressed', String(a.tocando));
    a.demo.querySelector('[data-passo="-1"]').disabled = a.i <= 1;
    a.demo.querySelector('[data-passo="1"]').disabled = a.i >= a.d.passos.length;
  }
  function pausar(a) {
    if (!a.tocando) return;
    a.tocando = false;
    clearTimeout(a.timer);
    a.resta = Math.max(0, a.fim - performance.now());
    a.ctx.suspend?.(); // o som que estava soando congela junto
    botoes(a);
  }
  function terminar(a) {
    a.tocando = false;
    botoes(a);
    a.demo.querySelector('.demo__leg').textContent = 'Agora é com você, no instrumento.';
  }
  // Fecha tudo (painel fechado, outra demonstração, saiu da página).
  function parar() {
    if (!atual) return;
    const a = atual;
    atual = null;
    clearTimeout(a.timer);
    a.ctx.close().catch(() => {});
    a.demo.querySelectorAll('.dm-svg .on').forEach((el) => el.classList.remove('on'));
    a.tocando = false; a.i = 0;
    botoes(a);
    a.demo.querySelector('.demo__conta').textContent = '';
  }
  // Prepara a demonstração (contexto de áudio e sons). Tem de começar no toque: o iPhone só libera o som assim.
  async function abrir(demo) {
    if (atual?.demo === demo) return atual;
    parar();
    const a = (atual = { demo, d: JSON.parse(demo.dataset.demo), ctx: new (window.AudioContext || window.webkitAudioContext)(), i: 0, tocando: false });
    a.ctx.resume?.();
    demo.querySelector('.demo__leg').textContent = 'Preparando o som…';
    await prepararBancos(a.d);
    return atual === a ? a : null;
  }
  async function tocar(demo, { doInicio = false } = {}) {
    const a = await abrir(demo);
    if (!a) return;
    if (doInicio || a.i >= a.d.passos.length) { a.i = 0; a.resta = 0; }
    await a.ctx.resume?.();
    a.tocando = true;
    botoes(a);
    if (a.resta) { // continua o passo de onde parou
      a.fim = performance.now() + a.resta;
      a.timer = setTimeout(() => seguir(a), a.resta);
      a.resta = 0;
    } else seguir(a);
  }
  // ‹ e ›: pausa e mostra o passo de antes ou de depois, com o som dele.
  async function andar(demo, dir) {
    const a = await abrir(demo);
    if (!a) return;
    pausar(a);
    const alvo = Math.min(Math.max(a.i - 1 + dir, 0), a.d.passos.length - 1);
    await a.ctx.resume?.();
    passo(a, alvo);
    a.i = alvo + 1; a.resta = 0;
    botoes(a);
  }

  document.addEventListener('click', (ev) => {
    const abrirBtn = ev.target.closest('.demo__btn');
    if (abrirBtn) {
      const demo = abrirBtn.closest('.demo'), painel = demo.querySelector('.demo__painel');
      painel.hidden = !painel.hidden;
      abrirBtn.setAttribute('aria-expanded', String(!painel.hidden));
      abrirBtn.innerHTML = painel.hidden ? `${ICO('tocar')} Ver e ouvir` : `${ICO('fechar')} Fechar`;
      if (painel.hidden) { if (atual?.demo === demo) parar(); } else tocar(demo, { doInicio: true });
      return;
    }
    const demo = ev.target.closest('.demo');
    if (!demo) return;
    if (ev.target.closest('.demo__tocar')) { if (atual?.demo === demo && atual.tocando) pausar(atual); else tocar(demo); }
    else if (ev.target.closest('.demo__inicio')) tocar(demo, { doInicio: true });
    else { const b = ev.target.closest('[data-passo]'); if (b) andar(demo, Number(b.dataset.passo)); }
  });
  addEventListener('pagehide', parar);
  document.addEventListener('visibilitychange', () => { if (document.hidden && atual) pausar(atual); });
  document.addEventListener('toggle', (ev) => { if (atual && !ev.target.open && ev.target.contains(atual.demo)) parar(); }, true);
})();
