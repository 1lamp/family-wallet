ALTER TABLE family_members
  ADD COLUMN username VARCHAR(80) NULL,
  ADD COLUMN password_hash VARCHAR(255) NULL,
  ADD COLUMN role ENUM('admin','member') NOT NULL DEFAULT 'member',
  ADD COLUMN last_login_at TIMESTAMP NULL,
  ADD UNIQUE INDEX family_members_username_unique (username);
--> statement-breakpoint
ALTER TABLE categories
  ADD COLUMN normalized_name VARCHAR(120) NOT NULL DEFAULT '',
  ADD UNIQUE INDEX categories_type_normalized_name_unique (type, normalized_name);
--> statement-breakpoint
CREATE TABLE auth_sessions (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  member_id VARCHAR(36) NOT NULL,
  token_hash VARCHAR(64) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY auth_sessions_token_hash_unique (token_hash),
  KEY auth_sessions_member_idx (member_id),
  KEY auth_sessions_expiry_idx (expires_at),
  CONSTRAINT auth_sessions_member_fk FOREIGN KEY (member_id) REFERENCES family_members(id) ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO categories (id, name, normalized_name, type, is_active) VALUES
(UUID(), 'مواد غذایی', 'مواد غذایی', 'expense', TRUE),
(UUID(), 'تفریح', 'تفریح', 'expense', TRUE),
(UUID(), 'درمان', 'درمان', 'expense', TRUE),
(UUID(), 'پوشاک', 'پوشاک', 'expense', TRUE),
(UUID(), 'قبوض', 'قبوض', 'expense', TRUE),
(UUID(), 'حمل‌ونقل', 'حمل‌ونقل', 'expense', TRUE),
(UUID(), 'آموزش', 'آموزش', 'expense', TRUE),
(UUID(), 'خانه و لوازم', 'خانه و لوازم', 'expense', TRUE),
(UUID(), 'حقوق و درآمد', 'حقوق و درآمد', 'income', TRUE),
(UUID(), 'درآمد سرمایه‌گذاری', 'درآمد سرمایه‌گذاری', 'income', TRUE),
(UUID(), 'سایر درآمدها', 'سایر درآمدها', 'income', TRUE);

