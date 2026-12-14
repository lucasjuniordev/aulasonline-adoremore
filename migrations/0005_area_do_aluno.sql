-- Área do aluno: um acesso por inscrição, presença das aulas, exercícios feitos e provas.

CREATE TABLE alunos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  inscricao_id INTEGER NOT NULL UNIQUE REFERENCES inscricoes(id) ON DELETE CASCADE,
  login TEXT NOT NULL UNIQUE,          -- nome.sobrenome, sem acento
  modulo TEXT NOT NULL,                -- Violão, Guitarra, Baixo, Bateria ou Teclado (começa no 1º instrumento)
  senha_hash TEXT,                     -- NULL: a senha é o WhatsApp da inscrição, só os números com DDD
  senha_versao INTEGER NOT NULL DEFAULT 0, -- sobe quando a senha muda; derruba as sessões antigas
  falhas INTEGER NOT NULL DEFAULT 0,
  bloqueado_ate TEXT,
  ultimo_acesso TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE presencas (
  aluno_id INTEGER NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
  data TEXT NOT NULL,                  -- dia da aula, "2026-11-28"
  status TEXT NOT NULL CHECK (status IN ('presente', 'falta', 'justificada')),
  marcado_em TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (aluno_id, data)
);

CREATE TABLE progresso (
  aluno_id INTEGER NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
  item TEXT NOT NULL,                  -- id do exercício em src/conteudo.js
  feito_em TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (aluno_id, item)
);

CREATE TABLE provas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  aluno_id INTEGER NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
  prova TEXT NOT NULL,                 -- id da prova em src/conteudo.js
  acertos INTEGER NOT NULL,
  total INTEGER NOT NULL,
  respostas TEXT NOT NULL,             -- JSON com a opção marcada em cada pergunta
  feita_em TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX provas_aluno ON provas (aluno_id, prova);

-- Segredo que assina o cookie de sessão do aluno. Gerado aqui, nunca sai do banco.
CREATE TABLE config (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
INSERT INTO config (chave, valor) VALUES ('segredo_sessao', lower(hex(randomblob(32))));
