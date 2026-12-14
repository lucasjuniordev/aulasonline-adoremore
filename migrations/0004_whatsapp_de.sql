-- De quem é o WhatsApp de um aluno menor: 'aluno' ou 'responsavel'. Vazio = não informado (inscrições antigas).
ALTER TABLE inscricoes ADD COLUMN whatsapp_de TEXT;
