-- Fase 4: Media Library — pastas, ficheiros e permissões de upload.

-- Pastas: uma árvore. Apagar uma pasta apaga as subpastas; os ficheiros que
-- lá estavam são apagados pelo serviço (que também os remove do armazenamento).
CREATE TABLE fogucms_folders (
    id bigserial PRIMARY KEY,
    name text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
    parent_id bigint REFERENCES fogucms_folders (id) ON DELETE CASCADE,
    created_by_id bigint REFERENCES fogucms_admin_users (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
-- nomes únicos dentro da mesma pasta, sem distinguir maiúsculas
CREATE UNIQUE INDEX fogucms_folders_name ON fogucms_folders (COALESCE(parent_id, 0), lower(name));
CREATE INDEX fogucms_folders_parent ON fogucms_folders (parent_id);

-- Ficheiros. size em KB (como o Strapi); formats guarda as variantes de
-- imagem geradas: { thumbnail: { url, width, height, size, ... }, small, ... }.
CREATE TABLE fogucms_files (
    id bigserial PRIMARY KEY,
    document_id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    name text NOT NULL CHECK (length(name) BETWEEN 1 AND 255),
    alternative_text text,
    caption text,
    width integer,
    height integer,
    formats jsonb,
    hash text NOT NULL,
    ext text NOT NULL DEFAULT '',
    mime text NOT NULL,
    size numeric(14, 2) NOT NULL,
    url text NOT NULL,
    provider text NOT NULL,
    provider_metadata jsonb,
    folder_id bigint REFERENCES fogucms_folders (id) ON DELETE SET NULL,
    created_by_id bigint REFERENCES fogucms_admin_users (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX fogucms_files_folder ON fogucms_files (folder_id);
CREATE INDEX fogucms_files_created ON fogucms_files (created_at DESC);
CREATE INDEX fogucms_files_mime ON fogucms_files (mime);

-- Permissões da Media Library para os papéis do painel: sujeito 'plugin::upload'.
INSERT INTO fogucms_admin_permissions (role, action, subject, own_only) VALUES
    ('editor', 'read', 'plugin::upload', false),
    ('editor', 'create', 'plugin::upload', false),
    ('editor', 'update', 'plugin::upload', false),
    ('editor', 'delete', 'plugin::upload', false),
    ('author', 'read', 'plugin::upload', false),
    ('author', 'create', 'plugin::upload', false),
    ('author', 'update', 'plugin::upload', true),
    ('author', 'delete', 'plugin::upload', true);
