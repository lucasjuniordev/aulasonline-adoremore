// Acompanhamento: conta só os segundos de uso (nada do que o aluno toca ou fala).
// Minutos online: por página e por ferramenta, com a página na tela. Minutos de treino: o modo-treino.js manda
// pelo USO.treino(segundos), contados no relógio do Modo treino.
// Um segundo conta quando a página está na tela e o aluno mexeu nela no último minuto, ou quando uma ferramenta
// está ligada (metrônomo, afinador, groove...). Manda o total a cada minuto e ao sair, para /aluno/uso.
(() => {
  const aba = document.currentScript?.dataset.aba || '';
  const PAGINAS = ['aulas', 'jogos', 'provas', 'ferramentas', 'conta'];
  if (!PAGINAS.includes(aba)) return;
  const NOMES = { 'teclado-virtual': 'teclado', 'notas-braco': 'braco' };
  const FERRAMENTAS = ['afinador', 'teclado', 'metronomo', 'troca', 'acordes', 'braco', 'notas', 'groove', 'confere', 'gravar'];
  const GUARDA = 'uso:pendente';
  const agora = () => Date.now();
  let ultimoToque = agora();
  const ligadas = new Set(); // ferramentas rodando sozinhas (metrônomo tocando, afinador ouvindo...)
  const tocadas = {}; // ferramenta -> último toque nela
  let pendente = {};
  try { pendente = JSON.parse(localStorage.getItem(GUARDA) || '{}') || {}; } catch { pendente = {}; }
  const soma = (tipo, item, s = 1, n = 0) => {
    const k = `${tipo}:${item}`;
    const x = (pendente[k] ||= { tipo, item, s: 0, n: 0 });
    x.s += s; x.n += n;
  };
  const ferramentaDe = (el) => {
    const sec = el?.closest?.('section.ferramenta[id]');
    if (!sec) return null;
    const id = NOMES[sec.id] || sec.id;
    return FERRAMENTAS.includes(id) ? id : null;
  };
  const tocou = (e) => {
    ultimoToque = agora();
    const f = ferramentaDe(e.target);
    if (f) { if (!tocadas[f] || agora() - tocadas[f] > 20000) soma('ferramenta', f, 0, 1); tocadas[f] = agora(); }
  };
  ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach((t) => addEventListener(t, tocou, { passive: true, capture: true }));

  // As ferramentas que rodam sozinhas avisam quando ligam e desligam.
  window.USO = {
    liga(f) { if (FERRAMENTAS.includes(f)) { if (!ligadas.has(f)) soma('ferramenta', f, 0, 1); ligadas.add(f); ultimoToque = agora(); } },
    desliga(f) { ligadas.delete(f); },
    treino(s) { if (s > 0) { soma('treino', 'foco', s); guardar(); } },
    enviar: () => enviar(),
  };
  const guardar = () => { try { localStorage.setItem(GUARDA, JSON.stringify(pendente)); } catch { /* sem armazenamento */ } };

  setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    const t = agora();
    const mexendo = t - ultimoToque < 60000;
    const tocando = ligadas.size > 0 || [...document.querySelectorAll('audio, video')].some((m) => !m.paused);
    if (!mexendo && !tocando) return;
    soma('pagina', aba);
    const usadas = new Set(ligadas);
    for (const [f, quando] of Object.entries(tocadas)) if (t - quando < 20000) usadas.add(f);
    usadas.forEach((f) => soma('ferramenta', f));
  }, 1000);

  function enviar() {
    const itens = Object.values(pendente).filter((x) => x.s > 0 || x.n > 0);
    if (!itens.length) return;
    pendente = {};
    try { localStorage.setItem(GUARDA, '{}'); } catch { /* sem armazenamento */ }
    const corpo = JSON.stringify({ itens });
    const ok = navigator.sendBeacon?.('/aluno/uso', new Blob([corpo], { type: 'text/plain' }));
    if (!ok) fetch('/aluno/uso', { method: 'POST', body: corpo, keepalive: true, headers: { 'content-type': 'text/plain' } }).catch(() => {});
  }
  // Guarda o que ainda não foi enviado (se o aparelho ficar sem internet, vai na próxima vez).
  setInterval(guardar, 5000);
  setInterval(() => { if (navigator.onLine !== false) enviar(); }, 60000);
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') enviar(); });
  addEventListener('pagehide', enviar);
})();
