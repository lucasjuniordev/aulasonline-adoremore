// Confere o acorde: o aluno toca no instrumento de verdade e o app diz que acorde ouviu.
// Nada é gravado: o som do microfone vira, a cada 80 ms, a força de cada uma das 12 notas (croma),
// e o croma é comparado com os acordes (tríades maiores e menores e acordes com quinta, os "power chords").
// As funções de cálculo ficam em window.ACORDE para o teste conferir com gravações de verdade.
(() => {
  const PC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const PT = ['Dó', 'Dó#', 'Ré', 'Ré#', 'Mi', 'Fá', 'Fá#', 'Sol', 'Sol#', 'Lá', 'Lá#', 'Si'];
  const BEMOL = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#' };

  // Notas de um acorde pela cifra: C, Am, F#m, Bb, E5 (com quinta, sem terça).
  function notasDe(cifra) {
    const m = /^([A-G](?:#|b)?)(m|5)?$/.exec(cifra);
    if (!m) return null;
    const r = PC.indexOf(BEMOL[m[1]] || m[1]);
    if (r < 0) return null;
    const tipo = m[2] === 'm' ? 'menor' : m[2] === '5' ? 'quinta' : 'maior';
    const tons = tipo === 'quinta' ? [r, (r + 7) % 12] : [r, (r + (tipo === 'menor' ? 3 : 4)) % 12, (r + 7) % 12];
    return { raiz: r, tipo, tons, terca: tipo === 'quinta' ? [(r + 3) % 12, (r + 4) % 12] : [] };
  }
  const TODOS = PC.flatMap((n) => [n, `${n}m`]);

  // Croma a partir do espectro em dB (getFloatFrequencyData): só os picos, entre 60 e 1400 Hz.
  function croma(db, sr, n) {
    const bin = sr / n, lo = Math.max(2, Math.floor(60 / bin)), hi = Math.min(db.length - 2, Math.ceil(1400 / bin));
    let max = -Infinity;
    for (let i = lo; i < hi; i++) if (db[i] > max) max = db[i];
    // os picos do espectro, com a frequência afinada entre os bins
    const picos = [];
    for (let i = lo; i < hi; i++) {
      const v = db[i];
      if (v < max - 42 || v <= db[i - 1] || v < db[i + 1]) continue;
      const a = db[i - 1], d = db[i + 1], den = a - 2 * v + d;
      picos.push({ f: (i + (den ? 0.5 * (a - d) / den : 0)) * bin, v });
    }
    const c = new Array(12).fill(0);
    let grave = null;
    for (const pk of picos) {
      const m = 69 + 12 * Math.log2(pk.f / 440), r = Math.round(m);
      if (Math.abs(m - r) > 0.3) continue;
      // harmônico (2x, 3x, 4x, 5x) de uma nota mais grave e mais forte? É mais "cor" do que nota: pesa menos.
      const harmonico = picos.some((q) => q.f < pk.f * 0.6 && q.v > pk.v - 6 && [2, 3, 4, 5].some((h) => Math.abs(1200 * Math.log2(pk.f / (q.f * h))) < 30));
      // os agudos são mais harmônicos que notas: pesam menos
      c[((r % 12) + 12) % 12] += 10 ** ((pk.v - max) / 20) * (pk.f < 330 ? 1 : Math.sqrt(330 / pk.f)) * (harmonico ? 0.45 : 1);
      if (grave === null && pk.v > max - 28) grave = ((r % 12) + 12) % 12;
    }
    const s = c.reduce((x, y) => x + y, 0) || 1;
    return { c: c.map((x) => x / s), grave };
  }

  function pontos(cr, cifra) {
    const a = notasDe(cifra);
    if (!a) return -Infinity;
    const [r, t3, t5] = a.tipo === 'quinta' ? [a.tons[0], null, a.tons[1]] : a.tons;
    let p = cr.c[r] + cr.c[t5] * 0.85 + (t3 !== null ? cr.c[t3] : 0);
    const fora = cr.c.reduce((s, v, i) => (a.tons.includes(i) ? s : s + v), 0);
    p -= 0.7 * fora;
    if (a.tipo === 'quinta') p += 0.32 - 1.2 * Math.max(...a.terca.map((i) => cr.c[i])); // sem terça soando
    if (cr.grave === r) p += 0.18;
    return p;
  }
  // O acorde mais provável (entre as opções, ou todas as tríades) e a pontuação de cada um.
  function reconhecer(cr, opcoes = TODOS) {
    const lista = opcoes.map((cifra) => ({ cifra, p: pontos(cr, cifra) })).sort((x, y) => y.p - x.p);
    return { cifra: lista[0].cifra, p: lista[0].p, lista };
  }
  const nomeDe = (cifra) => { const a = notasDe(cifra); return a ? `${PT[a.raiz]}${a.tipo === 'menor' ? ' menor' : a.tipo === 'quinta' ? ' com quinta' : ' maior'}` : cifra; };
  window.ACORDE = { notasDe, croma, reconhecer, nomeDe, TODOS };

  // ---------- Tela ----------
  const sec = document.querySelector('[data-confere]');
  if (!sec) return;
  const opcoes = [...sec.querySelectorAll('input[name="confere-acorde"]')];
  const listaModulo = opcoes.map((o) => o.value);
  const candidatos = [...new Set([...listaModulo, ...TODOS])];
  const elOuvi = sec.querySelector('[data-ouvi]'), elEstado = sec.querySelector('[data-estado]'), barras = [...sec.querySelectorAll('[data-pc]')];
  const botao = sec.querySelector('[data-confere-ligar]'), caixa = sec.querySelector('.confere');
  let acertos = 0;
  const alvo = () => opcoes.find((o) => o.checked)?.value;
  const marcarAlvo = () => { const a = notasDe(alvo()); barras.forEach((b) => b.classList.toggle('alvo', Boolean(a?.tons.includes(Number(b.dataset.pc))))); caixa.classList.remove('certo'); elOuvi.textContent = '…'; acertos = 0; };
  opcoes.forEach((o) => o.addEventListener('change', marcarAlvo));
  marcarAlvo();

  let ctx = null, stream = null, timer = null, analyser = null, media = null, ativos = 0, silencio = 0, antes = 0;
  const desligar = () => {
    clearInterval(timer); timer = null;
    stream?.getTracks().forEach((t) => t.stop()); stream = null;
    window.sessaoAudio?.('playback'); window.USO?.desliga('confere');
    botao.textContent = 'Conferir no instrumento'; caixa.hidden = true;
  };
  botao.addEventListener('click', async () => {
    if (timer) { desligar(); return; }
    try {
      window.sessaoAudio?.('auto');
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch { caixa.hidden = false; elEstado.textContent = 'Sem permissão para o microfone. Libere nas configurações do navegador.'; return; }
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') await ctx.resume();
    analyser = ctx.createAnalyser(); analyser.fftSize = 16384; analyser.smoothingTimeConstant = 0;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const db = new Float32Array(analyser.frequencyBinCount), tempo = new Float32Array(2048);
    media = null; ativos = 0; acertos = 0;
    caixa.hidden = false;
    botao.textContent = 'Desligar o microfone'; elEstado.textContent = 'Toque o acorde, deixando o som soar.';
    window.USO?.liga('confere');
    timer = setInterval(() => {
      analyser.getFloatTimeDomainData(tempo);
      let soma = 0; for (const x of tempo) soma += x * x;
      const nivel = Math.sqrt(soma / tempo.length);
      if (nivel < 0.008) {
        if (++silencio > 8) { media = null; ativos = 0; acertos = 0; }
        antes = nivel;
        return;
      }
      silencio = 0;
      // batida nova (o volume pulou): começa a ouvir de novo
      if (nivel > 0.02 && nivel > antes * 1.8) { media = null; ativos = 0; acertos = 0; }
      antes = nivel;
      // o acorde é julgado no ataque, nos primeiros ~0,8 s: depois disso as cordas graves somem antes das agudas
      if (ativos >= 10) return;
      analyser.getFloatFrequencyData(db);
      const cr = croma(db, ctx.sampleRate, analyser.fftSize);
      media = media ? { c: media.c.map((v, i) => v * 0.6 + cr.c[i] * 0.4), grave: cr.grave ?? media.grave } : cr;
      barras.forEach((b) => b.style.setProperty('--h', `${Math.round(Math.min(1, media.c[Number(b.dataset.pc)] * 2.5) * 100)}%`));
      if (++ativos < 3) return;
      const r = reconhecer(media, candidatos);
      elOuvi.textContent = r.cifra;
      const quer = alvo();
      acertos = r.cifra === quer ? acertos + 1 : 0;
      caixa.classList.toggle('certo', acertos >= 3);
      if (acertos >= 3) ativos = 10; // já deu: segura o resultado até a próxima batida
      elEstado.textContent = acertos >= 3 ? `Isso! Saiu um ${quer} (${nomeDe(quer)}).` : r.cifra === quer ? 'Quase lá: deixe soar…' : `Ouvi ${nomeDe(r.cifra)}. Confira os dedos e toque de novo.`;
    }, 80);
  });
  addEventListener('pagehide', () => { if (timer) desligar(); });
})();
