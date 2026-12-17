CREATE TABLE channels (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    workspace_id bigint      NOT NULL REFERENCES workspaces (id),
    kind         varchar(10) NOT NULL CHECK (kind IN ('PUBLIC', 'PRIVATE', 'DM')),
    name         varchar(30) CHECK (char_length(name) BETWEEN 1 AND 30),
    dm_user_low  bigint REFERENCES users (id),
    dm_user_high bigint REFERENCES users (id),
    created_by   bigint      NOT NULL REFERENCES users (id),
    created_at   timestamptz NOT NULL DEFAULT now(),
    deleted_at   timestamptz,
    CHECK ((kind = 'DM') = (name IS NULL)),
    CHECK ((kind = 'DM') = (dm_user_low IS NOT NULL AND dm_user_high IS NOT NULL)),
    CHECK (dm_user_low < dm_user_high)
);

CREATE UNIQUE INDEX channels_dm ON channels (workspace_id, dm_user_low, dm_user_high) WHERE kind = 'DM';
CREATE INDEX channels_workspace ON channels (workspace_id, kind) WHERE deleted_at IS NULL;

CREATE TABLE channel_members (
    channel_id           bigint      NOT NULL REFERENCES channels (id),
    user_id              bigint      NOT NULL REFERENCES users (id),
    joined_at            timestamptz NOT NULL DEFAULT now(),
    last_read_message_id bigint      NOT NULL DEFAULT 0 CHECK (last_read_message_id >= 0),
    PRIMARY KEY (channel_id, user_id)
);

CREATE INDEX channel_members_user ON channel_members (user_id);
