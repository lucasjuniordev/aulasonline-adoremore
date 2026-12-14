// Gravar para o Prof Júnior: áudio ou vídeo com o microfone e a câmera (MediaRecorder), deixa ver antes e manda
// direto para /aluno/gravacoes/enviar (o arquivo vai como corpo do pedido, com barra de progresso).
(() => {
  const raiz = document.querySelector('[data-gravador]');
  if (!raiz) return;
  document.querySelectorAll('form[data-pergunta]').forEach((f) => f.addEventListener('submit', (e) => { if (!confirm(f.dataset.pergunta)) e.preventDefault(); }));
  const $ = (s) => raiz.querySelector(s);
  const botao = $('[data-gravar]'), tempo = $('[data-tempo]'), estado = $('[data-estado]'), nivel = $('[data-nivel-mic]');
  const envio = $('[data-envio]'), ouvir = $('[data-ouvir]'), ver = $('[data-ouvir-video]'), tamanhoTxt = $('[data-tamanho]');
  const progresso = $('[data-progresso]'), opcoesVideo = $('[data-opcoes-video]'), previa = $('[data-previa]');
  const qualidade = $('[data-qualidade]'), camera = $('[data-camera]');
  const MAX = 180;
  if (raiz.hasAttribute('data-desligado')) { botao.disabled = true; raiz.querySelectorAll('[data-modo]').forEach((b) => { b.disabled = true; }); return; }
  if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) {
    botao.disabled = true;
    estado.textContent = 'Este navegador não grava. Use o Chrome ou o Safari atualizados.';
    return;
  }
  const suporta = (t) => (MediaRecorder.isTypeSupported ? MediaRecorder.isTypeSupported(t) : false);
  // MP4 primeiro: toca em qualquer aparelho (iPhone incluído). WebM quando o navegador não grava MP4.
  const TIPOS = {
    audio: ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'],
    video: ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'],
  };
  const QUALIDADE = { normal: { w: 1280, h: 720, bps: 1800000 }, leve: { w: 854, h: 480, bps: 800000 } };
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const mb = (b) => `${(b / 1048576).toFixed(1).replace('.', ',')} MB`;
  let modo = 'audio', rec = null, stream = null, partes = [], inicio = 0, relogio = 0, ctx = null, quadro = 0, blob = null, segundos = 0, previaStream = null;

  // ----- Áudio ou vídeo -----
  const pararPrevia = () => { previaStream?.getTracks().forEach((t) => t.stop()); previaStream = null; previa.srcObject = null; };
  async function ligarPrevia() {
    pararPrevia();
    if (modo !== 'video') return;
    try {
      const q = QUALIDADE[qualidade.value];
      previaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: camera.value, width: { ideal: q.w }, height: { ideal: q.h }, frameRate: { ideal: 30, max: 30 } }, audio: false });
      previa.srcObject = previaStream;
      previa.play().catch(() => {});
    } catch {
      estado.textContent = 'Sem permissão para a câmera. Libere nas configurações do navegador.';
    }
  }
  raiz.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => {
    if (rec?.state === 'recording') return;
    modo = b.dataset.modo;
    raiz.querySelectorAll('[data-modo]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    opcoesVideo.hidden = modo !== 'video';
    raiz.classList.toggle('modo-video', modo === 'video');
    descartar();
    if (modo === 'video') ligarPrevia(); else pararPrevia();
  }));
  qualidade.addEventListener('change', ligarPrevia);
  camera.addEventListener('change', ligarPrevia);

  function limparMic() {
    cancelAnimationFrame(quadro); clearInterval(relogio);
    stream?.getTracks().forEach((t) => t.stop()); stream = null; window.sessaoAudio?.('playback');
    ctx?.close().catch(() => {}); ctx = null;
    nivel.style.setProperty('--n', '0');
  }
  async function comecar() {
    const video = modo === 'video';
    const q = QUALIDADE[qualidade.value];
    pararPrevia();
    try {
      window.sessaoAudio?.('auto');
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        video: video ? { facingMode: camera.value, width: { ideal: q.w }, height: { ideal: q.h }, frameRate: { ideal: 30, max: 30 } } : false,
      });
    } catch {
      estado.textContent = video ? 'Sem permissão para a câmera e o microfone. Libere nas configurações do navegador.' : 'Sem permissão para o microfone. Libere nas configurações do navegador e tente de novo.';
      if (video) ligarPrevia();
      return;
    }
    if (video) { previa.srcObject = stream; previa.play().catch(() => {}); }
    partes = []; blob = null; envio.hidden = true;
    const tipo = TIPOS[modo].find(suporta) || '';
    const opcoes = video ? { videoBitsPerSecond: q.bps, audioBitsPerSecond: 128000 } : { audioBitsPerSecond: 96000 };
    rec = new MediaRecorder(stream, tipo ? { ...opcoes, mimeType: tipo } : opcoes);
    rec.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
    rec.onstop = parou;
    rec.start(1000);
    inicio = performance.now();
    raiz.classList.add('gravando');
    window.USO?.liga('gravar');
    botao.setAttribute('aria-label', 'Parar');
    estado.textContent = 'Gravando... toque de novo para parar.';
    relogio = setInterval(() => {
      const s = (performance.now() - inicio) / 1000;
      tempo.textContent = fmt(s);
      if (s >= MAX) parar();
    }, 250);
    // Medidor de volume, para ver que o microfone está pegando.
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const an = ctx.createAnalyser(); an.fftSize = 1024;
      ctx.createMediaStreamSource(new MediaStream(stream.getAudioTracks())).connect(an);
      const buf = new Float32Array(an.fftSize);
      const passo = () => {
        an.getFloatTimeDomainData(buf);
        let soma = 0; for (const v of buf) soma += v * v;
        nivel.style.setProperty('--n', String(Math.min(1, Math.sqrt(soma / buf.length) * 4)));
        quadro = requestAnimationFrame(passo);
      };
      passo();
    } catch { /* sem medidor */ }
  }
  function parar() { if (rec?.state === 'recording') rec.stop(); }
  function parou() {
    segundos = Math.round((performance.now() - inicio) / 1000);
    limparMic();
    previa.srcObject = null;
    raiz.classList.remove('gravando');
    window.USO?.desliga('gravar');
    botao.setAttribute('aria-label', 'Gravar');
    blob = new Blob(partes, { type: (rec.mimeType || TIPOS[modo][0]).split(';')[0] });
    if (segundos < 1 || !blob.size) { estado.textContent = 'Ficou curto demais. Grave de novo.'; if (modo === 'video') ligarPrevia(); return; }
    const url = URL.createObjectURL(blob);
    const video = blob.type.startsWith('video/');
    ouvir.hidden = video; ver.hidden = !video;
    (video ? ver : ouvir).src = url;
    tamanhoTxt.textContent = `Tamanho: ${mb(blob.size)}.${video && blob.size > 15 * 1048576 ? ' Se puder, mande no Wi-Fi.' : ''}`;
    envio.hidden = false;
    estado.textContent = video ? 'Veja antes de mandar. Se não gostou, grave de novo.' : 'Ouça antes de mandar. Se não gostou, grave de novo.';
  }
  function descartar() {
    envio.hidden = true; blob = null; tempo.textContent = '0:00';
    progresso.hidden = true;
    estado.textContent = modo === 'video' ? 'Ajeite o celular para aparecer o instrumento e toque no botão vermelho.' : 'Toque no botão vermelho para gravar.';
  }
  botao.addEventListener('click', () => (rec?.state === 'recording' ? parar() : comecar()));
  $('[data-descartar]').addEventListener('click', () => { descartar(); if (modo === 'video') ligarPrevia(); });

  // ----- Envio direto, com barra de progresso -----
  envio.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!blob) return;
    const enviar = $('[data-enviar]');
    enviar.disabled = true; enviar.textContent = 'Enviando…';
    progresso.hidden = false; progresso.value = 0;
    const meta = { segundos, titulo: envio.titulo.value, recado: envio.recado.value };
    const x = new XMLHttpRequest();
    x.open('POST', '/aluno/gravacoes/enviar');
    x.setRequestHeader('content-type', blob.type);
    x.setRequestHeader('accept', 'application/json');
    x.setRequestHeader('x-gravacao', encodeURIComponent(JSON.stringify(meta)));
    x.upload.onprogress = (ev) => { if (ev.lengthComputable) progresso.value = Math.round((ev.loaded / ev.total) * 100); };
    const falhou = (msg) => { estado.textContent = msg; enviar.disabled = false; enviar.textContent = 'Enviar'; progresso.hidden = true; };
    x.onload = () => {
      let r = {};
      try { r = JSON.parse(x.responseText); } catch { /* resposta sem JSON */ }
      if (x.status === 413) return falhou('O arquivo ficou grande demais. Use a qualidade leve ou grave menos tempo.');
      if (r.ok) { location.href = `/aluno/ferramentas?aviso=${encodeURIComponent(r.aviso || 'Enviada!')}#gravar`; return; }
      falhou(r.erro || 'Não deu para enviar. Tente de novo.');
    };
    x.onerror = () => falhou('Sem internet: a gravação não foi enviada. Tente de novo.');
    x.send(blob);
  });
})();
