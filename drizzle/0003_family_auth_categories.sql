ALTER TABLE family_members
  ADD COLUMN username VARCHAR(80) NULL,
  ADD COLUMN password_hash VARCHAR(255) NULL,
  ADD COLUMN role ENUM('admin','member') NOT NULL DEFAULT 'member',
  ADD COLUMN last_login_at TIMESTAMP NULL,
  ADD UNIQUE INDEX family_members_username_unique (username);
--> statement-breakpoint
-- Populate a real canonical value before adding the unique constraint.
ALTER TABLE categories
  ADD COLUMN normalized_name VARCHAR(120) NULL;
--> statement-breakpoint
UPDATE categories
SET normalized_name = LOWER(
  TRIM(
    REGEXP_REPLACE(
      REPLACE(REPLACE(name, 'ي', 'ی'), 'ك', 'ک'),
      '[[:space:]]+',
      ' '
    )
  )
);
--> statement-breakpoint
ALTER TABLE categories
  MODIFY COLUMN normalized_name VARCHAR(120) NOT NULL;
--> statement-breakpoint
ALTER TABLE categories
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
-- Seed defaults only when the same normalized category does not already exist.
INSERT INTO categories (id, name, normalized_name, type, is_active)
SELECT UUID(), seed.name, seed.normalized_name, seed.type, TRUE
FROM (
  SELECT 'مواد غذایی' AS name, 'مواد غذایی' AS normalized_name, 'expense' AS type
  UNION ALL SELECT 'تفریح', 'تفریح', 'expense'
  UNION ALL SELECT 'درمان', 'درمان', 'expense'
  UNION ALL SELECT 'پوشاک', 'پوشاک', 'expense'
  UNION ALL SELECT 'قبوض', 'قبوض', 'expense'
  UNION ALL SELECT 'حمل‌ونقل', 'حمل‌ونقل', 'expense'
  UNION ALL SELECT 'آموزش', 'آموزش', 'expense'
  UNION ALL SELECT 'خانه و لوازم', 'خانه و لوازم', 'expense'
  UNION ALL SELECT 'حقوق و درآمد', 'حقوق و درآمد', 'income'
  UNION ALL SELECT 'درآمد سرمایه‌گذاری', 'درآمد سرمایه‌گذاری', 'income'
  UNION ALL SELECT 'سایر درآمدها', 'سایر درآمدها', 'income'
) AS seed
WHERE NOT EXISTS (
  SELECT 1
  FROM categories existing
  WHERE existing.type = seed.type
    AND existing.normalized_name = seed.normalized_name
);
