ALTER TABLE accounts
  ADD COLUMN owner_member_id VARCHAR(36) NULL,
  ADD COLUMN card_number_encrypted TEXT NULL,
  ADD COLUMN iban_encrypted TEXT NULL,
  ADD COLUMN account_number_encrypted TEXT NULL,
  ADD COLUMN card_last4 VARCHAR(4) NULL,
  ADD COLUMN iban_last4 VARCHAR(4) NULL,
  ADD COLUMN account_number_last4 VARCHAR(4) NULL,
  ADD COLUMN payment_priority INT NOT NULL DEFAULT 1,
  ADD INDEX accounts_owner_priority_idx (owner_member_id, payment_priority),
  ADD CONSTRAINT accounts_owner_member_id_family_members_id_fk FOREIGN KEY (owner_member_id) REFERENCES family_members(id) ON DELETE RESTRICT;
--> statement-breakpoint
