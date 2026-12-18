ALTER TABLE accounts MODIFY account_type ENUM('bank','cash','wallet','other') NOT NULL;
--> statement-breakpoint
UPDATE accounts SET account_type = 'wallet' WHERE account_type IN ('cash','other');
--> statement-breakpoint
ALTER TABLE accounts MODIFY account_type ENUM('bank','wallet') NOT NULL;
--> statement-breakpoint
ALTER TABLE assets
  MODIFY type ENUM('gold','coin','crypto','currency','fund','stock','other') NOT NULL,
  ADD COLUMN coin_kind ENUM('full','half','quarter','gram') NULL,
  ADD COLUMN fund_market ENUM('listed','unlisted') NULL,
  ADD COLUMN price_basis ENUM('nav_issue','nav_redeem','nav_statistical') NULL;
--> statement-breakpoint
ALTER TABLE price_sources
  ADD COLUMN provider ENUM('custom','tabloo','tsetmc') NOT NULL DEFAULT 'custom',
  ADD COLUMN external_symbol VARCHAR(100) NULL;
