CREATE TABLE portfolio_trade_settings (
  id varchar(36) NOT NULL,
  stock_buy_fee_rate decimal(9,6) NOT NULL DEFAULT '0',
  stock_sell_fee_rate decimal(9,6) NOT NULL DEFAULT '0',
  fund_buy_fee_rate decimal(9,6) NOT NULL DEFAULT '0',
  fund_sell_fee_rate decimal(9,6) NOT NULL DEFAULT '0',
  updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
);
--> statement-breakpoint
INSERT INTO portfolio_trade_settings (id, stock_buy_fee_rate, stock_sell_fee_rate, fund_buy_fee_rate, fund_sell_fee_rate)
VALUES ('default', '0', '0', '0', '0');
