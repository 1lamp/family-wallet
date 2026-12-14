CREATE TABLE `accounts` (
	`id` varchar(36) NOT NULL,
	`name` varchar(150) NOT NULL,
	`bank_name` varchar(100),
	`account_type` enum('bank','cash','wallet','other') NOT NULL,
	`initial_balance` decimal(20,2) NOT NULL DEFAULT '0',
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `accounts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `asset_prices` (
	`id` varchar(36) NOT NULL,
	`asset_id` varchar(36) NOT NULL,
	`source_id` varchar(36),
	`price` decimal(24,2) NOT NULL,
	`recorded_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `asset_prices_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `asset_transactions` (
	`id` varchar(36) NOT NULL,
	`asset_id` varchar(36) NOT NULL,
	`type` enum('buy','sell') NOT NULL,
	`quantity` decimal(24,8) NOT NULL,
	`unit_price` decimal(24,2) NOT NULL,
	`fee` decimal(20,2) NOT NULL DEFAULT '0',
	`ledger_transaction_id` varchar(36) NOT NULL,
	`performed_by_id` varchar(36),
	`transaction_date` date NOT NULL,
	`description` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `asset_transactions_id` PRIMARY KEY(`id`),
	CONSTRAINT `asset_transactions_ledger_unique` UNIQUE(`ledger_transaction_id`)
);
--> statement-breakpoint
CREATE TABLE `assets` (
	`id` varchar(36) NOT NULL,
	`name` varchar(150) NOT NULL,
	`symbol` varchar(50),
	`type` enum('gold','fund','stock','currency','other') NOT NULL,
	`unit` varchar(30) NOT NULL,
	`purity` decimal(8,4),
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `assets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `categories` (
	`id` varchar(36) NOT NULL,
	`name` varchar(100) NOT NULL,
	`type` enum('income','expense') NOT NULL,
	`color` varchar(30),
	`is_active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `categories_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `debt_installments` (
	`id` varchar(36) NOT NULL,
	`debt_id` varchar(36) NOT NULL,
	`amount` decimal(20,2) NOT NULL,
	`due_date` date NOT NULL,
	`paid_at` timestamp,
	`status` enum('pending','paid','overdue') NOT NULL DEFAULT 'pending',
	`ledger_transaction_id` varchar(36),
	`description` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `debt_installments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `debts` (
	`id` varchar(36) NOT NULL,
	`title` varchar(150) NOT NULL,
	`type` enum('payable','receivable') NOT NULL,
	`person_name` varchar(150),
	`total_amount` decimal(20,2) NOT NULL,
	`remaining_amount` decimal(20,2) NOT NULL,
	`start_date` date NOT NULL,
	`due_date` date,
	`status` enum('active','settled','cancelled') NOT NULL DEFAULT 'active',
	`description` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `debts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `family_members` (
	`id` varchar(36) NOT NULL,
	`name` varchar(100) NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `family_members_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `price_sources` (
	`id` varchar(36) NOT NULL,
	`name` varchar(150) NOT NULL,
	`url` varchar(500),
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `price_sources_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` varchar(36) NOT NULL,
	`type` enum('income','expense','transfer','adjustment','asset_buy','asset_sell') NOT NULL,
	`amount` decimal(20,2) NOT NULL,
	`from_account_id` varchar(36),
	`to_account_id` varchar(36),
	`category_id` varchar(36),
	`performed_by_id` varchar(36),
	`description` text,
	`transaction_date` date NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `transactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `asset_prices` ADD CONSTRAINT `asset_prices_asset_id_assets_id_fk` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `asset_prices` ADD CONSTRAINT `asset_prices_source_id_price_sources_id_fk` FOREIGN KEY (`source_id`) REFERENCES `price_sources`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `asset_transactions` ADD CONSTRAINT `asset_transactions_asset_id_assets_id_fk` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `asset_transactions` ADD CONSTRAINT `asset_transactions_ledger_transaction_id_transactions_id_fk` FOREIGN KEY (`ledger_transaction_id`) REFERENCES `transactions`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `asset_transactions` ADD CONSTRAINT `asset_transactions_performed_by_id_family_members_id_fk` FOREIGN KEY (`performed_by_id`) REFERENCES `family_members`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `debt_installments` ADD CONSTRAINT `debt_installments_debt_id_debts_id_fk` FOREIGN KEY (`debt_id`) REFERENCES `debts`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `debt_installments` ADD CONSTRAINT `debt_installments_ledger_transaction_id_transactions_id_fk` FOREIGN KEY (`ledger_transaction_id`) REFERENCES `transactions`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_from_account_id_accounts_id_fk` FOREIGN KEY (`from_account_id`) REFERENCES `accounts`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_to_account_id_accounts_id_fk` FOREIGN KEY (`to_account_id`) REFERENCES `accounts`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_performed_by_id_family_members_id_fk` FOREIGN KEY (`performed_by_id`) REFERENCES `family_members`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `asset_prices_asset_date_idx` ON `asset_prices` (`asset_id`,`recorded_at`);--> statement-breakpoint
CREATE INDEX `asset_transactions_asset_idx` ON `asset_transactions` (`asset_id`);--> statement-breakpoint
CREATE INDEX `asset_transactions_date_idx` ON `asset_transactions` (`transaction_date`);--> statement-breakpoint
CREATE INDEX `debt_installments_debt_idx` ON `debt_installments` (`debt_id`);--> statement-breakpoint
CREATE INDEX `debt_installments_due_date_idx` ON `debt_installments` (`due_date`);--> statement-breakpoint
CREATE INDEX `debts_type_idx` ON `debts` (`type`);--> statement-breakpoint
CREATE INDEX `debts_status_idx` ON `debts` (`status`);--> statement-breakpoint
CREATE INDEX `debts_due_date_idx` ON `debts` (`due_date`);--> statement-breakpoint
CREATE INDEX `transactions_date_idx` ON `transactions` (`transaction_date`);--> statement-breakpoint
CREATE INDEX `transactions_type_idx` ON `transactions` (`type`);--> statement-breakpoint
CREATE INDEX `transactions_from_account_idx` ON `transactions` (`from_account_id`);--> statement-breakpoint
CREATE INDEX `transactions_to_account_idx` ON `transactions` (`to_account_id`);