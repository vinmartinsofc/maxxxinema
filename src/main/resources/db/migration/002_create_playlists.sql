CREATE TABLE IF NOT EXISTS playlists (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('MANUAL', 'RULE')),
    filter_field VARCHAR(20),
    filter_value VARCHAR(120),
    CHECK (
        (type = 'MANUAL' AND filter_field IS NULL AND filter_value IS NULL)
        OR
        (type = 'RULE' AND filter_field IN ('DIRECTOR', 'GENRE') AND filter_value IS NOT NULL)
    )
);

CREATE TABLE IF NOT EXISTS playlist_titles (
    playlist_id BIGINT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
    title_id INTEGER NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
    PRIMARY KEY (playlist_id, title_id)
);
