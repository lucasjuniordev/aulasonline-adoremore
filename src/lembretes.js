// Lembretes automáticos por push (wrangler.jsonc › triggers):
// - toda quarta às 18h de Brasília: um lembrete por aluno com push ativo, para quem está com lição pendente,
//   sumiu ou entra mas não treina (no máximo 1 lembrete por semana; fica em disparos com canal 'push');
// - todo dia às 9h17: avisa a turma da lição agendada que começa hoje (a que já avisou não avisa de novo)
//   e, no domingo, manda o parabéns por push para o destaque da semana (o WhatsApp de parabéns é opcional, na fila).
// O WhatsApp continua à mão, nas Insights: o push não conta para a regra de 1 mensagem a cada 7 dias.
import { PROD_HOST, TZ, hojeBR, utc } from './comum.js';
import { carregarInsights } from './insights.js';
import { avisarAluno, avisarTurma } from './push.js';
import { avisoLicao } from './treino.js';

export const CRON_LEMBRETES = '0 21 * * 3';
const ORIGEM = { url: `https://${PROD_HOST}/` }; // o cron só roda em produção
const DIAS_ENTRE_LEMBRETES = 6; // quarta a quarta, com folga

// Na ordem: o lembrete do aluno é o do primeiro grupo em que ele está.
export const LEMBRETES = {
  licao: (x) => ({ title: 'Lição de casa', body: `A lição está em ${x.numeros.licao}. Que tal terminar hoje?`, url: '/aluno' }),
  sumido: () => ({ title: 'Sentimos sua falta', body: 'Faz uns dias que você não aparece. Que tal 5 minutinhos de treino hoje?', url: '/aluno' }),
  sem_treino: () => ({ title: 'Hora de treinar', body: 'Que tal 5 minutinhos no Modo treino hoje? O desafio da semana está esperando.', url: '/aluno#modo-treino' }),
};

const DESTAQUE = { destaque: () => ({ title: 'Destaque da semana', body: 'Você treinou bastante nesta semana. Parabéns, continue assim!', url: '/aluno/conta' }) };

// Manda o lembrete do primeiro grupo de `modelos` em que o aluno está, no máximo 1 por semana para cada tipo
// (lembrete ou destaque), e registra em disparos com canal 'push'. Devolve quantos saíram.
async function lembrar(env, agora, modelos) {
  const destaque = 'destaque' in modelos;
  const [lista, ultimos] = await Promise.all([
    carregarInsights(env, agora),
    env.DB.prepare(`SELECT aluno_id, max(feito_em) AS feito_em FROM disparos WHERE canal = 'push' AND grupo ${destaque ? '=' : '<>'} 'destaque' GROUP BY aluno_id`).all().then((r) => r.results),
  ]);
  const ult = Object.fromEntries(ultimos.map((r) => [r.aluno_id, r.feito_em]));
  let enviados = 0;
  for (const x of lista) {
    const grupo = Object.keys(modelos).find((g) => x.grupos.includes(g));
    if (!grupo || !x.push || (ult[x.id] && agora - utc(ult[x.id]) < DIAS_ENTRE_LEMBRETES * 864e5)) continue;
    const aviso = modelos[grupo](x);
    if (await avisarAluno(env, ORIGEM, x.id, aviso)) {
      await env.DB.prepare("INSERT INTO disparos (aluno_id, grupo, canal, texto, feito_em) VALUES (?, ?, 'push', ?, ?)").bind(x.id, grupo, `${aviso.title}: ${aviso.body}`, agora.toISOString().replace('T', ' ').slice(0, 19)).run();
      enviados++;
    }
  }
  return enviados;
}
export const lembretesDaSemana = (env, agora = new Date()) => lembrar(env, agora, LEMBRETES);
const domingo = (agora) => new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: TZ }).format(agora) === 'Sun';
export const destaquesDoDomingo = async (env, agora = new Date()) => (domingo(agora) ? lembrar(env, agora, DESTAQUE) : 0);

export async function licoesDeHoje(env, agora = new Date()) {
  const { results } = await env.DB.prepare('SELECT id, modulo, professor_id, titulo FROM licoes WHERE rascunho = 0 AND inicio = ? AND avisada_em IS NULL').bind(hojeBR(agora)).all();
  for (const l of results) {
    await avisarTurma(env, ORIGEM, l.modulo, l.professor_id, avisoLicao(l.titulo));
    await env.DB.prepare("UPDATE licoes SET avisada_em = datetime('now') WHERE id = ?").bind(l.id).run();
  }
  return results.length;
}
