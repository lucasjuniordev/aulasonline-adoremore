// Trilha de fases no estilo Duolingo: escolha a resposta, "Verificar", painel verde ou vermelho, "Continuar".
// 3 vidas por fase; errar devolve a pergunta para o fim da fila. Ao terminar: XP, precisão e comemoração.
// O progresso vai para o banco (POST /aluno/jogos/fase); na revisão da coordenação, nada é gravado.
(() => {
  const el = document.getElementById('trilha-dados');
  if (!el || !window.MUSICA) return;
  const D = JSON.parse(el.textContent);
  const { GERADORES, embaralha, sorteia, tira, zerarSacolas, esc, tocar, tocarSom, CROM } = window.MUSICA;
  const resumo = { ...D.resumo, feitas: new Set(D.resumo.feitas), estrelas: { ...(D.resumo.estrelas || {}) } };
  // Igual a estrelasFase no servidor: cada erro de primeira custa uma vida; terminar sem errar dá 3 estrelas.
  const estrelasDe = (acertos, total) => Math.max(1, Math.min(3, 3 - (total - acertos)));
  const estrelasHTML = (n, cls) => `<span class="${cls}" role="img" aria-label="${n} de 3 estrelas">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : ''}" style="--i:${i}">${icone('estrela')}</span>`).join('')}</span>`;
  const raiz = document.getElementById('trilha');
  const tela = document.getElementById('licao');

  // ---------- Sons ----------
  let ctx = null;
  const audio = () => { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  const nota = (f, t0, dur, tipo = 'sine', vol = 0.25) => {
    try {
      const a = audio(), t = a.currentTime + t0, o = a.createOscillator(), g = a.createGain();
      o.type = tipo; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch { /* sem áudio */ }
  };
  const SOM = {
    certo: () => { nota(1046.5, 0, 0.18, 'triangle'); nota(1318.5, 0.09, 0.3, 'triangle'); },
    errado: () => { nota(180, 0, 0.25, 'sawtooth', 0.12); nota(140, 0.12, 0.3, 'sawtooth', 0.1); },
    fim: () => [523.3, 659.3, 784, 1046.5].forEach((f, i) => nota(f, i * 0.12, 0.35, 'triangle', 0.22)),
  };

  // ---------- Ícones (SVG simples) ----------
  const ICONES = {
    nota: '<path d="M9 17V5l10-2v12"/><circle cx="6.5" cy="17" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/>',
    letra: '<path d="M5 19 11 5h2l6 14M8 14h8"/>',
    corda: '<path d="M3 6h18M3 10h18M3 14h18M3 18h18"/>',
    casa: '<path d="M4 4v16M10 4v16M16 4v16M4 12h16"/><circle cx="13" cy="12" r="2"/>',
    sustenido: '<path d="M9 4 8 20M16 4l-1 16M5 9h15M4 15h15"/>',
    onda: '<path d="M3 12c2-6 4-6 6 0s4 6 6 0 4-6 6 0"/>',
    tecla: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v8M12 5v14M16 5v8"/>',
    tambor: '<ellipse cx="12" cy="8" rx="8" ry="3"/><path d="M4 8v8c0 1.7 3.6 3 8 3s8-1.3 8-3V8"/>',
    mao: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5a1.5 1.5 0 0 1 3 0V11m0-4.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-3l-2-3.5a1.5 1.5 0 0 1 2.6-1.5L8 13"/>',
    trofeu: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3"/>',
    cadeado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    estrela: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>',
    coracao: '<path d="M12 21s-7.5-4.6-9.3-9.2C1.5 8.6 3.6 5 7.2 5c2 0 3.5 1.1 4.8 2.8C13.3 6.1 14.8 5 16.8 5c3.6 0 5.7 3.6 4.5 6.8C19.5 16.4 12 21 12 21Z"/>',
    fogo: '<path d="M12 22c4.4 0 7-3 7-6.8 0-4.2-3.2-6.6-4.6-10.2-.3-.8-1.3-1-1.8-.3-1 1.4-1.4 3.3-1.4 4.6-.8-.9-1.4-2-1.6-3-.2-.7-1.1-.9-1.5-.3C6.6 8.3 5 10.8 5 15.2 5 19 7.6 22 12 22Z"/>',
    raio: '<path d="M13 2 4 14h7l-1 8 9-12h-7Z"/>',
    instrumento: '<circle cx="9" cy="15" r="5"/><circle cx="13.5" cy="10.5" r="3.5"/><path d="m15.5 8.5 5-5M19 2l3 3M9 15h.01"/>',
  };
  const icone = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n] || ICONES.nota}</svg>`;
  // Mascote: a Notinha (uma nota musical com rosto).
  const mascote = (humor = 'feliz') => `<svg class="mascote mascote--${humor}" viewBox="0 0 120 140" aria-hidden="true">
    <path d="M78 18v74" stroke="#1d2430" stroke-width="8" stroke-linecap="round"/>
    <path d="M78 18c14 6 24 14 22 34-6-12-14-14-22-14" fill="#1d2430"/>
    <ellipse cx="52" cy="100" rx="34" ry="27" transform="rotate(-18 52 100)" fill="#58cc6c" stroke="#1d2430" stroke-width="5"/>
    <circle cx="40" cy="98" r="5" fill="#1d2430"/><circle cx="62" cy="91" r="5" fill="#1d2430"/>
    <circle cx="42" cy="96" r="1.6" fill="#fff"/><circle cx="64" cy="89" r="1.6" fill="#fff"/>
    ${humor === 'triste' ? '<path d="M42 116c6-6 14-8 22-5" stroke="#1d2430" stroke-width="4" fill="none" stroke-linecap="round"/>' : '<path d="M42 108c6 7 16 7 22-2" stroke="#1d2430" stroke-width="4" fill="none" stroke-linecap="round"/>'}
    <ellipse cx="32" cy="108" rx="5" ry="3" fill="#f59ab5" opacity=".7"/><ellipse cx="74" cy="98" rx="5" ry="3" fill="#f59ab5" opacity=".7"/>
  </svg>`;

  // ---------- Placar e trilha ----------
  function placar() {
    document.querySelectorAll('[data-ofensiva]').forEach((x) => { x.textContent = resumo.ofensiva; });
    document.querySelectorAll('[data-xp]').forEach((x) => { x.textContent = resumo.xp; });
    document.querySelectorAll('[data-fases]').forEach((x) => { x.textContent = `${[...resumo.feitas].filter((f) => D.trilha.fases.some((y) => y.id === f)).length}/${D.trilha.fases.length}`; });
    document.querySelectorAll('.stat--fogo').forEach((x) => x.classList.toggle('apagado', !resumo.jogouHoje));
  }
  const DESLOCA = [0, 44, 66, 44, 0, -44, -66, -44];
  // Uma trilha por aula de sábado: cada aula abre na sua 1ª fase, e dentro dela as fases abrem em ordem.
  // Com mais de uma aula, o seletor no topo mostra uma de cada vez (abre na mais nova).
  const aulasDaTrilha = D.trilha.aulas || [{ n: D.trilha.aula, titulo: D.trilha.titulo.replace(/^Aula \d+: /, '') }];
  let aulaVista = aulasDaTrilha.at(-1).n;
  const pedidaNoLink = /^#fase-(.+)$/.exec(decodeURIComponent(location.hash))?.[1];
  const daPedida = D.trilha.fases.find((f) => f.id === pedidaNoLink);
  if (daPedida) aulaVista = daPedida.aula || 1;
  function desenharTrilha() {
    const fases = D.trilha.fases;
    const aulas = aulasDaTrilha;
    const tudoFeito = fases.every((f) => resumo.feitas.has(f.id));
    const seletor = aulas.length > 1 ? `<div class="seletor seletor--aulas" role="tablist" aria-label="Escolha a aula">${aulas.map((a) => {
      const doGrupo = fases.filter((f) => (f.aula || 1) === a.n), feitas = doGrupo.filter((f) => resumo.feitas.has(f.id)).length;
      return `<button type="button" role="tab" data-aula="${a.n}" aria-selected="${a.n === aulaVista}">Aula ${a.n} <small>${feitas} de ${doGrupo.length}</small></button>`;
    }).join('')}</div>` : '';
    raiz.innerHTML = seletor + aulas.map((a) => {
      const doGrupo = fases.filter((f) => (f.aula || 1) === a.n);
      const atual = D.revisao ? -1 : doGrupo.findIndex((f) => !resumo.feitas.has(f.id));
      return `<section class="trilha__aula"${aulas.length > 1 && a.n !== aulaVista ? ' hidden' : ''}><div class="unidade" id="aula-${a.n}"><p>Aula ${a.n}</p><h2>${esc(a.titulo)}</h2></div>
    <ol class="caminho">${doGrupo.map((f, i) => {
      const feita = resumo.feitas.has(f.id);
      const aberta = D.revisao || feita || i === atual || (atual === -1);
      const st = feita ? 'feita' : i === atual ? 'atual' : aberta ? 'aberta' : 'trancada';
      return `<li class="no no--${st}${f.desafio ? ' no--desafio' : ''}" style="--x:${DESLOCA[i % DESLOCA.length]}px">
        ${st === 'atual' ? '<span class="no__balao">Começar</span>' : ''}
        <button type="button" class="no__botao" data-fase="${esc(f.id)}" aria-label="${esc(f.titulo)}${feita ? ', concluída' : st === 'trancada' ? ', trancada' : ''}">${icone(st === 'trancada' ? 'cadeado' : feita && !f.desafio ? 'estrela' : f.icone)}</button>
        ${feita && resumo.estrelas[f.id] ? estrelasHTML(resumo.estrelas[f.id], 'no__estrelas') : ''}
        <span class="no__nome">${esc(f.titulo)}</span>
      </li>`;
    }).join('')}</ol></section>`;
    }).join('') + `<div class="trilha__mascote">${mascote()}<p>${tudoFeito && !D.revisao ? 'Você completou todas as aulas! Volte nas fases para treinar e ganhar mais XP.' : 'Uma fase por dia já mantém a ofensiva!'}</p></div>`;
    raiz.querySelectorAll('[data-aula]').forEach((b) => b.addEventListener('click', () => { aulaVista = Number(b.dataset.aula); desenharTrilha(); }));
    raiz.querySelectorAll('[data-fase]').forEach((b) => b.addEventListener('click', () => {
      const li = b.closest('.no');
      if (li.classList.contains('no--trancada')) return aviso('Complete a fase anterior para abrir esta.');
      comecar(fases.find((f) => f.id === b.dataset.fase));
    }));
    placar();
  }
  function aviso(txt) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('p'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = txt; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2200);
  }

  // ---------- Montar a lição ----------
  const PRETAS = { 1: ['Dó#', 'Ré♭'], 3: ['Ré#', 'Mi♭'], 6: ['Fá#', 'Sol♭'], 8: ['Sol#', 'Lá♭'], 10: ['Lá#', 'Si♭'] };
  const BRANCAS = [0, 2, 4, 5, 7, 9, 11];
  const geraTecla = () => {
    if (Math.random() < 0.6) { const pc = tira('brancas', BRANCAS); return { tipo: 'tecla', pc, p: `Toque a tecla <b>${CROM[pc]}</b>`, explica: pc === 0 ? 'O Dó fica à esquerda do grupo de 2 teclas pretas.' : `Conte a partir do Dó: ${CROM.filter((_, i) => BRANCAS.includes(i) && i <= pc).join(', ')}.`, resposta: CROM[pc] }; }
    const pc = Number(tira('pretas', Object.keys(PRETAS))), nome = sorteia(PRETAS[pc]);
    return { tipo: 'tecla', pc, p: `Toque a tecla <b>${nome}</b>`, explica: `${nome} é uma tecla preta: ${PRETAS[pc].join(' = ')}.`, resposta: PRETAS[pc].join(' / ') };
  };
  const fixa = (q) => { const l = embaralha(q.opcoes.map((o, i) => [o, i])); return { p: esc(q.p), opcoes: l.map((x) => x[0]), certa: l.findIndex((x) => x[1] === q.certa), explica: q.explica }; };
  function montar(fase) {
    zerarSacolas(); // cada fase começa com todas as notas, cordas e frases na sacola
    const n = fase.perguntas || D.porFase;
    const fixas = embaralha(fase.fontes.flatMap((f) => f.perguntas || []));
    const gens = fase.fontes.filter((f) => f.gerador).flatMap((f) => Array(f.peso || 1).fill(f.gerador));
    const dados = { ...D.dados, cordas: fase.cordas || D.dados.cordas, partes: fase.partes };
    const gerar = (g) => (g === 'tecla' ? geraTecla() : GERADORES[g](dados));
    // Desafio: uma pergunta de cada fase e, para completar, perguntas fixas de todas elas.
    if (fase.mistura) {
      const lista = fase.mistura.map((tipos) => gerar(sorteia(tipos)));
      return embaralha([...lista, ...fixas.slice(0, Math.max(0, n - lista.length)).map(fixa)]);
    }
    // Fase com roteiro: as fixas mais exatamente as perguntas do roteiro (é ele que garante que tudo aparece).
    if (fase.roteiro) return embaralha([...fixas.map(fixa), ...fase.roteiro.map(gerar)]);
    const lista = gens.length ? fixas.slice(0, Math.min(fixas.length, Math.floor(n / 2))).map(fixa) : fixas.slice(0, n).map(fixa);
    while (lista.length < n && gens.length) lista.push(gerar(sorteia(gens)));
    return embaralha(lista);
  }

  // ---------- A lição ----------
  let estado = null;
  function comecar(fase) {
    audio();
    document.querySelector('.toast')?.classList.remove('on');
    const perguntas = montar(fase);
    estado = { fase, fila: perguntas.map((q) => ({ ...q, volta: false })), total: perguntas.length, vidas: 3, acertos: 0, primeira: 0, seguidas: 0, melhorSeq: 0, xp: 0, inicio: Date.now(), escolha: null };
    tela.hidden = false;
    document.body.classList.add('jogando');
    tela.innerHTML = `<div class="licao__topo">
      <button type="button" class="licao__fechar" data-sair aria-label="Sair da fase"><svg class="ico ico--botao" aria-hidden="true"><use href="/icones.svg#fechar"/></svg></button>
      <div class="licao__barra" role="progressbar" aria-valuemin="0" aria-valuemax="100"><span></span></div>
      <span class="licao__vidas" aria-label="Vidas">${icone('coracao', 'ic--coracao')}<b data-vidas>3</b></span>
    </div>
    <div class="licao__corpo" data-corpo></div>
    <div class="licao__rodape" data-rodape></div>`;
    tela.querySelector('[data-sair]').addEventListener('click', () => { if (confirm('Sair da fase? O progresso desta fase vai se perder.')) sair(); });
    if (!fase.dica) return mostrar();
    // Dica de abertura: lembra a regra da fase antes da 1ª pergunta.
    tela.querySelector('[data-corpo]').innerHTML = `<div class="licao__dica">${mascote()}<p class="licao__tag">Dica</p><p class="licao__p">${esc(fase.dica)}</p></div>`;
    tela.querySelector('[data-rodape]').innerHTML = '<button type="button" class="licao__btn" data-comecar>Começar</button>';
    tela.querySelector('[data-comecar]').addEventListener('click', mostrar);
    tela.querySelector('[data-comecar]').focus();
  }
  function sair() { tela.hidden = true; tela.innerHTML = ''; document.body.classList.remove('jogando'); estado = null; desenharTrilha(); }
  const barra = () => { const pct = Math.round((estado.acertos / estado.total) * 100); const b = tela.querySelector('.licao__barra'); b.querySelector('span').style.width = `${pct}%`; b.setAttribute('aria-valuenow', pct); };

  function mostrar() {
    const q = estado.fila[0];
    estado.escolha = null; estado.travado = false; estado.desenhar = null;
    barra();
    const corpo = tela.querySelector('[data-corpo]');
    const titulo = q.volta ? '<p class="licao__tag licao__tag--volta">Erro anterior</p>' : estado.seguidas >= 3 ? `<p class="licao__tag">${estado.seguidas} SEGUIDAS!</p>` : '';
    if (q.tipo === 'tecla') {
      // Teclado na tela (1 ou 2 oitavas). data-k = semitom a partir do 1º Dó. Com q.multi, toca várias.
      const oit = q.oitavas || 1, multi = Boolean(q.multi);
      estado.escolha = multi ? [] : null;
      const brancas = Array.from({ length: oit }, (_, o) => BRANCAS.map((pc) => pc + 12 * o)).flat();
      const pretas = Array.from({ length: oit }, (_, o) => Object.keys(PRETAS).map((pc) => Number(pc) + 12 * o)).flat();
      corpo.innerHTML = `${titulo}<p class="licao__p">${q.p}</p>
        <div class="jg-teclado licao__teclado" style="--brancas:${7 * oit}" role="group" aria-label="Teclado">${brancas.map((k) => `<button type="button" class="jg-branca" data-pc="${k}" aria-label="${CROM[k % 12]}"></button>`).join('')}${pretas.map((k) => `<button type="button" class="jg-preta" data-pc="${k}" style="--x:${({ 1: 1, 3: 2, 6: 4, 8: 5, 10: 6 })[k % 12] + 7 * Math.floor(k / 12)}" aria-label="${PRETAS[k % 12].join(' ou ')}"></button>`).join('')}</div>`;
      corpo.querySelectorAll('[data-pc]').forEach((b) => b.addEventListener('click', () => {
        if (estado.travado) return;
        const k = Number(b.dataset.pc);
        tocar(60 + k);
        if (multi) { const i = estado.escolha.indexOf(k); if (i >= 0) estado.escolha.splice(i, 1); else estado.escolha.push(k); b.classList.toggle('escolhida', i < 0); tela.querySelector('[data-verificar]').disabled = !estado.escolha.length; return; }
        corpo.querySelectorAll('[data-pc]').forEach((x) => x.classList.toggle('escolhida', x === b));
        estado.escolha = k; habilitar();
      }));
    } else if (q.tipo === 'alvo') {
      // Toque no desenho: cordas ou partes do instrumento.
      corpo.innerHTML = `${titulo}<p class="licao__p">${q.p}</p>${q.figura}`;
      corpo.querySelectorAll('[data-alvo]:not(.sem-toque)').forEach((b) => {
        b.setAttribute('role', 'button'); b.setAttribute('tabindex', '0');
        const escolher = () => { if (estado.travado) return; corpo.querySelectorAll('[data-alvo]').forEach((x) => x.classList.toggle('escolhida', x === b)); estado.escolha = b.dataset.alvo; habilitar(); };
        b.addEventListener('click', escolher);
        b.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); escolher(); } });
      });
    } else if (q.tipo === 'ordem') {
      // Toque na ordem: cada toque leva o item para a próxima casa; tocar na casa devolve.
      estado.escolha = [];
      const fichas = embaralha(q.itens.map((x, k) => [x, k]));
      corpo.innerHTML = `${titulo}<p class="licao__p">${q.p}</p>
        <ol class="ordem__casas" aria-label="Sua resposta">${q.itens.map((_, k) => `<li><button type="button" class="ordem__casa" data-casa="${k}" aria-label="Casa ${k + 1}, vazia"></button></li>`).join('')}</ol>
        <div class="ordem__fichas">${fichas.map(([x, k]) => `<button type="button" class="ordem__ficha" data-ficha="${k}">${esc(x)}</button>`).join('')}</div>`;
      const desenhar = () => {
        corpo.querySelectorAll('.ordem__casa').forEach((c, k) => { const f = estado.escolha[k]; c.textContent = f == null ? '' : q.itens[f]; c.classList.toggle('cheia', f != null); c.setAttribute('aria-label', `Casa ${k + 1}, ${f == null ? 'vazia' : q.itens[f]}`); });
        corpo.querySelectorAll('.ordem__ficha').forEach((b) => { b.disabled = estado.escolha.includes(Number(b.dataset.ficha)); });
        tela.querySelector('[data-verificar]').disabled = estado.escolha.length < q.itens.length;
      };
      corpo.querySelectorAll('.ordem__ficha').forEach((b) => b.addEventListener('click', () => { if (estado.travado) return; estado.escolha.push(Number(b.dataset.ficha)); desenhar(); }));
      corpo.querySelectorAll('.ordem__casa').forEach((c) => c.addEventListener('click', () => { if (estado.travado) return; estado.escolha.splice(Number(c.dataset.casa)); desenhar(); }));
      estado.desenhar = desenhar;
    } else if (q.tipo === 'pares') {
      // Ligue os pares: toque numa nota e depois na letra. Tocar de novo desfaz o par.
      estado.escolha = {};
      let solta = null;
      const direita = embaralha(q.pares.map((x, k) => [x[1], k]));
      corpo.innerHTML = `${titulo}<p class="licao__p">${q.p}</p>
        <div class="pares"><div class="pares__col">${q.pares.map(([n], k) => `<button type="button" class="pares__item" data-esq="${k}">${esc(n)}</button>`).join('')}</div>
        <div class="pares__col">${direita.map(([l, k]) => `<button type="button" class="pares__item" data-dir="${k}">${esc(l)}</button>`).join('')}</div></div>`;
      const desenhar = () => {
        const ligados = Object.entries(estado.escolha);
        corpo.querySelectorAll('[data-esq]').forEach((b) => { const k = b.dataset.esq, par = ligados.findIndex(([e]) => e === k); b.dataset.par = par >= 0 ? par : ''; b.classList.toggle('solta', solta === k); });
        corpo.querySelectorAll('[data-dir]').forEach((b) => { const par = ligados.findIndex(([, d]) => d === b.dataset.dir); b.dataset.par = par >= 0 ? par : ''; });
        tela.querySelector('[data-verificar]').disabled = ligados.length < q.pares.length;
      };
      corpo.querySelectorAll('[data-esq]').forEach((b) => b.addEventListener('click', () => {
        if (estado.travado) return;
        const k = b.dataset.esq;
        if (estado.escolha[k] != null) delete estado.escolha[k];
        solta = solta === k ? null : k; desenhar();
      }));
      corpo.querySelectorAll('[data-dir]').forEach((b) => b.addEventListener('click', () => {
        if (estado.travado) return;
        const d = b.dataset.dir, dono = Object.keys(estado.escolha).find((e) => estado.escolha[e] === d);
        if (dono != null) delete estado.escolha[dono];
        else if (solta != null) { estado.escolha[solta] = d; solta = null; }
        desenhar();
      }));
      estado.desenhar = desenhar;
    } else {
      corpo.innerHTML = `${titulo}<p class="licao__p">${q.p}</p>${q.figura || ''}${q.som ? `<button type="button" class="licao__ouvir" data-ouvir>${icone('nota')} Ouvir de novo</button>` : ''}
        <div class="licao__opcoes">${q.opcoes.map((o, i) => `<button type="button" class="licao__op" data-i="${i}"><span class="licao__k">${i + 1}</span>${esc(o)}</button>`).join('')}</div>`;
      corpo.querySelectorAll('.licao__op').forEach((b) => b.addEventListener('click', () => {
        corpo.querySelectorAll('.licao__op').forEach((x) => x.classList.toggle('escolhida', x === b));
        estado.escolha = Number(b.dataset.i); habilitar();
      }));
      if (q.som) { const ouvir = () => tocarSom(q.som); corpo.querySelector('[data-ouvir]').addEventListener('click', ouvir); setTimeout(ouvir, 350); }
    }
    tela.querySelector('[data-rodape]').className = 'licao__rodape';
    tela.querySelector('[data-rodape]').innerHTML = '<button type="button" class="licao__btn" data-verificar disabled>Verificar</button>';
    tela.querySelector('[data-verificar]').addEventListener('click', verificar);
    estado.desenhar?.();
  }
  const habilitar = () => { tela.querySelector('[data-verificar]').disabled = estado.escolha === null; };
  // Teclado: 1-4 escolhe a opção, Enter verifica/continua.
  document.addEventListener('keydown', (e) => {
    if (!estado || tela.hidden) return;
    const n = Number(e.key);
    if (n >= 1 && n <= 4) tela.querySelector(`.licao__op[data-i="${n - 1}"]:not(:disabled)`)?.click();
    if (e.key === 'Enter' && !e.target.closest?.('[data-alvo]')) tela.querySelector('[data-verificar]:not(:disabled), [data-continuar], [data-comecar]')?.click();
  });

  function verificar() {
    const q = estado.fila.shift();
    estado.travado = true;
    let certo;
    if (q.tipo === 'tecla') certo = q.multi ? estado.escolha.length === q.multi.length && q.multi.every((k) => estado.escolha.includes(k)) : estado.escolha % 12 === q.pc;
    else if (q.tipo === 'alvo') certo = estado.escolha === q.certa;
    else if (q.tipo === 'ordem') certo = estado.escolha.every((f, k) => q.itens[f] === q.itens[k]);
    else if (q.tipo === 'pares') certo = Object.entries(estado.escolha).every(([e, d]) => e === d);
    else certo = estado.escolha === q.certa;
    tela.querySelectorAll('.licao__op, [data-pc], .ordem__ficha, .ordem__casa, .pares__item').forEach((b) => { b.disabled = true; });
    // Marca o certo e o errado.
    if (q.tipo === 'tecla') tela.querySelectorAll('[data-pc]').forEach((b) => { const k = Number(b.dataset.pc); if (q.multi ? q.multi.includes(k) : k % 12 === q.pc) b.classList.add('certa'); else if (q.multi ? estado.escolha.includes(k) : k === estado.escolha) b.classList.add('errada'); });
    else if (q.tipo === 'alvo') { tela.querySelector(`[data-alvo="${q.certa}"]`).classList.add('certa'); if (!certo) tela.querySelector(`[data-alvo="${estado.escolha}"]`)?.classList.add('errada'); }
    else if (q.tipo === 'ordem') tela.querySelectorAll('.ordem__casa').forEach((c, k) => c.classList.add(q.itens[estado.escolha[k]] === q.itens[k] ? 'certa' : 'errada'));
    else if (q.tipo === 'pares') Object.entries(estado.escolha).forEach(([e, d]) => { const cls = e === d ? 'certa' : 'errada'; tela.querySelector(`[data-esq="${e}"]`).classList.add(cls); tela.querySelector(`[data-dir="${d}"]`).classList.add(cls); });
    else tela.querySelector(`.licao__op[data-i="${q.certa}"]`).classList.add('certa');
    if (certo) {
      SOM.certo();
      estado.acertos++; estado.seguidas++; estado.melhorSeq = Math.max(estado.melhorSeq, estado.seguidas);
      if (!q.volta) estado.primeira++;
      estado.xp += D.xpAcerto;
    } else {
      SOM.errado();
      estado.vidas--; estado.seguidas = 0;
      tela.querySelector('[data-vidas]').textContent = estado.vidas;
      tela.querySelector('.licao__vidas').classList.remove('perdeu'); void tela.offsetWidth; tela.querySelector('.licao__vidas').classList.add('perdeu');
      if (q.opcoes) tela.querySelector(`.licao__op[data-i="${estado.escolha}"]`)?.classList.add('errada');
      estado.fila.push({ ...(q.opcoes ? { ...q, ...fixaDeNovo(q) } : q), volta: true });
    }
    barra();
    const frasesCerto = ['Mandou bem!', 'Isso aí!', 'Perfeito!', 'Arrasou!', 'Boa!'];
    const resposta = q.opcoes ? q.opcoes[q.certa] : q.resposta;
    const rodape = tela.querySelector('[data-rodape]');
    rodape.className = `licao__rodape licao__rodape--${certo ? 'certo' : 'errado'}`;
    rodape.innerHTML = `<div class="licao__retorno"><p class="licao__veredito">${certo ? sorteia(frasesCerto) : 'Resposta certa:'}</p>${certo ? '' : `<p class="licao__resposta">${esc(resposta)}</p>`}<p>${esc(q.explica)}</p></div>
      ${D.sugerir ? `<button type="button" class="sug sug--licao" data-sugerir="${esc(`${D.modulo} › Jogos › ${estado.fase.titulo}`)}" data-trecho="${esc(`${q.p.replace(/<[^>]+>/g, '')} Resposta: ${resposta}. ${q.explica}`)}">Sugerir correção nesta pergunta</button>` : ''}
      <button type="button" class="licao__btn" data-continuar>Continuar</button>`;
    rodape.querySelector('[data-continuar]').addEventListener('click', seguir);
    rodape.querySelector('[data-continuar]').focus();
  }
  // Pergunta que volta para o fim da fila: embaralha as opções de novo.
  const fixaDeNovo = (q) => { const l = embaralha(q.opcoes.map((o, i) => [o, i])); return { opcoes: l.map((x) => x[0]), certa: l.findIndex((x) => x[1] === q.certa) }; };

  function seguir() {
    if (estado.vidas <= 0) return semVidas();
    if (!estado.fila.length) return concluir();
    mostrar();
  }
  function semVidas() {
    const fase = estado.fase;
    tela.querySelector('[data-corpo]').innerHTML = `<div class="licao__fim">${mascote('triste')}<h2>Acabaram as vidas</h2><p>Sem problema: errar faz parte. Releia o resumo da aula e tente de novo!</p></div>`;
    tela.querySelector('[data-rodape]').className = 'licao__rodape';
    tela.querySelector('[data-rodape]').innerHTML = '<div class="licao__duplo"><button type="button" class="licao__btn licao__btn--leve" data-sair2>Sair</button><button type="button" class="licao__btn" data-denovo>Tentar de novo</button></div>';
    tela.querySelector('[data-denovo]').addEventListener('click', () => comecar(fase));
    tela.querySelector('[data-sair2]').addEventListener('click', sair);
  }
  async function concluir() {
    const perfeita = estado.vidas === 3;
    const xp = estado.xp + (perfeita ? D.xpPerfeita : 0);
    const seg = Math.round((Date.now() - estado.inicio) / 1000);
    const precisao = Math.round((estado.primeira / estado.total) * 100);
    SOM.fim();
    const fase = estado.fase;
    const primeiraVez = !resumo.feitas.has(fase.id);
    const estrelas = estrelasDe(estado.primeira, estado.total);
    resumo.estrelas[fase.id] = Math.max(resumo.estrelas[fase.id] || 0, estrelas);
    resumo.feitas.add(fase.id); resumo.xp += xp;
    if (!resumo.jogouHoje) { resumo.ofensiva += 1; resumo.jogouHoje = true; }
    tela.querySelector('.licao__barra span').style.width = '100%';
    tela.querySelector('[data-corpo]').innerHTML = `<div class="licao__fim licao__fim--festa">
      <div class="confete" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => `<i style="--i:${i};--x:${Math.round(Math.random() * 100)}%;--d:${(Math.random() * 0.8).toFixed(2)}s;--c:${['#58cc6c', '#ffc800', '#1cb0f6', '#ff4b4b', '#ce82ff'][i % 5]}"></i>`).join('')}</div>
      ${mascote()}
      <h2>${fase.desafio ? 'Desafio vencido!' : 'Fase concluída!'}</h2>
      ${estrelasHTML(estrelas, 'licao__estrelas')}
      <p>${perfeita ? 'Sem perder nenhuma vida: 3 estrelas!' : primeiraVez ? 'A próxima fase já está aberta.' : 'Treino feito. A repetição fixa tudo!'}</p>
      <div class="licao__stats">
        <div class="licao__stat licao__stat--xp"><small>XP ganho</small><b>${icone('raio')}${xp}</b></div>
        <div class="licao__stat licao__stat--prec"><small>Precisão</small><b>${precisao}%</b></div>
        <div class="licao__stat licao__stat--tempo"><small>Tempo</small><b>${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}</b></div>
      </div>
      <p class="licao__ofensiva">${icone('fogo', 'ic--fogo')} Ofensiva de <b>${resumo.ofensiva}</b> ${resumo.ofensiva === 1 ? 'dia' : 'dias'}</p>
    </div>`;
    tela.querySelector('[data-rodape]').className = 'licao__rodape';
    tela.querySelector('[data-rodape]').innerHTML = '<button type="button" class="licao__btn" data-continuar>Continuar</button>';
    tela.querySelector('[data-continuar]').addEventListener('click', sair);
    tela.querySelector('[data-continuar]').focus();
    if (D.revisao || !D.salvar) return;
    try {
      const fd = new FormData();
      Object.entries({ fase: fase.id, acertos: estado.primeira, total: estado.total, xp, concluida: 1 }).forEach(([k, v]) => fd.set(k, v));
      const r = await (await fetch(D.salvar, { method: 'POST', body: fd, headers: { accept: 'application/json' } })).json();
      if (r.ok && r.resumo) { resumo.xp = r.resumo.xp; resumo.ofensiva = r.resumo.ofensiva; resumo.jogouHoje = r.resumo.jogouHoje; r.resumo.feitas.forEach((f) => resumo.feitas.add(f)); Object.assign(resumo.estrelas, r.resumo.estrelas || {}); }
      window.MOTIVACAO?.atualizar(r.motivacao);
      if (r.aviso) aviso(r.aviso);
    } catch { aviso('Sem internet: o XP desta fase não foi salvo.'); }
  }

  desenharTrilha();
  // Link da lição de casa (#fase-…): aponta a fase. Se ela ainda estiver trancada, aponta a que vem antes.
  // (espera o DOMContentLoaded: o app.js, que traz o APONTAR, roda depois deste arquivo)
  document.addEventListener('DOMContentLoaded', () => {
  const pedida = /^#fase-(.+)$/.exec(decodeURIComponent(location.hash))?.[1];
  const no = pedida && raiz.querySelector(`[data-fase="${CSS.escape(pedida)}"]`)?.closest('.no');
  if (no && window.APONTAR) {
    const atual = no.closest('.caminho').querySelector('.no--atual'); // a fase por onde começar, na mesma aula
    if (no.classList.contains('no--trancada') && atual) {
      setTimeout(() => window.APONTAR(atual, 'Comece por esta'), 250);
      aviso(`${no.querySelector('.no__nome').textContent} abre quando você terminar as fases antes dela.`);
    } else setTimeout(() => window.APONTAR(no, 'É aqui!'), 250);
  }
  });
})();
