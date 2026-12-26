ALTER TABLE `asset_transactions`
  MODIFY COLUMN `ledger_transaction_id` varchar(36) NULL,
  ADD COLUMN `is_opening` boolean NOT NULL DEFAULT false AFTER `ledger_transaction_id`;
