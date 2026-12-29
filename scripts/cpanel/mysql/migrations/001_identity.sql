-- Isolated self-hosted identity foundation, NOT the complete application schema.
-- Install into an empty database. Never import over an existing production schema.
-- migrate.mjs records checksums and serializes installers with a database lock.
CREATE TABLE rdx_members (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
  login_name VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  password_hash VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  session_version INT UNSIGNED NOT NULL DEFAULT 1,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY rdx_member_login (login_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE rdx_uid_sequence (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  next_uid INT UNSIGNED NOT NULL,
  CONSTRAINT rdx_uid_next_range CHECK (next_uid BETWEEN 1000000 AND 1000000000)
) ENGINE=InnoDB;

INSERT INTO rdx_uid_sequence(id,next_uid) VALUES (1,1000000);

CREATE TABLE rdx_accounts (
  uid INT UNSIGNED NOT NULL PRIMARY KEY,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  nickname VARCHAR(100) NOT NULL DEFAULT '',
  wallet VARCHAR(100) NOT NULL DEFAULT '',
  balance DECIMAL(20,2) NOT NULL DEFAULT 0,
  joined DATE NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY rdx_account_owner (user_id),
  CONSTRAINT rdx_account_member FOREIGN KEY (user_id) REFERENCES rdx_members(id),
  CONSTRAINT rdx_account_uid_range CHECK (uid BETWEEN 1000000 AND 999999999),
  CONSTRAINT rdx_nonnegative_balance CHECK (balance >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE rdx_member_sessions (
  token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  session_version INT UNSIGNED NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY rdx_session_owner (user_id),
  KEY rdx_session_expiry (expires_at),
  CONSTRAINT rdx_session_member FOREIGN KEY (user_id) REFERENCES rdx_members(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE rdx_sign_in_attempts (
  attempt_key CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
  attempts INT UNSIGNED NOT NULL DEFAULT 1,
  window_start DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY rdx_attempt_expiry (window_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;