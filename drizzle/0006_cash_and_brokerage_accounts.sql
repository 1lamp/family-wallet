ALTER TABLE accounts MODIFY account_type ENUM('bank','wallet','cash','brokerage') NOT NULL;
--> statement-breakpoint
CREATE TABLE wallet_settings (
  `key` VARCHAR(100) NOT NULL,
  `value` VARCHAR(255) NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT wallet_settings_pk PRIMARY KEY (`key`)
);
