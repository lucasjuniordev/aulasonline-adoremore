-- Avisos no celular (Web Push, src/push.js): cada aparelho em que o aluno tocou "Ativar avisos".
-- O endpoint é único: se outro aluno ativar no mesmo aparelho, a linha passa para ele.
-- Quando o serviço de push responde 404 ou 410 (aparelho desinstalou ou desligou), a linha é apagada.
CREATE TABLE push_inscricoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  aluno_id INTEGER NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  criada_em TEXT NOT NULL DEFAULT (datetime('now')),
  ultimo_erro TEXT,                    -- o último envio que falhou (status ou mensagem), para a coordenação entender
  erro_em TEXT
);
CREATE INDEX push_aluno ON push_inscricoes (aluno_id);
