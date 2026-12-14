// Biblioteca dos jogos: os geradores de pergunta (letras, sustenidos, ritmo/melodia/harmonia, cordas, casas, peças),
// o desenho das cordas e um som curto de nota. A trilha (trilha.js) e o Fliperama (arcade.js) usam tudo por window.MUSICA.
// (O antigo Treino livre virou as fases da trilha, que usam estes mesmos geradores.)
(() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const sorteia = (l) => l[Math.floor(Math.random() * l.length)];
  const embaralha = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Sorteio sem repetição ("sacola"): o que saiu fica de fora até todos os itens da lista saírem.
  // Quando a sacola enche de novo, o primeiro nunca é o mesmo que acabou de sair.
  const sacolas = new Map();
  const tira = (chave, lista) => {
    const k = `${chave}:${lista.length}`;
    let s = sacolas.get(k);
    if (!s || !s.resto.length) {
      const resto = embaralha(lista.map((_, i) => i));
      if (s && resto.length > 1 && resto.at(-1) === s.ultimo) [resto[0], resto[resto.length - 1]] = [resto.at(-1), resto[0]];
      s = { resto, ultimo: s?.ultimo };
      sacolas.set(k, s);
    }
    s.ultimo = s.resto.pop();
    return lista[s.ultimo];
  };
  // Esvazia as sacolas: cada fase da trilha (ou partida) começa com todos os itens disponíveis.
  const zerarSacolas = () => sacolas.clear();

  // ---------- Sons: notas (gravação de verdade, ou som gerado enquanto ela não chega) e peças da bateria ----------
  let ctx = null;
  const audio = () => { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  const tocarEm = (midi, dt = 0, dur = 1.1) => {
    try {
      const a = audio(), t = a.currentTime + dt;
      if (window.SONS?.nota(a, midi, t, { dur, banco: window.SONS.melodia })) return;
      const o = a.createOscillator(), g = a.createGain();
      o.type = 'triangle'; o.frequency.value = 440 * 2 ** ((midi - 69) / 12);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.28, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.1);
    } catch { /* sem áudio */ }
  };
  const tocar = (midi) => tocarEm(midi);
  // Peça da bateria: a gravação, ou um som gerado parecido.
  const ruido = (a) => { const b = a.createBuffer(1, a.sampleRate * 0.6, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  const pecaEm = (peca, dt = 0) => {
    try {
      const a = audio(), t = a.currentTime + dt;
      if (window.SONS?.peca(a, peca === 'ataque' ? 'prato' : peca, t)) return;
      const g = a.createGain(); g.connect(a.destination);
      if (peca === 'bumbo' || peca === 'tom' || peca === 'surdo') {
        const o = a.createOscillator(), [f0, f1] = peca === 'bumbo' ? [150, 45] : peca === 'tom' ? [240, 150] : [160, 90];
        o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.25);
        g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4); o.connect(g); o.start(t); o.stop(t + 0.45);
        return;
      }
      const n = a.createBufferSource(), f = a.createBiquadFilter(); n.buffer = ruido(a);
      const [tipo, freq, vol, dur] = { caixa: ['bandpass', 1800, 0.7, 0.18], chimbal: ['highpass', 7000, 0.35, 0.06], ataque: ['highpass', 4500, 0.4, 1.2], conducao: ['bandpass', 6000, 0.3, 0.5] }[peca] || ['highpass', 6000, 0.3, 0.1];
      f.type = tipo; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      n.connect(f).connect(g); n.start(t); n.stop(t + dur + 0.05);
    } catch { /* sem áudio */ }
  };
  // Os sons das perguntas: número = uma nota; 'peca:x' = peça da bateria; ritmo, melodia ou harmonia = um trecho curto.
  const tocarSom = (som) => {
    if (typeof som === 'number') return tocarEm(som);
    if (som.startsWith('peca:')) return pecaEm(som.slice(5));
    const b = 0.42; // ~140 BPM em colcheias
    if (som === 'ritmo') for (let k = 0; k < 16; k++) { pecaEm('chimbal', k * b); if (k % 4 === 0) pecaEm('bumbo', k * b); if (k % 4 === 2) pecaEm('caixa', k * b); }
    if (som === 'melodia') [60, 60, 67, 67, 69, 69, 67].forEach((m, k) => tocarEm(m, k * b * 1.4, k === 6 ? 1.4 : 0.6));
    if (som === 'harmonia') [[48, 52, 55, 60], [53, 57, 60, 65], [55, 59, 62, 67], [48, 52, 55, 60]].forEach((ac, k) => ac.forEach((m) => tocarEm(m, k * 1.1, 1.2)));
  };

  // ---------- Geradores de pergunta: devolvem { p, opcoes, certa, explica, figura? } ----------
  const NAT = [['Dó', 'C'], ['Ré', 'D'], ['Mi', 'E'], ['Fá', 'F'], ['Sol', 'G'], ['Lá', 'A'], ['Si', 'B']];
  const CROM = ['Dó', 'Dó#', 'Ré', 'Ré#', 'Mi', 'Fá', 'Fá#', 'Sol', 'Sol#', 'Lá', 'Lá#', 'Si'];
  const PARES = [['Dó#', 'Ré♭'], ['Ré#', 'Mi♭'], ['Fá#', 'Sol♭'], ['Sol#', 'Lá♭'], ['Lá#', 'Si♭']];
  const opcoes = (certa, outras, n = 4) => {
    const l = embaralha([certa, ...embaralha(outras.filter((x) => x !== certa)).slice(0, n - 1)]);
    return { opcoes: l, certa: l.indexOf(certa) };
  };
  const NOME_CORDA = (nota) => ({ C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' })[nota[0]];
  // Desenho das cordas na horizontal, com uma marcada (e a casa, se tiver).
  const figuraCordas = (cordas, idx, casa = null) => {
    const n = cordas.length, H = 22 * n + 10;
    const linhas = cordas.map((c, i) => {
      const y = 16 + i * 22; // a mais grossa em cima, como na apostila
      const on = i === idx;
      return `<g><text x="4" y="${y + 4}" class="jg-num${on ? ' on' : ''}">${c[2]}</text><line x1="34" x2="300" y1="${y}" y2="${y}" class="jg-corda${on ? ' on' : ''}" style="stroke-width:${1 + (n - i) * 0.6}"/>${on && casa !== null ? (casa === 0 ? `<text x="44" y="${y - 6}" class="jg-solta">solta</text>` : `<circle cx="${34 + casa * 44 - 22}" cy="${y}" r="9" class="jg-dedo"/>`) : ''}</g>`;
    }).join('');
    const trastes = [1, 2, 3, 4, 5].map((k) => `<line x1="${34 + k * 44}" x2="${34 + k * 44}" y1="8" y2="${H - 6}" class="jg-traste"/><text x="${34 + k * 44 - 22}" y="${H + 8}" class="jg-casa">${k}</text>`).join('');
    return `<svg class="jg-figura" viewBox="0 0 304 ${H + 12}" role="img" aria-label="Corda ${cordas[idx][2]} marcada${casa ? `, casa ${casa}` : ''}"><line x1="34" x2="34" y1="8" y2="${H - 6}" class="jg-pestana"/>${trastes}${linhas}</svg>`;
  };

  // ---------- Ordem das notas e das letras ----------
  const NOMES = NAT.map((x) => x[0]), LETRAS = NAT.map((x) => x[1]);
  const REGUA = 'A Lá, B Si, C Dó, D Ré, E Mi, F Fá, G Sol';
  const roda = (l, ini, n) => Array.from({ length: n }, (_, k) => l[(ini + k) % l.length]);
  const SETE = [0, 1, 2, 3, 4, 5, 6];
  // "Depois do Mi vem…" / "Antes do Fá vem…". A nota pedida sai da mesma sacola do "Qual falta?": a fase passa por notas diferentes.
  const vizinho = (d, letra) => {
    const L = letra ? LETRAS : NOMES, i = tira(letra ? 'letra-alvo' : 'nota-alvo', SETE), certa = L[(i + d + 7) % 7];
    const pista = d > 0 ? (i === 6 ? `Depois do ${L[6]}, volta para o ${L[0]}.` : `${roda(L, (i + 6) % 7, 3).join(', ')}: depois do ${L[i]} vem o ${certa}.`)
      : (i === 0 ? `Antes do ${L[0]} vem o ${L[6]}: depois do ${L[6]}, a roda volta para o ${L[0]}.` : `${roda(L, (i + 5) % 7, 3).join(', ')}: antes do ${L[i]} vem o ${certa}.`);
    return { p: `${d > 0 ? 'Depois' : 'Antes'} ${letra ? 'da letra' : 'do'} <b>${L[i]}</b> vem…`, ...opcoes(certa, [L[(i - d + 7) % 7], L[(i + 2 * d + 7) % 7], L[i]]), explica: letra ? `${pista} Régua: ${REGUA}.` : pista };
  };
  // "Qual falta? Dó, Ré, ___, Fá"
  const falta = (letra) => {
    const L = letra ? LETRAS : NOMES, ini = tira(letra ? 'letra-alvo' : 'nota-alvo', SETE), buraco = 1 + Math.floor(Math.random() * 2);
    const seq = roda(L, ini, 4), certa = seq[buraco];
    return { p: `${letra ? 'Complete a cifra' : 'Qual nota falta?'} <b>${seq.map((x, k) => (k === buraco ? '___' : x)).join(', ')}</b>`, ...opcoes(certa, [L[(ini + buraco + 1) % 7], L[(ini + buraco + 6) % 7], L[(ini + buraco + 3) % 7]]), explica: `${seq.join(', ')}.${letra ? ` Régua: ${REGUA}.` : ''}` };
  };

  // ---------- Cordas: nome (Mi grave e Mi agudo), ordem e som ----------
  const nomeCorda = (cordas, i) => {
    const c = cordas[i], repete = cordas.filter((x) => x[1] === c[1]).length > 1;
    return repete ? `${c[1]} ${i === 0 ? 'grave' : 'agudo'}` : c[1];
  };
  const ordemCordas = (cordas) => `Da ${cordas[0][2]} para a 1ª: ${cordas.map((c) => c[0][0]).join(' ')}${cordas.length === 6 ? ' (Eu Amo Deus, Graças, Bendito Eterno)' : ''}.`;
  const PC_LETRA = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midiDe = (nome) => 12 * (Number(nome.slice(1)) + 1) + PC_LETRA[nome[0]];
  // Cordas na horizontal, cada uma tocável (a mais grossa em cima, como na apostila).
  const figuraCordasAlvo = (cordas) => {
    const n = cordas.length, H = 30 * n + 8;
    return `<svg class="jg-figura jg-alvos" viewBox="0 0 304 ${H}" role="group" aria-label="Cordas">${cordas.map((c, i) => {
      const y = 20 + i * 30;
      return `<g data-alvo="${i}" role="button" tabindex="0" aria-label="${c[2]} corda"><line x1="34" x2="300" y1="${y}" y2="${y}" class="hit" stroke-width="28"/><text x="4" y="${y + 4}" class="jg-num">${c[2]}</text><line x1="34" x2="300" y1="${y}" y2="${y}" class="jg-corda pt" style="stroke-width:${1 + (n - i) * 0.7}"/></g>`;
    }).join('')}</svg>`;
  };

  // ---------- Desenho do instrumento (fase "Partes"): cada parte é um <g data-alvo> ----------
  const g = (id, nome, corpo, extra = '') => `<g data-alvo="${id}" aria-label="${nome}"${extra}>${corpo}</g>`;
  // Trastes cada vez mais juntos (cada casa é ~5,6% menor), cabendo entre x0 e x1.
  const trastes = (x0, x1, y0, y1, n) => {
    const pos = []; let x = 0, d = 1;
    for (let k = 0; k < n; k++) { x += d; d *= 0.944; pos.push(x); }
    return pos.map((v) => { const xx = (x0 + (v / (x + d * 0.6)) * (x1 - x0)).toFixed(1); return `<line x1="${xx}" x2="${xx}" y1="${y0}" y2="${y1}" class="pt inst-traste"/>`; }).join('');
  };
  const cordasDesenho = (n, x0, x1, y0, passo) => Array.from({ length: n }, (_, k) => `<line x1="${x0}" x2="${x1}" y1="${y0 + k * passo}" y2="${y0 + k * passo}" class="inst-corda"/>`).join('');
  const CORPO_ELETRICO = 'M198 64C190 54 172 38 180 28C188 18 212 30 230 34C246 38 256 28 280 22C314 14 338 42 336 76C334 112 308 138 276 128C256 122 246 112 228 118C210 124 190 132 184 120C180 110 190 94 198 86Z';
  const SEM = ' class="sem-toque"'; // partes finas demais para o dedo: só aparecem marcadas
  function desenhoInstrumento(tipo, { toque = false, marcada = '' } = {}) {
    let partes;
    if (tipo === 'violao') {
      partes = [
        g('corpo', 'Corpo', '<ellipse cx="212" cy="75" rx="40" ry="48" class="pt inst-madeira"/><ellipse cx="282" cy="75" rx="52" ry="62" class="pt inst-madeira"/>'),
        g('cabeca', 'Cabeça', '<rect x="6" y="58" width="42" height="34" rx="7" class="pt inst-escura"/>'),
        g('tarraxas', 'Tarraxas', `<rect x="4" y="38" width="46" height="20" class="hit"/><rect x="4" y="92" width="46" height="20" class="hit"/>${[14, 27, 40].map((x) => `<circle cx="${x}" cy="50" r="5" class="pt inst-metal"/><circle cx="${x}" cy="100" r="5" class="pt inst-metal"/>`).join('')}`),
        g('braco', 'Braço', '<rect x="48" y="64" width="172" height="22" class="pt inst-escura"/>'),
        g('pestana', 'Pestana', '<rect x="47" y="63" width="5" height="24" rx="1" class="pt inst-osso"/>', SEM),
        g('trastes', 'Trastes', trastes(52, 220, 64, 86, 12), SEM),
        g('boca', 'Boca', '<circle cx="240" cy="75" r="16" class="pt inst-boca"/>'),
        g('cavalete', 'Cavalete', '<rect x="290" y="56" width="14" height="38" rx="3" class="pt inst-escura"/>'),
        g('rastilho', 'Rastilho', '<rect x="295.5" y="59" width="3.5" height="32" rx="1" class="pt inst-osso"/>', SEM),
      ];
      partes.push(`<g class="inst-cordas">${cordasDesenho(6, 20, 297, 67.5, 3)}</g>`);
    } else if (tipo === 'guitarra' || tipo === 'baixo') {
      const baixo = tipo === 'baixo', n = baixo ? 4 : 6;
      partes = [
        g('corpo', 'Corpo', `<path d="${CORPO_ELETRICO}" class="pt ${baixo ? 'inst-azul' : 'inst-vermelho'}"/>`),
        ...(baixo ? [] : [g('escudo', 'Escudo', '<path d="M204 60C206 48 222 46 240 51L270 57C280 59 284 64 284 72V98C284 113 270 122 252 120L232 117C214 114 204 102 204 90Z" class="pt inst-escudo"/>')]),
        g('cabeca', 'Cabeça', '<path d="M50 62V88H20Q6 88 6 78V66Q6 58 16 58Z" class="pt inst-clara"/>'),
        g('tarraxas', 'Tarraxas', `<rect x="4" y="36" width="48" height="22" class="hit"/>${Array.from({ length: n }, (_, k) => `<circle cx="${(baixo ? 12 : 10) + k * (baixo ? 11 : 7.4)}" cy="50" r="${baixo ? 5 : 3.6}" class="pt inst-metal"/>`).join('')}`),
        g('braco', 'Braço', '<rect x="50" y="65" width="150" height="20" class="pt inst-clara"/>'),
        g('pestana', 'Pestana', '<rect x="49" y="64" width="5" height="22" rx="1" class="pt inst-osso"/>', SEM),
        g('trastes', 'Trastes', trastes(54, 200, 65, 85, 14), SEM),
        g('captadores', 'Captadores', `<rect x="${baixo ? 212 : 210}" y="56" width="${baixo ? 52 : 60}" height="38" class="hit"/>${(baixo ? [220, 246] : [216, 236, 256]).map((x) => `<rect x="${x}" y="62" width="${baixo ? 12 : 9}" height="26" rx="3" class="pt inst-captador"/>`).join('')}`),
        g('ponte', 'Ponte', '<rect x="276" y="60" width="14" height="30" rx="2" class="pt inst-metal"/>'),
        ...(baixo ? [] : [
          g('chave', 'Chave seletora', '<circle cx="250" cy="108" r="11" class="hit"/><rect x="246" y="101" width="8" height="14" rx="2" transform="rotate(-25 250 108)" class="pt inst-branca"/>'),
          g('tremolo', 'Trêmolo', '<path d="M288 86Q300 98 316 94" class="hit" stroke-width="14" fill="none"/><path d="M288 86Q300 98 316 94" class="pt inst-alavanca" fill="none"/>'),
        ]),
        g('botoes', 'Botões de volume e tom', [[276, 110], [298, 104]].map(([x, y]) => `<circle cx="${x}" cy="${y + (baixo ? 0 : 6)}" r="11" class="hit"/><circle cx="${x}" cy="${y + (baixo ? 0 : 6)}" r="6.5" class="pt inst-branca"/>`).join('')),
        g('saida', 'Entrada do cabo', `<circle cx="${baixo ? 318 : 322}" cy="${baixo ? 118 : 112}" r="10" class="hit"/><circle cx="${baixo ? 318 : 322}" cy="${baixo ? 118 : 112}" r="5" class="pt inst-metal"/>`),
      ];
      partes.push(`<g class="inst-cordas">${cordasDesenho(n, 14, 283, 69, baixo ? 4 : 2.4)}</g>`);
    } else if (tipo === 'teclado') {
      const W = 276 / 14;
      const brancas = Array.from({ length: 14 }, (_, k) => `<rect x="${(54 + k * W).toFixed(1)}" y="62" width="${W.toFixed(1)}" height="52" rx="2" class="pt inst-tecla-b"/>`).join('');
      const pretas = [0, 1].flatMap((o) => Object.values(PRETA_X).map((x) => `<rect x="${(54 + (x + 7 * o) * W - 6).toFixed(1)}" y="62" width="12" height="32" rx="2" class="pt inst-tecla-p"/>`)).join('');
      partes = [
        '<rect x="4" y="18" width="332" height="102" rx="10" class="inst-caixa"/><path d="M300 120C306 132 300 138 290 138" class="inst-fio" fill="none"/>',
        g('brancas', 'Teclas brancas', brancas),
        g('pretas', 'Teclas pretas', pretas),
        g('rodas', 'Rodas de pitch e modulação', '<rect x="10" y="62" width="38" height="52" class="hit"/><rect x="14" y="66" width="11" height="44" rx="5" class="pt inst-metal"/><rect x="32" y="66" width="11" height="44" rx="5" class="pt inst-metal"/>'),
        g('volume', 'Volume', '<circle cx="70" cy="38" r="14" class="hit"/><circle cx="70" cy="38" r="9" class="pt inst-metal"/><path d="M70 38V31" class="inst-fio"/>'),
        g('display', 'Display e timbre', '<rect x="126" y="26" width="88" height="26" rx="4" class="pt inst-display"/><rect x="226" y="30" width="12" height="9" rx="2" class="pt inst-botao"/><rect x="244" y="30" width="12" height="9" rx="2" class="pt inst-botao"/><rect x="262" y="30" width="12" height="9" rx="2" class="pt inst-botao"/>'),
        g('pedal', 'Pedal de sustain', '<rect x="252" y="128" width="40" height="18" rx="5" class="pt inst-pedal"/>'),
      ];
    } else {
      // Bateria, de frente.
      const tambor = (x, y, w, h, cls = 'inst-vermelho') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" class="pt ${cls}"/><ellipse cx="${x + w / 2}" cy="${y}" rx="${w / 2}" ry="5" class="pt inst-pele"/>`;
      partes = [
        '<g class="inst-suportes"><path d="M34 64V146M22 146H46M80 26V96M262 30V146M250 146H274M140 72L150 80M196 72L186 80"/></g>',
        g('ataque', 'Prato de ataque', '<ellipse cx="80" cy="26" rx="40" ry="11" class="hit"/><ellipse cx="80" cy="26" rx="38" ry="6" class="pt inst-prato"/>'),
        g('conducao', 'Prato de condução', '<ellipse cx="262" cy="30" rx="44" ry="12" class="hit"/><ellipse cx="262" cy="30" rx="42" ry="7" class="pt inst-prato"/>'),
        g('chimbal', 'Chimbal', '<rect x="6" y="54" width="56" height="20" class="hit"/><ellipse cx="34" cy="62" rx="26" ry="4" class="pt inst-prato"/><ellipse cx="34" cy="68" rx="26" ry="4" class="pt inst-prato"/><rect x="24" y="140" width="22" height="6" rx="2" class="pt inst-metal"/>'),
        g('tons', 'Tons e surdo', `${tambor(118, 48, 44, 24)}${tambor(174, 48, 44, 24)}${tambor(236, 90, 52, 52)}`),
        g('caixa', 'Caixa', tambor(74, 86, 52, 20, 'inst-metal')),
        g('bumbo', 'Bumbo', '<circle cx="168" cy="110" r="36" class="pt inst-pele-frente"/><circle cx="168" cy="110" r="30" class="inst-aro"/>'),
      ];
    }
    const nome = { violao: 'do violão', guitarra: 'da guitarra', baixo: 'do baixo', teclado: 'do teclado', bateria: 'da bateria' }[tipo];
    return `<svg class="jg-figura inst${toque ? ' jg-alvos' : ''}" viewBox="0 0 340 150" role="${toque ? 'group' : 'img'}" aria-label="Desenho ${nome}">${partes.join('').replace(`data-alvo="${marcada}"`, `data-alvo="${marcada}" data-marcada`)}</svg>`;
  }

  // ---------- Sustenido e bemol: as 12 notas ----------
  const DOZE = ['Dó', 'Dó#', 'Ré', 'Ré#', 'Mi', 'Fá', 'Fá#', 'Sol', 'Sol#', 'Lá', 'Lá#', 'Si'];
  const DOZE_B = ['Dó', 'Ré♭', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Sol♭', 'Sol', 'Lá♭', 'Lá', 'Si♭', 'Si'];
  const PC_NAT = [0, 2, 4, 5, 7, 9, 11];
  // Nome de quem fica meio tom acima (com #) ou abaixo (com ♭) de uma natural.
  const vizinhoMeioTom = (pc, d) => { const x = (pc + d + 12) % 12; return d > 0 ? DOZE[x] : DOZE_B[x]; };

  // ---------- Cordas: casas tocáveis numa corda ----------
  const figuraCasasAlvo = (cordas, idx) => {
    const n = cordas.length, H = 22 * n + 26, X0 = 46, W = 46;
    const linhas = cordas.map((c, i) => { const y = 16 + i * 22, on = i === idx; return `<text x="4" y="${y + 4}" class="jg-num${on ? ' on' : ''}">${c[2]}</text><line x1="${X0}" x2="${X0 + W * 5 + 8}" y1="${y}" y2="${y}" class="jg-corda${on ? ' on' : ''}" style="stroke-width:${1 + (n - i) * 0.6}"/>`; }).join('');
    const y = 16 + idx * 22;
    const casas = Array.from({ length: 6 }, (_, k) => { const x = k === 0 ? 22 : X0 + (k - 1) * W, w = k === 0 ? 22 : W; return `<g data-alvo="${k}" aria-label="${k === 0 ? 'Corda solta' : `Casa ${k}`}"><rect x="${x}" y="${y - 11}" width="${w}" height="22" rx="6" class="hit pt jg-casa-alvo"/></g>`; }).join('');
    const trastes = Array.from({ length: 6 }, (_, k) => `<line x1="${X0 + k * W}" x2="${X0 + k * W}" y1="6" y2="${H - 20}" class="${k ? 'jg-traste' : 'jg-pestana'}"/>${k ? `<text x="${X0 + k * W - W / 2}" y="${H - 4}" class="jg-casa">${k}</text>` : ''}`).join('');
    return `<svg class="jg-figura jg-alvos" viewBox="0 0 ${X0 + W * 5 + 12} ${H}" role="group" aria-label="Braço com casas">${trastes}${linhas}${casas}</svg>`;
  };

  // ---------- Dedos, mãos e pés ----------
  const DEDOS_ESQ = [['1', 'Indicador'], ['2', 'Médio'], ['3', 'Anelar'], ['4', 'Mínimo']];
  const DEDOS_DIR = [['p', 'Polegar'], ['i', 'Indicador'], ['m', 'Médio'], ['a', 'Anelar']];
  const DEDOS_TECLADO = [['1', 'Polegar'], ['2', 'Indicador'], ['3', 'Médio'], ['4', 'Anelar'], ['5', 'Mínimo']];
  const MEMBROS = [['Mão direita', 'Chimbal (ou condução)', 'do'], ['Mão esquerda', 'Caixa', 'da'], ['Pé direito', 'Pedal do bumbo', 'do'], ['Pé esquerdo', 'Pedal do chimbal', 'do']];
  const ACESSORIOS = [['Suportes', 'Seguram tambores e pratos'], ['Peles', 'Cobrem os tambores e vibram'], ['Pedal do bumbo', 'O pé direito toca o bumbo'], ['Banquinho', 'Onde o baterista senta'], ['Baquetas', 'Tocam tambores e pratos'], ['Vassourinhas', 'Som mais suave']];
  // Pergunta de dedo nos dois sentidos: "O dedo 3 é o…" e "O anelar é o dedo…".
  const perguntaDedo = (lista, chave, rotulo, explica, reverso = (nome) => `O <b>${nome}</b> é o dedo…`) => {
    const [n, nome] = tira(chave, lista);
    if (tira(`${chave}-sentido`, [0, 1])) return { p: `${rotulo(n)} é o…`, ...opcoes(nome, lista.map((x) => x[1])), explica };
    return { p: reverso(nome.toLowerCase()), ...opcoes(n, lista.map((x) => x[0])), explica };
  };
  const paresDe = (chave, lista, p, explica) => {
    const l = []; while (l.length < Math.min(4, lista.length)) { const x = tira(chave, lista); if (!l.includes(x)) l.push(x); }
    return { tipo: 'pares', p, pares: l, resposta: l.map(([a, b]) => `${a} = ${b}`).join(', '), explica };
  };

  // ---------- Teclado: figura com teclas marcadas (2 oitavas) ----------
  const PRETA_X = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6 };
  const figuraTeclado = (marcadas = [], oitavas = 2) => {
    const W = 22, brancas = 7 * oitavas;
    let out = '';
    for (let k = 0; k < brancas; k++) { const pc = PC_NAT[k % 7] + 12 * Math.floor(k / 7); out += `<rect x="${k * W}" y="0" width="${W}" height="90" rx="3" class="jg-tb${marcadas.includes(pc) ? ' on' : ''}"/>`; }
    for (let o = 0; o < oitavas; o++) for (const [pc, x] of Object.entries(PRETA_X)) { const k = Number(pc) + 12 * o; out += `<rect x="${(x + 7 * o) * W - 7}" y="0" width="14" height="56" rx="2" class="jg-tp${marcadas.includes(k) ? ' on' : ''}"/>`; }
    return `<svg class="jg-figura jg-tecfig" viewBox="-1 -1 ${brancas * W + 2} 92" role="img" aria-label="Teclado com uma tecla marcada">${out}</svg>`;
  };

  // Aula 2: as 12 notas em letras (subindo com #), os sinais do caderno e as tríades soletradas certo.
  const LETRAS12 = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const SINAIS = ['◡ meio tom', 'V 1 tom', 'Λ mais de 1 tom'];
  // [nota, distância em meios tons]: com E-F e B-C (as armadilhas) e saltos de 1 a 4.
  const PARES_DIST = [[4, 1], [11, 1], [0, 1], [7, 1], [0, 2], [4, 2], [9, 2], [5, 2], [0, 4], [7, 3], [2, 4], [9, 3]];
  const CIFRAS_ACI = [['Bb', 'Si bemol'], ['F#', 'Fá sustenido'], ['Eb', 'Mi bemol'], ['C#', 'Dó sustenido'], ['F#m', 'Fá sustenido menor'], ['Bbm', 'Si bemol menor'], ['C#m', 'Dó sustenido menor'], ['Ab', 'Lá bemol'], ['G#m', 'Sol sustenido menor']];
  const PT = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };
  // Na igreja a gente usa sustenido: as notas saem sempre com # (em Dó, o 7 é Lá#, não Si♭).
  const SUST = ['Dó', 'Dó#', 'Ré', 'Ré#', 'Mi', 'Fá', 'Fá#', 'Sol', 'Sol#', 'Lá', 'Lá#', 'Si'];
  const acima = (raiz, semi) => SUST[(PC_LETRA[raiz[0]] + semi) % 12];
  const triadeDe = (raiz, menor) => [PT[raiz], acima(raiz, menor ? 3 : 4), acima(raiz, 7)];
  const baixa = (n) => SUST[(SUST.indexOf(n) + 11) % 12];
  // Só tríades que ficam com # (ou sem nada): nada de Mi♭ no Cm.
  const TRIADES = [['C', 'C', false], ['D', 'D', false], ['E', 'E', false], ['F', 'F', false], ['G', 'G', false], ['A', 'A', false], ['Am', 'A', true], ['Dm', 'D', true], ['Em', 'E', true], ['Bm', 'B', true]];
  // No "o que muda no m", só as que a 3 desce sem virar bemol: A (Dó# → Dó), D (Fá# → Fá), E (Sol# → Sol) e B (Ré# → Ré).
  const TRIADES_M = [['A', 'A'], ['D', 'D'], ['E', 'E'], ['B', 'B']];
  const NUMEROS = [['C7', 'C', 7], ['G7', 'G', 7], ['D7', 'D', 7], ['E7', 'E', 7], ['A7', 'A', 7], ['Am7', 'A', 7], ['C9', 'C', 9], ['D9', 'D', 9], ['E9', 'E', 9], ['G9', 'G', 9], ['A9', 'A', 9]];

  // Aula 3: as aulas 1 e 2 juntas. Cada tipo de acorde: [distâncias em meios tons a partir da tônica, como se lê].
  const TIPOS = { '': [[0, 4, 7], ''], m: [[0, 3, 7], ' menor'], 7: [[0, 4, 7, 10], ' com sétima'], m7: [[0, 3, 7, 10], ' menor com sétima'], 9: [[0, 4, 7, 14], ' com nona'] };
  const PARECIDOS = { '': ['m', '7'], m: ['', 'm7'], 7: ['m7', '9'], m7: ['7', 'm'], 9: ['7', 'm7'] };
  const notasEm = (raiz, semis) => semis.map((s) => SUST[(LETRAS12.indexOf(raiz) + s) % 12]);
  const lerCifra = ([raiz, tipo]) => PT[raiz[0]] + (raiz[1] === '#' ? ' sustenido' : raiz[1] === 'b' ? ' bemol' : '') + TIPOS[tipo][1];
  const CIFRAS3 = [['F#', 'm7'], ['Bb', '7'], ['C#', 'm7'], ['Eb', '9'], ['G#', 'm'], ['Bb', 'm7'], ['F#', '7'], ['Ab', '9']];
  const QUATRO = [['A', 'm7'], ['E', 'm7'], ['B', 'm7'], ['F#', 'm7'], ['C#', 'm7'], ['G', '7'], ['D', '7'], ['E', '7'], ['A', '7'], ['B', '7'], ['C', '9'], ['D', '9'], ['E', '9'], ['G', '9'], ['A', '9']];
  const TRIADES3 = [['B', ''], ['F#', ''], ['F#', 'm'], ['C#', 'm'], ['G#', 'm'], ['D#', 'm']];
  const PARENTES = [['C', 'A'], ['G', 'E'], ['D', 'B'], ['A', 'F#'], ['E', 'C#']]; // o maior e o menor que divide 2 notas com ele
  const SOBE = [['E', 'm7'], ['B', 'm'], ['A', '7'], ['F', ''], ['C', '9'], ['G', ''], ['D', 'm'], ['E', '7'], ['B', '7'], ['F#', 'm']];
  const SEQUENCIAS = [['G', 'D', 'Em', 'C'], ['C', 'G', 'Am', 'F'], ['D', 'A', 'Bm', 'G'], ['A', 'E', 'F#m', 'D'], ['E', 'B', 'C#m', 'A']];
  // Anda a cifra em meios tons: só a letra muda, o resto (m, 7, 9) continua.
  const anda = (cifra, semi) => { const [, raiz, resto] = /^([A-G]#?)(.*)$/.exec(cifra); return LETRAS12[(LETRAS12.indexOf(raiz) + semi + 12) % 12] + resto; };

  const GERADORES = {
    letras: () => {
      const [nome, letra] = tira('letras', NAT);
      if (tira('letras-sentido', [0, 1])) return { p: `Qual é a letra da nota <b>${nome}</b>?`, ...opcoes(letra, NAT.map((x) => x[1])), explica: `${nome} é ${letra}. Régua: ${REGUA}.` };
      return { p: `Qual nota é a letra <b>${letra}</b>?`, ...opcoes(nome, NAT.map((x) => x[0])), explica: `${letra} é ${nome}. Régua: ${REGUA}.` };
    },
    acidentes: () => {
      const par = tira('acidentes', PARES), lado = Math.random() < 0.5 ? 0 : 1;
      const todos = PARES.flat();
      return { p: `<b>${par[lado]}</b> também se chama…`, ...opcoes(par[1 - lado], todos.filter((x) => !par.includes(x))), explica: `${par[0]} e ${par[1]} são a mesma nota: ${lado === 0 ? 'subiu' : 'desceu'} meio tom.` };
    },
    rmh: (j) => {
      const [frase, certa] = tira('rmh', j.frases);
      const l = ['Ritmo', 'Melodia', 'Harmonia'];
      const ex = { ritmo: 'Ritmo é a batida.', melodia: 'Melodia é o solo, o que dá para cantarolar.', harmonia: 'Harmonia é a base: os acordes.' };
      return { p: `“${esc(frase)}” é…`, opcoes: l, certa: l.findIndex((x) => x.toLowerCase() === certa), explica: ex[certa] };
    },
    cordas: (j) => {
      const i = tira('corda', j.cordas.map((_, k) => k)), c = j.cordas[i];
      const nomes = [...new Set(j.cordas.map((x) => x[1]))];
      return { p: `Qual é a nota da <b>${c[2]} corda</b> solta?`, figura: figuraCordas(j.cordas, i, 0), ...opcoes(c[1], nomes), explica: `A ${c[2]} corda solta é ${c[1]} (${c[0][0]}).` };
    },
    casas: (j) => {
      const i = tira('casas-corda', j.cordas.map((_, k) => k)), c = j.cordas[i], casa = tira('casas-casa', [1, 2, 3, 4, 5]);
      const ini = CROM.indexOf(NOME_CORDA(c[0])), nota = CROM[(ini + casa) % 12];
      const perto = [-2, -1, 1, 2].map((d) => CROM[(ini + casa + d + 12) % 12]);
      return { p: `${c[2]} corda (${c[1]}), <b>casa ${casa}</b>: que nota é?`, figura: figuraCordas(j.cordas, i, casa), ...opcoes(nota, perto), explica: `${c[1]} + ${casa} ${casa === 1 ? 'casa' : 'casas'} (meio tom cada) = ${nota}.` };
    },
    pecas: (j) => {
      const [peca, desc] = tira('pecas', j.pecas);
      return { p: esc(desc), ...opcoes(peca, j.pecas.map((x) => x[0])), explica: `Resposta: ${peca}.` };
    },
    'pares-partes': (j) => paresDe('parte', j.partes.partes.map((x) => [x[1], x[5]]), j.partes.desenho === 'bateria' ? 'Ligue cada peça ao que ela faz.' : 'Ligue cada parte ao que ela faz.', 'Releia “As partes” no resumo da aula 1.'),
    'som-nasce': () => {
      const itens = ['A corda vibra', 'Passa pelo cavalete', 'O corpo oco aumenta', 'Sai pela boca'];
      return { tipo: 'ordem', p: 'Como o som do violão nasce? Toque na ordem.', itens, resposta: itens.join(' → '), explica: 'A corda vibra, passa pelo cavalete, o corpo oco aumenta o som, e ele sai pela boca.' };
    },
    'peca-som': () => {
      const p = tira('peca-som', ['bumbo', 'caixa', 'chimbal', 'tom']), nomes = { bumbo: 'Bumbo', caixa: 'Caixa', chimbal: 'Chimbal', tom: 'Tom' };
      const dica = { bumbo: 'grave, marca o pulso', caixa: 'som seco', chimbal: 'agudo e curtinho', tom: 'médio, das viradas' };
      return { p: 'Qual peça tocou?', som: `peca:${p}`, ...opcoes(nomes[p], Object.values(nomes)), explica: `Era o ${nomes[p].toLowerCase()}: ${dica[p]}.` };
    },
    // ---------- Sustenido e bemol ----------
    'meio-tom': () => {
      const i = tira('meio-tom', SETE), d = tira('meio-tom-sentido', [1, -1]), pc = PC_NAT[i], certa = vizinhoMeioTom(pc, d);
      const semMeio = d > 0 ? [4, 11].includes(pc) : [0, 5].includes(pc);
      const outras = [d > 0 ? `${NOMES[i]}♭` : `${NOMES[i]}#`, NOMES[(i + d + 7) % 7], vizinhoMeioTom(pc, -d), `${NOMES[(i + d + 7) % 7]}${d > 0 ? '#' : '♭'}`].filter((x, k, l) => x !== certa && l.indexOf(x) === k && !['Mi#', 'Si#', 'Fá♭', 'Dó♭'].includes(x));
      return { p: `<b>${NOMES[i]}</b> ${d > 0 ? 'subindo' : 'descendo'} meio tom é…`, ...opcoes(certa, outras), explica: semMeio ? `Entre ${d > 0 ? `${NOMES[i]} e ${certa}` : `${certa} e ${NOMES[i]}`} não tem nota no meio: meio tom já é a natural vizinha.` : `${d > 0 ? 'O # sobe' : 'O ♭ desce'} meio tom: ${certa}${d > 0 ? ` (= ${DOZE_B[(pc + 1) % 12]})` : ` (= ${DOZE[(pc + 11) % 12]})`}.` };
    },
    'falta-12': () => {
      const bemol = Math.random() < 0.4, L = bemol ? DOZE_B : DOZE, ini = tira('falta-12', [0, 2, 5, 7, 9]), buraco = 1 + Math.floor(Math.random() * 3);
      const seq = Array.from({ length: 5 }, (_, k) => L[(ini + k) % 12]), certa = seq[buraco];
      return { p: `Complete as notas, subindo meio tom: <b>${seq.map((x, k) => (k === buraco ? '___' : x)).join(', ')}</b>`, ...opcoes(certa, [L[(ini + buraco + 1) % 12], L[(ini + buraco + 11) % 12], L[(ini + buraco + 2) % 12]]), explica: `${seq.join(', ')}. Depois do Si, o Dó volta.` };
    },
    // ---------- Aula 2 (05/12): escala cromática, tom e meio tom, # e b na cifra, tríade, m, 7 e 9 ----------
    'ordem-cromatica': () => {
      const ini = tira('ordem-cromatica', [0, 2, 4, 5, 7, 9]), itens = Array.from({ length: 6 }, (_, k) => LETRAS12[(ini + k) % 12]);
      return { tipo: 'ordem', p: `Toque na ordem, subindo de meio em meio tom a partir do <b>${itens[0]}</b>.`, itens, resposta: itens.join(', '), explica: `${itens.join(', ')}. Entre E e F, e entre B e C, não tem nota no meio.` };
    },
    distancia: () => {
      const [a, d] = tira('distancia', PARES_DIST), b = (a + d) % 12, caminho = Array.from({ length: d + 1 }, (_, k) => LETRAS12[(a + k) % 12]);
      const certa = d === 1 ? SINAIS[0] : d === 2 ? SINAIS[1] : SINAIS[2];
      return { p: `Qual sinal liga <b>${LETRAS12[a]}</b> a <b>${LETRAS12[b]}</b>?`, opcoes: SINAIS, certa: SINAIS.indexOf(certa), explica: `${caminho.join(' → ')}: ${d} ${d === 1 ? 'passo' : 'passos'} de meio tom${d === 1 ? '' : ` = ${d === 2 ? '1 tom' : `${d / 2} tons`}`}. ${d === 1 && [4, 11].includes(a) ? 'Entre ' + LETRAS12[a] + ' e ' + LETRAS12[b] + ' não tem nota no meio. ' : ''}◡ meio tom, V 1 tom, Λ mais de 1 tom.` };
    },
    salto: () => {
      const a = tira('salto', [0, 2, 4, 5, 7, 9, 11]), [rot, d] = tira('salto-tam', [['meio tom', 1], ['1 tom', 2], ['2 tons', 4]]), certa = LETRAS12[(a + d) % 12];
      const outras = [1, 2, 3, 4].filter((x) => x !== d).map((x) => LETRAS12[(a + x) % 12]);
      return { p: `Do <b>${LETRAS12[a]}</b>, subindo <b>${rot}</b>, chega em…`, ...opcoes(certa, outras), explica: `${Array.from({ length: d + 1 }, (_, k) => LETRAS12[(a + k) % 12]).join(' → ')}: ${rot}${d > 1 ? ` (${d} meios tons)` : ''}.` };
    },
    'cifra-ler': () => {
      const [cifra, nome] = tira('cifra-ler', CIFRAS_ACI);
      if (tira('cifra-ler-sentido', [0, 1])) return { p: `Como se lê a cifra <b>${cifra}</b>?`, ...opcoes(nome, CIFRAS_ACI.map((x) => x[1])), explica: `${cifra} = ${nome}. O # ou o b vem logo depois da letra${cifra.endsWith('m') ? ', e o m de menor fica no fim' : ''}.` };
      const parecidas = [cifra.replace('b', 'B'), cifra.replace(/[#b]/, (x) => (x === '#' ? 'b' : '#')), cifra.replace(/[#b]/, '')].filter((x) => x !== cifra);
      return { p: `Qual é a cifra de <b>${nome}</b>?`, ...opcoes(cifra, [...new Set([...parecidas, ...embaralha(CIFRAS_ACI.map((x) => x[0]))])].slice(0, 5)), explica: `${nome} = ${cifra}. O bemol é um b minúsculo; o B maiúsculo é o Si.` };
    },
    triade: () => {
      const [cifra, raiz, menor] = tira('triade', TRIADES), certa = triadeDe(raiz, menor).join(', ');
      const outras = [triadeDe(raiz, !menor).join(', '), ...TRIADES.filter((x) => x[0] !== cifra).map((x) => triadeDe(x[1], x[2]).join(', '))];
      return { p: `Quais são as 3 notas do <b>${cifra}</b>?`, ...opcoes(certa, [...new Set(outras)]), explica: `Conte a partir do ${PT[raiz[0]]} e pegue 1, 3 e 5: ${certa}.${menor ? ' O m desce a 3 meio tom.' : ''}` };
    },
    'triade-m': () => {
      const [cifra, raiz] = tira('triade-m', TRIADES_M), [n1, n3, n5] = triadeDe(raiz, false), m3 = triadeDe(raiz, true)[1];
      return { p: `De <b>${cifra}</b> para <b>${cifra}m</b>, qual nota muda?`, ...opcoes(`A 3: ${n3} vira ${m3}`, [`A 1: ${n1} vira ${baixa(n1)}`, `A 5: ${n5} vira ${baixa(n5)}`, 'Nenhuma: só muda o nome']), explica: `${cifra} = ${[n1, n3, n5].join(', ')}. ${cifra}m = ${[n1, m3, n5].join(', ')}. O m desce a 3 meio tom; a 1 nunca muda.` };
    },
    numero: () => {
      const [cifra, raiz, num] = tira('numero', NUMEROS), certa = num === 7 ? acima(raiz, 10) : acima(raiz, 2);
      const outras = [acima(raiz, 11), acima(raiz, 2), acima(raiz, 10), acima(raiz, 5), acima(raiz, 9)].filter((x) => x !== certa);
      return { p: `Qual nota o <b>${cifra}</b> soma à tríade?`, ...opcoes(certa, [...new Set(outras)]), explica: num === 7 ? `Conte a partir do ${PT[raiz[0]]} até a 7ª nota: ${acima(raiz, 11)}. Volte meio tom: ${certa}. O ${cifra} soma o ${certa}.` : `O 9 é a 2ª nota, uma oitava acima: o ${cifra} soma o ${certa}.` };
    },
    // ---------- Aula 3 (12/12): as aulas 1 e 2 juntas ----------
    raiox: () => {
      const c = tira('raiox', CIFRAS3), [raiz, tipo] = c, cifra = raiz + tipo, outras = [...PARECIDOS[tipo].map((t) => [raiz, t]), [raiz[0], tipo]];
      const explica = `${cifra} = ${lerCifra(c)}. Leia da esquerda para a direita: letra, sinal, m e número.`;
      if (tira('raiox-sentido', [0, 1])) return { p: `Como se lê a cifra <b>${cifra}</b>?`, ...opcoes(lerCifra(c), outras.map(lerCifra)), explica };
      return { p: `Qual é a cifra de <b>${lerCifra(c)}</b>?`, ...opcoes(cifra, outras.map((x) => x.join(''))), explica };
    },
    papel: () => {
      const [raiz, tipo] = tira('quatro', QUATRO), k = tira('papel', [1, 2, 3]), notas = notasEm(raiz, TIPOS[tipo][0]), num = tipo === '9' ? 9 : 7;
      return { p: `No <b>${raiz}${tipo}</b>, a nota <b>${notas[k]}</b> é…`, opcoes: ['A 1 (tônica)', 'A 3', 'A 5', `O ${num}`], certa: k, explica: `${raiz}${tipo} = ${notas.map((n, i) => `${n} (${[1, 3, 5, num][i]})`).join(', ')}.` };
    },
    'triade-dificil': () => {
      const [raiz, tipo] = tira('triade-dificil', TRIADES3), s = TIPOS[tipo][0], junta = (l) => notasEm(raiz, l).join(', ');
      return { p: `Quais são as 3 notas do <b>${raiz}${tipo}</b>?`, ...opcoes(junta(s), [junta(TIPOS[tipo ? '' : 'm'][0]), junta([0, s[1], 6]), junta([0, s[1], 8])]), explica: `${tipo ? 'Menor: 3 + 4' : 'Maior: 4 + 3'} meios tons a partir do ${notasEm(raiz, [0])}: ${junta(s)}.` };
    },
    comum: () => {
      const [maior, menor] = tira('comum', PARENTES), a = notasEm(maior, TIPOS[''][0]), b = notasEm(menor, TIPOS.m[0]);
      return { p: `Quais notas o <b>${maior}</b> e o <b>${menor}m</b> têm em comum?`, ...opcoes(`${a[0]} e ${a[1]}`, [`${a[1]} e ${a[2]}`, `${a[0]} e ${a[2]}`, 'Nenhuma']), explica: `${maior} = ${a.join(', ')}. ${menor}m = ${b.join(', ')}. Em comum: ${a[0]} e ${a[1]}.` };
    },
    'quatro-notas': () => {
      const [raiz, tipo] = tira('quatro', QUATRO), s = TIPOS[tipo][0], junta = (l) => notasEm(raiz, l).join(', ');
      return { p: `Quais são as 4 notas do <b>${raiz}${tipo}</b>?`, ...opcoes(junta(s), [junta([0, s[1] === 4 ? 3 : 4, 7, s[3]]), junta([0, s[1], 7, s[3] + 1]), junta([0, s[1], 7, s[3] - 1])]), explica: `${junta(s)}. O ${tipo === '9' ? '9 está 1 tom acima' : '7 está 1 tom abaixo'} da tônica: ${notasEm(raiz, [s[3]])}.` };
    },
    intruso: () => {
      const [raiz, tipo] = tira('quatro', QUATRO), s = TIPOS[tipo][0], notas = notasEm(raiz, s);
      const [fora] = notasEm(raiz, [tipo === '9' ? 3 : sorteia([s[1] === 4 ? 3 : 4, 11])]); // a 3 errada ou o 7 sem voltar meio tom
      return { p: `Qual destas notas <b>não</b> faz parte do <b>${raiz}${tipo}</b>?`, ...opcoes(fora, notas), explica: `${raiz}${tipo} = ${notas.join(', ')}. O ${fora} fica de fora.` };
    },
    detetive: () => {
      const [raiz, tipo] = tira('detetive', [...QUATRO, ...TRIADES3]), s = TIPOS[tipo][0], notas = notasEm(raiz, s);
      return { p: `As notas <b>${notas.join(', ')}</b> formam qual acorde?`, ...opcoes(raiz + tipo, Object.keys(TIPOS).map((t) => raiz + t)), explica: `É o ${raiz}${tipo}. Da 1 (${notas[0]}) até a 3 (${notas[1]}) são ${s[1]} meios tons: ${s[1] === 4 ? 'maior' : 'menor'}.${notas[3] ? ` O ${notas[3]} está 1 tom ${tipo === '9' ? 'acima da 1: é o 9' : 'abaixo da 1: é o 7'}.` : ''}` };
    },
    'sobe-cifra': () => {
      const [raiz, tipo] = tira('sobe-cifra', SOBE), [rot, d] = tira('sobe-tam', [['meio tom', 1], ['1 tom', 2]]), sinal = tira('sobe-sentido', [1, -1]);
      const de = raiz + tipo, certa = anda(de, d * sinal), caminho = Array.from({ length: d + 1 }, (_, k) => anda(raiz, k * sinal)).join(' → ');
      return { p: `<b>${de}</b> ${sinal > 0 ? 'subindo' : 'descendo'} <b>${rot}</b> vira…`, ...opcoes(certa, [anda(certa, 1), anda(certa, -1), anda(raiz, d * sinal) + PARECIDOS[tipo][0]]), explica: `${caminho}. Só a letra anda: ${de} vira ${certa}.` };
    },
    'sobe-seq': () => {
      const seq = tira('sobe-seq', SEQUENCIAS), [rot, d] = tira('sobe-seq-tam', [['1 tom', 2], ['meio tom', 1]]), certa = seq.map((c) => anda(c, d)), junta = (l) => l.join(', ');
      return { p: `Suba <b>${junta(seq)}</b> <b>${rot}</b>. Como fica?`, ...opcoes(junta(certa), [junta(seq.map((c) => anda(c, 3 - d))), junta(certa.map((c) => c.replace('m', ''))), junta(certa.map((c, k) => (k === 1 ? anda(c, -1) : c)))]), explica: `${seq.map((c, k) => `${c} → ${certa[k]}`).join(', ')}. Todas as letras andam ${rot}, e o m continua.` };
    },
    // ---------- Casas ----------
    'casa-toque': (j) => {
      const i = tira('casas-corda', j.cordas.map((_, k) => k)), casa = tira('casa-toque', [1, 2, 3, 4, 5]), c = j.cordas[i];
      const ini = CROM.indexOf(NOME_CORDA(c[0])), nota = CROM[(ini + casa) % 12];
      return { tipo: 'alvo', p: `Na <b>${c[2]} corda (${c[1]})</b>, toque na casa do <b>${nota}</b>.`, figura: figuraCasasAlvo(j.cordas, i), certa: String(casa), resposta: `Casa ${casa}`, explica: `${Array.from({ length: casa + 1 }, (_, k) => `${CROM[(ini + k) % 12]}${k ? ` (${k})` : ' (solta)'}`).join(', ')}: cada casa sobe meio tom.` };
    },
    'ordem-casas': (j) => {
      const i = tira('casas-corda', j.cordas.map((_, k) => k)), c = j.cordas[i], ini = CROM.indexOf(NOME_CORDA(c[0])), ate = 3 + Math.floor(Math.random() * 3);
      const itens = Array.from({ length: ate + 1 }, (_, k) => CROM[(ini + k) % 12]);
      return { tipo: 'ordem', p: `Na <b>${c[2]} corda (${c[1]})</b>, toque as notas da corda solta até a casa ${ate}.`, itens, resposta: itens.join(', '), explica: `Cada casa sobe meio tom: ${itens.join(', ')}.` };
    },
    // ---------- Dedos ----------
    'dedo-esq': () => perguntaDedo(DEDOS_ESQ, 'dedo-esq', (n) => `Na mão esquerda, o dedo <b>${n}</b>`, 'Mão esquerda: 1 indicador, 2 médio, 3 anelar, 4 mínimo. O polegar fica atrás do braço.', (nome) => `Na mão esquerda, o <b>${nome}</b> é o dedo…`),
    'dedo-dir': () => perguntaDedo(DEDOS_DIR, 'dedo-dir', (n) => `Na mão direita, a letra <b>${n}</b>`, 'Mão direita: p polegar, i indicador, m médio, a anelar.', (nome) => `Na mão direita, o <b>${nome}</b> é a letra…`),
    'dedo-teclado': () => perguntaDedo(DEDOS_TECLADO, 'dedo-teclado', (n) => `No teclado, o dedo <b>${n}</b>`, 'Nas duas mãos: 1 polegar, 2 indicador, 3 médio, 4 anelar, 5 mínimo.'),
    'pares-dedos-esq': () => paresDe('dedo-esq', DEDOS_ESQ, 'Mão esquerda: ligue cada número ao dedo.', 'Mão esquerda: 1 indicador, 2 médio, 3 anelar, 4 mínimo.'),
    'pares-dedos-dir': () => paresDe('dedo-dir', DEDOS_DIR, 'Mão direita: ligue cada letra ao dedo.', 'Mão direita: p polegar, i indicador, m médio, a anelar.'),
    'pares-dedos-teclado': () => paresDe('dedo-teclado', DEDOS_TECLADO, 'Ligue cada número ao dedo.', 'Nas duas mãos: 1 polegar, 2 indicador, 3 médio, 4 anelar, 5 mínimo.'),
    // ---------- Bateria: mãos, pés e acessórios ----------
    membro: () => {
      const [quem, oque, de] = tira('membro', MEMBROS), art = quem.startsWith('Pé') ? 'o' : 'a';
      if (tira('membro-sentido', [0, 1])) return { p: `No destro, ${art} <b>${quem.toLowerCase()}</b> cuida de qual peça?`, ...opcoes(oque, MEMBROS.map((x) => x[1])), explica: 'Mão direita no chimbal (ou condução), mão esquerda na caixa, pé direito no bumbo e pé esquerdo no pedal do chimbal.' };
      return { p: `No destro, quem cuida ${de} <b>${oque.toLowerCase()}</b>?`, ...opcoes(quem, MEMBROS.map((x) => x[0])), explica: 'Mão direita no chimbal (ou condução), mão esquerda na caixa, pé direito no bumbo e pé esquerdo no pedal do chimbal.' };
    },
    'pares-membros': () => paresDe('membro', MEMBROS.map(([a, b]) => [a, b]), 'No destro: ligue cada mão e pé à peça.', 'Mão direita no chimbal, mão esquerda na caixa, pé direito no bumbo, pé esquerdo no pedal do chimbal.'),
    'pares-acessorios': () => paresDe('acessorio', ACESSORIOS, 'Ligue cada acessório ao que ele faz.', 'Suportes seguram, peles vibram, o pedal toca o bumbo, e as vassourinhas deixam o som mais suave.'),
    // ---------- Teclado ----------
    'tecla-branca': () => {
      const i = tira('teclado-nota', SETE), pc = PC_NAT[i];
      return { tipo: 'tecla', oitavas: 2, pc, p: `Toque uma tecla <b>${NOMES[i]}</b>.`, resposta: NOMES[i], explica: i === 0 ? 'O Dó é a branca logo à esquerda do grupo de 2 pretas.' : `Ache o Dó (antes das 2 pretas) e conte: ${NOMES.slice(0, i + 1).join(', ')}.` };
    },
    'tecla-nome': () => {
      const i = tira('teclado-nota', SETE), pc = PC_NAT[i] + (Math.random() < 0.5 ? 12 : 0);
      return { p: 'Que nota é a tecla marcada?', figura: figuraTeclado([pc]), ...opcoes(NOMES[i], NOMES), explica: i === 0 ? 'É um Dó: a branca logo antes das 2 pretas.' : `Conte a partir do Dó (antes das 2 pretas): ${NOMES.slice(0, i + 1).join(', ')}.` };
    },
    'todos-dos': () => {
      const i = tira('todos', [0, 3]), nome = NOMES[i], pc = PC_NAT[i];
      return { tipo: 'tecla', oitavas: 2, multi: [pc, pc + 12], p: `Toque <b>todos os ${nome}s</b> do teclado.`, resposta: `Os 2 ${nome}s`, explica: i === 0 ? 'Cada Dó fica logo antes de um grupo de 2 pretas: um em cada oitava.' : 'Cada Fá fica logo antes de um grupo de 3 pretas: um em cada oitava.' };
    },
    'tecla-preta': () => {
      const pc = Number(tira('preta', Object.keys(PRETA_X))), nome = Math.random() < 0.5 ? DOZE[pc] : DOZE_B[pc];
      return { tipo: 'tecla', oitavas: 1, pc, p: `Toque a tecla <b>${nome}</b>.`, resposta: `${DOZE[pc]} = ${DOZE_B[pc]}`, explica: `${DOZE[pc]} e ${DOZE_B[pc]} são a mesma tecla preta, no grupo de ${pc < 4 ? 2 : 3}.` };
    },
    'grupo-preta': () => {
      const pc = Number(tira('preta-grupo', Object.keys(PRETA_X))), nome = Math.random() < 0.5 ? DOZE[pc] : DOZE_B[pc];
      return { p: `A tecla <b>${nome}</b> fica no grupo de quantas pretas?`, opcoes: ['2 pretas', '3 pretas'], certa: pc < 4 ? 0 : 1, explica: 'Grupo de 2: Dó#/Ré♭ e Ré#/Mi♭. Grupo de 3: Fá#/Sol♭, Sol#/Lá♭ e Lá#/Si♭.' };
    },
    // ---------- Ritmo, melodia e harmonia: ouvir ----------
    'rmh-som': () => {
      const t = tira('rmh-som', ['ritmo', 'melodia', 'harmonia']), l = ['Ritmo', 'Melodia', 'Harmonia'];
      const ex = { ritmo: 'Era ritmo: só a batida da bateria, sem notas.', melodia: 'Era melodia: uma nota de cada vez, dá para cantarolar.', harmonia: 'Era harmonia: acordes, várias notas juntas fazendo a base.' };
      return { p: 'Ouça. Isso é ritmo, melodia ou harmonia?', som: t, opcoes: l, certa: l.findIndex((x) => x.toLowerCase() === t), explica: ex[t] };
    },
    // ---------- Ordem das notas e das letras (fases 1 e 2) ----------
    depois: () => vizinho(1, false),
    antes: () => vizinho(-1, false),
    falta: () => falta(false),
    'depois-letra': () => vizinho(1, true),
    'antes-letra': () => vizinho(-1, true),
    'falta-letra': () => falta(true),
    'ordem-notas': () => {
      const s = Math.random() < 0.5 ? 0 : 1 + Math.floor(Math.random() * 6), itens = roda(NOMES, s, 7);
      return { tipo: 'ordem', p: s === 0 ? 'Toque as 7 notas na ordem, de <b>Dó</b> a <b>Si</b>.' : `Toque as 7 notas na ordem, começando no <b>${NOMES[s]}</b>.`, itens, resposta: itens.join(', '), explica: 'As notas seguem sempre a mesma roda: Dó, Ré, Mi, Fá, Sol, Lá, Si, e depois do Si volta para o Dó.' };
    },
    'ordem-letras': () => {
      const alfabeto = Math.random() < 0.5, itens = alfabeto ? roda(LETRAS, 5, 7) : LETRAS;
      return { tipo: 'ordem', p: alfabeto ? 'Toque as 7 letras na ordem do alfabeto, de <b>A</b> a <b>G</b>.' : 'Toque as 7 letras na ordem das notas, de <b>C</b> (Dó) a <b>B</b> (Si).', itens, resposta: itens.join(' '), explica: `${REGUA}.` };
    },
    'pares-letras': () => {
      const pares = Array.from({ length: 4 }, () => tira('letras', NAT));
      const unicos = [...new Map(pares.map((x) => [x[0], x])).values()];
      while (unicos.length < 4) { const x = sorteia(NAT); if (!unicos.includes(x)) unicos.push(x); }
      return { tipo: 'pares', p: 'Ligue cada nota à sua letra.', pares: unicos, resposta: unicos.map(([n, l]) => `${n} = ${l}`).join(', '), explica: `Régua: ${REGUA}.` };
    },
    // ---------- Cordas (fase "As cordas") ----------
    'corda-toque': (j) => {
      const i = tira('corda', j.cordas.map((_, k) => k)), c = j.cordas[i];
      return { tipo: 'alvo', p: `Toque na corda <b>${nomeCorda(j.cordas, i)}</b>.`, figura: figuraCordasAlvo(j.cordas), certa: String(i), resposta: `${c[2]} corda (${nomeCorda(j.cordas, i)})`, explica: `A corda ${nomeCorda(j.cordas, i)} é a ${c[2]}. ${ordemCordas(j.cordas)}` };
    },
    'corda-num': (j) => {
      const n = j.cordas.length, mi = j.cordas[0][1] === j.cordas[n - 1][1];
      const tipos = mi ? ['primeira', 'grossa', 'mi'] : ['primeira', 'grossa'];
      const t = tira('corda-num', tipos);
      if (t === 'primeira') return { p: 'Qual é a <b>1ª corda</b>?', ...opcoes('A mais fina', ['A mais grossa', 'A do meio', `A corda ${j.cordas[1][1]}`]), explica: `Contamos da mais fina para a mais grossa: a 1ª é a mais fina, embaixo, e a ${n}ª é a mais grossa, em cima.` };
      if (t === 'grossa') return { p: `A <b>${n}ª corda</b> é a mais fina ou a mais grossa?`, opcoes: ['A mais fina', 'A mais grossa'], certa: 1, explica: `A ${n}ª é a mais grossa (em cima); a 1ª é a mais fina (embaixo).` };
      return { p: 'A <b>1ª corda</b> é o Mi grave ou o Mi agudo?', opcoes: ['Mi grave', 'Mi agudo'], certa: 1, explica: 'As duas pontas são Mi: a 6ª (grossa) é o Mi grave, a 1ª (fina) é o Mi agudo.' };
    },
    'ordem-cordas': (j) => {
      const itens = j.cordas.map((c) => c[0][0]);
      return { tipo: 'ordem', p: `Toque as cordas soltas na ordem, da <b>${j.cordas[0][2]}</b> (a mais grossa) para a <b>1ª</b> (a mais fina).`, itens, resposta: itens.join(' '), explica: ordemCordas(j.cordas) };
    },
    'corda-som': (j) => {
      const idx = j.cordas.map((_, k) => k), i = tira('corda-som', idx), c = j.cordas[i];
      const rot = (k) => `${j.cordas[k][2]} corda (${nomeCorda(j.cordas, k)})`;
      return { p: 'Qual corda solta tocou? Dica: quanto mais grave, mais grossa.', som: midiDe(c[0]), ...opcoes(rot(i), idx.map(rot)), explica: `Era a ${c[2]} corda, ${nomeCorda(j.cordas, i)}. ${ordemCordas(j.cordas)}` };
    },
    // ---------- Partes do instrumento ----------
    'parte-toque': (j) => {
      const pt = tira('parte', j.partes.partes);
      if (pt[4] === false) return GERADORES['parte-nome'](j, pt);
      return { tipo: 'alvo', p: `Toque ${pt[3]}.`, figura: desenhoInstrumento(j.partes.desenho, { toque: true }), certa: pt[0], resposta: pt[1], explica: `${pt[1]}: ${pt[2]}` };
    },
    'parte-nome': (j, ja) => {
      const pt = ja || tira('parte', j.partes.partes);
      return { p: `Que ${j.partes.desenho === 'bateria' ? 'peça' : 'parte'} é essa, marcada no desenho?`, figura: desenhoInstrumento(j.partes.desenho, { marcada: pt[0] }), ...opcoes(pt[1], j.partes.partes.map((x) => x[1])), explica: `${pt[1]}: ${pt[2]}` };
    },
    'parte-funcao': (j) => {
      const pt = tira('parte', j.partes.partes);
      return { p: `“${esc(pt[2])}” Que ${j.partes.desenho === 'bateria' ? 'peça' : 'parte'} é essa?`, ...opcoes(pt[1], j.partes.partes.map((x) => x[1])), explica: `${pt[1]}: ${pt[2]}` };
    },
  };

  // A trilha (trilha.js) usa os mesmos geradores e desenhos.
  window.MUSICA = { GERADORES, figuraCordas, figuraTeclado, desenhoInstrumento, embaralha, sorteia, tira, zerarSacolas, esc, tocar, tocarSom, CROM };
})();
