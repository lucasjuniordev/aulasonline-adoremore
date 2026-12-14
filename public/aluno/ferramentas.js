// Ferramentas da área do aluno: afinador (microfone), metrônomo e teclado virtual. Tudo roda no navegador, com Web Audio.
(() => {
  let ctx = null;
  const audio = () => {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  const NOMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const PT = { C: 'Dó', 'C#': 'Dó#', D: 'Ré', 'D#': 'Ré#', E: 'Mi', F: 'Fá', 'F#': 'Fá#', G: 'Sol', 'G#': 'Sol#', A: 'Lá', 'A#': 'Lá#', B: 'Si' };
  const midiDe = (nota) => {
    const m = /^([A-G]#?)(-?\d)$/.exec(nota);
    return 12 * (Number(m[2]) + 1) + NOMES.indexOf(m[1]);
  };
  const freqDe = (midi) => 440 * 2 ** ((midi - 69) / 12);

  // Nota: a gravação do instrumento (sons.js) ou, enquanto ela não chegou, triângulo com um pouco de seno.
  function tocar(freq, dur = 2, banco = window.SONS?.banco) {
    const a = audio(), t = a.currentTime;
    if (window.SONS?.nota(a, Math.round(69 + 12 * Math.log2(freq / 440)), t, { dur, banco })) return;
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(a.destination);
    for (const [tipo, mult, vol] of [['triangle', 1, 1], ['sine', 2, 0.25]]) {
      const o = a.createOscillator(), v = a.createGain();
      o.type = tipo; o.frequency.value = freq * mult; v.gain.value = vol;
      o.connect(v).connect(g); o.start(t); o.stop(t + dur + 0.05);
    }
  }

  // Clique de metrônomo (mais agudo e forte no tempo 1).
  const clique = (t, forte) => {
    const a = audio(), o = a.createOscillator(), g = a.createGain();
    o.frequency.value = forte ? 1600 : 1000;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(forte ? 0.9 : 0.5, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.06);
  };
  // Relógio de batidas: chama cada(n, tempoDoAudio) em cada batida, com antecedência (agenda o som certinho).
  function relogio(bpmDe, cada) {
    let proximo = 0, n = 0, timer = null;
    return {
      ligar() { proximo = audio().currentTime + 0.08; n = 0; timer = setInterval(() => { while (proximo < audio().currentTime + 0.12) { cada(n++, proximo); proximo += 60 / bpmDe(); } }, 25); },
      desligar() { clearInterval(timer); timer = null; },
      get ligado() { return Boolean(timer); },
    };
  }
  // Mostra algo na tela na hora exata em que o som toca.
  const naHora = (t, fn) => setTimeout(fn, Math.max(0, (t - audio().currentTime) * 1000));

  // ---------- Afinador ----------
  const af = document.getElementById('afinador');
  if (af) {
    const cordas = JSON.parse(af.dataset.cordas).map(([nota, nome, n]) => ({ nota, nome, n, midi: midiDe(nota) }));
    const minHz = freqDe(Math.min(...cordas.map((c) => c.midi))) * 0.75;
    const box = af.querySelector('.afinador'), elNota = af.querySelector('[data-nota]'), elFreq = af.querySelector('[data-freq]');
    const ponteiro = af.querySelector('[data-ponteiro]'), elCents = af.querySelector('[data-cents]'), botao = af.querySelector('[data-ligar]');
    const botoes = [...af.querySelectorAll('[data-tocar]')];
    botoes.forEach((b) => b.addEventListener('click', () => {
      tocar(freqDe(midiDe(b.dataset.tocar)), 2.5);
      b.classList.add('tocando'); setTimeout(() => b.classList.remove('tocando'), 600);
    }));
    let stream = null, timer = null, leituras = [];

    // Autocorrelação: acha o período que mais se repete no sinal. Só procura entre minHz e 1200 Hz.
    function frequencia(buf, sr) {
      let rms = 0;
      for (const x of buf) rms += x * x;
      if (Math.sqrt(rms / buf.length) < 0.012) return -1; // silêncio
      const minLag = Math.floor(sr / 1200), maxLag = Math.min(buf.length - 1, Math.ceil(sr / minHz));
      const c = new Float32Array(maxLag + 2);
      for (let lag = minLag; lag <= maxLag + 1; lag++) {
        let s = 0;
        for (let j = 0; j < buf.length - lag; j++) s += buf[j] * buf[j + lag];
        c[lag] = s / (buf.length - lag);
      }
      let d = minLag;
      while (d < maxLag && c[d] > c[d + 1]) d++; // passa da primeira descida
      let melhor = -1, pos = -1;
      for (let i = d; i <= maxLag; i++) if (c[i] > melhor) { melhor = c[i]; pos = i; }
      if (pos < 1 || melhor <= 0) return -1;
      const a = (c[pos - 1] + c[pos + 1] - 2 * c[pos]) / 2, b = (c[pos + 1] - c[pos - 1]) / 2;
      return sr / (a ? pos - b / (2 * a) : pos);
    }

    function mostrar(hz) {
      if (hz < 0) return;
      leituras.push(hz); if (leituras.length > 5) leituras.shift();
      const med = [...leituras].sort((x, y) => x - y)[Math.floor(leituras.length / 2)];
      const midiReal = 69 + 12 * Math.log2(med / 440);
      // A corda mais perto do que está tocando vira o alvo; fora das cordas, vale a nota mais perto.
      const alvo = cordas.reduce((m, c) => (Math.abs(c.midi - midiReal) < Math.abs(m.midi - midiReal) ? c : m));
      const ref = Math.abs(alvo.midi - midiReal) < 1.5 ? alvo.midi : Math.round(midiReal);
      const cents = Math.round((midiReal - ref) * 100);
      const nome = NOMES[((ref % 12) + 12) % 12];
      elNota.textContent = PT[nome];
      elFreq.textContent = `${med.toFixed(1)} Hz${ref === alvo.midi ? `, ${alvo.n} corda` : ''}`;
      const lim = Math.max(-50, Math.min(50, cents));
      ponteiro.style.left = `${50 + lim}%`;
      elCents.textContent = Math.abs(cents) <= 5 ? 'afinada' : cents > 0 ? `+${cents}` : `${cents}`;
      box.classList.toggle('afinada', Math.abs(cents) <= 5);
      botoes.forEach((b) => b.classList.toggle('alvo', ref === alvo.midi && b.dataset.tocar === alvo.nota));
    }

    botao.addEventListener('click', async () => {
      if (stream) { // desligar
        stream.getTracks().forEach((t) => t.stop()); stream = null; clearInterval(timer); window.sessaoAudio?.('playback');
        window.USO?.desliga('afinador');
        box.classList.remove('ativo', 'afinada'); botao.textContent = 'Ligar o microfone'; elFreq.textContent = 'Toque em Ligar';
        botoes.forEach((b) => b.classList.remove('alvo'));
        return;
      }
      try {
        window.sessaoAudio?.('auto');
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      } catch {
        elFreq.textContent = 'Sem acesso ao microfone. Libere nas permissões do navegador.';
        return;
      }
      const a = audio();
      const an = a.createAnalyser(); an.fftSize = 4096;
      a.createMediaStreamSource(stream).connect(an);
      const buf = new Float32Array(an.fftSize);
      box.classList.add('ativo'); botao.textContent = 'Desligar o microfone'; elFreq.textContent = 'Toque uma corda solta';
      window.USO?.liga('afinador');
      leituras = [];
      timer = setInterval(() => { an.getFloatTimeDomainData(buf); mostrar(frequencia(buf, a.sampleRate)); }, 120);
    });
  }

  // ---------- Metrônomo ----------
  const me = document.querySelector('[data-metro]');
  if (me) {
    const elBpm = me.querySelector('[data-bpm]'), faixa = me.querySelector('[data-faixa]'), comp = me.querySelector('[data-compasso]');
    const tempos = me.querySelector('[data-tempos]'), play = me.querySelector('[data-play]');
    let bpm = 60, rodando = false, proximo = 0, tempo = 0, timer = null, fila = [], raf = 0;
    const desenhar = () => { tempos.innerHTML = '<span></span>'.repeat(Number(comp.value)); };
    const setBpm = (v) => { bpm = Math.max(40, Math.min(200, Math.round(v))); elBpm.textContent = bpm; faixa.value = bpm; };
    desenhar();
    comp.addEventListener('change', () => { desenhar(); tempo = 0; });
    faixa.addEventListener('input', () => setBpm(faixa.value));
    me.querySelector('[data-menos]').addEventListener('click', () => setBpm(bpm - 1));
    me.querySelector('[data-mais]').addEventListener('click', () => setBpm(bpm + 1));
    let toques = [];
    me.querySelector('[data-bater]').addEventListener('click', () => {
      const agora = performance.now();
      toques = toques.filter((t) => agora - t < 2500); toques.push(agora);
      if (toques.length >= 2) setBpm(60000 / ((toques.at(-1) - toques[0]) / (toques.length - 1)));
    });
    const agendar = () => {
      const a = audio();
      while (proximo < a.currentTime + 0.12) {
        clique(proximo, tempo === 0);
        fila.push([proximo, tempo]);
        proximo += 60 / bpm; tempo = (tempo + 1) % Number(comp.value);
      }
    };
    const animar = () => {
      const t = audio().currentTime;
      while (fila.length && fila[0][0] <= t) {
        const [, n] = fila.shift();
        [...tempos.children].forEach((s, i) => s.classList.toggle('on', i === n));
      }
      raf = requestAnimationFrame(animar);
    };
    play.addEventListener('click', () => {
      rodando = !rodando;
      if (rodando) {
        proximo = audio().currentTime + 0.06; tempo = 0; fila = [];
        timer = setInterval(agendar, 25); agendar(); raf = requestAnimationFrame(animar);
        play.textContent = 'Parar';
        window.USO?.liga('metronomo');
      } else {
        clearInterval(timer); cancelAnimationFrame(raf);
        window.USO?.desliga('metronomo');
        [...tempos.children].forEach((s) => s.classList.remove('on'));
        play.textContent = 'Começar';
      }
    });
  }

  // ---------- Teclado virtual (Dó 4 a Dó 6) ----------
  const pi = document.querySelector('[data-piano]');
  if (pi) {
    const brancas = [];
    for (let m = midiDe('C4'); m <= midiDe('C6'); m++) {
      const nome = NOMES[m % 12];
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.midi = m;
      b.setAttribute('aria-label', `${PT[nome]} ${Math.floor(m / 12) - 1}`);
      if (nome.includes('#')) { b.className = 'preta'; b.dataset.depois = brancas.length; }
      else { b.textContent = nome === 'C' ? `Dó${Math.floor(m / 12) - 1}` : PT[nome]; brancas.push(b); }
      pi.append(b);
    }
    const posicionar = () => {
      const w = pi.scrollWidth / brancas.length;
      pi.querySelectorAll('.preta').forEach((b) => { b.style.left = `${Number(b.dataset.depois) * w - 13}px`; });
    };
    posicionar(); addEventListener('resize', posicionar);
    // nome, cifra e oitava da tecla tocada
    const infoPiano = document.querySelector('[data-info-piano]');
    const LETRA = { C: 'C', 'C#': 'C#', D: 'D', 'D#': 'D#', E: 'E', F: 'F', 'F#': 'F#', G: 'G', 'G#': 'G#', A: 'A', 'A#': 'A#', B: 'B' };
    const BEM = { 'C#': 'Ré♭ (D♭)', 'D#': 'Mi♭ (E♭)', 'F#': 'Sol♭ (G♭)', 'G#': 'Lá♭ (A♭)', 'A#': 'Si♭ (B♭)' };
    const mostrar = (m) => { if (!infoPiano) return; const n = NOMES[m % 12]; infoPiano.textContent = `${PT[n]} (${LETRA[n]}), oitava ${Math.floor(m / 12) - 1}${BEM[n] ? `. Também se chama ${BEM[n]}` : ''}`; };
    pi.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      e.preventDefault();
      tocar(freqDe(Number(b.dataset.midi)), 1.8, 'piano');
      mostrar(Number(b.dataset.midi));
      b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 250);
    });
    pi.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.midi) { e.preventDefault(); tocar(freqDe(Number(e.target.dataset.midi)), 1.8, 'piano'); mostrar(Number(e.target.dataset.midi)); }
    });
  }

  // ---------- Troca de acordes ----------
  const tr = document.querySelector('[data-troca]');
  if (tr) {
    const elAgora = tr.querySelector('[data-agora]'), elDepois = tr.querySelector('[data-depois]'), elDes = tr.querySelector('[data-desenho]');
    const tempos = tr.querySelector('[data-tempos-troca]'), botao = tr.querySelector('[data-troca-play]');
    const bpmSel = tr.querySelector('[data-bpm-troca]'), batSel = tr.querySelector('[data-batidas]'), alea = tr.querySelector('[data-aleatorio]');
    let seq = [], atual = null, prox = null;
    const escolhidos = () => [...tr.querySelectorAll('.escolhas input:checked')].map((x) => x.value);
    const sortear = (menos) => { const op = seq.filter((x) => x !== menos); return op[Math.floor(Math.random() * op.length)]; };
    const seguinte = (c) => (alea.checked ? sortear(c) : seq[(seq.indexOf(c) + 1) % seq.length]);
    const desenhar = (c) => { elAgora.textContent = c; elDes.innerHTML = tr.querySelector(`[data-diag="${CSS.escape(c)}"]`)?.innerHTML || ''; };
    const rel = relogio(() => Number(bpmSel.value), (n, t) => {
      const pos = n % Number(batSel.value);
      if (pos === 0) { atual = n === 0 ? (alea.checked ? sortear(null) : seq[0]) : prox; prox = seguinte(atual); }
      const [a, d] = [atual, prox];
      clique(t, pos === 0);
      naHora(t, () => {
        if (pos === 0) { desenhar(a); elDepois.textContent = d; }
        [...tempos.children].forEach((x, k) => x.classList.toggle('on', k === pos));
      });
    });
    const parar = () => { rel.desligar(); window.USO?.desliga('troca'); botao.textContent = 'Começar'; [...tempos.children].forEach((x) => x.classList.remove('on')); };
    botao.addEventListener('click', () => {
      if (rel.ligado) return parar();
      seq = escolhidos();
      if (seq.length < 2) { elAgora.textContent = 'Escolha 2 ou mais'; elDes.innerHTML = ''; return; }
      tempos.innerHTML = '<span></span>'.repeat(Number(batSel.value));
      atual = null; prox = null;
      rel.ligar(); botao.textContent = 'Parar';
      window.USO?.liga('troca');
    });
    [batSel, bpmSel, alea, ...tr.querySelectorAll('.escolhas input')].forEach((x) => x.addEventListener('change', () => { if (rel.ligado) { parar(); } }));
  }

  // ---------- Notas e cifras ----------
  const fx = document.querySelector('.faixa--tocar');
  if (fx) {
    const saida = document.querySelector('[data-info-saida]');
    fx.querySelectorAll('[data-midi]').forEach((b) => b.addEventListener('click', () => {
      tocar(freqDe(Number(b.dataset.midi)), 1.6, window.SONS?.melodia);
      saida.textContent = b.dataset.info;
      fx.querySelectorAll('[data-midi]').forEach((x) => x.classList.toggle('on', x === b));
    }));
    // No braço: cada casa toca a nota com o som do instrumento
    document.querySelectorAll('.braco-notas [data-midi]').forEach((b) => b.addEventListener('click', () => {
      tocar(freqDe(Number(b.dataset.midi)), 1.6, window.SONS?.banco);
      saida.textContent = b.dataset.info;
      document.querySelectorAll('.braco-notas [data-midi], .faixa--tocar [data-midi]').forEach((x) => x.classList.toggle('on', x === b));
    }));
  }

  // ---------- Abas (ferramentas que viraram uma só): trocar de aba para o que estava tocando ----------
  document.querySelectorAll('[data-modos]').forEach((sec) => {
    const abas = [...sec.querySelectorAll('[role="tab"]')], paineis = [...sec.querySelectorAll('[role="tabpanel"]')];
    const escolher = (i, foco) => {
      paineis.forEach((p, k) => {
        if (k !== i && !p.hidden) p.querySelectorAll('[data-play], [data-troca-play], [data-groove-play]').forEach((b) => { if (b.textContent.trim() === 'Parar') b.click(); });
        p.hidden = k !== i;
      });
      abas.forEach((a, k) => { a.setAttribute('aria-selected', String(k === i)); a.tabIndex = k === i ? 0 : -1; });
      if (foco) abas[i].focus();
    };
    abas.forEach((a, i) => {
      a.addEventListener('click', () => escolher(i));
      a.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); escolher((i + d + abas.length) % abas.length, true); } });
    });
    if (location.hash && sec.querySelector(location.hash.replace(/[^#\w-]/g, ''))) escolher(paineis.findIndex((p) => p.querySelector(location.hash)));
  });

  // ---------- Groove (bateria): 8 passos por compasso, chimbal, caixa e bumbo ----------
  const gr = document.querySelector('[data-groove]');
  if (gr) {
    const PRONTOS = {
      basico: { chimbal: [0, 1, 2, 3, 4, 5, 6, 7], caixa: [2, 6], bumbo: [0, 4] },
      chimbal: { chimbal: [0, 1, 2, 3, 4, 5, 6, 7], caixa: [], bumbo: [] },
      bumbo: { chimbal: [0, 1, 2, 3, 4, 5, 6, 7], caixa: [2, 6], bumbo: [0, 4, 5] },
      limpar: { chimbal: [], caixa: [], bumbo: [] },
    };
    const passos = [...gr.querySelectorAll('.groove__passo')];
    const aplicar = (nome) => passos.forEach((b) => b.setAttribute('aria-pressed', String(PRONTOS[nome][b.dataset.peca].includes(Number(b.dataset.passo)))));
    aplicar('basico');
    passos.forEach((b) => b.addEventListener('click', () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'))));
    gr.querySelector('[data-groove-preset]').addEventListener('change', (e) => aplicar(e.target.value));
    let ruido = null;
    const barulho = () => {
      if (ruido) return ruido;
      const a = audio(), buf = a.createBuffer(1, a.sampleRate * 0.5, a.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return (ruido = buf);
    };
    const SONS = {
      chimbal(t) { const a = audio(), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = barulho(); f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); s.connect(f).connect(g).connect(a.destination); s.start(t); s.stop(t + 0.06); },
      caixa(t) {
        const a = audio(), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = barulho(); f.type = 'bandpass'; f.frequency.value = 1800; g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); s.connect(f).connect(g).connect(a.destination); s.start(t); s.stop(t + 0.2);
        const o = a.createOscillator(), go = a.createGain(); o.frequency.value = 190; go.gain.setValueAtTime(0.5, t); go.gain.exponentialRampToValueAtTime(0.0001, t + 0.1); o.connect(go).connect(a.destination); o.start(t); o.stop(t + 0.11);
      },
      bumbo(t) { const a = audio(), o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.15); g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.36); },
    };
    // Bateria gravada (sons.js) quando o banco já chegou.
    for (const k of Object.keys(SONS)) { const gerado = SONS[k]; SONS[k] = (t) => { if (!window.SONS?.peca(audio(), k, t)) gerado(t); }; }
    const bpm = gr.querySelector('[data-groove-bpm]'), play = document.querySelector('[data-groove-play]');
    // Cada passo é uma colcheia: duas por batida do metrônomo.
    const rel = relogio(() => Number(bpm.value) * 2, (n, t) => {
      const passo = n % 8;
      passos.filter((b) => Number(b.dataset.passo) === passo && b.getAttribute('aria-pressed') === 'true').forEach((b) => SONS[b.dataset.peca](t));
      naHora(t, () => gr.querySelectorAll('[data-passo]').forEach((b) => b.classList.toggle('agora', Number(b.dataset.passo) === passo)));
    });
    play.addEventListener('click', () => {
      if (rel.ligado) { rel.desligar(); window.USO?.desliga('groove'); play.textContent = 'Começar'; gr.querySelectorAll('.agora').forEach((b) => b.classList.remove('agora')); return; }
      rel.ligar(); play.textContent = 'Parar';
      window.USO?.liga('groove');
    });
  }
})();
