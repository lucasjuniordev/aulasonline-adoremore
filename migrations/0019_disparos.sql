-- Insights dos alunos (/admin/insights): cada mensagem aberta no WhatsApp (à mão) ou mandada por um bot fica
-- registrada, para ninguém receber mais de uma por semana. sem_mensagens: o aluno (ou responsável) pediu para não receber.
ALTER TABLE alunos ADD COLUMN sem_mensagens INTEGER NOT NULL DEFAULT 0;
CREATE TABLE disparos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  aluno_id INTEGER NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
  grupo TEXT NOT NULL,                 -- o grupo da mensagem (sem_acesso, sumido, licao...)
  canal TEXT NOT NULL,                 -- manual (abriu o WhatsApp pelo painel) ou bot
  texto TEXT,
  feito_em TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX disparos_aluno ON disparos (aluno_id, feito_em);
