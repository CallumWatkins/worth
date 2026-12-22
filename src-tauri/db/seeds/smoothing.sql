-- Two accounts start at £100,000 combined. Transfers temporarily change the
-- dashboard total, while a salary payment raises it permanently to £102,500.
-- On 1M, compare a 3-day median (removes one-day dips) with a 5-day median (also removes two-day dips).
INSERT INTO
  institutions (id, name)
VALUES
  (1, 'Monzo'),
  (2, 'Nationwide');

INSERT INTO
  accounts (id, name, institution_id, type_id, currency_code, account_classification)
VALUES
  (1, 'Current account', 1, (SELECT id FROM account_types WHERE name = 'current'), 'GBP', 'asset'),
  (2, 'Savings account', 2, (SELECT id FROM account_types WHERE name = 'savings'), 'GBP', 'asset');

-- Dates are days before local today. A debit recorded first creates a dip,
-- a credit recorded first creates a spike, and the gap sets its width.
WITH
  transfers (debit_ago, credit_ago, amount_minor) AS (
    VALUES
      (320, 304, 1000000), -- 16-day dip
      (235, 250, 800000),  -- 15-day spike
      (174, 173, 400000),  -- 1-day dip
      (165, 163, 150000),  -- 2-day dip
      (150, 149, 500000),  -- 1-day dip
      (128, 138, 600000),  -- 10-day spike
      (118, 116, 200000),  -- 2-day dip
      (108, 102, 300000),  -- 6-day dip
      (78, 83, 200000),    -- 5-day spike
      (73, 72, 150000),    -- 1-day dip
      (62, 58, 200000),    -- 4-day dip
      (51, 49, 350000),    -- 2-day dip
      (38, 41, 400000),    -- 3-day spike
      (35, 34, 250000),    -- 1-day dip
      (27, 26, 100000),    -- 1-day dip
      (23, 21, 650000),    -- 2-day dip
      (18, 20, 300000),    -- 2-day spike
      (17, 16, 900000),    -- 1-day dip
      (13, 11, 400000),    -- 2-day dip
      (9, 10, 200000),     -- 1-day spike
      (8, 7, 250000),      -- 1-day dip
      (4, 2, 150000)       -- 2-day dip
  ),
  changes (account_id, days_ago, change_minor) AS (
    VALUES
      (1, 364, 8500000),
      (2, 364, 1500000),
      (1, 91, 250000) -- Salary
    UNION ALL
    SELECT 1, debit_ago, -amount_minor FROM transfers
    UNION ALL
    SELECT 2, credit_ago, amount_minor FROM transfers
  )
INSERT INTO
  account_balance_snapshots (account_id, balance_date, balance_minor)
SELECT
  account_id,
  DATE('now', 'localtime', '-' || days_ago || ' days'),
  SUM(change_minor) OVER (PARTITION BY account_id ORDER BY days_ago DESC)
FROM
  changes;
