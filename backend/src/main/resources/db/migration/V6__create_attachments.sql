CREATE TABLE attachments (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    message_id    bigint       NOT NULL REFERENCES messages (id),
    storage_key   uuid         NOT NULL UNIQUE,
    original_name varchar(255) NOT NULL,
    content_type  varchar(100) NOT NULL,
    size_bytes    integer      NOT NULL CHECK (size_bytes BETWEEN 1 AND 10485760),
    created_at    timestamptz  NOT NULL DEFAULT now()
);

CREATE INDEX attachments_message ON attachments (message_id);
