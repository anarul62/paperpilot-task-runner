ALTER TABLE `game_bet_logs` MODIFY `serial_number` VARCHAR(191) NULL;
CREATE TABLE IF NOT EXISTS `manual_game_callback_settings` (
  `id` VARCHAR(191) NOT NULL,
  `key_hash` CHAR(64) NOT NULL,
  `updated_at` DATETIME(6) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin ROW_FORMAT=DYNAMIC;
CREATE TABLE IF NOT EXISTS `manual_game_bet_claims` (
  `bet_id` VARCHAR(36) NOT NULL,
  `win_serial` VARCHAR(191) NOT NULL,
  `created_at` DATETIME(6) NOT NULL,
  PRIMARY KEY (`bet_id`),
  UNIQUE KEY manual_game_bet_claims_win_serial_key (`win_serial`),
  CONSTRAINT manual_game_bet_claims_bet_fk FOREIGN KEY (`bet_id`) REFERENCES `game_bet_logs` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin ROW_FORMAT=DYNAMIC;
SET @manual_serial_index := (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='game_bet_logs' AND index_name='game_bet_logs_serial_key');
SET @manual_serial_sql := IF(@manual_serial_index=0, 'CREATE UNIQUE INDEX game_bet_logs_serial_key ON game_bet_logs (serial_number)', 'SELECT 1');
PREPARE manual_serial_statement FROM @manual_serial_sql;
EXECUTE manual_serial_statement;
DEALLOCATE PREPARE manual_serial_statement;
SET @manual_round_index := (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='game_bet_logs' AND index_name='game_bet_logs_user_round_idx');
SET @manual_round_sql := IF(@manual_round_index=0, 'CREATE INDEX game_bet_logs_user_round_idx ON game_bet_logs (user_id, game_round(191))', 'SELECT 1');
PREPARE manual_round_statement FROM @manual_round_sql;
EXECUTE manual_round_statement;
DEALLOCATE PREPARE manual_round_statement;
