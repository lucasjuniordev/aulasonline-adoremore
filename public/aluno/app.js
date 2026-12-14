// Instalar a área do aluno como app: registra o service worker (/sw.js, escopo /aluno) e cuida do cartão
// "Instalar o app": no Android o botão chama a instalação do navegador; no iPhone mostra o passo a passo.
(() => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', { scope: '/aluno' }).catch(() => {});
  const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const cartoes = [...document.querySelectorAll('[data-instalar]')];
  const FECHOU = 'app:fechou';
  let pedido = null;
  const mostrar = () => cartoes.forEach((c) => {
    const fechavel = c.hasAttribute('data-fechavel');
    let fechou = false;
    try { fechou = fechavel && localStorage.getItem(FECHOU) === '1'; } catch { /* sem armazenamento */ }
    c.hidden = instalado || fechou || !(pedido || ios);
    c.querySelector('[data-instalar-ios]')?.toggleAttribute('hidden', !ios || Boolean(pedido));
    c.querySelector('[data-instalar-botao]')?.toggleAttribute('hidden', !pedido);
  });
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedido = e; mostrar(); });
  window.addEventListener('appinstalled', () => { pedido = null; cartoes.forEach((c) => { c.hidden = true; }); });
  cartoes.forEach((c) => {
    c.querySelector('[data-instalar-botao]')?.addEventListener('click', async () => {
      if (!pedido) return;
      pedido.prompt();
      await pedido.userChoice.catch(() => null);
      pedido = null; mostrar();
    });
    c.querySelector('[data-instalar-fechar]')?.addEventListener('click', () => {
      try { localStorage.setItem(FECHOU, '1'); } catch { /* sem armazenamento */ }
      c.hidden = true;
    });
  });
  mostrar();
})();

// Links da lição de casa: ao chegar, abre o que estiver fechado (a aula do exercício, a aba da ferramenta),
// rola até o lugar e aponta "É aqui!". Fases da trilha ficam com o trilha.js, que só desenha depois.
// Quem veio da lição ganha o botão "Voltar para a lição" até voltar.
(() => {
  let limpar = null;
  function apontar(el, texto = 'É aqui!') {
    if (limpar) limpar();
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: calmo ? 'auto' : 'smooth', block: 'center' });
    const balao = document.createElement('span');
    balao.className = 'aponta__balao';
    balao.textContent = texto;
    balao.setAttribute('aria-hidden', 'true');
    el.classList.add('aponta');
    el.append(balao);
    const fim = setTimeout(() => limpar && limpar(), 5000);
    limpar = () => { clearTimeout(fim); el.classList.remove('aponta'); balao.remove(); limpar = null; };
  }
  window.APONTAR = apontar;
  const porSeletor = (s) => document.querySelector(s);
  function achar(h) {
    if (h.startsWith('fase-')) return null;
    if (h.startsWith('jogo-')) {
      const id = h.slice(5);
      return porSeletor(`.fl-cartao[data-arcade="${CSS.escape(id)}"]`) || porSeletor(`.fl-cartao[data-arcade="${CSS.escape(id.split('-')[0])}"]`) || porSeletor(`[data-arcade="${CSS.escape(id.split('-')[0])}"]`) || porSeletor('.fliperama');
    }
    return document.getElementById(h);
  }
  function ir() {
    const h = decodeURIComponent(location.hash.slice(1));
    let el = h && achar(h);
    if (!el) return;
    const aula = el.closest('details');
    if (aula) aula.open = true;
    if (el.getAttribute('role') === 'tab') { el.click(); el = el.closest('.ferramenta') || el; }
    // espera a página assentar (fontes e cartões que crescem) antes de rolar
    setTimeout(() => apontar(el), 250);
  }
  ir();
  addEventListener('hashchange', ir);

  const CHAVE = 'licao:voltar';
  const guardar = (v) => { try { v ? sessionStorage.setItem(CHAVE, '1') : sessionStorage.removeItem(CHAVE); } catch { /* sem armazenamento */ } };
  let veio = false;
  try { veio = sessionStorage.getItem(CHAVE) === '1'; } catch { /* sem armazenamento */ }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    if (a.closest('.dever')) { guardar(true); mostrarVolta(); } else if (a.closest('.volta-licao')) { guardar(false); a.closest('.volta-licao').remove(); }
  });
  function mostrarVolta() {
    if (document.querySelector('.volta-licao') || document.body.classList.contains('fora')) return;
    const a = document.createElement('a');
    a.className = 'volta-licao';
    a.href = '/aluno#licao-de-casa';
    a.innerHTML = '<svg class="ico ico--txt" aria-hidden="true"><use href="/icones.svg#voltar"/></svg> Voltar para a lição de casa';
    document.body.append(a);
  }
  // Na página de aulas sem link nenhum, a lição já está ali em cima: o botão some.
  if (location.pathname === '/aluno' && !location.hash) guardar(false);
  else if (veio) mostrarVolta();
})();
