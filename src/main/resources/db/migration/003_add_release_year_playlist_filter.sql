ALTER TABLE playlists DROP CONSTRAINT IF EXISTS playlists_check;
ALTER TABLE playlists DROP CONSTRAINT IF EXISTS playlists_filter_check;

ALTER TABLE playlists
    ADD CONSTRAINT playlists_filter_check CHECK (
        (type = 'MANUAL' AND filter_field IS NULL AND filter_value IS NULL)
        OR
        (type = 'RULE' AND filter_field IN ('DIRECTOR', 'GENRE', 'YEAR') AND filter_value IS NOT NULL)
    );
