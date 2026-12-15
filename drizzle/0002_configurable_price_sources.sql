ALTER TABLE `price_sources`
  ADD COLUMN `asset_id` varchar(36) NULL,
  ADD COLUMN `json_path` varchar(255) NOT NULL DEFAULT 'price',
  ADD COLUMN `last_fetched_at` timestamp NULL,
  ADD COLUMN `last_error` text NULL;
--> statement-breakpoint
ALTER TABLE `price_sources` ADD CONSTRAINT `price_sources_asset_id_assets_id_fk` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX `price_sources_asset_idx` ON `price_sources` (`asset_id`);
--> statement-breakpoint
CREATE INDEX `price_sources_active_idx` ON `price_sources` (`is_active`);
