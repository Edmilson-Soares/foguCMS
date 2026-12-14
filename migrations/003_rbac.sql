-- Fase 3: papéis e permissões dos administradores, utilizadores finais da API.

-- ------------------------------------------------------------ administradores

-- Papéis do painel. super-admin tem todas as permissões e não guarda nenhuma.
CREATE TABLE fogucms_admin_roles (
    code text PRIMARY KEY CHECK (code ~ '^[a-z][a-z0-9-]{1,39}$'),
    name text NOT NULL,
    description text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO fogucms_admin_roles (code, name, description) VALUES
    ('super-admin', 'Super Admin', 'Acesso total: modelos, administradores, papéis e definições.'),
    ('editor', 'Editor', 'Gere e publica todos os conteúdos.'),
    ('author', 'Author', 'Cria conteúdos e gere só os seus; não publica.');

ALTER TABLE fogucms_admin_users DROP CONSTRAINT fogucms_admin_users_role_check;
ALTER TABLE fogucms_admin_users ADD CONSTRAINT fogucms_admin_users_role_fk
    FOREIGN KEY (role) REFERENCES fogucms_admin_roles (code) ON UPDATE CASCADE;
CREATE INDEX fogucms_admin_users_role ON fogucms_admin_users (role);

-- Uma permissão: um papel pode fazer `action` nos documentos de `subject`
-- (uid de um modelo, ou '*' para todos, incluindo os que vierem a ser criados).
-- fields: atributos permitidos (NULL = todos); own_only: só documentos que o
-- próprio administrador criou.
CREATE TABLE fogucms_admin_permissions (
    id bigserial PRIMARY KEY,
    role text NOT NULL REFERENCES fogucms_admin_roles (code) ON DELETE CASCADE ON UPDATE CASCADE,
    action text NOT NULL CHECK (action IN ('read', 'create', 'update', 'delete', 'publish')),
    subject text NOT NULL,
    fields jsonb,
    own_only boolean NOT NULL DEFAULT false,
    UNIQUE (role, action, subject)
);

INSERT INTO fogucms_admin_permissions (role, action, subject, own_only) VALUES
    ('editor', 'read', '*', false),
    ('editor', 'create', '*', false),
    ('editor', 'update', '*', false),
    ('editor', 'delete', '*', false),
    ('editor', 'publish', '*', false),
    ('author', 'read', '*', true),
    ('author', 'create', '*', false),
    ('author', 'update', '*', true),
    ('author', 'delete', '*', true);

-- quem criou e quem alterou por último cada documento
ALTER TABLE fogucms_documents ADD COLUMN created_by_id bigint REFERENCES fogucms_admin_users (id) ON DELETE SET NULL;
ALTER TABLE fogucms_documents ADD COLUMN updated_by_id bigint REFERENCES fogucms_admin_users (id) ON DELETE SET NULL;
CREATE INDEX fogucms_documents_created_by ON fogucms_documents (created_by_id);

-- ------------------------------------------------------------ utilizadores da API

-- Papéis dos utilizadores finais. 'public' aplica-se a pedidos sem sessão;
-- 'authenticated' é o papel de quem se regista.
CREATE TABLE fogucms_up_roles (
    id bigserial PRIMARY KEY,
    type text NOT NULL UNIQUE CHECK (type ~ '^[a-z][a-z0-9-]{1,39}$'),
    name text NOT NULL,
    description text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO fogucms_up_roles (type, name, description) VALUES
    ('public', 'Public', 'Pedidos sem sessão.'),
    ('authenticated', 'Authenticated', 'Papel por omissão de quem se regista.');

-- acção: <uid do modelo>.<find|findOne|create|update|delete>
CREATE TABLE fogucms_up_permissions (
    role_id bigint NOT NULL REFERENCES fogucms_up_roles (id) ON DELETE CASCADE,
    action text NOT NULL,
    PRIMARY KEY (role_id, action)
);

-- Até aqui a leitura da API era pública: os modelos que já existem continuam
-- legíveis por Public e Authenticated. Os modelos novos começam fechados.
INSERT INTO fogucms_up_permissions (role_id, action)
SELECT r.id, ct.uid || '.' || a.action
FROM fogucms_up_roles r
CROSS JOIN fogucms_content_types ct
CROSS JOIN (VALUES ('find'), ('findOne')) AS a (action)
WHERE r.type IN ('public', 'authenticated')
  AND (a.action = 'find' OR ct.definition ->> 'kind' = 'collectionType');

CREATE TABLE fogucms_up_users (
    id bigserial PRIMARY KEY,
    document_id uuid NOT NULL UNIQUE,
    username text NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    provider text NOT NULL DEFAULT 'local',
    confirmed boolean NOT NULL DEFAULT true,
    blocked boolean NOT NULL DEFAULT false,
    role_id bigint NOT NULL REFERENCES fogucms_up_roles (id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX fogucms_up_users_email ON fogucms_up_users (lower(email));
CREATE UNIQUE INDEX fogucms_up_users_username ON fogucms_up_users (lower(username));
CREATE INDEX fogucms_up_users_role ON fogucms_up_users (role_id);

CREATE TABLE fogucms_up_sessions (
    id uuid PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES fogucms_up_users (id) ON DELETE CASCADE,
    token_hash text NOT NULL UNIQUE,
    user_agent text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    last_seen_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL
);

CREATE INDEX fogucms_up_sessions_user ON fogucms_up_sessions (user_id);
CREATE INDEX fogucms_up_sessions_expires ON fogucms_up_sessions (expires_at);
