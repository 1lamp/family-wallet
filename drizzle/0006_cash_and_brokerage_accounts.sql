ALTER TABLE accounts MODIFY account_type ENUM('bank','wallet','cash','brokerage') NOT NULL;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN is_brokerage BOOLEAN NOT NULL DEFAULT FALSE;
--> statement-breakpoint
UPDATE accounts SET is_brokerage = TRUE WHERE account_type = 'brokerage';
--> statement-breakpoint
UPDATE accounts SET account_type = 'cash' WHERE account_type IN ('wallet', 'cash');
--> statement-breakpoint
UPDATE accounts SET account_type = 'bank' WHERE account_type = 'brokerage';
--> statement-breakpoint
ALTER TABLE accounts MODIFY account_type ENUM('bank','cash') NOT NULL;
--> statement-breakpoint
UPDATE accounts SET name = 'کیف پول نقدی' WHERE account_type = 'cash' AND is_active = TRUE ORDER BY created_at ASC LIMIT 1;
--> statement-breakpoint
INSERT INTO accounts (
  id, name, bank_name, owner_member_id, card_number_encrypted, iban_encrypted,
  account_number_encrypted, card_last4, iban_last4, account_number_last4,
  payment_priority, account_type, initial_balance, is_active, created_at
)
SELECT
  '00000000-0000-4000-8000-000000000001', 'کیف پول نقدی', NULL, NULL, NULL, NULL,
  NULL, NULL, NULL, NULL, 1, 'cash', '0', TRUE, CURRENT_TIMESTAMP
WHERE NOT EXISTS (
  SELECT 1 FROM accounts WHERE account_type = 'cash' AND name = 'کیف پول نقدی' AND is_active = TRUE
);
