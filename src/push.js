// Avisos no celular (Web Push). O Worker não tem o web-push do Node, então a cifra do aviso (RFC 8291, aes128gcm)
// e a assinatura VAPID (RFC 8292, ES256) são feitas aqui com WebCrypto.
// Secret VAPID_PRIVATE: a chave em JWK, com x, y e d (README, "Avisos no celular"). Sem ele, o botão não aparece e nada sai.
// Os avisos de evento (prova liberada, gravação comentada, lição nova) saem na hora; "não mandar mais" (sem_mensagens) vale aqui também.
import { ehProducao, PROD_HOST } from './comum.js';

const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const deB64u = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const txt = (s) => new TextEncoder().encode(s);
const junta = (...partes) => {
  const r = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of partes) { r.set(p, i); i += p.length; }
  return r;
};

function chaves(env) {
  try { const j = JSON.parse(env.VAPID_PRIVATE || ''); return j.x && j.y && j.d ? j : null; } catch { return null; }
}
// A chave pública que o navegador usa ao se inscrever (applicationServerKey): 0x04 + x + y.
export function chavePublica(env) {
  const j = chaves(env);
  return j ? b64u(junta([4], deB64u(j.x), deB64u(j.y))) : '';
}

async function hkdf(salt, ikm, info, bytes) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bytes * 8));
}

// Cifra o texto para um aparelho ({ p256dh, auth } da inscrição). Um registro só, de até 4096 bytes.
// teste: { salt, par } fixos, para conferir com o exemplo do RFC 8291 (apêndice A).
export async function cifrar(texto, { p256dh, auth }, teste = {}) {
  const ua = deB64u(p256dh);
  const par = teste.par || await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const as = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const chaveUa = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const segredo = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: chaveUa }, par.privateKey, 256));
  const ikm = await hkdf(deB64u(auth), segredo, junta(txt('WebPush: info\0'), ua, as), 32);
  const salt = teste.salt || crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, txt('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, txt('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, junta(txt(texto), [2])));
  const rs = new Uint8Array(4);
  new DataView(rs.buffer).setUint32(0, 4096);
  return junta(salt, rs, [as.length], as, cifrado);
}

// Cabeçalho Authorization do VAPID: um JWT ES256 para a origem do serviço de push, válido por 12 horas.
export async function vapid(endpoint, env, agora = Date.now()) {
  const j = chaves(env);
  const cab = b64u(txt(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const corpo = b64u(txt(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(agora / 1000) + 12 * 3600, sub: `https://${PROD_HOST}` })));
  const k = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: j.x, y: j.y, d: j.d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const ass = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, txt(`${cab}.${corpo}`));
  return `vapid t=${cab}.${corpo}.${b64u(ass)}, k=${chavePublica(env)}`;
}

// Inscrição que o navegador manda (PushSubscription.toJSON()). Devolve { endpoint, p256dh, auth } ou null.
export function validarInscricao(o) {
  const endpoint = String(o?.endpoint ?? ''), p256dh = String(o?.keys?.p256dh ?? ''), auth = String(o?.keys?.auth ?? '');
  try {
    if (endpoint.length > 1000 || new URL(endpoint).protocol !== 'https:') return null;
    if (deB64u(p256dh).length !== 65 || deB64u(auth).length !== 16) return null;
  } catch { return null; }
  return { endpoint, p256dh, auth };
}

async function enviarUm(env, s, corpo) {
  const r = await fetch(s.endpoint, {
    method: 'POST', body: await cifrar(corpo, s),
    headers: { authorization: await vapid(s.endpoint, env), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(4 * 86400), urgency: 'normal' },
  });
  return r.status;
}

// Manda o aviso { title, body, url } para os aparelhos dos alunos que batem com o filtro. Só em produção.
// Nunca quebra a ação de quem disparou (liberar prova, comentar...): erro fica registrado na inscrição. Devolve quantos saíram.
async function avisar(env, req, onde, binds, aviso) {
  if (!ehProducao(req.url) || !chaves(env)) return 0;
  try {
    const { results } = await env.DB.prepare(`SELECT p.* FROM push_inscricoes p JOIN alunos a ON a.id = p.aluno_id WHERE a.sem_mensagens = 0 AND ${onde}`).bind(...binds).all();
    const corpo = JSON.stringify({ ...aviso, body: String(aviso.body).slice(0, 300) });
    const status = await Promise.all(results.map((s) => enviarUm(env, s, corpo).catch((e) => String(e?.message || e).slice(0, 200))));
    let ok = 0;
    for (const [k, st] of status.entries()) {
      if (st >= 200 && st < 300) ok++;
      else if (st === 404 || st === 410) await env.DB.prepare('DELETE FROM push_inscricoes WHERE id = ?').bind(results[k].id).run();
      else await env.DB.prepare("UPDATE push_inscricoes SET ultimo_erro = ?, erro_em = datetime('now') WHERE id = ?").bind(String(st), results[k].id).run();
    }
    return ok;
  } catch { return 0; } // antes da migração 0020
}
export const avisarAluno = (env, req, alunoId, aviso) => avisar(env, req, 'a.id = ?', [alunoId], aviso);
// A turma de um módulo; com professorId, só os alunos desse professor.
export const avisarTurma = (env, req, modulo, professorId, aviso) => (professorId
  ? avisar(env, req, 'a.modulo = ? AND a.professor_id = ?', [modulo, professorId], aviso)
  : avisar(env, req, 'a.modulo = ?', [modulo], aviso));
