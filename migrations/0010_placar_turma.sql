-- Desafio da semana: como o aluno aparece no placar da turma.
-- placar_mostrar NULL é o padrão pela idade: maiores de 18 aparecem (só o primeiro nome), menores não.
-- O aluno muda isso em /aluno/conta: 1 aparece, 0 não aparece. O apelido troca o primeiro nome no placar.
ALTER TABLE alunos ADD COLUMN placar_mostrar INTEGER CHECK (placar_mostrar IN (0, 1));
ALTER TABLE alunos ADD COLUMN apelido TEXT;
