// Provas que a coordenação liberou para os alunos. Ficam na tabela config (chave 'provas_liberadas', lista JSON de ids).
// Sem liberar, a prova não aparece para o aluno (a revisão da coordenação e dos professores continua vendo todas).
// O professor libera só para os alunos dele: chave própria, 'provas_liberadas_prof_<id>'.
const CHAVE = 'provas_liberadas';
const chave = (profId) => (profId ? `${CHAVE}_prof_${Number(profId)}` : CHAVE);

export async function provasLiberadas(env, profId = null) {
  try {
    const r = await env.DB.prepare('SELECT valor FROM config WHERE chave = ?').bind(chave(profId)).first();
    const v = JSON.parse(r?.valor || '[]');
    return new Set(Array.isArray(v) ? v.map(String) : []);
  } catch { return new Set(); }
}

// liga = true libera, false recolhe. Devolve o conjunto novo.
export async function liberarProvas(env, ids, liga = true, profId = null) {
  const atual = await provasLiberadas(env, profId);
  for (const id of ids) liga ? atual.add(String(id)) : atual.delete(String(id));
  const valor = JSON.stringify([...atual].sort());
  await env.DB.prepare('INSERT INTO config (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor').bind(chave(profId), valor).run();
  return atual;
}
