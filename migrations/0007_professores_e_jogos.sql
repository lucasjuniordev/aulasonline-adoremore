-- Professores convidados: entram em /prof com o e-mail e a senha (o telefone, até trocar).
-- Cada um só vê os alunos e o conteúdo dos instrumentos dele.
CREATE TABLE professores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,          -- login, em minúsculas
  telefone TEXT NOT NULL,              -- a senha inicial: só os números com DDD
  instrumentos TEXT NOT NULL,          -- JSON, ex.: ["Violão","Guitarra"]
  senha_hash TEXT,                     -- NULL: a senha é o telefone
  senha_versao INTEGER NOT NULL DEFAULT 0,
  falhas INTEGER NOT NULL DEFAULT 0,
  bloqueado_ate TEXT,
  ativo INTEGER NOT NULL DEFAULT 1,
  ultimo_acesso TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Trilha de jogos: cada fase jogada (XP, acertos, se terminou com vidas). A ofensiva sai dos dias com fase concluída.
CREATE TABLE jogos_partidas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  aluno_id INTEGER NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
  fase TEXT NOT NULL,
  acertos INTEGER NOT NULL,
  total INTEGER NOT NULL,
  xp INTEGER NOT NULL,
  concluida INTEGER NOT NULL,
  feita_em TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX jogos_partidas_aluno ON jogos_partidas (aluno_id);

-- Professor que ajuda a revisar: vê o conteúdo de todos os instrumentos (a chamada e a turma continuam só as dele).
ALTER TABLE professores ADD COLUMN todos INTEGER NOT NULL DEFAULT 0;

-- Sugestões de correção no conteúdo, feitas pela coordenação ou por professores no modo revisão.
CREATE TABLE sugestoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  autor TEXT NOT NULL,                 -- nome do professor ou e-mail da coordenação
  professor_id INTEGER REFERENCES professores(id) ON DELETE SET NULL,
  modulo TEXT NOT NULL,
  onde TEXT NOT NULL,                  -- ex.: "Aulas › Aula 1 › Resumo › Cordas soltas"
  trecho TEXT,                         -- o texto atual daquele ponto, para achar fácil
  texto TEXT NOT NULL,                 -- a sugestão
  status TEXT NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta', 'feita')),
  criada_em TEXT NOT NULL DEFAULT (datetime('now')),
  feita_em TEXT
);
