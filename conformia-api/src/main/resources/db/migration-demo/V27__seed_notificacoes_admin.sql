-- ============================================================================
-- V27 - Pendências fictícias para popular o mural de notificações do admin.
-- O mural do RH lista documentos e atestados com status PENDENTE.
-- ============================================================================

INSERT INTO documento (
    funcionario_id, tipo, nome_arquivo, caminho, content_type, tamanho_bytes,
    status, requisito_id, criado_em, atualizado_em
)
SELECT f.id, 'CARTEIRA_TRABALHO', 'carteira-trabalho-digital.pdf',
       'demo/documentos/carteira-trabalho-digital.pdf', 'application/pdf', 198656,
       'PENDENTE',
       (SELECT id FROM requisito_documento WHERE tipo = 'CARTEIRA_TRABALHO'),
       TIMESTAMP '2026-11-28 09:15:00', TIMESTAMP '2026-11-28 09:15:00'
FROM funcionario f
WHERE f.email = 'pedro@korainc.com.br';

INSERT INTO documento (
    funcionario_id, tipo, nome_arquivo, caminho, content_type, tamanho_bytes,
    status, requisito_id, criado_em, atualizado_em
)
SELECT f.id, 'COMPROVANTE_RESIDENCIA', 'comprovante-residencia-novembro-2026.pdf',
       'demo/documentos/comprovante-residencia-novembro-2026.pdf', 'application/pdf', 215040,
       'PENDENTE',
       (SELECT id FROM requisito_documento WHERE tipo = 'COMPROVANTE_RESIDENCIA'),
       TIMESTAMP '2026-11-28 14:40:00', TIMESTAMP '2026-11-28 14:40:00'
FROM funcionario f
WHERE f.email = 'patricia@conformia.demo';

INSERT INTO documento (
    funcionario_id, tipo, nome_arquivo, caminho, content_type, tamanho_bytes,
    status, requisito_id, criado_em, atualizado_em
)
SELECT f.id, 'CPF', 'cpf-atualizado.pdf',
       'demo/documentos/cpf-atualizado.pdf', 'application/pdf', 131072,
       'PENDENTE',
       (SELECT id FROM requisito_documento WHERE tipo = 'CPF'),
       TIMESTAMP '2026-11-29 08:05:00', TIMESTAMP '2026-11-29 08:05:00'
FROM funcionario f
WHERE f.email = 'marina@conformia.demo';

INSERT INTO atestado (
    funcionario_id, data_inicio, data_fim, observacao, status,
    nome_arquivo, caminho, content_type, tamanho_bytes, criado_em, atualizado_em
)
SELECT f.id, DATE '2026-11-24', DATE '2026-11-26',
       'Afastamento por gripe.', 'PENDENTE',
       'atestado-gripe-novembro-2026.pdf', 'demo/atestados/atestado-gripe-novembro-2026.pdf',
       'application/pdf', 110592,
       TIMESTAMP '2026-11-27 10:30:00', TIMESTAMP '2026-11-27 10:30:00'
FROM funcionario f
WHERE f.email = 'carlos@korainc.com.br';

INSERT INTO atestado (
    funcionario_id, data_inicio, data_fim, observacao, status,
    nome_arquivo, caminho, content_type, tamanho_bytes, criado_em, atualizado_em
)
SELECT f.id, DATE '2026-11-27', DATE '2026-11-27',
       'Consulta odontológica.', 'PENDENTE',
       'atestado-odontologico-novembro-2026.pdf', 'demo/atestados/atestado-odontologico-novembro-2026.pdf',
       'application/pdf', 96256,
       TIMESTAMP '2026-11-29 11:20:00', TIMESTAMP '2026-11-29 11:20:00'
FROM funcionario f
WHERE f.email = 'gregorio@conformia.demo';

INSERT INTO atestado (
    funcionario_id, data_inicio, data_fim, observacao, status,
    nome_arquivo, caminho, content_type, tamanho_bytes, criado_em, atualizado_em
)
SELECT f.id, DATE '2026-11-28', DATE '2026-11-29',
       'Repouso após exame médico.', 'PENDENTE',
       'atestado-exame-novembro-2026.pdf', 'demo/atestados/atestado-exame-novembro-2026.pdf',
       'application/pdf', 102400,
       TIMESTAMP '2026-11-30 08:45:00', TIMESTAMP '2026-11-30 08:45:00'
FROM funcionario f
WHERE f.email = 'ana@korainc.com.br';
