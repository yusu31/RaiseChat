CREATE TABLE reactions (
    message_id bigint      NOT NULL REFERENCES messages (id),
    user_id    bigint      NOT NULL REFERENCES users (id),
    emoji      varchar(16) NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (message_id, user_id, emoji)
);

CREATE TABLE mentions (
    message_id bigint NOT NULL REFERENCES messages (id),
    user_id    bigint NOT NULL REFERENCES users (id),
    PRIMARY KEY (message_id, user_id)
);

CREATE INDEX mentions_user ON mentions (user_id, message_id);
