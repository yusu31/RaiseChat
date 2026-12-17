-- 利用者（docs/database-design.md の users）
CREATE TABLE users (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    login_id      varchar(20)  NOT NULL CHECK (login_id ~ '^[A-Za-z0-9_]{3,20}$'),
    password_hash varchar(255) NOT NULL,
    display_name  varchar(30)  NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 30),
    status_text   varchar(100),
    avatar_key    uuid,
    created_at    timestamptz  NOT NULL DEFAULT now(),
    updated_at    timestamptz  NOT NULL DEFAULT now()
);

-- 大文字と小文字だけ違う ID は同じ人とみなす
CREATE UNIQUE INDEX users_login_id_lower ON users (lower(login_id));
