ALTER TABLE assets
  ADD COLUMN fund_category enum('equity','mixed','gold_commodity','fixed_income') NULL AFTER fund_market;
--> statement-breakpoint
ALTER TABLE portfolio_trade_settings
  ADD COLUMN stock_round_trip_fee_rate decimal(9,6) NOT NULL DEFAULT '1.2512',
  ADD COLUMN fund_equity_round_trip_fee_rate decimal(9,6) NOT NULL DEFAULT '0.4695',
  ADD COLUMN fund_mixed_round_trip_fee_rate decimal(9,6) NOT NULL DEFAULT '0.25375',
  ADD COLUMN fund_gold_round_trip_fee_rate decimal(9,6) NOT NULL DEFAULT '0.24',
  ADD COLUMN fund_fixed_income_round_trip_fee_rate decimal(9,6) NOT NULL DEFAULT '0.075';
--> statement-breakpoint
UPDATE portfolio_trade_settings
SET stock_round_trip_fee_rate = '1.2512',
    fund_equity_round_trip_fee_rate = '0.4695',
    fund_mixed_round_trip_fee_rate = '0.25375',
    fund_gold_round_trip_fee_rate = '0.24',
    fund_fixed_income_round_trip_fee_rate = '0.075'
WHERE id = 'default';
