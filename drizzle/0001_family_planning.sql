CREATE TABLE `budgets` (
  `id` varchar(36) NOT NULL,
  `category_id` varchar(36) NOT NULL,
  `month` varchar(7) NOT NULL,
  `amount` decimal(20,2) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `budgets_id` PRIMARY KEY(`id`),
  CONSTRAINT `budgets_category_month_unique` UNIQUE(`category_id`,`month`)
);
--> statement-breakpoint
CREATE TABLE `recurring_expenses` (
  `id` varchar(36) NOT NULL,
  `title` varchar(150) NOT NULL,
  `amount` decimal(20,2) NOT NULL,
  `account_id` varchar(36) NOT NULL,
  `category_id` varchar(36),
  `frequency` enum('monthly','weekly','yearly') NOT NULL DEFAULT 'monthly',
  `next_due_date` date NOT NULL,
  `is_active` boolean NOT NULL DEFAULT true,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `recurring_expenses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `savings_goals` (
  `id` varchar(36) NOT NULL,
  `title` varchar(150) NOT NULL,
  `target_amount` decimal(20,2) NOT NULL,
  `current_amount` decimal(20,2) NOT NULL DEFAULT '0',
  `target_date` date,
  `status` enum('active','completed','paused') NOT NULL DEFAULT 'active',
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `savings_goals_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `budgets` ADD CONSTRAINT `budgets_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `recurring_expenses` ADD CONSTRAINT `recurring_expenses_account_id_accounts_id_fk` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `recurring_expenses` ADD CONSTRAINT `recurring_expenses_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX `budgets_month_idx` ON `budgets` (`month`);
--> statement-breakpoint
CREATE INDEX `recurring_expenses_due_idx` ON `recurring_expenses` (`next_due_date`);
--> statement-breakpoint
CREATE INDEX `recurring_expenses_active_idx` ON `recurring_expenses` (`is_active`);
--> statement-breakpoint
CREATE INDEX `savings_goals_status_idx` ON `savings_goals` (`status`);
