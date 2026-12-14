// Jogos da área do aluno com o material da aula 1.
// Fliperama: Ritmo (notas caindo, na tela ou no instrumento), Quiz relâmpago (60 segundos, com verdadeiro
// ou falso no meio) e Memória de som (as cartas tocam, e o par se acha pelo ouvido).
// Sala de som: Ouvido (notas, acordes e ritmos), Genius (no braço, no teclado ou no kit, e no instrumento),
// o jogo do instrumento (Batida, Linha de baixo, Toque a música ou Monte o groove), Tirar de ouvido,
// Toque o acorde e, na bateria, Segure o tempo.
// Os jogos no instrumento escutam pelo microfone e sempre têm a opção de jogar na tela. Nada do microfone
// é gravado: o som vira número no próprio celular e some.
// Cada partida vai para o banco (histórico do aluno); o recorde vem do banco e fica copiado no aparelho.
(() => {
  // Ícones do /icones.svg (o mesmo traço do resto do app)
  const ICO = (id, c = 'ico--txt') => `<svg class="ico ${c}" aria-hidden="true"><use href="/icones.svg#${id}"/></svg>`;
  const el = document.getElementById('arcade-dados');
  if (!el || !window.MUSICA) return;
  const A = JSON.parse(el.textContent);
  const { GERADORES, embaralha, sorteia, tira, zerarSacolas, esc, tocar } = window.MUSICA;
  const palco = document.getElementById('arcade');
  const corpo = palco.querySelector('[data-corpo]');
  const hud = palco.querySelector('[data-hud]');
  const titulo = palco.querySelector('[data-titulo]');

  // ---------- Sons ----------
  let ctx = null;
  const audio = () => { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  const bip = (f, t0 = 0, dur = 0.2, tipo = 'triangle', vol = 0.22) => {
    try {
      const a = audio(), t = a.currentTime + t0, o = a.createOscillator(), g = a.createGain();
      o.type = tipo; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch { /* sem áudio */ }
  };
  const SOM = {
    certo: () => { bip(1046.5, 0, 0.15); bip(1318.5, 0.08, 0.25); },
    errado: () => { bip(196, 0, 0.25, 'sawtooth', 0.1); },
    vira: () => bip(660, 0, 0.06, 'sine', 0.12),
    par: () => { bip(784, 0, 0.12); bip(1046.5, 0.08, 0.18); bip(1318.5, 0.16, 0.25); },
    corda: () => { bip(110, 0, 0.5, 'sawtooth', 0.15); bip(82, 0.05, 0.6, 'square', 0.06); },
    fim: () => [523.3, 659.3, 784, 1046.5].forEach((f, i) => bip(f, i * 0.12, 0.35)),
    tique: (forte) => bip(forte ? 1500 : 1000, 0, 0.04, 'square', forte ? 0.08 : 0.05),
  };
  let ruido = null;
  const barulho = () => {
    if (ruido) return ruido;
    const a = audio(), b = a.createBuffer(1, a.sampleRate * 0.5, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return (ruido = b);
  };
  const BATERIA = {
    chimbal(t) { const a = audio(), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = barulho(); f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); s.connect(f).connect(g).connect(a.destination); s.start(t); s.stop(t + 0.06); },
    caixa(t) { const a = audio(), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = barulho(); f.type = 'bandpass'; f.frequency.value = 1800; g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); s.connect(f).connect(g).connect(a.destination); s.start(t); s.stop(t + 0.2); },
    bumbo(t) { const a = audio(), o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.15); g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.36); },
  };

  // ---------- Recordes e histórico ----------
  // A.recordes: o melhor de cada jogo guardado no banco ({ memoria: { valor, total } }). A cópia no aparelho
  // cobre a prévia e as partidas de antes do histórico (formato antigo: { jogadas | n | pontos | acertos }).
  const MENOR = new Set(['memoria']);
  const melhor = (id, a, b) => b == null || (MENOR.has(id) ? a < b : a > b);
  const chave = (id) => `arcade:${A.modulo}:${id}`;
  const local = (id) => {
    try {
      const r = JSON.parse(localStorage.getItem(chave(id)));
      const valor = r?.valor ?? r?.jogadas ?? r?.n ?? r?.pontos ?? r?.acertos;
      return Number.isFinite(valor) ? { valor, total: r.total ?? null } : null;
    } catch { return null; }
  };
  const recorde = (id) => {
    const l = local(id), s = A.recordes?.[id] || null;
    return l && (!s || melhor(id, l.valor, s.valor)) ? l : s;
  };
  const guardarLocal = (id, valor, total = null) => { try { localStorage.setItem(chave(id), JSON.stringify({ valor, total })); } catch { /* sem armazenamento */ } };
  const TEXTO = { memoria: (r) => `${r.valor} jogadas`, ouvido: (r) => `${r.valor}/${r.total ?? 12}`, genius: (r) => `sequência de ${r.valor}`, 'genius-mic': (r) => `sequência de ${r.valor}`, guiado: (r) => `${r.valor}%`, groove: (r) => `${r.valor} grooves`, microfone: (r) => `${r.valor}% no tempo`, acorde: (r) => `${r.valor}/${r.total ?? 6}`, 'acorde-mic': (r) => `${r.valor}/${r.total ?? 6}` };
  for (const r of A.som?.rudimentos || []) TEXTO[`microfone-${r.id}`] = TEXTO.microfone;
  // o recorde com o troféu (HTML: os números vêm do banco, o resto é texto fixo)
  // Batida: as pistas ↓ e ↑ viram as setas do /icones.svg
  const nomePista = (p) => ({ '↓': ICO('para-baixo', 'ico--pista'), '↑': ICO('para-cima', 'ico--pista') })[p.nome] || esc(p.nome);
  const recHTML = (id, r) => { const t = texto(id, r); return t ? `${ICO('trofeu')} ${esc(t)}` : ''; };
  const texto = (id, r) => (!r || (!MENOR.has(id) && !r.valor) ? '' : (TEXTO[id] || ((x) => `${x.valor} pts`))(r));
  // Manda a partida para o banco (só na área do aluno; no modo revisão A.placar vem vazio).
  const enviar = (id, valor, { total = null, estrelas = null } = {}) => {
    if (!A.placar) return;
    const fd = new FormData();
    fd.set('jogo', `fliperama:${id}`); fd.set('valor', String(valor));
    if (total != null) fd.set('total', String(total));
    if (estrelas != null) fd.set('estrelas', String(estrelas));
    fetch(A.placar, { method: 'POST', body: fd, keepalive: true, headers: { accept: 'application/json' } })
      .then((x) => x.json()).then((x) => { if (x.recorde) { A.recordes = { ...A.recordes, [id]: x.recorde }; mostrarRecordes(); } window.MOTIVACAO?.atualizar(x.motivacao); }).catch(() => {});
  };
  // Fim de partida: guarda no aparelho se for recorde, manda para o banco e diz se foi recorde.
  const registrar = (id, valor, extra = {}) => {
    const novo = melhor(id, valor, recorde(id)?.valor ?? null);
    if (novo) guardarLocal(id, valor, extra.total ?? null);
    enviar(id, valor, extra);
    return novo;
  };
  const mostrarRecordes = () => document.querySelectorAll('[data-arcade-rec]').forEach((x) => {
    x.innerHTML = recHTML(x.dataset.arcadeRec, recorde(x.dataset.arcadeRec));
  });

  // ---------- Palco ----------
  let parar = () => {};
  function abrir(id) {
    parar(); audio();
    zerarSacolas(); // cada partida começa com a sacola cheia: nada se repete até tudo sair
    palco.hidden = false;
    palco.dataset.jogo = id;
    document.body.classList.add('jogando');
    hud.innerHTML = '';
    parar = () => {};
    JOGOS[id]();
  }
  function fechar() {
    parar();
    palco.hidden = true;
    corpo.innerHTML = ''; hud.innerHTML = '';
    document.body.classList.remove('jogando');
    mostrarRecordes();
  }
  palco.querySelector('[data-fechar]').addEventListener('click', fechar);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !palco.hidden) fechar(); });
  function fim({ id, grande, frase, estrelas = 0, novo = false, extra = '' }) {
    SOM.fim();
    corpo.innerHTML = `<div class="ar-fim${novo ? ' ar-fim--recorde' : ''}">
      <div class="ar-estrelas" aria-label="${estrelas} de 3 estrelas">${[1, 2, 3].map((i) => `<span class="${i <= estrelas ? 'on' : ''}" style="--i:${i}">${ICO('estrela', 'ico--cheio')}</span>`).join('')}</div>
      ${novo ? '<p class="ar-fim__selo">Novo recorde!</p>' : ''}
      <p class="ar-fim__grande">${grande}</p>
      <p>${frase}</p>${extra}
      <div class="botoes"><button type="button" class="ar-btn" data-denovo>Jogar de novo</button><button type="button" class="ar-btn ar-btn--leve" data-sair>Sair</button></div>
    </div>`;
    corpo.querySelector('[data-denovo]').addEventListener('click', () => abrir(id));
    corpo.querySelector('[data-sair]').addEventListener('click', fechar);
    corpo.querySelector('[data-denovo]').focus();
  }

  // ---------- Memória de som: cada carta toca um som e o par é o mesmo som ----------
  // Bateria: 6 peças. Nos outros: 4 notas e 2 acordes (um maior e um menor), no som do instrumento.
  function sonsDaMemoria() {
    if (S.tipo === 'bateria') return embaralha(PECAS_MEMORIA).slice(0, 6).map((p) => ({ nome: PECAS_NOME[p], desenho: desenhoPeca(p), tocar: () => BATERIA[p](agora() + 0.02) }));
    const base = S.tipo === 'baixo' ? 36 : 60, baseAcorde = S.tipo === 'baixo' ? 48 : 55;
    const notas = embaralha(NATURAIS).slice(0, 4).map(([nome, pc]) => ({ nome, tocar: () => nota(base + pc) }));
    const [r1, r2] = embaralha([0, 2, 4, 5, 7, 9]);
    const acorde = (r, maior) => ({ nome: `${NOMES_PC[r]} ${maior ? 'maior' : 'menor'}`, sub: 'acorde', tocar: () => { const t = agora() + 0.02; [0, maior ? 4 : 3, 7].forEach((x, k) => nota(baseAcorde + ((r - (baseAcorde % 12) + 12) % 12) + x, t + k * 0.025)); } });
    return [...notas, acorde(r1, true), acorde(r2, false)];
  }
  function memoria() {
    titulo.textContent = 'Memória de som';
    const sons = sonsDaMemoria();
    const cartas = embaralha(sons.flatMap((s, i) => [{ par: i, ...s }, { par: i, ...s }]));
    let abertas = [], jogadas = 0, achados = 0, travado = false;
    const inicio = Date.now();
    const alto = ICO('som', 'ico--modo');
    corpo.innerHTML = `<p class="ar-dica">Toque numa carta para ouvir. Ache as duas que tocam o mesmo som${S.tipo === 'bateria' ? ' (a mesma peça)' : ''}.</p>
      <div class="mem mem--som">${cartas.map((c, i) => `<button type="button" class="mem__carta" data-i="${i}" aria-label="Carta virada"><span class="mem__verso" aria-hidden="true">${ICO('nota', 'ico--verso')}</span><span class="mem__frente">${c.desenho || alto}<b data-nome></b></span></button>`).join('')}</div>`;
    let tempo = '0:00';
    const placar = () => { hud.innerHTML = `<span>Pares <b>${achados}/${sons.length}</b></span><span>Jogadas <b>${jogadas}</b></span><span class="ar-tempo">${ICO('cronometro')} <b data-relogio>${tempo}</b></span>`; };
    placar();
    const relogio = setInterval(() => {
      const s = Math.floor((Date.now() - inicio) / 1000);
      tempo = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      const r = hud.querySelector('[data-relogio]'); if (r) r.textContent = tempo;
    }, 500);
    parar = () => { clearInterval(relogio); limparTimers(); };
    const revelar = (b, c) => { const n = b.querySelector('[data-nome]'); n.innerHTML = `${esc(c.nome)}${c.sub ? `<small>${c.sub}</small>` : ''}`; b.setAttribute('aria-label', c.nome); };
    corpo.querySelectorAll('.mem__carta').forEach((b) => b.addEventListener('click', () => {
      const c = cartas[b.dataset.i];
      if (b.classList.contains('achada')) return c.tocar(); // carta achada: toca de novo, para comparar
      if (b.classList.contains('aberta')) return c.tocar();
      if (travado) return;
      c.tocar();
      b.classList.add('aberta', 'tocando'); b.setAttribute('aria-label', 'Carta aberta, tocando');
      depois(500, () => b.classList.remove('tocando'));
      abertas.push(b);
      if (abertas.length < 2) return;
      jogadas++;
      const [x, y] = abertas;
      abertas = [];
      if (cartas[x.dataset.i].par === cartas[y.dataset.i].par) {
        travado = true;
        depois(450, () => {
          travado = false;
          [x, y].forEach((k) => { k.classList.add('achada'); k.style.setProperty('--cor', `var(--par-${c.par % 6})`); revelar(k, c); });
          achados++; SOM.par(); placar();
          if (achados < sons.length) return;
          clearInterval(relogio);
          const seg = Math.round((Date.now() - inicio) / 1000);
          const estrelas = jogadas <= 12 ? 3 : jogadas <= 18 ? 2 : 1; // 6 pares: o mínimo é 6 jogadas, e achar o par exige ouvir as cartas antes
          const novo = registrar('memoria', jogadas, { estrelas });
          depois(700, () => fim({ id: 'memoria', grande: `${jogadas} jogadas`, frase: `Todos os pares de som em ${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}.`, estrelas, novo }));
        });
      } else {
        travado = true; placar();
        depois(1150, () => { [x, y].forEach((k) => { k.classList.remove('aberta'); k.setAttribute('aria-label', 'Carta virada'); }); travado = false; });
      }
    }));
  }

  // ---------- Ritmo (notas caindo, estilo Guitar Hero) ----------
  // Ritmo, Batida e Linha de baixo usam o mesmo motor: notas descendo pelas pistas no tempo do metrônomo.
  // cfg: { id, titulo, dica, pistas, musicas, som(p, t, compasso), acompanhar(t0, seg, compassos), rotulo(compasso) }
  const RITMO = () => ({ id: 'ritmo', titulo: 'Ritmo', pistas: A.ritmo.pistas, musicas: A.ritmo.musicas, dica: 'As notas descem pelas pistas. Toque o botão da pista quando a nota chegar na linha.' });
  function ritmo(cfg = RITMO()) {
    titulo.textContent = cfg.titulo;
    const { pistas, musicas } = cfg;
    // O Ritmo (não a Batida nem a Linha de baixo) também se joga no instrumento: o celular escuta as notas.
    const comMic = cfg.id === 'ritmo';
    const modoSalvo = () => { try { return localStorage.getItem('arcade:ritmo-modo') === 'mic' ? 'mic' : 'tela'; } catch { return 'tela'; } };
    const idRec = (m, modo) => (modo === 'mic' ? `${cfg.id}-mic-${m.id}` : `${cfg.id}-${m.id}`);
    corpo.innerHTML = `${comMic ? `<fieldset class="rt-clique rt-modo"><legend>Tocar</legend>${[['tela', 'Na tela'], ['mic', 'No instrumento']].map(([v, n]) => `<label><input type="radio" name="rt-modo" value="${v}"${v === modoSalvo() ? ' checked' : ''}><span>${n}</span></label>`).join('')}</fieldset>` : ''}
      <p class="ar-dica" data-dica></p>
      <div class="rt-musicas">${musicas.map((m) => `<button type="button" class="rt-musica" data-m="${m.id}"><b>${esc(m.titulo)}</b><small>${esc(m.nivel)}, ${m.bpm} BPM</small><span class="rt-rec"></span></button>`).join('')}</div>
      <label class="rt-vel"><input type="checkbox" data-devagar> Mais devagar (para treinar)</label>
      <fieldset class="rt-clique"><legend>Clique do metrônomo</legend>${Object.entries(CLIQUE).map(([v, c]) => `<label><input type="radio" name="rt-clique" value="${v}"${v === volumeClique() ? ' checked' : ''}><span>${c.nome}</span></label>`).join('')}</fieldset>`;
    const modo = () => (comMic ? corpo.querySelector('[name="rt-modo"]:checked')?.value || 'tela' : 'tela');
    const atualizar = () => {
      const mic = modo() === 'mic';
      corpo.querySelector('[data-dica]').innerHTML = mic
        ? `Pegue o seu ${{ teclado: 'teclado', baixo: 'baixo', bateria: 'kit (ou bata palmas)' }[S.tipo] || 'instrumento'}. As notas descem e você toca quando chegarem na linha: o celular escuta${S.tipo === 'bateria' ? ' cada batida' : ' a nota (vale qualquer altura)'}. Com fone de ouvido o clique não atrapalha.`
        : `${cfg.dica} No computador, use as teclas ${pistas.map((p) => p.tecla).join(' ')}.`;
      corpo.querySelectorAll('[data-m]').forEach((b) => { const m = musicas.find((x) => x.id === b.dataset.m), id = idRec(m, modo()); b.querySelector('.rt-rec').innerHTML = recHTML(id, recorde(id)); });
    };
    atualizar();
    corpo.querySelectorAll('[name="rt-modo"]').forEach((r) => r.addEventListener('change', () => { try { localStorage.setItem('arcade:ritmo-modo', r.value); } catch { /* sem armazenamento */ } atualizar(); }));
    corpo.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', async () => {
      const m = musicas.find((x) => x.id === b.dataset.m), devagar = corpo.querySelector('[data-devagar]').checked;
      if (modo() !== 'mic') return tocarMusica(m, devagar, cfg);
      // eco: o celular tira do microfone o próprio clique
      try { await ligarMicrofone({ eco: true, fft: S.tipo === 'baixo' ? 4096 : 2048 }); } catch { return semMic(() => ritmo(cfg)); }
      tocarMusica(m, devagar, cfg, true);
    }));
    // Ao trocar o volume, toca um compasso de clique para o aluno ouvir como ficou.
    corpo.querySelectorAll('[name="rt-clique"]').forEach((r) => r.addEventListener('change', () => {
      try { localStorage.setItem('arcade:clique', r.value); } catch { /* sem armazenamento */ }
      const a = audio(), t0 = a.currentTime + 0.05;
      for (let k = 0; k < 4; k++) clique(t0 + k * 0.5, k === 0);
    }));
  }
  // Clique do metrônomo: o tempo das notas. Cada clique é 1 tempo; o 1º de cada compasso é mais agudo e mais forte.
  const CLIQUE = { sem: { nome: 'Sem', vol: 0 }, baixo: { nome: 'Baixo', vol: 0.08 }, normal: { nome: 'Normal', vol: 0.2 }, alto: { nome: 'Alto', vol: 0.4 } };
  const volumeClique = () => { try { const v = localStorage.getItem('arcade:clique'); return CLIQUE[v] ? v : 'normal'; } catch { return 'normal'; } };
  function clique(t, forte) {
    const vol = CLIQUE[volumeClique()].vol * (forte ? 1.4 : 1);
    if (!vol) return;
    try {
      const a = audio(), o = a.createOscillator(), g = a.createGain();
      o.type = 'square'; o.frequency.value = forte ? 1760 : 1175;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.06);
    } catch { /* sem áudio */ }
  }
  function tocarMusica(m, devagar, cfg = RITMO(), noInstrumento = false) {
    const { pistas } = cfg;
    const bpm = devagar ? Math.round(m.bpm * 0.75) : m.bpm;
    const seg = 60 / bpm, VIAGEM = 2.2, CONTAGEM = 4;
    const notas = m.notas.map(([b, p]) => ({ t: (b + CONTAGEM) * seg, p, feito: false }));
    const fimT = notas.at(-1).t + 1.5;
    let pontos = 0, combo = 0, maxCombo = 0, perfeitos = 0, bons = 0, erros = 0;
    corpo.innerHTML = `<div class="rt" style="--n:${pistas.length}">
      <div class="rt-pista-area">${pistas.map((p, i) => `<div class="rt-pista" style="--k:${i}"></div>`).join('')}<div class="rt-linha"></div><div class="rt-notas"></div><p class="rt-juizo" aria-live="polite"></p><p class="rt-conta"></p>${cfg.rotulo ? '<p class="rt-rotulo" aria-live="polite"></p>' : ''}</div>
      ${noInstrumento
    ? `<div class="rt-botoes rt-botoes--mic" aria-hidden="true">${pistas.map((p, i) => `<span class="rt-botao" style="--k:${i}"><b>${nomePista(p)}</b></span>`).join('')}</div>
      <div class="rt-mic">${IC_MIC}<small>Toque no seu instrumento: o celular está ouvindo</small><div class="mc-nivel"><span></span></div></div>`
    : `<div class="rt-botoes">${pistas.map((p, i) => `<button type="button" class="rt-botao" data-p="${i}" style="--k:${i}"${p.nome.length === 1 ? ` aria-label="${p.nome === '↓' ? 'Para baixo' : 'Para cima'}"` : ''}><b>${nomePista(p)}</b><small>${p.tecla}</small></button>`).join('')}</div>`}
    </div>`;
    const area = corpo.querySelector('.rt-notas'), juizo = corpo.querySelector('.rt-juizo'), conta = corpo.querySelector('.rt-conta');
    notas.forEach((n) => { n.el = document.createElement('span'); n.el.className = 'rt-nota'; n.el.style.setProperty('--k', n.p); area.append(n.el); });
    const placar = () => { hud.innerHTML = `<span>Pontos <b>${pontos}</b></span><span>Combo <b>${combo}</b></span>`; };
    placar();
    const a = audio(), t0 = a.currentTime + 0.3;
    const compassoAgora = () => Math.max(0, Math.floor(((audio().currentTime - t0) / seg - CONTAGEM) / 4));
    const som = (p, t = audio().currentTime) => {
      if (cfg.som) return cfg.som(p, t, compassoAgora());
      return pistas[p].som ? BATERIA[pistas[p].som](t) : tocar(pistas[p].midi === undefined ? 60 : pistas[p].midi);
    };
    // Clique do metrônomo: 4 de contagem e depois um em cada tempo, no volume escolhido (o 1º do compasso mais forte).
    const total = Math.ceil(fimT / seg);
    for (let k = 0; k < total; k++) clique(t0 + k * seg, k % 4 === 0);
    if (cfg.acompanhar) cfg.acompanhar(t0 + CONTAGEM * seg, seg, Math.ceil((total - CONTAGEM) / 4));
    const rotulo = corpo.querySelector('.rt-rotulo');
    const mostrarJuizo = (txt, cls) => { juizo.textContent = txt; juizo.className = `rt-juizo on ${cls}`; clearTimeout(juizo._t); juizo._t = setTimeout(() => juizo.classList.remove('on'), 350); };
    // ---------- No instrumento: o microfone acha o começo de cada nota (o volume pula) ----------
    // e, nos instrumentos de nota, qual nota foi. A hora vale a do começo, descontado o atraso do áudio.
    let escuta = 0;
    if (noInstrumento) {
      const atraso = (a.outputLatency || a.baseLatency || 0) + 0.035; // o clique sai atrasado e a leitura também
      const minHz = S.tipo === 'baixo' ? 35 : 70, bat = S.tipo === 'bateria';
      let antes = 0, fundo = 0.01, ultimo = -1, pendente = null;
      const resolver = () => { const p = pendente.pcs, moda = [...p].sort((x, y) => p.filter((v) => v === y).length - p.filter((v) => v === x).length)[0]; julgar(pendente.t, moda ?? -1); pendente = null; };
      const julgar = (tOn, pc) => {
        const quando = tOn - t0;
        if (!bat && pc < 0) return; // sem nota firme (uma batida no corpo, um barulho): não conta
        const perto = notas.filter((n) => !n.feito && Math.abs(n.t - quando) <= 0.26 && (bat || pcDe(pistas[n.p].midi) === pc));
        if (!perto.length) {
          if (!bat && notas.some((n) => !n.feito && Math.abs(n.t - quando) <= 0.26)) { combo = 0; mostrarJuizo(`Ouvi ${NOMES_PC[pc]}`, 'errou'); placar(); }
          return;
        }
        const alvo = perto.sort((x, y) => Math.abs(x.t - quando) - Math.abs(y.t - quando))[0];
        const juntas = bat ? perto.filter((n) => Math.abs(n.t - alvo.t) < 0.02) : [alvo]; // bumbo e chimbal juntos: uma batida
        const d = Math.abs(alvo.t - quando);
        const ok = d <= 0.12 ? 'perfeito' : d <= 0.24 ? 'bom' : '';
        if (!ok) return;
        combo++;
        if (ok === 'perfeito') { perfeitos += juntas.length; pontos += 100 * juntas.length * (1 + Math.floor(combo / 10)); mostrarJuizo('Perfeito!', 'perfeito'); }
        else { bons += juntas.length; pontos += 50 * juntas.length * (1 + Math.floor(combo / 10)); mostrarJuizo('Bom', 'bom'); }
        juntas.forEach((n) => { n.feito = ok; n.el.classList.add('acertou'); });
        maxCombo = Math.max(maxCombo, combo);
        placar();
      };
      escuta = setInterval(() => {
        if (!mic) return;
        mic.an.getFloatTimeDomainData(mic.buf);
        let rms = 0; for (const x of mic.buf) rms += x * x; rms = Math.sqrt(rms / mic.buf.length);
        const nivel = corpo.querySelector('.rt-mic .mc-nivel span'); if (nivel) nivel.style.width = `${Math.min(100, rms * 600)}%`;
        const t = audio().currentTime;
        if (t < t0 + CONTAGEM * seg - 0.6) fundo = fundo * 0.9 + rms * 0.1; // o barulho do lugar, antes de começar
        const ataque = rms > Math.max(0.03, fundo * 3) && rms > antes * 1.5 && t - ultimo > 0.12;
        antes = rms;
        if (ataque) {
          ultimo = t;
          if (pendente) resolver();
          pendente = { t: t - atraso, pcs: [] };
          if (bat) { julgar(pendente.t, -1); pendente = null; }
          return;
        }
        if (!pendente) return;
        // a nota: duas leituras iguais depois do ataque (ou a mais comum em 0,3 s)
        const f = frequencia(mic.buf, mic.sr, minHz);
        if (f > 0) pendente.pcs.push(pcDe(Math.round(69 + 12 * Math.log2(f / 440))));
        const p = pendente.pcs;
        if (p.length >= 2 && p.at(-1) === p.at(-2)) { julgar(pendente.t, p.at(-1)); pendente = null; }
        else if (t - pendente.t > 0.3 + atraso) resolver();
      }, 25);
    }
    const bater = (p) => {
      const agora = audio().currentTime - t0;
      const btn = corpo.querySelector(`.rt-botao[data-p="${p}"]`);
      btn.classList.add('ap'); setTimeout(() => btn.classList.remove('ap'), 110);
      som(p);
      const alvo = notas.filter((n) => !n.feito && n.p === p).sort((x, y) => Math.abs(x.t - agora) - Math.abs(y.t - agora))[0];
      if (!alvo) return;
      const d = Math.abs(alvo.t - agora);
      if (d <= 0.09) { alvo.feito = 'perfeito'; perfeitos++; combo++; pontos += 100 * (1 + Math.floor(combo / 10)); mostrarJuizo('Perfeito!', 'perfeito'); }
      else if (d <= 0.18) { alvo.feito = 'bom'; bons++; combo++; pontos += 50 * (1 + Math.floor(combo / 10)); mostrarJuizo('Bom', 'bom'); }
      else return;
      maxCombo = Math.max(maxCombo, combo);
      alvo.el.classList.add('acertou');
      placar();
    };
    const botoes = [...corpo.querySelectorAll('button.rt-botao')];
    botoes.forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); bater(Number(b.dataset.p)); }));
    const teclado = (e) => { const i = pistas.findIndex((p) => p.tecla === e.key.toUpperCase()); if (i >= 0 && !e.repeat) { e.preventDefault(); bater(i); } };
    if (!noInstrumento) document.addEventListener('keydown', teclado);
    const JANELA = noInstrumento ? 0.3 : 0.18; // no instrumento a leitura chega um pouco depois
    let raf = 0, acabou = false;
    const quadro = () => {
      const agora = audio().currentTime - t0;
      const h = area.clientHeight, linha = h - 8;
      const c = Math.ceil((CONTAGEM * seg - agora) / seg);
      conta.textContent = agora < CONTAGEM * seg && c > 0 ? c : '';
      if (rotulo) { const r = cfg.rotulo(Math.max(0, Math.floor((agora / seg - CONTAGEM + 0.25) / 4))); if (rotulo.textContent !== r) rotulo.textContent = r; }
      for (const n of notas) {
        const falta = n.t - agora;
        if (falta > VIAGEM || (n.feito && n.feito !== 'errou' && falta < -0.3)) { n.el.style.display = 'none'; continue; }
        n.el.style.display = '';
        n.el.style.transform = `translateY(${linha - (falta / VIAGEM) * linha}px)`;
        if (!n.feito && falta < -JANELA) { n.feito = 'errou'; erros++; combo = 0; n.el.classList.add('errou'); mostrarJuizo('Errou', 'errou'); placar(); }
      }
      if (agora > fimT && !acabou) return terminar();
      raf = requestAnimationFrame(quadro);
    };
    const terminar = () => {
      acabou = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', teclado); clearInterval(escuta); desligarMicrofone();
      const prec = Math.round(((perfeitos + bons * 0.6) / notas.length) * 100);
      const estrelas = prec >= 90 ? 3 : prec >= 70 ? 2 : prec >= 40 ? 1 : 0;
      const id = noInstrumento ? `${cfg.id}-mic-${m.id}` : `${cfg.id}-${m.id}`, novo = registrar(id, pontos, { estrelas }) && pontos > 0;
      fim({ id: cfg.id, grande: `${pontos} pontos`, frase: `${esc(m.titulo)}${noInstrumento ? ' no instrumento' : ''}${devagar ? ' (mais devagar)' : ''}: ${prec}% de precisão.`, estrelas, novo,
        extra: `<div class="ar-numeros"><span><b>${perfeitos}</b> perfeitos</span><span><b>${bons}</b> bons</span><span><b>${erros}</b> erros</span><span><b>${maxCombo}</b> combo máx.</span></div>` });
    };
    parar = () => { acabou = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', teclado); clearInterval(escuta); desligarMicrofone(); };
    raf = requestAnimationFrame(quadro);
  }

  // ---------- Quiz relâmpago (60 segundos, blocos coloridos) ----------
  // A cada 4 perguntas: 2 da aula, 1 gerada (letras, sustenidos) e 1 de verdadeiro ou falso.
  const FORMAS = ['triangulo', 'losango', 'circulo', 'quadrado'];
  function relampago() {
    titulo.textContent = 'Quiz relâmpago';
    const fixa = embaralha(A.relampago), cartas = embaralha(A.vf || []);
    // Perguntas sorteadas de todas as fases da trilha do instrumento (só as de texto), cada uma da sua sacola.
    const gens = A.relampagoGeradores?.length ? A.relampagoGeradores : ['letras'];
    let i = 0, kf = 0, kv = 0, pontos = 0, combo = 0, acertos = 0, respondidas = 0;
    const DURACAO = 60, inicio = performance.now();
    corpo.innerHTML = `<div class="rl"><div class="rl-tempo"><span></span></div><div class="rl-q" data-q></div></div>`;
    const barra = corpo.querySelector('.rl-tempo span');
    const daAula = () => { const f = fixa[kf++ % fixa.length]; const l = embaralha(f.opcoes.map((o, k) => [o, k])); return { p: esc(f.p), opcoes: l.map((x) => x[0]), certa: l.findIndex((x) => x[1] === f.certa) }; };
    const vf = () => { const [frase, verdade] = cartas[kv++ % cartas.length]; return { vf: true, p: `<small class="rl-vf">Verdadeiro ou falso?</small>${esc(frase)}`, opcoes: ['Verdadeiro', 'Falso'], certa: verdade ? 0 : 1 }; };
    const proxima = () => {
      const tipo = i % 4;
      const q = tipo === 3 && cartas.length ? vf() : tipo === 1 || tipo === 2 ? GERADORES[tira('relampago-tipo', gens)](A.dados || {}) : daAula();
      i++;
      const ops = q.opcoes.slice(0, 4);
      corpo.querySelector('[data-q]').innerHTML = `<p class="rl-p">${q.p}</p>
        <div class="rl-ops">${ops.map((o, k) => `<button type="button" class="rl-op rl-op--${q.vf ? (k ? 0 : 3) : k}" data-k="${k}">${q.vf ? ICO(k ? 'fechar' : 'certo', 'ico--forma') : ICO(FORMAS[k], 'ico--forma ico--cheio')}${esc(o)}</button>`).join('')}</div>`;
      corpo.querySelectorAll('.rl-op').forEach((b) => b.addEventListener('click', () => {
        const certo = Number(b.dataset.k) === q.certa;
        respondidas++;
        corpo.querySelectorAll('.rl-op').forEach((x) => { x.disabled = true; if (Number(x.dataset.k) === q.certa) x.classList.add('certa'); else x.classList.add('apagada'); });
        if (certo) { acertos++; combo++; pontos += 100 + Math.min(combo, 10) * 10; SOM.certo(); } else { combo = 0; b.classList.add('errada'); SOM.errado(); }
        placar();
        setTimeout(() => { if (!acabou) proxima(); }, certo ? 450 : 900);
      }));
    };
    const placar = () => { hud.innerHTML = `<span>Pontos <b>${pontos}</b></span><span>${combo > 1 ? `Combo <b>×${combo}</b>` : `Acertos <b>${acertos}</b>`}</span>`; };
    let acabou = false, raf = 0;
    const tique = () => {
      const passou = (performance.now() - inicio) / 1000, resta = Math.max(0, DURACAO - passou);
      barra.style.width = `${(resta / DURACAO) * 100}%`;
      barra.classList.toggle('fim', resta < 10);
      if (resta <= 0) {
        acabou = true;
        const estrelas = acertos >= 15 ? 3 : acertos >= 10 ? 2 : acertos >= 5 ? 1 : 0;
        const novo = registrar('relampago', pontos, { estrelas }) && pontos > 0;
        return fim({ id: 'relampago', grande: `${pontos} pontos`, frase: `${acertos} de ${respondidas} certas em 60 segundos.`, estrelas, novo });
      }
      raf = requestAnimationFrame(tique);
    };
    parar = () => { acabou = true; cancelAnimationFrame(raf); };
    placar(); proxima(); raf = requestAnimationFrame(tique);
  }

  // =====================================================================
  // Sala de som: Ouvido, Genius e o jogo do instrumento (A.som vem de arcadeDo(modulo).som).
  // =====================================================================
  const S = A.som || { tipo: 'teclado', genius: [60, 64, 67, 72], especial: {} };
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const NOMES_PC = ['Dó', 'Dó#', 'Ré', 'Ré#', 'Mi', 'Fá', 'Fá#', 'Sol', 'Sol#', 'Lá', 'Lá#', 'Si'];
  const NATURAIS = [['Dó', 0], ['Ré', 2], ['Mi', 4], ['Fá', 5], ['Sol', 7], ['Lá', 9], ['Si', 11]];
  // Corda dedilhada (Karplus-Strong): o buffer de cada nota é gerado uma vez e guardado.
  const bufCorda = new Map();
  function corda(midi, t, vol = 0.45) {
    try {
      const a = audio(), chave = `${midi}`;
      if (window.SONS?.nota(a, midi, t, { vol: vol / 0.45, banco: window.SONS.banco })) return; // gravação de verdade (sons.js)
      let b = bufCorda.get(chave);
      if (!b) {
        const sr = a.sampleRate, n = Math.floor(sr * 1.8), p = Math.max(2, Math.round(sr / hz(midi)));
        b = a.createBuffer(1, n, sr);
        const d = b.getChannelData(0), linha = new Float32Array(p);
        for (let i = 0; i < p; i++) linha[i] = Math.random() * 2 - 1;
        const perda = midi < 45 ? 0.998 : 0.996;
        for (let i = 0, k = 0; i < n; i++) { const x = linha[k], y = linha[(k + 1) % p]; d[i] = x; linha[k] = perda * 0.5 * (x + y); k = (k + 1) % p; }
        bufCorda.set(chave, b);
      }
      const s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
      s.buffer = b; f.type = 'lowpass'; f.frequency.value = midi < 45 ? 900 : 5000; g.gain.value = midi < 45 ? vol * 1.8 : vol;
      s.connect(f).connect(g).connect(a.destination); s.start(t);
    } catch { /* sem áudio */ }
  }
  // Piano simples: triangular com um pouco de oitava, ataque rápido e queda longa.
  function piano(midi, t, vol = 0.32) {
    try {
      const a = audio(), g = a.createGain();
      if (window.SONS?.nota(a, midi, t, { vol: vol / 0.32, banco: window.SONS.melodia })) return; // gravação de verdade
      [[1, 'triangle', 1], [2, 'sine', 0.25]].forEach(([mult, tipo, v]) => { const o = a.createOscillator(); o.type = tipo; o.frequency.value = hz(midi) * mult; const gg = a.createGain(); gg.gain.value = v; o.connect(gg).connect(g); o.start(t); o.stop(t + 1.6); });
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
      g.connect(a.destination);
    } catch { /* sem áudio */ }
  }
  BATERIA.prato = (t) => { const a = audio(), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = barulho(); f.type = 'highpass'; f.frequency.value = 5000; g.gain.setValueAtTime(0.45, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1); s.loop = true; s.connect(f).connect(g).connect(a.destination); s.start(t); s.stop(t + 1.15); };
  BATERIA.tom = (t) => { const a = audio(), o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.25); g.gain.setValueAtTime(0.8, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.42); };
  // Bateria gravada (sons.js) quando o banco já chegou; antes disso, o som gerado.
  BATERIA.surdo = (t) => { const a = audio(), o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(65, t + 0.35); g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55); o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.56); };
  BATERIA.chimbal_aberto = (t) => { const a = audio(), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = barulho(); f.type = 'highpass'; f.frequency.value = 6500; g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); s.connect(f).connect(g).connect(a.destination); s.start(t); s.stop(t + 0.42); };
  BATERIA.conducao = (t) => { const a = audio(), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = barulho(); f.type = 'bandpass'; f.frequency.value = 8000; f.Q.value = 3; g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8); s.loop = true; s.connect(f).connect(g).connect(a.destination); s.start(t); s.stop(t + 0.82); };
  const PECAS_MEMORIA = ['bumbo', 'caixa', 'chimbal', 'chimbal_aberto', 'prato', 'conducao', 'tom', 'surdo'];
  for (const k of PECAS_MEMORIA) { const gerado = BATERIA[k]; BATERIA[k] = (t) => { if (!window.SONS?.peca(audio(), k, t)) gerado(t); }; }
  const PECAS_NOME = { bumbo: 'Bumbo', caixa: 'Caixa', chimbal: 'Chimbal', chimbal_aberto: 'Chimbal aberto', prato: 'Prato', conducao: 'Condução', tom: 'Tom', surdo: 'Surdo' };
  // O desenho de cada peça, na carta da Memória de som (pedido do Prof Robson).
  const PECAS_DESENHO = {
    bumbo: '<circle cx="24" cy="24" r="16"/><circle cx="24" cy="24" r="6"/><path d="M13 37l-3 7M35 37l3 7"/>',
    caixa: '<ellipse cx="24" cy="18" rx="17" ry="6"/><path d="M7 18v11c0 3.3 7.6 6 17 6s17-2.7 17-6V18M14 23.5v10M24 24v11M34 23.5v10"/>',
    tom: '<ellipse cx="24" cy="12" rx="12" ry="4.5"/><path d="M12 12v16c0 2.5 5.4 4.5 12 4.5s12-2 12-4.5V12M24 32.5V44"/>',
    surdo: '<ellipse cx="24" cy="9" rx="14" ry="5"/><path d="M10 9v25c0 2.8 6.3 5 14 5s14-2.2 14-5V9M12 37l-3 7M36 37l3 7"/>',
    chimbal: '<ellipse cx="24" cy="15" rx="16" ry="2.5"/><ellipse cx="24" cy="19" rx="16" ry="2.5"/><path d="M24 7v37M16 44h16"/>',
    chimbal_aberto: '<ellipse cx="24" cy="11" rx="16" ry="2.5"/><ellipse cx="24" cy="23" rx="16" ry="2.5"/><path d="M24 5v39M16 44h16M3 14l3 1M45 14l-3 1M3 20l3-1M45 20l-3-1"/>',
    prato: '<ellipse cx="24" cy="15" rx="18" ry="4" transform="rotate(-14 24 15)"/><path d="M24 15v29M17 44h14M40 3l3-2M43 8l4-1"/>',
    conducao: '<ellipse cx="24" cy="15" rx="21" ry="4"/><ellipse cx="24" cy="12.5" rx="4.5" ry="2"/><path d="M24 19v25M17 44h14"/>',
  };
  const desenhoPeca = (p) => `<svg class="ico ico--peca" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PECAS_DESENHO[p]}</svg>`;
  // A nota no timbre do instrumento do aluno.
  const nota = (midi, t = audio().currentTime) => (S.tipo === 'corda' || S.tipo === 'baixo' ? corda(midi, t) : piano(midi, t));
  const agora = () => audio().currentTime;
  // Timers do jogo aberto: parar() limpa todos.
  let timers = [];
  const depois = (ms, f) => { const id = setTimeout(f, ms); timers.push(id); return id; };
  const limparTimers = () => { timers.forEach(clearTimeout); timers = []; };

  // ---------- Ouvido ----------
  function ouvido() {
    titulo.textContent = 'Ouvido';
    const TOT = 12, bat = S.tipo === 'bateria';
    let n = 0, acertos = 0, rodada = null;
    corpo.innerHTML = `<div class="ov">
      <p class="ov-p" data-p></p>
      <button type="button" class="ov-ouvir" data-ouvir>${ICO('tocar', 'ico--txt ico--cheio')} Ouvir de novo</button>
      <div class="ov-ops" data-ops></div>
      <p class="ov-exp" aria-live="polite" data-exp></p>
    </div>`;
    const placar = () => { hud.innerHTML = `<span>Rodada <b>${Math.min(n + 1, TOT)}/${TOT}</b></span><span>Acertos <b>${acertos}</b></span>`; };
    const opcoesDe = (certa, todas, k = 4) => embaralha([certa, ...embaralha(todas.filter((x) => x !== certa)).slice(0, k - 1)]);
    // Qual ritmo tocou? (era o Ditado de ritmo): 4 cliques de contagem e um compasso; 3 opções desenhadas com as figuras.
    const ritmo = () => {
      const niveis = D.ditados?.length ? D.ditados : [[['q', 'q', 'q', 'q'], ['h', 'h'], ['q', 'q', 'h']]];
      const nivel = niveis[Math.min(niveis.length - 1, Math.floor(n / 4))], certa = tira(`ditado-${Math.min(niveis.length - 1, Math.floor(n / 4))}`, nivel), chave = (f) => f.join(' ');
      const outras = [...embaralha(nivel), ...embaralha(niveis.flat())].map(chave).filter((x, k, l) => x !== chave(certa) && l.indexOf(x) === k).slice(0, 2);
      const nomes = (c) => c.split(' ').map((f) => NOME_FIG[f].split(' (')[0].toLowerCase()).join(', ');
      return { p: 'Ouça a contagem e o compasso. Qual ritmo tocou?', ouvir: () => tocarCompasso(certa), opcoes: embaralha([chave(certa), ...outras]), certa: chave(certa),
        rotulo: (o) => `<span class="ov-figs" aria-label="${nomes(o)}">${o.split(' ').map((f) => `<span style="--t:${TEMPOS[f]}">${FIG_SVG[f]}</span>`).join('')}</span>`, exp: `Era: ${nomes(chave(certa))}.` };
    };
    const GERA = bat ? {
      peca: () => { const p = tira('ouvido-peca', S.pecas); return { p: 'Qual peça da bateria tocou?', ouvir: () => BATERIA[p](agora() + 0.05), opcoes: opcoesDe(PECAS_NOME[p], S.pecas.map((x) => PECAS_NOME[x])), certa: PECAS_NOME[p], exp: `Era o ${PECAS_NOME[p].toLowerCase()}.` }; },
      andamento: () => {
        const b1 = 70 + Math.floor(Math.random() * 30), rapido = Math.random() < 0.5, b2 = rapido ? b1 + 35 : b1 - 25;
        return { p: 'Ouça dois grupos de batidas. O segundo foi mais rápido ou mais lento?', ouvir: () => { const t = agora() + 0.05; for (let k = 0; k < 4; k++) BATERIA.caixa(t + k * 60 / b1); const t2 = t + 4 * 60 / b1 + 0.7; for (let k = 0; k < 4; k++) BATERIA.caixa(t2 + k * 60 / b2); },
          opcoes: ['Mais rápido', 'Mais lento'], certa: rapido ? 'Mais rápido' : 'Mais lento', exp: `O primeiro estava em ${b1} BPM e o segundo em ${b2}.` };
      },
      contar: () => { const k = tira('ouvido-contar', [2, 3, 4, 5, 6]); return { p: 'Quantas batidas você ouviu?', ouvir: () => { const t = agora() + 0.05; for (let i = 0; i < k; i++) BATERIA.caixa(t + i * 0.32); }, opcoes: opcoesDe(String(k), ['2', '3', '4', '5', '6']), certa: String(k), exp: `Foram ${k} batidas.` }; },
      ritmo,
    } : {
      nota: () => {
        const [nome, pc] = tira('ouvido-nota', NATURAIS.slice(1)), base = S.tipo === 'baixo' ? 48 : 60;
        return { p: 'Primeiro toca o Dó, depois outra nota. Qual é a segunda?', ouvir: () => { const t = agora() + 0.05; nota(base, t); nota(base + pc, t + 0.9); }, opcoes: opcoesDe(nome, NATURAIS.slice(1).map((x) => x[0])), certa: nome, exp: `Era o ${nome}.` };
      },
      altura: () => {
        const base = S.tipo === 'baixo' ? 40 : 57, a1 = base + Math.floor(Math.random() * 12), sobe = Math.random() < 0.5, a2 = a1 + (sobe ? 1 : -1) * (2 + Math.floor(Math.random() * 6));
        return { p: 'A segunda nota é mais aguda (mais fina) ou mais grave (mais grossa)?', ouvir: () => { const t = agora() + 0.05; nota(a1, t); nota(a2, t + 0.9); }, opcoes: ['Mais aguda', 'Mais grave'], certa: sobe ? 'Mais aguda' : 'Mais grave', exp: `Foi do ${NOMES_PC[a1 % 12]} para o ${NOMES_PC[a2 % 12]}, ${sobe ? 'subindo' : 'descendo'}.` };
      },
      acorde: () => {
        const raiz = tira('ouvido-acorde', S.tipo === 'baixo' ? [48, 50, 52, 53, 55] : [55, 57, 59, 60, 62]), maior = Math.random() < 0.5, terca = maior ? 4 : 3;
        return { p: 'Esse acorde é maior (soa alegre) ou menor (soa triste)?', ouvir: () => { const t = agora() + 0.05; [0, terca, 7].forEach((x, i) => nota(raiz + x, t + i * 0.25)); [0, terca, 7].forEach((x) => nota(raiz + x, t + 1)); },
          opcoes: ['Maior (alegre)', 'Menor (triste)'], certa: maior ? 'Maior (alegre)' : 'Menor (triste)', exp: `Era ${NOMES_PC[raiz % 12]}${maior ? ' maior' : ' menor'}: a nota do meio ${maior ? 'mais alta deixa alegre' : 'meio tom mais baixa deixa triste'}.` };
      },
      ritmo,
    };
    const tipos = Object.keys(GERA);
    const ops = corpo.querySelector('[data-ops]'), exp = corpo.querySelector('[data-exp]');
    // O ritmo leva uns 7 segundos: a próxima rodada espera ele acabar.
    let fimSom = 0;
    const ouvirRodada = () => { const d = rodada?.ouvir(); fimSom = agora() + (Number(d) || 1.5); };
    corpo.querySelector('[data-ouvir]').addEventListener('click', ouvirRodada);
    const proxima = () => {
      placar();
      rodada = GERA[tipos[n % tipos.length]]();
      corpo.querySelector('[data-p]').textContent = rodada.p;
      exp.textContent = '';
      ops.classList.toggle('ov-ops--figs', Boolean(rodada.rotulo));
      ops.innerHTML = rodada.opcoes.map((o, k) => `<button type="button" class="rl-op rl-op--${k % 4}" data-o="${esc(o)}">${rodada.rotulo ? rodada.rotulo(o) : esc(o)}</button>`).join('');
      ops.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
        const certo = b.dataset.o === rodada.certa;
        ops.querySelectorAll('button').forEach((x) => { x.disabled = true; x.classList.add(x.dataset.o === rodada.certa ? 'certa' : 'apagada'); });
        if (certo) { acertos++; SOM.certo(); } else { b.classList.add('errada'); SOM.errado(); }
        exp.innerHTML = `<b class="${certo ? 'ok' : 'nok'}">${certo ? 'Isso!' : 'Não foi.'}</b> ${esc(rodada.exp)}`;
        n++; placar();
        depois(Math.max(certo ? 1300 : 2200, (fimSom - agora()) * 1000 + 300), () => (n < TOT ? proxima() : acabar()));
      }));
      depois(350, ouvirRodada);
    };
    const acabar = () => {
      const estrelas = acertos >= 11 ? 3 : acertos >= 8 ? 2 : acertos >= 5 ? 1 : 0;
      const novo = registrar('ouvido', acertos, { total: TOT, estrelas });
      fim({ id: 'ouvido', grande: `${acertos}/${TOT}`, frase: acertos >= 10 ? 'Ouvido afiado!' : 'O ouvido melhora treinando um pouco todo dia.', estrelas, novo: novo && acertos > 0 });
    };
    parar = limparTimers;
    proxima();
  }

  // ---------- Na tela ou no instrumento: a escolha antes dos jogos que escutam ----------
  const IC_MIC = ICO('microfone', 'ico--modo');
  const IC_TELA = ICO('celular', 'ico--modo');
  const DESENHO = { teclado: 'no teclado da tela', bateria: 'no kit da tela' }[S.tipo] || 'no braço da tela';
  function escolherModo({ dica, instrumento, tela, recMic, recTela, rotuloTela = 'Na tela', fft = S.tipo === 'baixo' ? 8192 : 4096 }) {
    corpo.innerHTML = `<div class="modo-jogo">
      <p class="ar-dica">${dica}</p>
      <div class="modo-jogo__ops">
        <button type="button" class="modo-jogo__op modo-jogo__op--mic" data-modo="mic">${IC_MIC}<b>No instrumento</b><small>Pegue o seu ${{ teclado: 'teclado', baixo: 'baixo' }[S.tipo] || 'instrumento'}: o celular escuta você tocando</small><span class="rt-rec">${recHTML(recMic, recorde(recMic))}</span></button>
        <button type="button" class="modo-jogo__op" data-modo="tela">${IC_TELA}<b>${rotuloTela}</b><small>Toque ${DESENHO}</small><span class="rt-rec">${recHTML(recTela, recorde(recTela))}</span></button>
      </div>
      <p class="ar-dica">No instrumento funciona melhor num lugar sem barulho, com o celular perto. O som não é gravado.</p>
    </div>`;
    corpo.querySelector('[data-modo="tela"]').addEventListener('click', tela);
    corpo.querySelector('[data-modo="mic"]').addEventListener('click', async () => {
      try { await ligarMicrofone({ fft }); } catch { return semMic(tela); }
      instrumento();
    });
  }
  // Sem microfone: explica e oferece jogar na tela.
  function semMic(tela) {
    desligarMicrofone();
    corpo.innerHTML = `${semMicrofone('O navegador não deixou o site ouvir o microfone.')}<div class="botoes"><button type="button" class="ar-btn" data-tela>Jogar na tela</button></div>`;
    corpo.querySelector('[data-tela]').addEventListener('click', tela);
  }

  // Escuta notas soltas pelo microfone e chama aoNota(nota) a cada nota tocada (a nota de 0 a 11: Dó, Dó#…).
  // Em cada ataque (o volume pula), a nota é o que cresceu no espectro (notaNova): vale mesmo com a nota de antes
  // ainda soando, e vale tocar a mesma nota de novo. Se o espectro não disser, decide a autocorrelação: logo depois
  // do ataque a nota nova vale com 2 leituras (a de antes precisa de 3). Sem ataque, só vale a nota que firma
  // em 3 leituras depois de um silêncio: uma nota que só "muda" sem ataque costuma ser a mistura das que soam.
  // O ataque é o volume que pula ou o espectro que ganha energia nova (nota nova no mesmo volume da de antes).
  // pausar(ms): enquanto o celular toca, o som é dele; depois disso, só vale nota que começa com ataque.
  const FLUXO = 0.4; // quanto do espectro precisa ser energia nova para contar como ataque
  function escutarNotas({ aoNota, aoOuvir }) {
    const minHz = S.tipo === 'baixo' ? 35 : 70;
    // a nota sai só do fim da leitura (~40 ms; no baixo ~65 ms, para caber o Mi grave): logo depois do ataque,
    // já é a nota nova, e não a que ainda soa.
    const janela = S.tipo === 'baixo' ? 3072 : 2048;
    let pronto = false, aceita = -1, ultimaPc = -1, seguidas = 0, antes = 0, antes2 = 0, calado = 0, ate = 0, travado = false, logo = null, desdeAtaque = 9;
    const vale = (pc) => { pronto = false; logo = null; aceita = pc; aoNota(pc); };
    // espectro (linear) desta leitura e da anterior; a leitura longa do baixo precisa de mais tempo depois do ataque
    let esp = null, espAntes = null;
    const db = mic ? new Float32Array(mic.an.frequencyBinCount) : null, passos = mic && mic.an.fftSize > 4096 ? 2 : 1;
    const minMidi = S.tipo === 'baixo' ? 26 : 38;
    const id = setInterval(() => {
      if (!mic) return;
      mic.an.getFloatTimeDomainData(mic.buf);
      mic.an.getFloatFrequencyData(db);
      espAntes = esp; esp = Float32Array.from(db, (v) => (v > -200 ? 10 ** (v / 20) : 0));
      const rms = volumeFim(mic.buf, janela);
      // ataque: o volume pula em relação às 2 leituras de antes (a subida pode cair entre duas leituras);
      // logo depois de um ataque, a subida que continua é o mesmo ataque
      desdeAtaque++;
      let novo = 0, tudo = 0;
      if (espAntes) for (let i = 0; i < esp.length; i++) { const d = esp[i] - espAntes[i]; if (d > 0) novo += d; tudo += esp[i]; }
      const ataque = rms > 0.02 && desdeAtaque > 2 && (rms > Math.min(antes, antes2) * 1.5 || (tudo > 0 && novo / tudo > FLUXO)); antes2 = antes; antes = rms;
      if (ataque) desdeAtaque = 0;
      const f = frequencia(mic.buf.subarray(Math.max(0, mic.buf.length - janela)), mic.sr, minHz);
      const pc = f < 0 ? -1 : ((Math.round(69 + 12 * Math.log2(f / 440)) % 12) + 12) % 12;
      aoOuvir?.(rms, pc);
      if (performance.now() < ate) { pronto = false; travado = true; logo = null; aceita = pc; seguidas = 0; return; } // o som é do celular
      if (ataque) { travado = false; logo = { conta: {}, n: 0, primeira: -1, base: espAntes }; }
      // o espectro já tem a nota nova inteira: o que cresceu é a nota tocada
      if (logo && logo.base && logo.n === passos) {
        const m = notaNova(logo.base, esp, mic.sr, mic.an.fftSize, minMidi, pc);
        logo.base = null;
        if (m >= 0) return vale(pcDe(m));
      }
      // logo depois do ataque: a nota que aparece no próprio ataque vale se depois só sobrar a de antes (ou nada claro)
      const fimDoLogo = () => { if (logo && ++logo.n >= 6) { const velha = logo.conta[aceita] >= 2 ? aceita : -1; logo = null; if (velha >= 0) vale(velha); } };
      if (pc < 0) {
        if (logo && !travado) { if (logo.n === 1 && logo.primeira >= 0) return vale(logo.primeira); fimDoLogo(); }
        if (rms < 0.015 && ++calado >= 2) { pronto = !travado; aceita = -1; seguidas = 0; ultimaPc = -1; } // silêncio de verdade
        return;
      }
      calado = 0;
      seguidas = pc === ultimaPc ? seguidas + 1 : 1; ultimaPc = pc;
      if (travado) return;
      if (logo) {
        if (logo.n === 0 && pc !== aceita) logo.primeira = pc;
        else if (logo.n === 1 && logo.primeira >= 0 && pc === aceita) return vale(logo.primeira);
        else if (pc !== logo.primeira) logo.primeira = -1; // apareceu outra nota nova: decide pela contagem
        const c = (logo.conta[pc] = (logo.conta[pc] || 0) + 1);
        if (pc !== aceita && c >= 2) return vale(pc);
        if (pc === aceita && c >= 3) return vale(pc); // a mesma nota, tocada de novo
        fimDoLogo();
        return;
      }
      if (seguidas >= 3 && pronto) vale(pc); // nota que firma depois de um silêncio (começou sem ataque claro)
    }, 70);
    return { parar: () => clearInterval(id), pausar: (ms) => { ate = Math.max(ate, performance.now() + ms); } };
  }
  // "Estou ouvindo" e a barrinha do volume.
  const ouvidoHTML = '<p class="mc-ouvi">Estou ouvindo: <b data-ouvi>…</b></p><div class="mc-nivel" aria-hidden="true"><span></span></div>';
  const mostrarOuvido = (rms, pc) => {
    const n = corpo.querySelector('.mc-nivel span'), o = corpo.querySelector('[data-ouvi]');
    if (n) n.style.width = `${Math.min(100, rms * 600)}%`;
    if (o && pc >= 0) o.textContent = NOMES_PC[pc];
  };
  const pcDe = (midi) => ((midi % 12) + 12) % 12;

  // ---------- Genius: repita a sequência no braço, no teclado ou no kit ----------
  function genius() {
    titulo.textContent = 'Genius';
    if (S.tipo === 'bateria') return geniusJogo(false);
    escolherModo({ dica: 'O jogo toca uma sequência e acende onde fica cada nota. Repita: a cada rodada entra mais uma.', instrumento: () => geniusJogo(true), tela: () => geniusJogo(false), recMic: 'genius-mic', recTela: 'genius' });
  }
  function geniusJogo(noInstrumento) {
    const bat = S.tipo === 'bateria', id = noInstrumento ? 'genius-mic' : 'genius';
    titulo.textContent = noInstrumento ? 'Genius no instrumento' : 'Genius';
    const alvos = S.genius; // notas (midi) ou peças da bateria
    corpo.innerHTML = `<div class="gn gn--inst">
      <p class="tq-p" data-msg>Ouça e veja…</p>
      ${instrumentoHTML('gn-inst')}
      ${noInstrumento ? `${ouvidoHTML}<div class="botoes"><button type="button" class="ar-btn ar-btn--leve" data-repetir>${ICO('tocar', 'ico--txt ico--cheio')} Ouvir de novo</button></div>` : '<p class="ar-dica">Toque nas posições marcadas, na mesma ordem.</p>'}
    </div>`;
    const msg = corpo.querySelector('[data-msg]');
    const sel = (i) => (bat ? `[data-peca="${alvos[i]}"]` : `[data-midi="${alvos[i]}"]`);
    const elsDe = (i) => [...corpo.querySelectorAll(sel(i))];
    alvos.forEach((_, i) => elsDe(i).forEach((x) => { x.classList.add('gn-alvo'); x.style.setProperty('--gn', `var(--gn-${i})`); }));
    const tocar = (i, t = agora()) => (bat ? BATERIA[alvos[i]](t) : nota(alvos[i], t));
    const acender = (i, ms = 260) => { elsDe(i).forEach((x) => x.classList.add('acende')); depois(ms, () => elsDe(i).forEach((x) => x.classList.remove('acende'))); };
    const placar = () => { hud.innerHTML = `<span>Sequência <b>${seq.length}</b></span>`; };
    const seq = [];
    let pos = 0, vez = false, escuta = null, limite = 0, relogio = 0;
    const mostrarSeq = () => {
      vez = false;
      msg.textContent = 'Ouça…';
      const passo = Math.max(340, 700 - seq.length * 22);
      seq.forEach((i, k) => depois(500 + k * passo, () => { tocar(i); acender(i, passo * 0.6); }));
      escuta?.pausar(500 + seq.length * passo + 100); // depois disso, o rabo do som do celular não conta (precisa de ataque)
      depois(500 + seq.length * passo, () => { vez = true; pos = 0; limite = performance.now() + 15000; msg.textContent = noInstrumento ? 'Sua vez: toque no instrumento!' : 'Sua vez!'; });
    };
    const rodada = () => { seq.push(Math.floor(Math.random() * alvos.length)); placar(); mostrarSeq(); };
    const errou = (certo) => {
      vez = false; SOM.errado();
      elsDe(certo).forEach((x) => x.classList.add('alvo'));
      encerrar();
      const feito = seq.length - 1;
      const estrelas = feito >= 10 ? 3 : feito >= 6 ? 2 : feito >= 3 ? 1 : 0;
      const novo = registrar(id, feito, { estrelas });
      depois(1100, () => fim({ id: 'genius', grande: `${feito} ${feito === 1 ? 'som' : 'sons'}`, frase: `Você repetiu uma sequência de ${feito}${noInstrumento ? ' no instrumento de verdade' : ''}. Treinar a memória dos sons ajuda a tirar música de ouvido.`, estrelas, novo: novo && feito > 0 }));
    };
    const tocou = (i) => {
      if (!vez) return;
      acender(i, 200);
      if (i !== seq[pos]) return errou(seq[pos]);
      pos++; limite = performance.now() + 15000;
      if (pos === seq.length) { vez = false; msg.textContent = 'Isso!'; SOM.certo(); escuta?.pausar(600); depois(800, rodada); }
    };
    const encerrar = () => { escuta?.parar(); escuta = null; clearInterval(relogio); desligarMicrofone(); };
    if (noInstrumento) {
      // No instrumento vale qualquer altura: o que conta é a nota (Dó, Mi, Sol…).
      escuta = escutarNotas({ aoOuvir: mostrarOuvido, aoNota: (pc) => {
        if (!vez) return;
        const i = alvos.findIndex((m) => pcDe(m) === pc);
        if (i < 0) { msg.textContent = `Ouvi ${NOMES_PC[pc]}: essa não está no jogo.`; return; }
        tocou(i);
      } });
      corpo.querySelector('[data-repetir]').addEventListener('click', () => { if (vez) { pos = 0; mostrarSeq(); } });
      relogio = setInterval(() => { if (vez && performance.now() > limite) { msg.textContent = 'Tempo esgotado.'; errou(seq[pos]); } }, 500);
      corpo.querySelector('.gn-inst').inert = true; // no instrumento, o desenho é só para ver
    } else {
      corpo.querySelectorAll('[data-midi], [data-peca]').forEach((el) => el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const v = bat ? el.dataset.peca : Number(el.dataset.midi), i = alvos.indexOf(v);
        if (i < 0) { tocarAlvo(el); return; } // fora do jogo: só toca
        tocar(i);
        tocou(i);
      }));
    }
    parar = () => { limparTimers(); encerrar(); };
    rodada();
  }

  // ---------- O instrumento desenhado: braço, teclado ou kit ----------
  function instrumentoHTML(classe = '') {
    if (S.tipo === 'bateria') return `<div class="kit ${classe}">${S.pecas.map((p) => `<button type="button" class="kit-peca kit-peca--${p}" data-peca="${p}"><span>${PECAS_NOME[p]}</span></button>`).join('')}</div>`;
    if (S.tipo === 'teclado') {
      const brancas = [], pretas = [];
      for (let m = S.de; m <= S.ate; m++) (NOMES_PC[m % 12].includes('#') ? pretas : brancas).push(m);
      return `<div class="tcl ${classe}" style="--b:${brancas.length}">${brancas.map((m) => `<button type="button" class="tcl-b" data-midi="${m}" aria-label="${NOMES_PC[m % 12]}"><span>${NOMES_PC[m % 12]}</span></button>`).join('')}${pretas.map((m) => `<button type="button" class="tcl-p" data-midi="${m}" style="--x:${brancas.filter((x) => x < m).length}" aria-label="${NOMES_PC[m % 12]}"></button>`).join('')}</div>`;
    }
    const cordas = [...S.cordas].reverse(); // como na tablatura: a corda mais fina em cima
    return `<div class="brc ${classe}" style="--c:${S.casas + 1}"><div class="brc-casas"><span></span>${Array.from({ length: S.casas + 1 }, (_, c) => `<span>${c === 0 ? 'solta' : c}</span>`).join('')}</div>
      ${cordas.map((c) => `<div class="brc-corda"><b>${c.nome}</b>${Array.from({ length: S.casas + 1 }, (_, k) => `<button type="button" class="brc-casa" data-midi="${c.midi + k}" aria-label="Corda ${c.nome}, ${k === 0 ? 'solta' : `casa ${k}`}"></button>`).join('')}</div>`).join('')}</div>`;
  }
  function tocarAlvo(el) { if (el.dataset.peca) BATERIA[el.dataset.peca](agora()); else nota(Number(el.dataset.midi)); }
  // ---------- Batida (violão e guitarra) e Linha de baixo: o motor do Ritmo com outras pistas ----------
  const VOZES = { G: [43, 47, 50, 55, 59, 67], D: [50, 57, 62, 66], Em: [40, 47, 52, 55, 59, 64], C: [48, 52, 55, 60, 64] };
  function rasgueado(acorde, t, paraBaixo) {
    const vozes = paraBaixo ? VOZES[acorde] : [...VOZES[acorde]].reverse().slice(0, 4);
    vozes.forEach((m, i) => corda(m, t + i * (paraBaixo ? 0.012 : 0.009), paraBaixo ? 0.22 : 0.15));
  }
  const BATIDA = () => {
    const e = S.especial;
    return { id: 'batida', titulo: 'Batida', pistas: e.pistas, musicas: e.musicas,
      dica: 'Seta para baixo é a palheta descendo, para cima é subindo. Cada compasso troca de acorde: G, D, Em e C.',
      som: (p, t, c) => rasgueado(e.acordes[c % e.acordes.length], t, p === 0),
      rotulo: (c) => `Acorde: ${e.acordes[c % e.acordes.length]}` };
  };
  const LINHA = () => {
    const e = S.especial;
    return { id: 'linha', titulo: 'Linha de baixo', pistas: e.pistas, musicas: e.musicas,
      dica: 'Cada pista é uma corda solta do baixo. A bateria toca junto: segure o tempo com ela.',
      som: (p, t) => corda(e.pistas[p].midi, t, 0.5),
      acompanhar: (t0, seg, compassos) => { for (let c = 0; c < compassos; c++) for (let b = 0; b < 4; b++) { const t = t0 + (c * 4 + b) * seg; BATERIA.chimbal(t); if (b % 2 === 0) BATERIA.bumbo(t); else BATERIA.caixa(t); } } };
  };

  // ---------- Toque a música (teclado): as teclas acendem ----------
  function guiado() {
    titulo.textContent = 'Toque a música';
    const musicas = A.ritmo.musicas;
    corpo.innerHTML = `<p class="ar-dica">A tecla da próxima nota acende. Toque no seu ritmo: aqui vale acertar a tecla, não a velocidade.</p>
      <div class="rt-musicas">${musicas.map((m) => `<button type="button" class="rt-musica" data-m="${m.id}"><b>${esc(m.titulo)}</b><small>${esc(m.nivel)}, ${m.notas.length} notas</small></button>`).join('')}</div>`;
    corpo.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => tocarGuiado(musicas.find((m) => m.id === b.dataset.m))));
  }
  function tocarGuiado(m) {
    const midis = m.notas.map(([, p]) => A.ritmo.pistas[p].midi);
    let i = 0, primeira = 0, errouEsta = false;
    corpo.innerHTML = `<div class="tq"><p class="tq-p">${esc(m.titulo)}</p><p class="gd-fila" data-fila aria-live="polite"></p>${instrumentoHTML('tcl--grande')}
      <div class="botoes"><button type="button" class="ar-btn ar-btn--leve" data-ouvir>${ICO('tocar', 'ico--txt ico--cheio')} Ouvir a música</button></div></div>`;
    const teclas = [...corpo.querySelectorAll('[data-midi]')], fila = corpo.querySelector('[data-fila]');
    const placar = () => { hud.innerHTML = `<span>Nota <b>${Math.min(i + 1, midis.length)}/${midis.length}</b></span><span>De primeira <b>${primeira}</b></span>`; };
    const mostrar = () => {
      teclas.forEach((t) => t.classList.toggle('alvo', Number(t.dataset.midi) === midis[i]));
      fila.innerHTML = midis.slice(i, i + 6).map((x, k) => `<span class="${k === 0 ? 'agora' : ''}">${NOMES_PC[x % 12]}${x >= 72 ? '↑' : ''}</span>`).join('');
      placar();
    };
    corpo.querySelector('[data-ouvir]').addEventListener('click', () => {
      const seg = 60 / m.bpm, t0 = agora() + 0.1;
      m.notas.forEach(([b, p]) => { const x = A.ritmo.pistas[p].midi; piano(x, t0 + b * seg); depois((b * seg + 0.1) * 1000, () => { const el = teclas.find((t) => Number(t.dataset.midi) === x); el?.classList.add('ap'); depois(200, () => el?.classList.remove('ap')); }); });
    });
    teclas.forEach((t) => t.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const x = Number(t.dataset.midi);
      piano(x, agora());
      t.classList.add('ap'); depois(150, () => t.classList.remove('ap'));
      if (i >= midis.length) return;
      if (x !== midis[i]) { errouEsta = true; t.classList.add('erro'); depois(300, () => t.classList.remove('erro')); return; }
      if (!errouEsta) primeira++;
      errouEsta = false; i++;
      if (i < midis.length) return mostrar();
      teclas.forEach((k) => k.classList.remove('alvo'));
      const pct = Math.round((primeira / midis.length) * 100);
      const estrelas = pct >= 95 ? 3 : pct >= 80 ? 2 : pct >= 50 ? 1 : 0;
      const novo = registrar('guiado', pct, { estrelas });
      depois(500, () => fim({ id: 'guiado', grande: `${pct}%`, frase: `${esc(m.titulo)}: ${primeira} de ${midis.length} notas de primeira.`, estrelas, novo: novo && pct > 0 }));
    }));
    parar = limparTimers;
    mostrar();
  }

  // ---------- Monte o groove (bateria) ----------
  function groove() {
    titulo.textContent = 'Monte o groove';
    const niveis = S.especial.grooves;
    const LINHAS = ['chimbal', 'caixa', 'bumbo'];
    let nv = 0, montados = 0, tentativas = 0;
    const PASSO = 60 / 80 / 2; // colcheia a 80 BPM
    // Cada passo só é agendado no áudio um pouco antes da hora: assim, tocar de novo (o modelo ou o meu)
    // corta o que ainda ia tocar, em vez de um groove entrar em cima do outro.
    let tocando = [];
    const pararGroove = () => { tocando.forEach(clearTimeout); tocando = []; corpo.querySelectorAll('.gr-col.agora').forEach((c) => c.classList.remove('agora')); };
    const tocarGroove = (g, marcar) => {
      pararGroove();
      const t0 = agora() + 0.1;
      for (let v = 0; v < 2; v++) for (let k = 0; k < 8; k++) {
        const t = t0 + (v * 8 + k) * PASSO;
        tocando.push(depois((t - agora() - 0.05) * 1000, () => {
          LINHAS.forEach((l) => { if (g[l].includes(k)) BATERIA[l](t); });
          if (marcar) corpo.querySelectorAll('.gr-col').forEach((c) => c.classList.toggle('agora', Number(c.dataset.k) === k));
        }));
      }
      tocando.push(depois((t0 - agora() + 16 * PASSO + 0.2) * 1000, pararGroove));
    };
    const meu = () => Object.fromEntries(LINHAS.map((l) => [l, [...corpo.querySelectorAll(`.gr-celula[data-l="${l}"][aria-pressed="true"]`)].map((c) => Number(c.dataset.k))]));
    const nivel = () => {
      const g = niveis[nv];
      tentativas = 0;
      hud.innerHTML = `<span>Groove <b>${nv + 1}/${niveis.length}</b></span><span>Montados <b>${montados}</b></span>`;
      corpo.innerHTML = `<div class="gr">
        <p class="tq-p">${esc(g.titulo)}</p>
        <p class="ar-dica">Ouça o modelo e marque os quadradinhos para tocar igual. Cada coluna é meio tempo (1 e 2 e 3 e 4 e).</p>
        <div class="gr-grade">${LINHAS.map((l) => `<div class="gr-linha"><b>${PECAS_NOME[l]}</b>${Array.from({ length: 8 }, (_, k) => `<button type="button" class="gr-celula gr-col${k % 2 ? '' : ' gr-tempo'}" data-l="${l}" data-k="${k}" aria-pressed="false" aria-label="${PECAS_NOME[l]}, ${k % 2 ? 'e' : `tempo ${k / 2 + 1}`}"></button>`).join('')}</div>`).join('')}
          <div class="gr-linha gr-contagem"><span></span>${['1', 'e', '2', 'e', '3', 'e', '4', 'e'].map((x) => `<span>${x}</span>`).join('')}</div></div>
        <p class="ov-exp" aria-live="polite" data-exp></p>
        <div class="botoes"><button type="button" class="ar-btn ar-btn--leve" data-modelo>${ICO('tocar', 'ico--txt ico--cheio')} Ouvir o modelo</button><button type="button" class="ar-btn ar-btn--leve" data-meu>${ICO('tocar', 'ico--txt ico--cheio')} Tocar o meu</button><button type="button" class="ar-btn" data-conferir>Conferir</button></div>
      </div>`;
      const exp = corpo.querySelector('[data-exp]');
      corpo.querySelectorAll('.gr-celula').forEach((c) => c.addEventListener('click', () => {
        const on = c.getAttribute('aria-pressed') !== 'true';
        c.setAttribute('aria-pressed', String(on));
        c.classList.remove('errada');
        if (on) BATERIA[c.dataset.l](agora());
      }));
      corpo.querySelector('[data-modelo]').addEventListener('click', () => tocarGroove(g, false));
      corpo.querySelector('[data-meu]').addEventListener('click', () => tocarGroove(meu(), true));
      corpo.querySelector('[data-conferir]').addEventListener('click', () => {
        const m = meu();
        const erradas = [...corpo.querySelectorAll('.gr-celula')].filter((c) => (c.getAttribute('aria-pressed') === 'true') !== g[c.dataset.l].includes(Number(c.dataset.k)));
        if (!erradas.length) {
          montados++; SOM.certo(); tocarGroove(m, true);
          exp.innerHTML = '<b class="ok">Igualzinho!</b>';
          return depois(16 * PASSO * 1000 + 600, proximo);
        }
        // Conferir sem marcar nada não gasta tentativa (um aluno achou que assim o jogo entregava a resposta).
        if (!corpo.querySelector('.gr-celula[aria-pressed="true"]')) { exp.innerHTML = '<b class="nok">Marque os quadradinhos primeiro.</b> Ouça o modelo e toque onde cada peça bate.'; return; }
        tentativas++; SOM.errado();
        // Só fica vermelho o que o aluno marcou a mais: o que falta não aparece, senão a grade mostra a resposta.
        const sobrando = erradas.filter((c) => c.getAttribute('aria-pressed') === 'true'), faltam = erradas.length - sobrando.length;
        sobrando.forEach((c) => c.classList.add('errada'));
        if (tentativas >= 3) {
          corpo.querySelectorAll('.gr-celula').forEach((c) => { c.classList.remove('errada'); c.setAttribute('aria-pressed', String(g[c.dataset.l].includes(Number(c.dataset.k)))); });
          exp.innerHTML = '<b class="nok">Esse era o groove.</b> Ouça como ele soa e siga para o próximo.';
          corpo.querySelector('[data-conferir]').textContent = 'Próximo';
          corpo.querySelector('[data-conferir]').replaceWith(corpo.querySelector('[data-conferir]').cloneNode(true));
          corpo.querySelector('[data-conferir]').addEventListener('click', proximo);
          return tocarGroove(g, true);
        }
        const partes = [sobrando.length && `${sobrando.length} ${sobrando.length === 1 ? 'quadradinho marcado não toca' : 'quadradinhos marcados não tocam'} (em vermelho)`, faltam && `${faltam === 1 ? 'falta marcar 1' : `faltam marcar ${faltam}`}`].filter(Boolean);
        const frase = partes.join(' e ');
        exp.innerHTML = `<b class="nok">Quase.</b> ${frase[0].toUpperCase()}${frase.slice(1)}. Tentativa ${tentativas} de 3.`;
      });
      depois(400, () => tocarGroove(g, false));
    };
    const proximo = () => {
      limparTimers();
      nv++;
      if (nv < niveis.length) return nivel();
      const estrelas = montados >= niveis.length ? 3 : montados >= niveis.length - 2 ? 2 : montados >= 2 ? 1 : 0;
      const novo = registrar('groove', montados, { estrelas });
      fim({ id: 'groove', grande: `${montados}/${niveis.length}`, frase: 'grooves montados de ouvido.', estrelas, novo: novo && montados > 0 });
    };
    parar = limparTimers;
    nivel();
  }

  // =====================================================================
  // No instrumento: microfone, Segure o tempo (bateria), Tirar de ouvido e Toque o acorde.
  // =====================================================================
  const D = S.desafios || { jogos: [], ditados: [], acordes: [] };

  // ---------- Microfone: escuta a nota (autocorrelação, como no afinador) ou as batidas ----------
  let mic = null;
  async function ligarMicrofone({ eco = false, fft = 4096 } = {}) {
    desligarMicrofone();
    window.sessaoAudio?.('auto'); // microfone: o iPhone escolhe a sessão de gravar
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: eco, noiseSuppression: false, autoGainControl: false } });
    const a = audio(), an = a.createAnalyser(); an.fftSize = fft; an.smoothingTimeConstant = 0;
    const fonte = a.createMediaStreamSource(stream); fonte.connect(an);
    mic = { stream, an, buf: new Float32Array(an.fftSize), sr: a.sampleRate };
    return mic;
  }
  function desligarMicrofone() { if (mic) { mic.stream.getTracks().forEach((t) => t.stop()); mic = null; window.sessaoAudio?.('playback'); } }
  // A nota pela autocorrelação normalizada (NSDF, de McLeod): entre os picos, o primeiro que chega perto do maior.
  // Assim o jogo não confunde a nota com a quinta ou a oitava de baixo, e o baixo grave também sai certo.
  function frequencia(buf, sr, minHz) {
    let rms = 0;
    for (const x of buf) rms += x * x;
    if (Math.sqrt(rms / buf.length) < 0.012) return -1;
    const n = buf.length, minLag = Math.floor(sr / 1200), maxLag = Math.min(Math.floor(n / 2), Math.ceil(sr / minHz));
    const nsdf = new Float32Array(maxLag + 2);
    for (let lag = minLag; lag <= maxLag + 1; lag++) {
      let r = 0, m = 0;
      for (let j = 0; j < n - lag; j++) { const a = buf[j], b = buf[j + lag]; r += a * b; m += a * a + b * b; }
      nsdf[lag] = m ? (2 * r) / m : 0;
    }
    const picos = [];
    let i = minLag;
    while (i <= maxLag && nsdf[i] > 0) i++;
    while (i <= maxLag) {
      while (i <= maxLag && nsdf[i] <= 0) i++;
      let pos = -1, v = -Infinity;
      while (i <= maxLag && nsdf[i] > 0) { if (nsdf[i] > v) { v = nsdf[i]; pos = i; } i++; }
      if (pos > 0) picos.push([pos, v]);
    }
    if (!picos.length) return -1;
    const maior = Math.max(...picos.map((p) => p[1]));
    if (maior < 0.5) return -1; // sem nota clara (barulho, batida)
    const [pos] = picos.find((p) => p[1] >= 0.86 * maior);
    const a = (nsdf[pos - 1] + nsdf[pos + 1] - 2 * nsdf[pos]) / 2, b = (nsdf[pos + 1] - nsdf[pos - 1]) / 2;
    return sr / (a ? pos - b / (2 * a) : pos);
  }
  // Volume só do fim da leitura (os últimos ~40 ms): é ali que aparece o ataque de uma nota nova,
  // mesmo quando a leitura é longa (baixo e acordes) e a nota de antes ainda soa.
  const volumeFim = (buf, n = 2048) => { let s = 0; const ini = Math.max(0, buf.length - n); for (let i = ini; i < buf.length; i++) s += buf[i] * buf[i]; return Math.sqrt(s / (buf.length - ini)); };
  // A nota que acabou de chegar: o que cresceu no espectro desde antes do ataque. As notas que já soavam
  // (uma corda solta que continua tocando) não contam. Para cada nota possível, soma os 6 primeiros harmônicos.
  function notaNova(antes, agora, sr, n, minMidi, pcAuto = -1) {
    const bin = sr / n, dif = new Float32Array(agora.length);
    let cresceu = 0, tudo = 0;
    for (let i = 0; i < agora.length; i++) { const d = agora[i] - antes[i]; dif[i] = d > 0 ? d : 0; cresceu += dif[i]; tudo += agora[i]; }
    if (!tudo || cresceu < tudo * 0.15) return -1; // quase nada novo: não dá para dizer
    const em = (f) => { const k = Math.round(f / bin); return k < 1 || k >= dif.length - 1 ? 0 : Math.max(dif[k - 1], dif[k], dif[k + 1]); };
    let melhor = 0, nota = -1;
    for (let m = minMidi; m <= 90; m++) {
      const f0 = 440 * 2 ** ((m - 69) / 12);
      let soma = 0;
      for (let h = 1; h <= 6; h++) soma += em(f0 * h) / Math.sqrt(h);
      if (soma > melhor) { melhor = soma; nota = m; }
    }
    // A escolhida pode ser o 3º harmônico de uma nota mais grave tocada de novo (ela ainda soava, e no ataque
    // os agudos crescem mais que a fundamental). Se a autocorrelação ouve essa nota mais grave (pcAuto) e a
    // fundamental e a oitava dela cresceram (nota que só soava estaria caindo), a nota é ela.
    const em1 = (m, mult = 1) => { const k = Math.round((440 * 2 ** ((m - 69) / 12) * mult) / bin); return k < 1 || k >= agora.length - 1 ? [0, 0] : [Math.max(agora[k - 1], agora[k], agora[k + 1]), Math.max(antes[k - 1], antes[k], antes[k + 1])]; };
    const [daNota] = em1(nota);
    for (const c of [nota - 19, nota - 7]) {
      if (c < minMidi || ((c % 12) + 12) % 12 !== pcAuto) continue;
      const [f1, f1Antes] = em1(c), [f2, f2Antes] = em1(c, 2);
      // ela já soava (pelo menos 30% de agora) e cresceu de novo na fundamental e na oitava
      if (f1Antes >= f1 * 0.3 && f2Antes > 0 && f1 >= daNota * 0.2 && f1 > f1Antes * 1.1 && f2 > f2Antes * 1.1) return c;
    }
    return nota;
  }
  const semMicrofone = (msg) => `<div class="mc-erro"><p><b>Não deu para usar o microfone.</b></p><p>${msg}</p><p class="ar-dica">No celular: toque no cadeado ao lado do endereço do site, permita o microfone e abra o jogo de novo.</p></div>`;

  // Bateria: 4 cliques de contagem e depois o aluno segura o tempo sozinho, por 16 toques; o celular mede cada batida.
  // Tempo: um toque por tempo. Rudimentos (S.rudimentos): colcheias, com a mão de cada toque (D/E) nas bolinhas.
  const TEMPO = { id: 'tempo', nome: 'Tempo', maos: '' };
  function microfoneTempo() {
    titulo.textContent = 'Segure o tempo';
    const exercicios = [TEMPO, ...(S.rudimentos || [])];
    const CONT = 4, TOT = 16;
    let timer = 0;
    corpo.innerHTML = `<div class="mc">
      <fieldset class="rt-clique rt-modo"><legend>Exercício</legend>${exercicios.map((x, k) => `<label><input type="radio" name="mc-ex" value="${x.id}"${k ? '' : ' checked'}><span>${esc(x.nome)}</span></label>`).join('')}</fieldset>
      <p class="ar-dica" data-dica></p>
      <div class="botoes"><button type="button" class="ar-btn" data-ligar>Ligar o microfone e começar</button></div>
    </div>`;
    const escolhido = () => exercicios.find((x) => x.id === corpo.querySelector('[name="mc-ex"]:checked')?.value) || TEMPO;
    const dica = () => {
      const ex = escolhido();
      corpo.querySelector('[data-dica]').innerHTML = ex.maos
        ? `Pegue as baquetas. Depois de 4 cliques, toque <b>${esc(ex.nome.toLowerCase())}</b> na caixa, duas batidas por tempo e <b>sem o clique</b>: ${ex.maos.split('').join(' ')} (D = mão direita, E = esquerda). As bolinhas mostram a mão de cada toque, e o celular mede se você ficou no tempo.`
        : 'Pegue as baquetas (ou bata palmas). Depois de 4 cliques, toque a caixa em cada tempo, <b>sem o clique</b>: a bolinha pisca para ajudar. O celular escuta e mede se você ficou no tempo.';
    };
    corpo.querySelectorAll('[name="mc-ex"]').forEach((r) => r.addEventListener('change', dica));
    dica();
    corpo.querySelector('[data-ligar]').addEventListener('click', async () => {
      const ex = escolhido(), sub = ex.maos ? 2 : 1, BPM = ex.maos ? 60 : 70, seg = 60 / BPM, passo = seg / sub;
      const idRec = ex.maos ? `microfone-${ex.id}` : 'microfone';
      try { await ligarMicrofone({ eco: true, fft: 1024 }); } catch { corpo.innerHTML = semMicrofone('O navegador não deixou o site ouvir o microfone.'); return; }
      corpo.innerHTML = `<div class="mc"><p class="tq-p" data-msg>Contagem…</p><div class="mc-pulso" data-pulso></div><div class="mc-batidas" data-batidas>${Array.from({ length: TOT }, (_, k) => `<span>${ex.maos ? ex.maos[k % ex.maos.length] : ''}</span>`).join('')}</div></div>`;
      const t0 = agora() + 0.3, inicio = t0 + CONT * seg;
      for (let k = 0; k < CONT; k++) clique(t0 + k * seg, k === 0);
      const pulso = corpo.querySelector('[data-pulso]'), msg = corpo.querySelector('[data-msg]'), bols = [...corpo.querySelectorAll('[data-batidas] span')];
      const batidas = [];
      let fundo = 0.01, ultima = 0, antes = 0;
      timer = setInterval(() => {
        if (!mic) return;
        mic.an.getFloatTimeDomainData(mic.buf);
        let rms = 0; for (const x of mic.buf) rms += x * x; rms = Math.sqrt(rms / mic.buf.length);
        const t = agora();
        const tempoAtual = Math.floor((t - t0) / seg);
        if (tempoAtual >= 0) { pulso.classList.toggle('on', (t < inicio ? (t - t0) / seg : (t - inicio) / passo) % 1 < 0.18); }
        msg.textContent = t < inicio ? `Contagem: ${Math.min(CONT, tempoAtual + 1)}` : 'Agora você!';
        if (t < inicio - 0.2) { fundo = fundo * 0.9 + rms * 0.1; antes = rms; return; }
        const vez = Math.round((t - inicio) / passo);
        bols.forEach((b, k) => b.classList.toggle('agora', k === vez));
        const limiar = Math.max(0.04, fundo * 4);
        if (rms > limiar && antes <= limiar && t - ultima > 0.18) {
          ultima = t;
          const pos = (t - inicio) / passo, k = Math.round(pos), dif = (pos - k) * passo * 1000;
          if (k >= 0 && k < TOT && !batidas[k]) { batidas[k] = dif; bols[k].className = Math.abs(dif) <= 70 ? 'perfeito' : Math.abs(dif) <= 140 ? 'bom' : 'longe'; }
        }
        antes = rms;
        if (t > inicio + (TOT + 0.5) * passo) {
          clearInterval(timer); desligarMicrofone();
          const notas = Array.from({ length: TOT }, (_, k) => batidas[k]);
          const perf = notas.filter((d) => d != null && Math.abs(d) <= 70).length, bom = notas.filter((d) => d != null && Math.abs(d) > 70 && Math.abs(d) <= 140).length;
          const pct = Math.round(((perf + bom * 0.6) / TOT) * 100);
          const feitas = notas.filter((d) => d != null);
          const media = feitas.length ? Math.round(feitas.reduce((s, d) => s + d, 0) / feitas.length) : 0;
          const estrelas = pct >= 85 ? 3 : pct >= 65 ? 2 : pct >= 35 ? 1 : 0;
          const novo = registrar(idRec, pct, { estrelas });
          fim({ id: 'microfone', grande: `${pct}%`, frase: feitas.length < 4 ? 'Quase não ouvi batidas. Toque mais forte ou chegue o celular mais perto.' : `no tempo. Em média você ${media > 15 ? 'atrasou' : media < -15 ? 'adiantou' : 'ficou bem no tempo,'} ${Math.abs(media) > 15 ? `${Math.abs(media)} milissegundos` : 'parabéns'}.`, estrelas, novo: novo && pct > 0,
            extra: `<div class="ar-numeros"><span><b>${perf}</b> no tempo</span><span><b>${bom}</b> quase</span><span><b>${TOT - perf - bom}</b> fora</span></div>` });
        }
      }, 12);
    });
    parar = () => { limparTimers(); clearInterval(timer); desligarMicrofone(); };
  }

  // ---------- Tirar de ouvido: ouça um trecho e toque igual (no instrumento ou na tela) ----------
  function ouvir() {
    titulo.textContent = 'Tirar de ouvido';
    escolherModo({ dica: 'O jogo toca o começo de uma música. Descubra as notas e toque igual.', instrumento: () => ouvirJogo(true), tela: () => ouvirJogo(false), recMic: 'ouvir-mic', recTela: 'ouvir' });
  }
  function ouvirJogo(noInstrumento) {
    titulo.textContent = 'Tirar de ouvido';
    const musicas = embaralha(A.ritmo.musicas.filter((m) => !m.id.startsWith('escala'))).slice(0, 5);
    const TAM = [3, 4, 4, 5, 6];
    let i = 0, pontos = 0, pos = 0, erros = 0, dicas = 0, trecho = [], escuta = null, fila = [], exp = null, m = null;
    const placar = () => { hud.innerHTML = `<span>Trecho <b>${Math.min(i + 1, musicas.length)}/${musicas.length}</b></span><span>Pontos <b>${pontos}</b></span>`; };
    const tocarTrecho = () => {
      const t0 = agora() + 0.1, seg = 60 / m.bpm, b0 = m.notas[0][0];
      trecho.forEach((x, k) => nota(x, t0 + (m.notas[k][0] - b0) * seg));
      escuta?.pausar(((m.notas[trecho.length - 1][0] - b0) * seg + 0.4) * 1000);
    };
    // Uma nota tocada (na tela ou ouvida no microfone): confere com a próxima do trecho.
    const tocou = (pc, el) => {
      if (pos >= trecho.length) return;
      if (pc !== pcDe(trecho[pos])) {
        erros++;
        if (el) { el.classList.add('erro'); depois(350, () => el.classList.remove('erro')); } else exp.innerHTML = `Ouvi <b>${NOMES_PC[pc]}</b>: não é essa. Tente de novo.`;
        return;
      }
      fila[pos].textContent = NOMES_PC[pc]; fila[pos].classList.add('agora');
      pos++;
      if (!el) exp.textContent = '';
      if (pos < trecho.length) return;
      const ganho = Math.max(10, 100 - erros * 15 - dicas * 20);
      pontos += ganho; placar();
      escuta?.pausar(2000); SOM.certo();
      exp.innerHTML = `<b class="ok">Isso! Era ${esc(m.titulo)}.</b> +${ganho} pontos${erros ? ` (${erros} ${erros === 1 ? 'erro' : 'erros'})` : ''}.`;
      i++;
      depois(1800, () => (i < musicas.length ? comecar() : acabar()));
    };
    const comecar = () => {
      m = musicas[i];
      trecho = m.notas.slice(0, TAM[i]).map(([, p]) => A.ritmo.pistas[p].midi);
      pos = 0; erros = 0; dicas = 0;
      placar();
      corpo.innerHTML = `<div class="tq">
        <p class="tq-p">Ouça e toque as <b>${trecho.length} primeiras notas</b>${noInstrumento ? ' no seu instrumento' : ''}</p>
        <p class="gd-fila" data-fila>${trecho.map(() => '<span>?</span>').join('')}</p>
        ${noInstrumento ? `${ouvidoHTML}<p class="ar-dica">Vale qualquer altura: o que conta é a nota.</p>` : instrumentoHTML()}
        <p class="ov-exp" aria-live="polite" data-exp></p>
        <div class="botoes"><button type="button" class="ar-btn ar-btn--leve" data-ouvir>${ICO('tocar', 'ico--txt ico--cheio')} Ouvir de novo</button><button type="button" class="ar-btn ar-btn--leve" data-dica>Dica</button></div>
      </div>`;
      fila = [...corpo.querySelectorAll('[data-fila] span')]; exp = corpo.querySelector('[data-exp]');
      corpo.querySelector('[data-ouvir]').addEventListener('click', tocarTrecho);
      corpo.querySelector('[data-dica]').addEventListener('click', () => { if (pos < trecho.length) { dicas++; exp.innerHTML = `A próxima nota é <b>${NOMES_PC[pcDe(trecho[pos])]}</b>.`; } });
      corpo.querySelectorAll('[data-midi]').forEach((el) => el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const x = Number(el.dataset.midi);
        nota(x); el.classList.add('ap'); depois(150, () => el.classList.remove('ap'));
        tocou(pcDe(x), el);
      }));
      depois(400, tocarTrecho);
    };
    const acabar = () => {
      escuta?.parar(); escuta = null; desligarMicrofone();
      const estrelas = pontos >= 450 ? 3 : pontos >= 350 ? 2 : pontos >= 200 ? 1 : 0;
      const novo = registrar(noInstrumento ? 'ouvir-mic' : 'ouvir', pontos, { estrelas });
      fim({ id: 'ouvir', grande: `${pontos} pontos`, frase: noInstrumento ? 'Tirar música de ouvido no instrumento é o treino que mais rende. Bora de novo amanhã?' : 'Tirar música de ouvido é treino: quanto mais você faz, mais rápido fica.', estrelas, novo: novo && pontos > 0 });
    };
    if (noInstrumento) escuta = escutarNotas({ aoOuvir: mostrarOuvido, aoNota: (pc) => tocou(pc) });
    parar = () => { limparTimers(); escuta?.parar(); escuta = null; desligarMicrofone(); };
    comecar();
  }

  // ---------- Figuras de ritmo (as perguntas de ritmo do Ouvido) ----------
  const FIG_SVG = {
    q: '<svg viewBox="0 0 24 40" aria-hidden="true"><ellipse cx="9" cy="32" rx="7" ry="5" transform="rotate(-20 9 32)"/><path d="M15 31V4" stroke-width="2.4"/></svg>',
    h: '<svg viewBox="0 0 24 40" aria-hidden="true"><ellipse cx="9" cy="32" rx="6.5" ry="4.5" transform="rotate(-20 9 32)" fill="none" stroke-width="2.6"/><path d="M15 31V4" stroke-width="2.4"/></svg>',
    ee: '<svg viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="8" cy="32" rx="6.5" ry="4.5" transform="rotate(-20 8 32)"/><ellipse cx="28" cy="32" rx="6.5" ry="4.5" transform="rotate(-20 28 32)"/><path d="M13.5 31V5M33.5 31V5" stroke-width="2.4"/><path d="M13.5 6h20" stroke-width="5"/></svg>',
    r: '<svg viewBox="0 0 24 40" aria-hidden="true"><path d="M9 4l7 9-6 7 7 9c-4-2-8-1-8 3" fill="none" stroke-width="3" stroke-linejoin="round"/></svg>',
  };
  const TEMPOS = { q: 1, h: 2, ee: 1, r: 1 };
  const NOME_FIG = { q: 'Semínima (1 tempo)', h: 'Mínima (2 tempos)', ee: 'Duas colcheias (1 tempo)', r: 'Pausa (1 tempo sem som)' };
  function tocarCompasso(figs, bpm = 70, marcar) {
    const seg = 60 / bpm, t0 = agora() + 0.15;
    const som = (t) => (S.tipo === 'bateria' ? BATERIA.caixa(t) : nota(S.tipo === 'baixo' ? 45 : 67, t));
    for (let k = 0; k < 4; k++) clique(t0 + k * seg, k === 0);
    let b = 4;
    figs.forEach((f, idx) => {
      const t = t0 + b * seg;
      if (f === 'q' || f === 'h') som(t);
      if (f === 'ee') { som(t); som(t + seg / 2); }
      if (marcar) depois((t - agora()) * 1000, () => marcar(idx));
      b += TEMPOS[f];
    });
    return (b + 0.5) * seg;
  }
  // ---------- Toque o acorde: o jogo mostra o desenho, o aluno toca e o celular escuta ----------
  // Na tela fica o Monte o acorde: pôr os dedos no braço (ou as 3 teclas) e conferir.
  const casasDe = (ac) => [...ac.desenho].map((ch) => (ch === 'x' ? null : Number(ch)));
  const teclasDe = (ac) => ac.pcs.map((pc) => { for (let m = S.de; m <= S.ate; m++) if (m % 12 === pc) return m; return S.de + pc; });
  function marcarAcorde(ac) {
    if (S.tipo === 'teclado') { const t = new Set(teclasDe(ac)); corpo.querySelectorAll('[data-midi]').forEach((el) => el.classList.toggle('alvo', t.has(Number(el.dataset.midi)))); return; }
    const casas = casasDe(ac);
    corpo.querySelectorAll('.brc-corda').forEach((linha, idx) => {
      const k = S.cordas.length - 1 - idx; // a corda mais fina fica em cima
      linha.classList.toggle('muda', casas[k] == null);
      [...linha.querySelectorAll('[data-midi]')].forEach((b, j) => b.classList.toggle('alvo', casas[k] === j));
    });
  }
  function tocarAcorde(ac, t = agora() + 0.05) {
    if (S.tipo === 'teclado') teclasDe(ac).forEach((m, k) => piano(m, t + k * 0.02));
    else casasDe(ac).forEach((c, k) => { if (c != null) corda(S.cordas[k].midi + c, t + k * 0.03, 0.25); });
  }
  function acorde() {
    titulo.textContent = 'Toque o acorde';
    const ok = window.ACORDE && D.acordes.some((a) => window.ACORDE.notasDe(a.id));
    if (!ok) return acordeTela();
    escolherModo({ dica: 'O jogo mostra um acorde e onde ficam os dedos. Toque no seu instrumento e deixe soar: o celular diz se saiu.', instrumento: acordeMic, tela: acordeTela, recMic: 'acorde-mic', recTela: 'acorde', rotuloTela: 'Montar na tela', fft: 16384 });
  }
  function acordeMic() {
    titulo.textContent = 'Toque o acorde';
    const { notasDe, croma, reconhecer, nomeDe, TODOS } = window.ACORDE;
    const validos = D.acordes.filter((a) => notasDe(a.id));
    const lista = embaralha(validos).slice(0, 6), TOT = lista.length;
    const candidatos = [...new Set([...validos.map((a) => a.id), ...TODOS])];
    let i = 0, certos = 0, erros = 0, timer = 0;
    const placar = () => { hud.innerHTML = `<span>Acorde <b>${Math.min(i + 1, TOT)}/${TOT}</b></span><span>Saíram <b>${certos}</b></span>`; };
    mic.an.smoothingTimeConstant = 0;
    const db = new Float32Array(mic.an.frequencyBinCount);
    let media = null, ativos = 0, iguais = 0, antes = 0, silencio = 0, pausaAte = 0, livre = true, errouEste = false, travado = false;
    // depois de o celular tocar o acorde, o som que sobra é dele: só vale o que começar com ataque
    const pausar = (ms) => { pausaAte = Math.max(pausaAte, performance.now() + ms); media = null; ativos = 0; iguais = 0; travado = true; };
    const rodada = () => {
      const ac = lista[i]; livre = true; errouEste = false; placar();
      corpo.innerHTML = `<div class="tq">
        <p class="tq-p">Toque o <b>${esc(ac.id)}</b> <small>(${esc(ac.nome || nomeDe(ac.id))})</small></p>
        ${instrumentoHTML('ac-inst')}
        <p class="mc-ouvi">Ouvi: <b data-ouvi>…</b></p><div class="mc-nivel" aria-hidden="true"><span></span></div>
        <p class="ov-exp" data-exp aria-live="polite">Toque o acorde inteiro de uma vez e deixe soar.</p>
        <div class="botoes"><button type="button" class="ar-btn ar-btn--leve" data-ref>${ICO('tocar', 'ico--txt ico--cheio')} Ouvir o acorde</button><button type="button" class="ar-btn ar-btn--leve" data-pular>Pular</button></div>
      </div>`;
      corpo.querySelector('.ac-inst').inert = true;
      marcarAcorde(ac);
      corpo.querySelector('[data-ref]').addEventListener('click', () => { pausar(1500); tocarAcorde(ac); });
      corpo.querySelector('[data-pular]').addEventListener('click', () => { if (!livre) return; livre = false; erros++; proximo(500); });
    };
    const proximo = (ms) => { i++; placar(); depois(ms, () => (i < TOT ? rodada() : acabar())); };
    timer = setInterval(() => {
      if (!mic || !livre) return;
      mic.an.getFloatTimeDomainData(mic.buf);
      const nivel = volumeFim(mic.buf);
      const barra = corpo.querySelector('.mc-nivel span'); if (barra) barra.style.width = `${Math.min(100, nivel * 600)}%`;
      if (performance.now() < pausaAte) { antes = nivel; return; }
      if (nivel < 0.008) { if (++silencio > 8) { media = null; ativos = 0; iguais = 0; } antes = nivel; return; }
      silencio = 0;
      if (nivel > 0.02 && nivel > antes * 1.8) { media = null; ativos = 0; iguais = 0; travado = false; } // batida nova
      antes = nivel;
      if (travado) return;
      // julgado no ataque (os primeiros ~0,8 s), como no Confere o acorde das Ferramentas
      if (ativos >= 10) return;
      mic.an.getFloatFrequencyData(db);
      const cr = croma(db, mic.sr, mic.an.fftSize);
      media = media ? { c: media.c.map((v, k) => v * 0.6 + cr.c[k] * 0.4), grave: cr.grave ?? media.grave } : cr;
      if (++ativos < 3) return;
      const ac = lista[i], r = reconhecer(media, candidatos);
      const ouvi = corpo.querySelector('[data-ouvi]'), exp = corpo.querySelector('[data-exp]');
      if (ouvi) ouvi.textContent = r.cifra;
      iguais = r.cifra === ac.id ? iguais + 1 : 0;
      if (iguais >= 3) {
        livre = false; certos++;
        exp.innerHTML = `<b class="ok">Isso, saiu um ${esc(ac.id)}!</b>`;
        pausar(1600); SOM.certo(); tocarAcorde(ac, agora() + 0.4);
        return proximo(1700);
      }
      if (ativos >= 10 && r.cifra !== ac.id) {
        if (!errouEste) { errouEste = true; erros++; }
        exp.innerHTML = `<b class="nok">Ouvi ${esc(nomeDe(r.cifra))}.</b> Confira os dedos no desenho e toque de novo.`;
      }
    }, 80);
    const acabar = () => {
      clearInterval(timer); desligarMicrofone();
      const estrelas = certos >= TOT && erros <= 2 ? 3 : certos >= TOT - 1 ? 2 : certos >= 3 ? 1 : 0;
      const novo = registrar('acorde-mic', certos, { total: TOT, estrelas });
      fim({ id: 'acorde', grande: `${certos}/${TOT}`, frase: 'acordes que saíram no instrumento de verdade.', estrelas, novo: novo && certos > 0 });
    };
    parar = () => { limparTimers(); clearInterval(timer); desligarMicrofone(); };
    rodada();
  }

  // Na tela: Monte o acorde (braço do violão/guitarra ou teclado).
  function acordeTela() {
    titulo.textContent = 'Monte o acorde';
    const lista = embaralha(D.acordes).slice(0, 6), TOT = lista.length, tecl = S.tipo === 'teclado';
    let i = 0, certos = 0, tentativas = 0;
    const placar = () => { hud.innerHTML = `<span>Acorde <b>${Math.min(i + 1, TOT)}/${TOT}</b></span><span>Certos <b>${certos}</b></span>`; };
    const rodada = () => {
      const ac = lista[i]; tentativas = 0; placar();
      // braço: casa escolhida por corda (null = não toca); teclado: teclas marcadas
      const casas = S.cordas ? S.cordas.map(() => null) : [];
      const marcadas = new Set();
      corpo.innerHTML = `<div class="tq">
        <p class="tq-p">Monte o <b>${esc(ac.id)}</b> <small>(${esc(ac.nome)})</small></p>
        <p class="ar-dica">${tecl ? 'Toque as 3 teclas do acorde (pode ser em qualquer ordem).' : 'Toque uma casa em cada corda que soa. Toque de novo para tirar. Corda sem nada marcado não toca (×). Para corda solta, marque "solta".'}</p>
        ${instrumentoHTML('ac-inst')}
        <p class="ov-exp" data-exp aria-live="polite"></p>
        <div class="botoes"><button type="button" class="ar-btn ar-btn--leve" data-ouvir>${ICO('tocar', 'ico--txt ico--cheio')} Ouvir o meu</button><button type="button" class="ar-btn" data-conferir>Conferir</button></div>
      </div>`;
      const exp = corpo.querySelector('[data-exp]');
      const tocarMeu = () => {
        const t = agora() + 0.05;
        if (tecl) [...marcadas].sort((a, b) => a - b).forEach((m, k) => piano(m, t + k * 0.02));
        else casas.forEach((c, k) => { if (c != null) corda(S.cordas[k].midi + c, t + k * 0.03, 0.25); });
      };
      corpo.querySelectorAll('[data-midi]').forEach((el) => el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const x = Number(el.dataset.midi);
        if (tecl) { marcadas.has(x) ? marcadas.delete(x) : marcadas.add(x); el.classList.toggle('alvo', marcadas.has(x)); piano(x, agora()); return; }
        const linha = el.closest('.brc-corda'), botoes = [...linha.querySelectorAll('[data-midi]')];
        const k = S.cordas.length - 1 - [...corpo.querySelectorAll('.brc-corda')].indexOf(linha); // a corda mais fina fica em cima
        const casa = botoes.indexOf(el);
        casas[k] = casas[k] === casa ? null : casa;
        botoes.forEach((b, j) => b.classList.toggle('alvo', casas[k] === j));
        if (casas[k] != null) corda(S.cordas[k].midi + casa, agora(), 0.3);
      }));
      corpo.querySelector('[data-ouvir]').addEventListener('click', tocarMeu);
      corpo.querySelector('[data-conferir]').addEventListener('click', () => {
        tentativas++;
        const certo = tecl
          ? marcadas.size === 3 && [...marcadas].every((m) => ac.pcs.includes(m % 12)) && new Set([...marcadas].map((m) => m % 12)).size === 3
          : casas.map((c) => (c == null ? 'x' : String(c))).join('') === ac.desenho;
        tocarMeu();
        if (certo) {
          if (tentativas === 1) certos++;
          exp.innerHTML = `<b class="ok">Isso, é o ${esc(ac.id)}!</b>`;
          i++; placar();
          return depois(1500, () => (i < TOT ? rodada() : acabar()));
        }
        if (tentativas >= 2) {
          // mostra o certo e toca
          if (tecl) {
            // a tecla mais grave de cada nota do acorde
            marcadas.clear();
            ac.pcs.forEach((pc) => { for (let m = S.de; m <= S.ate; m++) if (m % 12 === pc) { marcadas.add(m); break; } });
            corpo.querySelectorAll('[data-midi]').forEach((el) => el.classList.toggle('alvo', marcadas.has(Number(el.dataset.midi))));
          }
          else {
            [...ac.desenho].forEach((ch, k) => { casas[k] = ch === 'x' ? null : Number(ch); });
            corpo.querySelectorAll('.brc-corda').forEach((linha, idx) => { const k = S.cordas.length - 1 - idx; [...linha.querySelectorAll('[data-midi]')].forEach((b, j) => b.classList.toggle('alvo', casas[k] === j)); });
          }
          depois(200, tocarMeu);
          exp.innerHTML = `<b class="nok">O ${esc(ac.id)} é assim.</b> Ouça e veja onde ficam os dedos.`;
          i++; placar();
          return depois(3500, () => (i < TOT ? rodada() : acabar()));
        }
        SOM.errado();
        exp.innerHTML = `<b class="nok">Ainda não.</b> Ouça o seu e compare. Você tem mais uma tentativa.`;
      });
    };
    const acabar = () => {
      const estrelas = certos >= TOT ? 3 : certos >= TOT - 2 ? 2 : certos >= 2 ? 1 : 0;
      const novo = registrar('acorde', certos, { total: TOT, estrelas });
      fim({ id: 'acorde', grande: `${certos}/${TOT}`, frase: 'acordes montados de primeira.', estrelas, novo: novo && certos > 0 });
    };
    parar = limparTimers;
    rodada();
  }

  const JOGOS = { memoria, ritmo: () => ritmo(), relampago, ouvido, genius, batida: () => ritmo(BATIDA()), linha: () => ritmo(LINHA()), guiado, groove, microfone: microfoneTempo, ouvir, acorde };
  // Delegado: o botão do desafio da semana é trocado depois de cada partida.
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-arcade]'); if (b && !palco.contains(b)) abrir(b.dataset.arcade); });
  mostrarRecordes();
})();
