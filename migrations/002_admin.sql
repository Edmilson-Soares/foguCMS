-- Fase 2: administradores, sessões e definições.

CREATE TABLE fogucms_admin_users (
    id bigserial PRIMARY KEY,
    email text NOT NULL,
    firstname text NOT NULL,
    lastname text NOT NULL DEFAULT '',
    password_hash text NOT NULL,
    role text NOT NULL DEFAULT 'editor' CHECK (role IN ('super-admin', 'editor', 'author')),
    is_active boolean NOT NULL DEFAULT true,
    last_login_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX fogucms_admin_users_email ON fogucms_admin_users (lower(email));

-- Sessões opacas: o cliente guarda o token, a base só o seu SHA-256.
CREATE TABLE fogucms_admin_sessions (
    id uuid PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES fogucms_admin_users (id) ON DELETE CASCADE,
    token_hash text NOT NULL UNIQUE,
    user_agent text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    last_seen_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL
);

CREATE INDEX fogucms_admin_sessions_user ON fogucms_admin_sessions (user_id);
CREATE INDEX fogucms_admin_sessions_expires ON fogucms_admin_sessions (expires_at);

CREATE TABLE fogucms_settings (
    key text PRIMARY KEY,
    value jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);
