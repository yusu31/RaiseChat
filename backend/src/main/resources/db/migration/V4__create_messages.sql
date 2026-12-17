CREATE TABLE messages (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    channel_id bigint      NOT NULL REFERENCES channels (id),
    author_id  bigint      NOT NULL REFERENCES users (id),
    parent_id  bigint      REFERENCES messages (id),
    body       text        NOT NULL CHECK (char_length(body) <= 4000),
    created_at timestamptz NOT NULL DEFAULT now(),
    edited_at  timestamptz,
    deleted_at timestamptz
);

CREATE INDEX messages_channel ON messages (channel_id, id DESC) WHERE parent_id IS NULL AND deleted_at IS NULL;
CREATE INDEX messages_replies ON messages (parent_id, id) WHERE parent_id IS NOT NULL;
