-- Histórico do aluno: cada partida do fliperama e do treino livre (antes o recorde ficava só no aparelho)
-- e cada aula de sábado aberta na área do aluno. Presença, exercícios, provas e trilha já tinham tabela.

CREATE TABLE placares (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  aluno_id INTEGER NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
  modulo TEXT NOT NULL,                -- módulo em que jogou (a coordenação pode trocar o módulo do aluno)
  jogo TEXT NOT NULL,                  -- ex.: 'fliperama:memoria', 'fliperama:ritmo-ode', 'treino:quiz' (lista em src/historico.js)
  valor INTEGER NOT NULL,              -- o placar: pontos, acertos, jogadas, palavras seguidas ou décimos de segundo
  total INTEGER,                       -- de quantos (10 rodadas, 10 cartas...), quando o jogo tem total
  erros INTEGER,                       -- só nos jogos de tempo: o recorde só vale sem erro
  estrelas INTEGER,                    -- 0 a 3, quando o jogo dá estrelas
  feita_em TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX placares_aluno ON placares (aluno_id, jogo);

CREATE TABLE aulas_vistas (
  aluno_id INTEGER NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
  encontro TEXT NOT NULL,              -- id da aula de sábado em src/encontros.js, ex.: 'aula-2026-11-28'
  versao TEXT NOT NULL CHECK (versao IN ('resumo', 'completo')),
  vezes INTEGER NOT NULL DEFAULT 1,
  primeira_em TEXT NOT NULL DEFAULT (datetime('now')),
  ultima_em TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (aluno_id, encontro, versao)
);
