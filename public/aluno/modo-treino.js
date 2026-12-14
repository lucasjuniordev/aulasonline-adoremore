// Modo treino: o cronômetro de estudo da área do aluno.
// A sessão fica guardada no aparelho (localStorage), então continua contando ao trocar de página, com a tela
// apagada e até com o app fechado. Os minutos vão para o acompanhamento pelo USO.treino (uso.js), sempre pelo
// relógio: o que passou desde a última conta. Num treino livre, conta no máximo 2 horas.
// Nas páginas sem o cartão, uma barrinha em cima das abas mostra o tempo enquanto o treino roda.
(() => {
  const CHAVE = 'treino:sessao';
  const ESCOLHA = 'treino:alvo';
  const LIVRE_MAX = 120 * 60e3;
  const agora = () => Date.now();
  const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || null; } catch { return null; } };
  const gravar = (x) => { try { if (x) localStorage.setItem(CHAVE, JSON.stringify(x)); else localStorage.removeItem(CHAVE); } catch { /* sem armazenamento */ } };
  // Sessão: { alvo (min, 0 = livre), estado: rodando | pausado | acabou, base (ms antes do trecho atual), desde (início do trecho), contado (ms já mandados) }
  const limite = (x) => (x.alvo ? x.alvo * 60e3 : LIVRE_MAX);
  const passou = (x) => Math.min(limite(x), x.base + (x.estado === 'rodando' ? agora() - x.desde : 0));
  let somadoAqui = 0; // segundos contados com esta página aberta (para os números do cartão)
  let acabouAgora = false;

  // Manda o que passou desde a última conta e vê se o tempo acabou.
  function contar() {
    const x = ler();
    if (!x) return null;
    const p = passou(x);
    const novos = Math.floor((p - x.contado) / 1000);
    if (novos > 0) { x.contado += novos * 1000; somadoAqui += novos; window.USO?.treino?.(novos); }
    if (x.estado === 'rodando' && p >= limite(x)) { x.estado = 'acabou'; x.base = p; acabouAgora = document.visibilityState === 'visible'; }
    gravar(x);
    return x;
  }

  let som = null;
  const aviso = () => {
    navigator.vibrate?.([200, 100, 200]);
    try {
      som ||= new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.35, 0.7].forEach((d) => { const o = som.createOscillator(), g = som.createGain(), t = som.currentTime + d; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g).connect(som.destination); o.start(t); o.stop(t + 0.32); });
    } catch { /* sem som */ }
  };
  const relogio = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return `${h ? `${h}:${String(m).padStart(2, '0')}` : String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  const tempoDe = (x) => (x.alvo && x.estado !== 'acabou' ? limite(x) - passou(x) : passou(x));
  const minTxt = (ms) => { const m = Math.round(ms / 60e3); return `${m} ${m === 1 ? 'minuto' : 'minutos'}`; };

  // ---------- Cartão (página de aulas e Ferramentas) ----------
  const card = document.querySelector('[data-modo-treino]');
  const $ = (s) => card?.querySelector(s);
  const base = card ? { hoje: Number(card.dataset.hoje) || 0, semana: Number(card.dataset.semana) || 0 } : null;
  const meta = card?.querySelector('[data-mt-meta]');

  if (card) {
    try { const a = localStorage.getItem(ESCOLHA); const r = a != null && card.querySelector(`input[name="mt-min"][value="${a}"]`); if (r) r.checked = true; } catch { /* sem armazenamento */ }
    $('[data-mt-comecar]').addEventListener('click', () => {
      const alvo = Number(card.querySelector('input[name="mt-min"]:checked')?.value) || 0;
      try { localStorage.setItem(ESCOLHA, String(alvo)); } catch { /* sem armazenamento */ }
      contar(); // fecha a conta de uma sessão antiga, se tiver
      try { som ||= new (window.AudioContext || window.webkitAudioContext)(); som.resume?.(); } catch { /* sem som */ }
      gravar({ alvo, estado: 'rodando', base: 0, desde: agora(), contado: 0 });
      desenhar();
    });
    $('[data-mt-pausar]').addEventListener('click', () => {
      const x = contar();
      if (!x) return;
      if (x.estado === 'rodando') { x.base = passou(x); x.estado = 'pausado'; }
      else if (x.estado === 'pausado') { x.desde = agora(); x.estado = 'rodando'; }
      else if (x.estado === 'acabou') { gravar(null); desenhar(); return; }
      gravar(x); desenhar();
    });
    $('[data-mt-parar]').addEventListener('click', () => { contar(); gravar(null); desenhar(); });
  }

  // ---------- Barrinha nas outras páginas ----------
  let barra = null;
  if (!card && document.querySelector('.abas')) {
    barra = document.createElement('div');
    barra.className = 'mt-barra';
    barra.hidden = true;
    barra.innerHTML = '<a href="/aluno#modo-treino" class="mt-barra__txt"><span data-b-estado>Treinando</span> <b class="num" data-b-tempo>00:00</b></a><button type="button" class="mt-barra__btn" data-b-btn>Pausar</button>';
    document.body.append(barra);
    barra.querySelector('[data-b-btn]').addEventListener('click', () => {
      const x = contar();
      if (!x) return;
      if (x.estado === 'rodando') { x.base = passou(x); x.estado = 'pausado'; gravar(x); }
      else if (x.estado === 'pausado') { x.desde = agora(); x.estado = 'rodando'; gravar(x); }
      else gravar(null);
      desenhar();
    });
  }

  function desenhar() {
    const x = ler();
    if (acabouAgora) { acabouAgora = false; aviso(); }
    if (card) {
      const ativo = Boolean(x);
      $('[data-mt-parado]').hidden = ativo;
      $('[data-mt-rodando]').hidden = !ativo;
      card.classList.toggle('modo-treino--rodando', x?.estado === 'rodando');
      card.classList.toggle('modo-treino--acabou', x?.estado === 'acabou');
      if (x) {
        $('[data-mt-relogio]').textContent = x.estado === 'acabou' ? 'Acabou!' : relogio(tempoDe(x));
        $('[data-mt-estado]').textContent = x.estado === 'acabou' ? `Você treinou ${minTxt(passou(x))}. Muito bem!`
          : x.estado === 'pausado' ? 'Pausado' : x.alvo ? `Faltam (de ${x.alvo} min)` : 'Treinando há';
        $('[data-mt-pausar]').textContent = x.estado === 'rodando' ? 'Pausar' : x.estado === 'pausado' ? 'Continuar' : 'Treinar de novo';
        $('[data-mt-parar]').hidden = x.estado === 'acabou';
        $('[data-mt-dica]').hidden = x.estado === 'acabou';
      }
      const ms = (s) => String(Math.round(s / 60));
      $('[data-mt-hoje]').textContent = ms(base.hoje + somadoAqui);
      $('[data-mt-semana]').textContent = ms(base.semana + somadoAqui);
      if (meta) {
        const alvo = Number(meta.dataset.mtMeta), feito = Math.min(alvo, Number(meta.dataset.mtMetaFeito) + Math.round(somadoAqui / 60));
        meta.querySelector('[data-mt-meta-txt]').textContent = `${feito} de ${alvo} min`;
        meta.querySelector('[data-mt-meta-barra]').style.width = `${Math.min(100, Math.round((feito / alvo) * 100))}%`;
      }
    }
    if (barra) {
      barra.hidden = !x;
      document.body.classList.toggle('com-treino', Boolean(x));
      if (x) {
        barra.classList.toggle('mt-barra--acabou', x.estado === 'acabou');
        barra.querySelector('[data-b-estado]').textContent = x.estado === 'acabou' ? 'Treino feito!' : x.estado === 'pausado' ? 'Treino pausado' : x.alvo ? 'Treino: faltam' : 'Treinando há';
        barra.querySelector('[data-b-tempo]').textContent = x.estado === 'acabou' ? minTxt(passou(x)) : relogio(tempoDe(x));
        barra.querySelector('[data-b-btn]').textContent = x.estado === 'rodando' ? 'Pausar' : x.estado === 'pausado' ? 'Continuar' : 'Fechar';
      }
    }
  }

  contar();
  desenhar();
  setInterval(() => { if (ler()?.estado === 'rodando') { contar(); desenhar(); } }, 500);
  addEventListener('storage', (e) => { if (e.key === CHAVE) desenhar(); });
  // Ao esconder a página, fecha a conta e já manda (o uso.js guarda se estiver sem internet).
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { contar(); window.USO?.enviar?.(); } else { contar(); desenhar(); } });
  addEventListener('pagehide', () => { contar(); window.USO?.enviar?.(); });
})();
