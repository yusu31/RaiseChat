-- ワークスペースの絵と色（オーナーが選ぶ。docs/features.md の F-04 の追記）
-- icon は絵の名前（画面側の一覧にある lucide の名前）、color は 5 色のどれか
ALTER TABLE workspaces
    ADD COLUMN icon  varchar(40) NOT NULL DEFAULT 'messages-square'
        CHECK (icon ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    ADD COLUMN color varchar(10) NOT NULL DEFAULT 'sky'
        CHECK (color IN ('sky', 'leaf', 'amber', 'sakura', 'wisteria'));
