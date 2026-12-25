ALTER TABLE assets
  ADD COLUMN external_symbol varchar(100) NULL AFTER symbol;
--> statement-breakpoint
ALTER TABLE assets
  MODIFY COLUMN coin_kind enum('full','half','quarter','gram','emami','bahar') NULL;
--> statement-breakpoint
INSERT INTO assets (id, name, symbol, external_symbol, type, coin_kind, unit, is_active, created_at)
VALUES
  ('10000000-0000-4000-8000-000000000001', 'سکه امامی', 'COIN_EMAMI_IRR', 'COIN_EMAMI_IRR', 'coin', 'emami', 'عدد', TRUE, CURRENT_TIMESTAMP),
  ('10000000-0000-4000-8000-000000000002', 'سکه بهار آزادی', 'COIN_BAHAR_IRR', 'COIN_BAHAR_IRR', 'coin', 'bahar', 'عدد', TRUE, CURRENT_TIMESTAMP),
  ('10000000-0000-4000-8000-000000000003', 'نیم سکه', 'COIN_HALF_IRR', 'COIN_HALF_IRR', 'coin', 'half', 'عدد', TRUE, CURRENT_TIMESTAMP),
  ('10000000-0000-4000-8000-000000000004', 'ربع سکه', 'COIN_QUARTER_IRR', 'COIN_QUARTER_IRR', 'coin', 'quarter', 'عدد', TRUE, CURRENT_TIMESTAMP),
  ('10000000-0000-4000-8000-000000000005', 'سکه گرمی', 'COIN_GRAMI_IRR', 'COIN_GRAMI_IRR', 'coin', 'gram', 'عدد', TRUE, CURRENT_TIMESTAMP)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  symbol = VALUES(symbol),
  external_symbol = VALUES(external_symbol),
  coin_kind = VALUES(coin_kind),
  is_active = TRUE;
--> statement-breakpoint
UPDATE asset_transactions AS tx
JOIN assets AS old_asset ON old_asset.id = tx.asset_id
JOIN assets AS fixed_asset ON fixed_asset.type = 'coin' AND fixed_asset.coin_kind = old_asset.coin_kind
SET tx.asset_id = fixed_asset.id
WHERE old_asset.type = 'coin'
  AND old_asset.coin_kind IN ('half','quarter','gram')
  AND old_asset.id <> fixed_asset.id;
--> statement-breakpoint
UPDATE asset_prices AS prices
JOIN assets AS old_asset ON old_asset.id = prices.asset_id
JOIN assets AS fixed_asset ON fixed_asset.type = 'coin' AND fixed_asset.coin_kind = old_asset.coin_kind
SET prices.asset_id = fixed_asset.id
WHERE old_asset.type = 'coin'
  AND old_asset.coin_kind IN ('half','quarter','gram')
  AND old_asset.id <> fixed_asset.id;
--> statement-breakpoint
UPDATE price_sources AS sources
JOIN assets AS old_asset ON old_asset.id = sources.asset_id
JOIN assets AS fixed_asset ON fixed_asset.type = 'coin' AND fixed_asset.coin_kind = old_asset.coin_kind
SET sources.asset_id = fixed_asset.id
WHERE old_asset.type = 'coin'
  AND old_asset.coin_kind IN ('half','quarter','gram')
  AND old_asset.id <> fixed_asset.id;
--> statement-breakpoint
UPDATE assets
SET is_active = FALSE
WHERE type = 'coin'
  AND coin_kind IN ('half','quarter','gram')
  AND id NOT IN (
    '10000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000005'
  );
