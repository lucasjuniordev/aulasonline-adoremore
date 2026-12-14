// Script comum do site: menu do topo (no celular, o botão "Menu" abre e fecha a lista de páginas) e balões de dúvida.
// Sem JavaScript a lista aparece sempre (a classe "js" no <html> é que esconde).
(() => {
  const botao = document.querySelector('.menu__botao');
  const lista = document.getElementById('menu-links');
  if (!botao || !lista) return;
  const abrir = (sim) => {
    botao.setAttribute('aria-expanded', String(sim));
    document.documentElement.classList.toggle('menu-aberto', sim);
  };
  botao.addEventListener('click', () => abrir(botao.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && botao.getAttribute('aria-expanded') === 'true') { abrir(false); botao.focus(); }
  });
  document.addEventListener('click', (e) => {
    if (botao.getAttribute('aria-expanded') === 'true' && !e.target.closest('.menu')) abrir(false);
  });
  // Link para outro ponto da mesma página (ex.: /aulas#inscricao): fecha o menu
  lista.addEventListener('click', (e) => { if (e.target.closest('a')) abrir(false); });
  // Topo com sombra depois de rolar
  const topo = document.querySelector('.topo');
  const sombra = () => topo && topo.classList.toggle('topo--rolou', window.scrollY > 8);
  sombra();
  window.addEventListener('scroll', sombra, { passive: true });
})();

// Balões de dúvida (ⓘ): abrem ao tocar ou com Enter, fecham com Esc, com um clique fora ou ao abrir outro.
(() => {
  const botoes = [...document.querySelectorAll('.dica__botao')];
  if (!botoes.length) return;
  const balaoDe = (b) => document.getElementById(b.getAttribute('aria-controls'));
  const fechar = (b) => { b.setAttribute('aria-expanded', 'false'); balaoDe(b).hidden = true; };
  const abrir = (b) => {
    botoes.filter((x) => x !== b).forEach(fechar);
    const balao = balaoDe(b);
    b.setAttribute('aria-expanded', 'true');
    balao.hidden = false;
    // Não deixa o balão sair da tela: desloca para dentro se passar da borda
    balao.style.setProperty('--desvio', '0px');
    const r = balao.getBoundingClientRect(), margem = 12;
    const desvio = r.right > innerWidth - margem ? innerWidth - margem - r.right : r.left < margem ? margem - r.left : 0;
    balao.style.setProperty('--desvio', `${Math.round(desvio)}px`);
  };
  botoes.forEach((b) => b.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    b.getAttribute('aria-expanded') === 'true' ? fechar(b) : abrir(b);
  }));
  document.addEventListener('click', (e) => { if (!e.target.closest('.dica')) botoes.forEach(fechar); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const aberto = botoes.find((b) => b.getAttribute('aria-expanded') === 'true');
    if (aberto) { fechar(aberto); aberto.focus(); }
  });
})();

// Vagas ao vivo na home: quantas restam, inscrições de hoje, a última e quanto falta do prazo. Atualiza a cada 30 s com a aba aberta.
(() => {
  const caixa = document.querySelector('[data-vagas-ao-vivo]');
  if (!caixa) return;
  const titulo = caixa.querySelector('.vagas__titulo');
  const barra = caixa.querySelector('.vagas__barra');
  const fatos = caixa.querySelector('.vagas__fatos');
  const cta = document.querySelector('[data-inscricao]');
  const ha = (iso) => {
    const min = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000));
    if (min < 1) return 'agora há pouco';
    if (min < 60) return `há ${min} min`;
    const h = Math.round(min / 60);
    if (h < 24) return h === 1 ? 'há 1 hora' : `há ${h} horas`;
    const d = Math.round(h / 24);
    return d === 1 ? 'ontem' : `há ${d} dias`;
  };
  const falta = (iso) => {
    const ms = new Date(iso) - Date.now();
    if (ms <= 0) return null;
    const h = Math.floor(ms / 3600000);
    if (h < 1) return `falta menos de 1 hora`;
    if (h < 48) return `faltam ${h} horas`;
    return `faltam ${Math.floor(h / 24)} dias`;
  };
  const desenhar = (v) => {
    const cheias = v.vagas - v.restantes;
    caixa.hidden = false;
    caixa.classList.toggle('vagas--poucas', v.aberta && v.restantes <= 5);
    caixa.classList.toggle('vagas--fechada', !v.aberta);
    caixa.style.setProperty('--cheio', String(cheias / v.vagas));
    barra.hidden = v.motivo === 'prazo'; // fechou pelo prazo com vaga sobrando: a barra pela metade não diz nada
    barra.setAttribute('aria-label', `${cheias} de ${v.vagas} vagas preenchidas`);
    const itens = [];
    if (!v.aberta) {
      titulo.textContent = v.motivo === 'vagas' ? 'Turma completa: as 40 vagas foram preenchidas' : 'Inscrições encerradas';
      if (cta) cta.hidden = true; // fechou: a turma online e a lista ficam no botão "Quero a turma online"
      const aviso = document.querySelector('[data-aviso-prazo]');
      if (aviso) aviso.textContent = 'As inscrições da turma de 2026 terminaram. Agora você pode ofertar uma bolsa para alguém estudar, ou garantir seu lugar na turma online de 2027.';
    } else {
      titulo.textContent = v.restantes === 1 ? 'Resta 1 vaga de 40' : v.restantes <= 5 ? `Últimas ${v.restantes} vagas de 40` : `Restam ${v.restantes} vagas de 40`;
      if (v.hoje) itens.push(v.hoje === 1 ? '1 inscrição hoje' : `${v.hoje} inscrições hoje`);
      if (v.ultima) itens.push(`Última inscrição ${ha(v.ultima)}`);
      const f = falta(v.prazo);
      itens.push(`Até sexta, 11/12, às 18h${f ? ` (${f})` : ''}`);
    }
    fatos.replaceChildren(...itens.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  };
  const buscar = () => fetch('/api/vagas', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((v) => v && desenhar(v)).catch(() => {});
  buscar();
  setInterval(() => { if (document.visibilityState === 'visible') buscar(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') buscar(); });
})();
