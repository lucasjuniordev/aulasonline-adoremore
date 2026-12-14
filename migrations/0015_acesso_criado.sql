-- Primeiro acesso: o aluno entra com o WhatsApp e confirma um login com o nome. Até lá fica NULL.
ALTER TABLE alunos ADD COLUMN acesso_criado_em TEXT;
