ALTER TABLE recurring_expenses
  ADD COLUMN person_name VARCHAR(150) NULL AFTER title,
  ADD COLUMN installment_count INT NULL AFTER person_name;

CREATE TABLE recurring_expense_installments (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  recurring_expense_id VARCHAR(36) NOT NULL,
  installment_number INT NOT NULL,
  amount DECIMAL(20,2) NOT NULL,
  due_date DATE NOT NULL,
  status ENUM('pending','paid','overdue') NOT NULL DEFAULT 'pending',
  paid_at TIMESTAMP NULL,
  ledger_transaction_id VARCHAR(36) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT recurring_expense_installments_plan_fk FOREIGN KEY (recurring_expense_id) REFERENCES recurring_expenses(id) ON DELETE CASCADE,
  CONSTRAINT recurring_expense_installments_ledger_fk FOREIGN KEY (ledger_transaction_id) REFERENCES transactions(id) ON DELETE RESTRICT,
  UNIQUE KEY recurring_expense_installment_number_unique (recurring_expense_id, installment_number),
  KEY recurring_expense_installments_due_idx (due_date)
);

INSERT INTO recurring_expense_installments
  (id, recurring_expense_id, installment_number, amount, due_date, status)
SELECT UUID(), id, 1, amount, next_due_date, 'pending'
FROM recurring_expenses
WHERE is_active = 1;
