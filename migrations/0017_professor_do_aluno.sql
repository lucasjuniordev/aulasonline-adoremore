-- Professor do aluno: o professor só vê, chama e passa lição para os alunos marcados para ele. NULL: só a coordenação.
ALTER TABLE alunos ADD COLUMN professor_id INTEGER REFERENCES professores(id) ON DELETE SET NULL;
-- Lição de casa: de quem é (NULL: coordenação, vale para a turma toda do instrumento; senão só os alunos do professor),
-- quando começa (NULL: já) e rascunho (1: ainda não aparece para ninguém).
ALTER TABLE licoes ADD COLUMN professor_id INTEGER;
ALTER TABLE licoes ADD COLUMN inicio TEXT;
ALTER TABLE licoes ADD COLUMN rascunho INTEGER NOT NULL DEFAULT 0;
