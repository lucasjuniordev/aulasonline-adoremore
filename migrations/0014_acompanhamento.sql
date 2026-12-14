-- Acompanhamento do treino (src/treino.js).
-- atividade: só os segundos de uso por dia, por página e por ferramenta (nada do que o aluno toca). Uma linha por
-- aluno, dia, tipo e item, somando ao longo do dia: 50 alunos dão umas 100 mil linhas por ano.
CREATE TABLE atividade (
  aluno_id INTEGER NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
  dia TEXT NOT NULL,                 -- AAAA-MM-DD, horário de Brasília
  tipo TEXT NOT NULL,                -- 'pagina' ou 'ferramenta'
  item TEXT NOT NULL,                -- aulas, jogos, provas, ferramentas, conta | afinador, metronomo, troca...
  segundos INTEGER NOT NULL DEFAULT 0,
  vezes INTEGER NOT NULL DEFAULT 0,  -- quantas vezes abriu ou ligou a ferramenta
  PRIMARY KEY (aluno_id, dia, tipo, item)
);
-- licoes: lição de casa de uma turma (módulo), criada pela coordenação ou pelo professor depois da aula.
-- itens é um JSON: [{ "tipo": "exercicio|fase|aula|prova|jogo|ferramenta|gravacao|treino", "id": "...", "meta": n }]
CREATE TABLE licoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  modulo TEXT NOT NULL,
  titulo TEXT NOT NULL,
  itens TEXT NOT NULL,
  prazo TEXT,                        -- AAAA-MM-DD
  criada_por TEXT,
  criada_em TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX licoes_modulo ON licoes (modulo, criada_em);
