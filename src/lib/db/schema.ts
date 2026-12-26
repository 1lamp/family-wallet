import {
  mysqlTable,
  varchar,
  decimal,
  int,
  text,
  boolean,
  timestamp,
  date,
  mysqlEnum,
  index,
  uniqueIndex,
} from "drizzle-orm/mysql-core";

// اعضای خانواده
export const familyMembers = mysqlTable("family_members", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  username: varchar("username", { length: 80 }),
  passwordHash: varchar("password_hash", { length: 255 }),
  role: mysqlEnum("role", ["admin", "member"]).notNull().default("member"),
  lastLoginAt: timestamp("last_login_at"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  uniqueIndex("family_members_username_unique").on(table.username),
]);

// حساب‌های مالی
export const accounts = mysqlTable("accounts", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: varchar("name", { length: 150 }).notNull(),
  bankName: varchar("bank_name", { length: 100 }),
  ownerMemberId: varchar("owner_member_id", { length: 36 }).references(() => familyMembers.id, { onDelete: "restrict" }),
  cardNumberEncrypted: text("card_number_encrypted"),
  ibanEncrypted: text("iban_encrypted"),
  accountNumberEncrypted: text("account_number_encrypted"),
  cardLast4: varchar("card_last4", { length: 4 }),
  ibanLast4: varchar("iban_last4", { length: 4 }),
  accountNumberLast4: varchar("account_number_last4", { length: 4 }),
  paymentPriority: int("payment_priority").notNull().default(1),
  accountType: mysqlEnum("account_type", ["bank", "cash"]).notNull(),
  isBrokerage: boolean("is_brokerage").notNull().default(false),
  initialBalance: decimal("initial_balance", {
    precision: 20,
    scale: 2,
  }).notNull().default("0"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("accounts_owner_priority_idx").on(table.ownerMemberId, table.paymentPriority),
]);


// دسته‌بندی‌ها
export const categories = mysqlTable("categories", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  normalizedName: varchar("normalized_name", { length: 120 }).notNull(),
  type: mysqlEnum("type", [
    "income",
    "expense",
  ]).notNull(),
  color: varchar("color", { length: 30 }),
  isActive: boolean("is_active").notNull().default(true),
}, (table) => [
  uniqueIndex("categories_type_normalized_name_unique").on(table.type, table.normalizedName),
]);

export const authSessions = mysqlTable("auth_sessions", {
  id: varchar("id", { length: 36 }).primaryKey(),
  memberId: varchar("member_id", { length: 36 }).notNull().references(() => familyMembers.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 64 }).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  uniqueIndex("auth_sessions_token_hash_unique").on(table.tokenHash),
  index("auth_sessions_member_idx").on(table.memberId),
  index("auth_sessions_expiry_idx").on(table.expiresAt),
]);

// تراکنش‌های مالی
export const transactions = mysqlTable(
  "transactions",
  {
    id: varchar("id", { length: 36 }).primaryKey(),

    type: mysqlEnum("type", [
      "income",
      "expense",
      "transfer",
      "adjustment",
      "asset_buy",
      "asset_sell",
    ]).notNull(),

    amount: decimal("amount", {
      precision: 20,
      scale: 2,
    }).notNull(),

    fromAccountId: varchar("from_account_id", { length: 36 })
      .references(() => accounts.id, { onDelete: "restrict" }),
      
    toAccountId: varchar("to_account_id", { length: 36 })
      .references(() => accounts.id, { onDelete: "restrict" }),

    categoryId: varchar("category_id", { length: 36 })
      .references(() => categories.id, { onDelete: "restrict" }),

    performedById: varchar("performed_by_id", { length: 36 })
      .references(() => familyMembers.id, { onDelete: "restrict" }),

    description: text("description"),

    transactionDate: date("transaction_date").notNull(),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("transactions_date_idx").on(table.transactionDate),
    index("transactions_type_idx").on(table.type),
    index("transactions_from_account_idx").on(table.fromAccountId),
    index("transactions_to_account_idx").on(table.toAccountId),
  ],
);

// فهرست دارایی‌های خانواده
export const assets = mysqlTable("assets", {
  id: varchar("id", { length: 36 }).primaryKey(),

  name: varchar("name", { length: 150 }).notNull(),

  symbol: varchar("symbol", { length: 50 }),
  externalSymbol: varchar("external_symbol", { length: 100 }),

  type: mysqlEnum("type", ["gold", "coin", "crypto", "fund", "stock", "currency", "other"]).notNull(),
  coinKind: mysqlEnum("coin_kind", ["full", "half", "quarter", "gram", "emami", "bahar"]),
  fundMarket: mysqlEnum("fund_market", ["listed", "unlisted"]),
  fundCategory: mysqlEnum("fund_category", ["equity", "mixed", "gold_commodity", "fixed_income"]),
  priceBasis: mysqlEnum("price_basis", ["nav_issue", "nav_redeem", "nav_statistical"]),

  unit: varchar("unit", { length: 30 }).notNull(),

  purity: decimal("purity", {
    precision: 8,
    scale: 4,
  }),

  isActive: boolean("is_active").notNull().default(true),

  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// خرید و فروش دارایی‌ها
export const assetTransactions = mysqlTable(
  "asset_transactions",
  {
    id: varchar("id", { length: 36 }).primaryKey(),

    assetId: varchar("asset_id", { length: 36 })
      .notNull()
      .references(() => assets.id, { onDelete: "restrict" }),

    type: mysqlEnum("type", [
      "buy",
      "sell",
    ]).notNull(),

    quantity: decimal("quantity", {
      precision: 24,
      scale: 8,
    }).notNull(),

    unitPrice: decimal("unit_price", {
      precision: 24,
      scale: 2,
    }).notNull(),

    fee: decimal("fee", {
      precision: 20,
      scale: 2,
    }).notNull().default("0"),

    ledgerTransactionId: varchar("ledger_transaction_id", { length: 36 })
      .references(() => transactions.id, { onDelete: "restrict" }),

    isOpening: boolean("is_opening").notNull().default(false),

    performedById: varchar("performed_by_id", { length: 36 })
      .references(() => familyMembers.id, { onDelete: "restrict" }),

    transactionDate: date("transaction_date").notNull(),

    description: text("description"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("asset_transactions_asset_idx").on(table.assetId),
    index("asset_transactions_date_idx").on(table.transactionDate),
    uniqueIndex("asset_transactions_ledger_unique").on(
      table.ledgerTransactionId,
    ),
  ],
);

// منابع دریافت قیمت
export const priceSources = mysqlTable("price_sources", {
  id: varchar("id", { length: 36 }).primaryKey(),
  assetId: varchar("asset_id", { length: 36 })
    .references(() => assets.id, { onDelete: "restrict" }),
  name: varchar("name", { length: 150 }).notNull(),
  url: varchar("url", { length: 500 }),
  jsonPath: varchar("json_path", { length: 255 }).notNull().default("price"),
  provider: mysqlEnum("provider", ["custom", "tabloo", "tsetmc"]).notNull().default("custom"),
  externalSymbol: varchar("external_symbol", { length: 100 }),
  isActive: boolean("is_active").notNull().default(true),
  lastFetchedAt: timestamp("last_fetched_at"),
  lastError: text("last_error"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("price_sources_asset_idx").on(table.assetId),
  index("price_sources_active_idx").on(table.isActive),
]);

// تاریخچه قیمت دارایی‌ها
export const assetPrices = mysqlTable(
  "asset_prices",
  {
    id: varchar("id", { length: 36 }).primaryKey(),

    assetId: varchar("asset_id", { length: 36 })
      .notNull()
      .references(() => assets.id, { onDelete: "restrict" }),

    sourceId: varchar("source_id", { length: 36 })
      .references(() => priceSources.id, { onDelete: "restrict" }),

    price: decimal("price", {
      precision: 24,
      scale: 2,
    }).notNull(),

    recordedAt: timestamp("recorded_at").defaultNow().notNull(),
  },
  (table) => [
    index("asset_prices_asset_date_idx").on(
      table.assetId,
      table.recordedAt,
    ),
  ],
);

// بدهی‌ها و طلب‌های خانواده
export const debts = mysqlTable(
  "debts",
  {
    id: varchar("id", { length: 36 }).primaryKey(),

    title: varchar("title", { length: 150 }).notNull(),

    type: mysqlEnum("type", [
      "payable",
      "receivable",
    ]).notNull(),

    personName: varchar("person_name", { length: 150 }),

    totalAmount: decimal("total_amount", {
      precision: 20,
      scale: 2,
    }).notNull(),

    remainingAmount: decimal("remaining_amount", {
      precision: 20,
      scale: 2,
    }).notNull(),

    startDate: date("start_date").notNull(),

    dueDate: date("due_date"),

    status: mysqlEnum("status", [
      "active",
      "settled",
      "cancelled",
    ]).notNull().default("active"),

    description: text("description"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("debts_type_idx").on(table.type),
    index("debts_status_idx").on(table.status),
    index("debts_due_date_idx").on(table.dueDate),
  ],
);

// اقساط بدهی و وام
export const debtInstallments = mysqlTable(
  "debt_installments",
  {
    id: varchar("id", { length: 36 }).primaryKey(),

    debtId: varchar("debt_id", { length: 36 })
      .notNull()
      .references(() => debts.id, { onDelete: "restrict" }),

    amount: decimal("amount", {
      precision: 20,
      scale: 2,
    }).notNull(),

    dueDate: date("due_date").notNull(),

    paidAt: timestamp("paid_at"),

    status: mysqlEnum("status", [
      "pending",
      "paid",
      "overdue",
    ]).notNull().default("pending"),

    ledgerTransactionId: varchar("ledger_transaction_id", {
      length: 36,
    }).references(() => transactions.id, {
      onDelete: "restrict",
    }),

    description: text("description"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("debt_installments_debt_idx").on(table.debtId),
    index("debt_installments_due_date_idx").on(table.dueDate),
  ],
);


// بودجه ماهانه هر دسته هزینه
export const budgets = mysqlTable("budgets", {
  id: varchar("id", { length: 36 }).primaryKey(),
  categoryId: varchar("category_id", { length: 36 }).notNull()
    .references(() => categories.id, { onDelete: "restrict" }),
  month: varchar("month", { length: 7 }).notNull(),
  amount: decimal("amount", { precision: 20, scale: 2 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  uniqueIndex("budgets_category_month_unique").on(table.categoryId, table.month),
  index("budgets_month_idx").on(table.month),
]);

// هزینه‌های دوره‌ای خانواده
export const recurringExpenses = mysqlTable("recurring_expenses", {
  id: varchar("id", { length: 36 }).primaryKey(),
  title: varchar("title", { length: 150 }).notNull(),
  personName: varchar("person_name", { length: 150 }),
  installmentCount: int("installment_count"),
  amount: decimal("amount", { precision: 20, scale: 2 }).notNull(),
  accountId: varchar("account_id", { length: 36 }).notNull()
    .references(() => accounts.id, { onDelete: "restrict" }),
  categoryId: varchar("category_id", { length: 36 })
    .references(() => categories.id, { onDelete: "restrict" }),
  frequency: mysqlEnum("frequency", ["monthly", "weekly", "yearly"]).notNull().default("monthly"),
  nextDueDate: date("next_due_date").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("recurring_expenses_due_idx").on(table.nextDueDate),
  index("recurring_expenses_active_idx").on(table.isActive),
]);

// اقساط تعهدات دوره‌ای؛ مبلغ هر سررسید مستقل و قابل ویرایش است
export const recurringExpenseInstallments = mysqlTable("recurring_expense_installments", {
  id: varchar("id", { length: 36 }).primaryKey(),
  recurringExpenseId: varchar("recurring_expense_id", { length: 36 }).notNull().references(() => recurringExpenses.id, { onDelete: "cascade" }),
  installmentNumber: int("installment_number").notNull(),
  amount: decimal("amount", { precision: 20, scale: 2 }).notNull(),
  dueDate: date("due_date").notNull(),
  status: mysqlEnum("status", ["pending", "paid", "overdue"]).notNull().default("pending"),
  paidAt: timestamp("paid_at"),
  ledgerTransactionId: varchar("ledger_transaction_id", { length: 36 }).references(() => transactions.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  uniqueIndex("recurring_expense_installment_number_unique").on(table.recurringExpenseId, table.installmentNumber),
  index("recurring_expense_installments_due_idx").on(table.dueDate),
]);

// اهداف پس‌انداز
export const savingsGoals = mysqlTable("savings_goals", {
  id: varchar("id", { length: 36 }).primaryKey(),
  title: varchar("title", { length: 150 }).notNull(),
  targetAmount: decimal("target_amount", { precision: 20, scale: 2 }).notNull(),
  currentAmount: decimal("current_amount", { precision: 20, scale: 2 }).notNull().default("0"),
  targetDate: date("target_date"),
  status: mysqlEnum("status", ["active", "completed", "paused"]).notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("savings_goals_status_idx").on(table.status),
]);


// نرخ‌های کارمزد معاملات پرتفوی (درصد)
export const portfolioTradeSettings = mysqlTable("portfolio_trade_settings", {
  id: varchar("id", { length: 36 }).primaryKey(),
  stockRoundTripFeeRate: decimal("stock_round_trip_fee_rate", { precision: 9, scale: 6 }).notNull().default("1.2512"),
  fundEquityRoundTripFeeRate: decimal("fund_equity_round_trip_fee_rate", { precision: 9, scale: 6 }).notNull().default("0.4695"),
  fundMixedRoundTripFeeRate: decimal("fund_mixed_round_trip_fee_rate", { precision: 9, scale: 6 }).notNull().default("0.25375"),
  fundGoldRoundTripFeeRate: decimal("fund_gold_round_trip_fee_rate", { precision: 9, scale: 6 }).notNull().default("0.24"),
  fundFixedIncomeRoundTripFeeRate: decimal("fund_fixed_income_round_trip_fee_rate", { precision: 9, scale: 6 }).notNull().default("0.075"),
  stockBuyFeeRate: decimal("stock_buy_fee_rate", { precision: 9, scale: 6 }).notNull().default("0"),
  stockSellFeeRate: decimal("stock_sell_fee_rate", { precision: 9, scale: 6 }).notNull().default("0"),
  fundBuyFeeRate: decimal("fund_buy_fee_rate", { precision: 9, scale: 6 }).notNull().default("0"),
  fundSellFeeRate: decimal("fund_sell_fee_rate", { precision: 9, scale: 6 }).notNull().default("0"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
