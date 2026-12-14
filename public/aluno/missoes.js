// Missões do dia, nível e medalhas: depois de cada partida o servidor manda o estado novo
// (POST /aluno/jogos/placar e /aluno/jogos/fase) e aqui a tela se atualiza sem recarregar.
(() => {
  const fila = [];
  let ocupado = false;
  const mostrar = () => {
    if (ocupado || !fila.length) return;
    ocupado = true;
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('p'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = fila.shift();
    t.classList.add('on', 'toast--festa');
    setTimeout(() => { t.classList.remove('on', 'toast--festa'); setTimeout(() => { ocupado = false; mostrar(); }, 250); }, 2600);
  };
  const avisar = (txt) => { fila.push(txt); mostrar(); };
  const trocar = (sel, html) => {
    const velho = document.querySelector(sel);
    if (!velho || !html) return;
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    velho.replaceWith(t.content.firstElementChild);
  };

  window.MOTIVACAO = {
    atualizar(m) {
      if (!m) return;
      trocar('[data-missoes]', m.missoesHTML);
      trocar('[data-semana]', m.semanaHTML);
      document.querySelectorAll('[data-xp]').forEach((x) => { x.textContent = m.xp; });
      document.querySelectorAll('[data-nivel]').forEach((x) => { x.textContent = m.nivel; });
      (m.cumpriu || []).forEach((t) => avisar(`Missão cumprida: ${t}`));
      if (m.completou) avisar('As 3 missões de hoje estão feitas! Mais 20 XP.');
      if (m.subiu) avisar(`Você subiu para o nível ${m.nivel}!`);
      (m.novas || []).forEach((n) => avisar(`Medalha nova: ${n}`));
    },
  };
})();

// Tocar numa missão: rola até onde ela se faz e aponta "É aqui!" por alguns segundos.
// Na aba Eu o link leva para /aluno/jogos?ir=<missão>, e aqui a página aponta ao carregar.
(() => {
  const ALVOS = {
    fase: ['.trilha__aula:not([hidden]) .no--atual .no__botao', '.no--atual .no__botao', '.no--aberta .no__botao', '#trilha'], // a fase da aula que está aberta no seletor
    sala: ['.sala-som'],
    fliperama: ['.fliperama:not(.sala-som) .fl-grade'],
    ritmo: ['[data-arcade="ritmo"]'],
    estrelas: ['.fliperama:not(.sala-som) .fl-grade'],
    memoria: ['[data-arcade="memoria"]'],
    desafio: ['[data-arcade="microfone"]', '.sala-som'],
    semana: ['[data-semana]'],
    genius: ['[data-arcade="genius"]'],
  };
  const achar = (id) => (ALVOS[id] || []).map((s) => document.querySelector(s)).find(Boolean);
  let limpar = null;
  const apontar = (el) => {
    if (limpar) limpar();
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: calmo ? 'auto' : 'smooth', block: 'center' });
    const balao = document.createElement('span');
    balao.className = 'aponta__balao';
    balao.textContent = 'É aqui!';
    balao.setAttribute('aria-hidden', 'true');
    el.classList.add('aponta');
    el.append(balao);
    const fim = setTimeout(() => limpar && limpar(), 4500);
    limpar = () => { clearTimeout(fim); el.classList.remove('aponta'); balao.remove(); limpar = null; };
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-ir]');
    if (!a) return;
    const el = achar(a.dataset.ir);
    if (!el) return; // em outra aba: segue o link para os Jogos
    e.preventDefault();
    apontar(el);
  });
  // Vindo da aba Eu: espera a trilha desenhar e aponta.
  const ir = new URLSearchParams(location.search).get('ir');
  if (ir && ALVOS[ir]) {
    let tentativas = 0;
    const tentar = () => {
      const el = achar(ir);
      // A trilha é desenhada depois e empurra o resto para baixo: espera ela aparecer antes de rolar.
      const trilhaPronta = document.querySelector('#trilha')?.children.length > 0;
      if (el && (trilhaPronta || tentativas > 15)) { apontar(achar(ir)); history.replaceState(null, '', location.pathname); return; }
      if (tentativas++ < 20) setTimeout(tentar, 150);
    };
    tentar();
  }
})();
