// Sons reais da área do aluno: gravações de instrumentos de verdade (public/sons, ver CREDITOS.md).
// Cada aluno baixa só o banco do instrumento dele, uma vez (o app guarda para usar sem internet).
// Os outros bancos (piano para as melodias, bateria para os acompanhamentos) só baixam quando algum jogo pede.
// Enquanto um banco não chegou, SONS.nota e SONS.peca devolvem false, e quem chamou toca o som gerado de antes.
//
//   SONS.nota(ctx, midi, quando, { vol, dur, banco })  toca uma nota (afinada a partir da gravação mais perto)
//   SONS.peca(ctx, 'caixa', quando, { vol })           peça da bateria: bumbo, caixa, chimbal, chimbal_aberto, prato, conducao, tom, surdo
//   SONS.banco / SONS.melodia                          banco do instrumento do aluno / banco das melodias
(() => {
  const MOD = document.body?.dataset.modulo || '';
  const INSTRUMENTO = { violao: 'violao', guitarra: 'guitarra', baixo: 'baixo', teclado: 'piano', bateria: 'piano' };
  const banco = INSTRUMENTO[MOD] || 'piano';
  const melodia = MOD === 'violao' || MOD === 'guitarra' ? banco : 'piano'; // o baixo é grave demais para melodia
  const PRIMEIRO = MOD === 'bateria' ? ['bateria'] : [banco];
  // Safari (iPhone) decodifica AAC sempre; Ogg Opus nem sempre. Os outros preferem Opus, que é menor.
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.vendor || '').includes('Apple');
  let formato = (() => { try { return !apple && new Audio().canPlayType('audio/ogg; codecs="opus"') ? 'ogg' : 'm4a'; } catch { return 'm4a'; } })();

  let manifesto = null;
  const bancos = {}; // nome -> { notas: [{ midi, cents, buf }], pecas: { nome: buf }, estado }
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let dec = null;
  const decodificar = (dados) => new Promise((ok, erro) => {
    dec ||= new Off(1, 1, 44100);
    const p = dec.decodeAudioData(dados, ok, erro); // Safari antigo só aceita callbacks
    if (p?.then) p.then(ok, erro);
  });
  const baixar = async (caminho) => {
    const r = await fetch(`/sons/${caminho}.${formato}`);
    if (!r.ok) throw new Error(r.status);
    try { return await decodificar(await r.arrayBuffer()); } catch (e) {
      if (formato === 'm4a') throw e;
      formato = 'm4a'; // o navegador disse que tocava Opus, mas não decodificou: vai de AAC
      return decodificar(await (await fetch(`/sons/${caminho}.m4a`)).arrayBuffer());
    }
  };

  function carregar(nome) {
    if (bancos[nome]) return bancos[nome].pronto;
    const b = (bancos[nome] = { notas: [], pecas: {} });
    b.pronto = (async () => {
      manifesto ||= await (await fetch('/sons/bancos.json')).json();
      const m = manifesto[nome];
      if (!m) return;
      const tarefas = m.notas
        ? Object.entries(m.notas).map(([midi, cents]) => async () => { const buf = await baixar(`${nome}/${midi}`); b.notas.push({ midi: Number(midi), cents, buf }); b.notas.sort((x, y) => x.midi - y.midi); })
        : m.pecas.filter((p) => p !== 'bumbo' /* gerado: bumbo808 */).map((p) => async () => { b.pecas[p] = await baixar(`${nome}/${p}`); });
      // de 4 em 4, para não travar o celular
      const fila = [...tarefas];
      await Promise.all(Array.from({ length: 4 }, async () => { while (fila.length) { try { await fila.shift()(); } catch { /* um arquivo falhou: o resto toca */ } } }));
    })().catch(() => {});
    return b.pronto;
  }

  // Saída com um pouco de ambiente (sala), uma por contexto de áudio.
  const saidas = new WeakMap();
  function saida(ctx, quanto) {
    let s = saidas.get(ctx);
    if (!s) {
      const sr = ctx.sampleRate, n = Math.floor(sr * 1.6), ir = ctx.createBuffer(2, n, sr);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2.6 * Math.exp(-3.2 * i / n); }
      const conv = ctx.createConvolver(); conv.buffer = ir;
      const volta = ctx.createGain(); volta.gain.value = 0.5;
      conv.connect(volta).connect(ctx.destination);
      s = { conv };
      saidas.set(ctx, s);
    }
    return (no) => {
      no.connect(ctx.destination);
      if (quanto > 0) { const envio = ctx.createGain(); envio.gain.value = quanto; no.connect(envio).connect(s.conv); }
    };
  }
  const AMBIENTE = { piano: 0.22, violao: 0.2, guitarra: 0.16, baixo: 0.06, bateria: 0.08 };

  function nota(ctx, midi, quando, { vol = 1, dur = 0, banco: nome = banco } = {}) {
    try {
      const b = bancos[nome];
      if (!b) { carregar(nome); return false; }
      if (!b.notas.length) return false;
      // a gravação mais perto (empate: a de baixo, que afinada para cima soa mais natural)
      let melhor = b.notas[0];
      for (const x of b.notas) if (Math.abs(x.midi - midi) < Math.abs(melhor.midi - midi)) melhor = x;
      if (Math.abs(melhor.midi - midi) > 7) return false; // fora do alcance do instrumento: deixa o som gerado
      const t = Math.max(quando ?? ctx.currentTime, ctx.currentTime);
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = melhor.buf;
      s.playbackRate.value = 2 ** ((midi - melhor.midi - melhor.cents / 100) / 12);
      g.gain.value = vol;
      s.connect(g);
      saida(ctx, AMBIENTE[nome] ?? 0.15)(g);
      s.start(t);
      if (dur > 0) { g.gain.setValueAtTime(vol, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.15); s.stop(t + dur + 0.2); } // stop só depois do start
      return true;
    } catch { return false; }
  }

  const APELIDOS = { chimbal_fechado: 'chimbal', hihat: 'chimbal', crash: 'prato', ride: 'conducao', kick: 'bumbo', snare: 'caixa' };
  // Bumbo fechado, estilo 808 (pedido do Prof Robson: a gravação soava como um tom). Gerado, então não espera o banco.
  function bumbo808(ctx, t, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(50, t + 0.06);
    g.gain.setValueAtTime(0.95 * vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.32);
    const c = ctx.createOscillator(), gc = ctx.createGain(); // o estalo do batedor na pele
    c.type = 'triangle'; c.frequency.setValueAtTime(1500, t); c.frequency.exponentialRampToValueAtTime(200, t + 0.012);
    gc.gain.setValueAtTime(0.35 * vol, t); gc.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
    c.connect(gc).connect(ctx.destination); c.start(t); c.stop(t + 0.02);
  }
  function peca(ctx, nome, quando, { vol = 1 } = {}) {
    try {
      if ((APELIDOS[nome] || nome) === 'bumbo') { bumbo808(ctx, Math.max(quando ?? ctx.currentTime, ctx.currentTime), vol); return true; }
      const b = bancos.bateria;
      if (!b) { carregar('bateria'); return false; }
      const buf = b.pecas[APELIDOS[nome] || nome];
      if (!buf) return false;
      const t = Math.max(quando ?? ctx.currentTime, ctx.currentTime);
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = buf; g.gain.value = vol;
      s.connect(g);
      saida(ctx, AMBIENTE.bateria)(g);
      s.start(t);
      return true;
    } catch { return false; }
  }

  window.SONS = { nota, peca, carregar, banco, melodia, pronto: (nome) => Boolean(bancos[nome]?.notas.length || Object.keys(bancos[nome]?.pecas || {}).length) };
  // Começa a baixar o banco do aluno logo que a página fica quieta, ou no primeiro toque.
  const comecar = () => PRIMEIRO.forEach(carregar);
  addEventListener('pointerdown', comecar, { once: true, capture: true });
  if ('requestIdleCallback' in window) requestIdleCallback(comecar, { timeout: 2500 }); else setTimeout(comecar, 1200);
})();
