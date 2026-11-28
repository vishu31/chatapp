import { pool } from "./pool.js";

const migrations = [
  `CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id)
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS chats (
    id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    user_low_id VARCHAR(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    user_high_id VARCHAR(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uq_chats_user_pair (user_low_id, user_high_id),
    CONSTRAINT fk_chats_user_low FOREIGN KEY (user_low_id) REFERENCES users (id),
    CONSTRAINT fk_chats_user_high FOREIGN KEY (user_high_id) REFERENCES users (id)
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS chat_members (
    chat_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    user_id VARCHAR(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    PRIMARY KEY (chat_id, user_id),
    KEY idx_chat_members_user_id (user_id),
    CONSTRAINT fk_chat_members_chat FOREIGN KEY (chat_id) REFERENCES chats (id) ON DELETE CASCADE,
    CONSTRAINT fk_chat_members_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
  ) ENGINE=InnoDB`,
];

try {
  for (const migration of migrations) {
    await pool.query(migration);
  }
  console.log("MySQL schema is ready.");
} catch (error) {
  console.error("Database migration failed:", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
