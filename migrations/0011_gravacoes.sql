-- Gravações que o aluno manda para o professor. O áudio fica no R2 (bucket aulas-musica-gravacoes, binding GRAVACOES);
-- aqui ficam os dados e o comentário. O professor vê as gravações dos instrumentos dele; a coordenação vê todas.
CREATE TABLE gravacoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  aluno_id INTEGER NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
  modulo TEXT NOT NULL,                -- módulo do aluno quando gravou
  chave TEXT NOT NULL UNIQUE,          -- nome do objeto no R2, ex.: alunos/7/1764460000000-a1b2c3d4e5f6.webm
  tipo TEXT NOT NULL,                  -- audio/webm, audio/mp4...
  tamanho INTEGER NOT NULL,            -- bytes
  segundos INTEGER,
  titulo TEXT,                         -- o que tocou (opcional)
  recado TEXT,                         -- recado do aluno (opcional)
  comentario TEXT,                     -- resposta do professor ou da coordenação
  comentado_por TEXT,
  comentado_em TEXT,
  comentario_visto INTEGER NOT NULL DEFAULT 0, -- o aluno já abriu a página depois do comentário
  criada_em TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX gravacoes_aluno ON gravacoes (aluno_id);
