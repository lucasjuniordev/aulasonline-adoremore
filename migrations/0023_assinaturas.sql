-- Assinatura pelo Mercado Pago: e-mail do cadastro, a assinatura de cada aluno e os pagamentos já processados.
ALTER TABLE inscricoes ADD COLUMN email TEXT;

CREATE TABLE assinaturas (
  aluno_id INTEGER PRIMARY KEY REFERENCES alunos(id) ON DELETE CASCADE,
  plano TEXT NOT NULL,                       -- mensal ou anual
  status TEXT NOT NULL DEFAULT 'pendente',   -- pendente (esperando o pagamento) ou ativa
  valido_ate TEXT,                           -- UTC; o acesso vale até aqui
  mp_assinatura TEXT,                        -- id da assinatura do mensal (preapproval) no Mercado Pago
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE pagamentos_mp (
  id TEXT PRIMARY KEY,                       -- "pag:<id no Mercado Pago>": cada pagamento libera uma vez só
  aluno_id INTEGER REFERENCES alunos(id) ON DELETE SET NULL,
  plano TEXT NOT NULL,
  valor REAL NOT NULL,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
