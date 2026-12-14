-- Tabelas de sistema do FoguCMS.

-- Um documento é a identidade estável de um conteúdo: as suas versões
-- (rascunho e publicada) são linhas da tabela do modelo com o mesmo document_id.
-- As relações apontam para aqui, para terem integridade referencial.
CREATE TABLE fogucms_documents (
    document_id uuid PRIMARY KEY,
    uid text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX fogucms_documents_uid ON fogucms_documents (uid);

-- Definição actual de cada modelo (collection type ou single type).
CREATE TABLE fogucms_content_types (
    uid text PRIMARY KEY,
    definition jsonb NOT NULL,
    version int NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Histórico das alterações aos modelos, com o SQL aplicado.
CREATE TABLE fogucms_content_type_history (
    id bigserial PRIMARY KEY,
    uid text NOT NULL,
    version int NOT NULL,
    operation text NOT NULL CHECK (operation IN ('create', 'update', 'delete')),
    definition jsonb,
    statements jsonb NOT NULL,
    destructive boolean NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX fogucms_content_type_history_uid ON fogucms_content_type_history (uid, version);
