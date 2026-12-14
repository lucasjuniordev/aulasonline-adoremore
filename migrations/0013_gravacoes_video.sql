-- Vídeos nas gravações: o arquivo sai do R2 depois que o Prof Júnior revisa (ou sozinho, 14 dias depois de enviado,
-- pelo cron diário). A linha continua, com o comentário, para o histórico do aluno.
ALTER TABLE gravacoes ADD COLUMN arquivo_apagado_em TEXT;
ALTER TABLE gravacoes ADD COLUMN apagado_por TEXT; -- 'revisão' ou 'automático'
