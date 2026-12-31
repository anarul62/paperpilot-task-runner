-- Additive upgrade: old member, payment and website records remain untouched.
CREATE TABLE IF NOT EXISTS recent_winners_settings (
  id VARCHAR(191) NOT NULL PRIMARY KEY,
  payload MEDIUMTEXT NOT NULL,
  version INT NOT NULL DEFAULT 0,
  updated_at DATETIME(6) NOT NULL,
  CHECK (id='default'),
  CHECK (JSON_VALID(payload) AND JSON_TYPE(payload)='ARRAY' AND JSON_LENGTH(payload)<=500)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
INSERT IGNORE INTO recent_winners_settings(id,payload,version,updated_at) VALUES ('default','[]',0,UTC_TIMESTAMP(6));
