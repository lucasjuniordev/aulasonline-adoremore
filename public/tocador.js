// Tocador do app para as gravações (botão, barra e tempo), no lugar do player cinza do navegador.
// Serve à área do aluno e às gravações da coordenação e dos professores. Sem este script, o <audio controls> funciona como sempre.
(() => {
  const ICO = (id) => `<svg class="ico ico--cheio" aria-hidden="true"><use href="/icones.svg#${id}"/></svg>`;
  const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const tocadores = [];
  document.querySelectorAll('audio[data-tocador][controls]').forEach((au) => {
    const box = document.createElement('div');
    box.className = 'tocador';
    box.innerHTML = `<button type="button" class="tocador__botao" aria-label="Ouvir a gravação">${ICO('tocar')}</button>
      <div class="tocador__trilha" role="slider" tabindex="0" aria-label="Posição na gravação" aria-valuemin="0" aria-valuenow="0"><span></span></div>
      <span class="tocador__tempo"></span>`;
    au.removeAttribute('controls');
    au.before(box);
    box.append(au);
    const [btn, trilha, tempoTxt] = [box.querySelector('button'), box.querySelector('.tocador__trilha'), box.querySelector('.tocador__tempo')];
    const total = () => (Number.isFinite(au.duration) && au.duration > 0 ? au.duration : Number(au.dataset.segundos) || 0);
    const mostrar = () => {
      const t = total(), p = t ? Math.min(1, au.currentTime / t) : 0;
      trilha.firstElementChild.style.transform = `scaleX(${p})`;
      trilha.setAttribute('aria-valuemax', String(Math.round(t)));
      trilha.setAttribute('aria-valuenow', String(Math.round(au.currentTime)));
      trilha.setAttribute('aria-valuetext', `${mmss(au.currentTime)} de ${mmss(t)}`);
      tempoTxt.textContent = au.paused && !au.currentTime ? mmss(t) : `${mmss(au.currentTime)} / ${mmss(t)}`;
      btn.innerHTML = ICO(au.paused ? 'tocar' : 'pausar');
      btn.setAttribute('aria-label', au.paused ? 'Ouvir a gravação' : 'Pausar');
      box.classList.toggle('tocando', !au.paused);
    };
    const ir = (t) => { const d = total(); if (d) { au.currentTime = Math.max(0, Math.min(d, t)); mostrar(); } };
    btn.addEventListener('click', () => {
      if (au.paused) { tocadores.forEach((x) => { if (x !== au) x.pause(); }); au.play().catch(() => {}); } else au.pause();
    });
    trilha.addEventListener('pointerdown', (e) => { const r = trilha.getBoundingClientRect(); ir(((e.clientX - r.left) / r.width) * total()); });
    trilha.addEventListener('keydown', (e) => {
      const passo = { ArrowRight: 2, ArrowUp: 2, ArrowLeft: -2, ArrowDown: -2 }[e.key];
      if (passo) { e.preventDefault(); ir(au.currentTime + passo); }
      else if (e.key === 'Home') { e.preventDefault(); ir(0); } else if (e.key === 'End') { e.preventDefault(); ir(total()); }
    });
    ['play', 'pause', 'timeupdate', 'loadedmetadata', 'ended'].forEach((ev) => au.addEventListener(ev, mostrar));
    au.addEventListener('ended', () => { au.currentTime = 0; mostrar(); });
    tocadores.push(au);
    mostrar();
  });
})();
