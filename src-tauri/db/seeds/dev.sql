INSERT INTO
  institutions (id, name)
VALUES
  (1, 'Nationwide'),
  (2, 'Monzo'),
  (3, 'Trading 212'),
  (4, 'Aviva'),
  (5, 'Starling'),
  (6, 'HSBC'),
  (7, 'American Express'),
  (8, 'Cash'),
  (9, 'Santander'); -- No accounts yet.

-- Dates are days before local today. Some accounts predate their first snapshot.
WITH
  seed_accounts (id, name, institution_id, type, classification, opened_ago, closed_ago, included) AS (
    VALUES
      (1, 'Everyday Current', 1, 'current', 'asset', 2400, NULL, 1),
      (2, 'Household Bills', 2, 'current', 'asset', 1460, 730, 1),
      (3, 'Rainy Day Savings', 1, 'savings', 'asset', 1650, NULL, 1),
      (4, 'Emergency Fund', 1, 'savings', 'asset', NULL, NULL, 1),
      (5, 'Stocks & Shares ISA', 3, 'investment', 'asset', 2100, NULL, 1),
      (6, 'General Investment Account', 3, 'investment', 'asset', 940, NULL, 1),
      (7, 'Workplace Pension', 4, 'pension', 'asset', 3600, NULL, 1),
      (8, 'Holiday Savings', 5, 'savings', 'asset', 1237, NULL, 1),
      (9, 'Fixed Rate Cash ISA', 6, 'savings', 'asset', NULL, 1100, 1),
      (10, 'Everyday Credit Card', 7, 'credit_card', 'liability', 810, NULL, 1),
      (11, 'Personal Loan', 1, 'loan', 'liability', 750, NULL, 1),
      (12, 'Vehicle Loan', 6, 'loan', 'liability', 1360, 240, 1),
      (13, 'Cash Wallet', 8, 'cash', 'asset', NULL, NULL, 1),
      (14, 'Regular Saver', 2, 'savings', 'asset', 12, NULL, 1),
      (15, 'Joint Current', 5, 'current', 'asset', 2, NULL, 1),
      (16, 'Joint Savings', 5, 'savings', 'asset', 360, NULL, 0),
      (17, 'Moving Pot', 2, 'savings', 'asset', 150, NULL, 1)
  )
INSERT INTO
  accounts (
    id,
    name,
    institution_id,
    type_id,
    currency_code,
    account_classification,
    opened_date,
    closed_date,
    include_in_dashboard
  )
SELECT
  a.id,
  a.name,
  a.institution_id,
  t.id,
  'GBP',
  a.classification,
  DATE('now', 'localtime', '-' || a.opened_ago || ' days'),
  DATE('now', 'localtime', '-' || a.closed_ago || ' days'),
  a.included
FROM
  seed_accounts a
  JOIN account_types t ON t.name = a.type;

-- Synthetic account and institution details for UI/search examples; these are not payment instructions.
INSERT INTO
  institution_identifiers (institution_id, position, label, value, search_value)
VALUES
  (1, 0, 'Customer number', '0012 3456 78', '0012345678'),
  (1, 1, 'Client reference', 'CLIENT/001', 'client/001'),
  (2, 0, 'Membership number', 'M-009876', 'm009876');

INSERT INTO
  account_identifiers (account_id, position, label, value, search_value)
VALUES
  (1, 0, 'Sort code', '00-00-00', '000000'),
  (1, 1, 'Account number', '0012 3456', '00123456'),
  (1, 2, 'IBAN', 'GB00 DEMO 0000 0000 1234 56', 'gb00demo00000000123456'),
  (1, 3, 'SWIFT/BIC', '', ''),
  (5, 0, 'Customer number', 'DEMO/INV-001', 'demo/inv001'),
  (7, 0, 'Plan number', 'DEMO-PENSION-007', 'demopension007');

-- Keep labels sparse: most accounts have none, with one example using multiple labels.
INSERT INTO
  labels (id, name, name_key, description)
VALUES
  (1, 'ISA', 'isa', 'Tax-free Individual Savings Account.'),
  (2, 'House deposit', 'house deposit', 'Savings set aside for a future home deposit.'),
  (3, 'Retirement', 'retirement', NULL),
  (4, 'Travel', 'travel', NULL),
  (5, 'Joint', 'joint', NULL),
  (6, 'Education', 'education', NULL); -- Unassigned

INSERT INTO
  account_labels (account_id, label_id)
VALUES
  (5, 1), -- Stocks & Shares ISA: ISA, House deposit
  (5, 2),
  (7, 3), -- Workplace Pension: Retirement
  (8, 4), -- Holiday Savings: Travel
  (9, 1), -- Fixed Rate Cash ISA: ISA
  (14, 2), -- Regular Saver: House deposit
  (15, 5), -- Joint Current: Joint
  (16, 5); -- Joint Savings: Joint

-- Sparse histories, including long gaps, closures, and an open pot spent down to zero.
-- Regular Saver has one snapshot, Joint Current has none, and Joint Savings is excluded.
WITH
  snapshots (account_id, days_ago, balance_minor) AS (
    VALUES
      (2, 730, 0),
      (3, 1650, 0),
      (3, 1440, 285000),
      (3, 1200, 460000),
      (3, 900, 750000),
      (3, 560, 1050000),
      (3, 366, 1350000),
      (3, 245, 1500000),
      (3, 244, 950000),
      (3, 180, 1050000),
      (3, 117, 1150000),
      (3, 55, 1250000),
      (3, 7, 1325000),
      (4, 1825, 250000),
      (4, 1540, 500000),
      (4, 980, 800000),
      (4, 500, 800000),
      (4, 125, 800000),
      -- Holiday deposits vary, with withdrawals for bookings and spending money.
      (8, 1237, 0),
      (8, 1205, 25000),
      (8, 1143, 63000),
      (8, 1116, 80000),
      (8, 1062, 145000),
      (8, 1014, 180000),
      (8, 998, 91500),
      (8, 955, 136500),
      (8, 880, 196500),
      (8, 872, 12500),
      (8, 804, 62500),
      (8, 760, 100000),
      (8, 732, 125000),
      (8, 653, 207000),
      (8, 625, 234500),
      (8, 606, 86000),
      (8, 531, 156000),
      (8, 521, 0),
      (8, 452, 50000),
      (8, 417, 82500),
      (8, 363, 130000),
      (8, 332, 162500),
      (8, 300, 200000),
      (8, 255, 269000),
      (8, 232, 188500),
      (8, 201, 214500),
      (8, 167, 242000),
      (8, 142, 7000),
      (8, 115, 32000),
      (8, 80, 67000),
      (8, 58, 86000),
      (8, 22, 117000),
      (8, 0, 142000),
      -- Transfer the full £8,000 to the Stocks & Shares ISA on closure.
      (9, 1825, 680000),
      (9, 1500, 750000),
      (9, 1200, 800000),
      (9, 1100, 0),
      (13, 88, 10000),
      (13, 74, 6500),
      (13, 59, 2000),
      (13, 31, 12000),
      (13, 23, 9500),
      (13, 6, 8000),
      (14, 12, 22000),
      (16, 350, 150000),
      (16, 210, 300000),
      (16, 93, 455000),
      (16, 4, 520000),
      (17, 150, 0),
      (17, 120, 50000),
      (17, 90, 100000),
      (17, 60, 150000),
      (17, 38, 0)
  )
INSERT INTO
  account_balance_snapshots (account_id, balance_date, balance_minor)
SELECT
  account_id,
  DATE('now', 'localtime', '-' || days_ago || ' days'),
  balance_minor
FROM
  snapshots;

-- Work backwards from each loan's last payment. Clamp to month-end in shorter months.
WITH RECURSIVE
  months (n) AS (
    SELECT 0
    UNION ALL
    SELECT n + 1 FROM months WHERE n < 36
  )
INSERT INTO
  account_balance_snapshots (account_id, balance_date, balance_minor)
SELECT
  11,
  DATE('now', 'localtime', '-8 days', '-' || n || ' months', 'floor'),
  -- Regular payments plus two overpayments.
  -480000 - n * 17500
    - CASE WHEN n >= 6 THEN 25000 ELSE 0 END
    - CASE WHEN n >= 17 THEN 35000 ELSE 0 END
FROM
  months
WHERE
  n <= 24
UNION ALL
SELECT
  12,
  DATE(closed_date, '-' || n || ' months', 'floor'),
  -n * 30000
FROM
  months
  JOIN accounts ON accounts.id = 12;

-- A fixed seed per account keeps the same history on each run. Use the Park-Miller
-- generator for both amounts and dates, so recording gaps do not repeat each month.
WITH RECURSIVE
  days (account_id, ago, roll) AS (
    SELECT id, 0, id * 104729 + 17 FROM accounts WHERE id IN (1, 2, 5, 6, 7, 10)
    UNION ALL
    SELECT account_id, ago + 1, (roll * 48271) % 2147483647 FROM days WHERE ago < 1825
  ),
  -- Shift each payday or card payment by a few days. Some statements are only partly paid.
  payments (account_id, paid_ago, opening_minor) AS (
    SELECT
      account_id,
      ago + (roll % 5) - 2,
      CASE account_id
        WHEN 1 THEN 245000 + roll % 135000
        WHEN 2 THEN 105000 + roll % 42500
        WHEN 10 THEN CASE WHEN roll % 3 = 0 THEN -(roll % 42000) ELSE 0 END
      END
    FROM
      days
    WHERE
      (account_id = 1 AND ago % 30 = 10)
      OR (account_id = 2 AND ago BETWEEN 740 AND 1459 AND ago % 30 = 20)
      OR (account_id = 10 AND ago <= 793 AND ago % 30 = 13)
  ),
  cycles AS (
    SELECT
      *,
      LAG(paid_ago, 1, -1) OVER (PARTITION BY account_id ORDER BY paid_ago) AS next_payment
    FROM
      payments
  ),
  -- Accumulate purchases, bills, and occasional refunds between payments.
  spending AS (
    SELECT
      c.*,
      d.ago,
      d.roll,
      CASE
        WHEN d.ago = c.paid_ago THEN 0
        WHEN c.account_id = 1 THEN CASE
          WHEN d.roll % 41 = 0 THEN 50000 + d.roll % 45000
          WHEN d.roll % 13 = 0 THEN -(5000 + d.roll % 32000)
          ELSE 1200 + d.roll % 12500
        END
        WHEN c.account_id = 2 THEN CASE c.paid_ago - d.ago
          WHEN 2 THEN 52500 + d.roll % 17500
          WHEN 8 THEN 12000 + d.roll % 12500
          WHEN 16 THEN 6500 + d.roll % 5500
          WHEN 23 THEN 4500 + d.roll % 6500
          ELSE 0
        END
        -- A refund can briefly leave the card in credit.
        WHEN c.paid_ago - d.ago > 10 AND d.roll % 31 = 0 THEN -(7500 + d.roll % 22000)
        WHEN d.roll % 100 < 35 THEN 500 + d.roll % 14851
        WHEN d.roll % 100 = 99 THEN 25000 + d.roll % 30000
        ELSE 0
      END AS spent_minor
    FROM
      cycles c
      JOIN days d ON d.account_id = c.account_id AND d.ago <= c.paid_ago AND d.ago > c.next_payment
  ),
  balances AS (
    SELECT
      *,
      opening_minor - SUM(spent_minor) OVER (PARTITION BY account_id, paid_ago ORDER BY ago DESC) AS balance_minor
    FROM
      spending
  ),
  recurring (account_id, days_ago, balance_minor) AS (
    SELECT
      account_id,
      ago,
      CASE
        WHEN ago = 0 AND account_id = 1 THEN 243512
        WHEN ago = 0 AND account_id = 10 THEN -54321
        ELSE balance_minor
      END
    FROM
      balances
    WHERE
      (account_id <> 2 OR ago > 730)
      AND (
        ago IN (0, paid_ago)
        OR (account_id = 1 AND (ago <= 45 OR roll % 4 = 0 OR spent_minor >= 50000))
        OR (account_id IN (2, 10) AND spent_minor > 0)
        OR spent_minor < 0
      )
  ),
  -- Interpolate between market highs and lows. Keep the exact balances at each
  -- endpoint, including the ISA transfer and the latest balances (£180,588.36 overall).
  targets (account_id, days_ago, balance_minor) AS (
    VALUES
      (5, 1825, 1400000),
      (5, 1510, 1980000),
      (5, 1370, 1580000),
      (5, 1101, 2200000),
      (5, 1100, 3000000),
      (5, 840, 3510000),
      (5, 670, 3050000),
      (5, 430, 3960000),
      (5, 300, 4210000),
      (5, 235, 3700000),
      (5, 128, 4600000),
      (5, 75, 4220000),
      (5, 26, 4550000),
      (5, 21, 4530000),
      (5, 15, 4400000),
      (5, 8, 4580000),
      (5, 4, 4500000),
      (5, 0, 4589042),
      (6, 940, 50000),
      (6, 670, 460000),
      (6, 445, 1080000),
      (6, 310, 1420000),
      (6, 236, 1120000),
      (6, 125, 1650000),
      (6, 60, 1390000),
      (6, 3, 1211070),
      (7, 1825, 5200000),
      (7, 1510, 6250000),
      (7, 1370, 5700000),
      (7, 840, 8200000),
      (7, 670, 7550000),
      (7, 430, 9040000),
      (7, 300, 9560000),
      (7, 235, 8950000),
      (7, 128, 10100000),
      (7, 75, 9630000),
      (7, 26, 10080000),
      (7, 15, 9950000),
      (7, 2, 10252533)
  ),
  segments AS (
    SELECT
      *,
      LEAD(days_ago) OVER history AS next_day,
      LEAD(balance_minor) OVER history AS next_balance
    FROM
      targets
    WINDOW history AS (PARTITION BY account_id ORDER BY days_ago DESC)
  ),
  -- A random walk can wander for weeks. Distribute the difference from each target
  -- across its segment so that the path meets the target without a final jump.
  moves AS (
    SELECT
      s.*,
      d.ago,
      d.roll,
      -- More volatility in the general investment account than in the pension.
      (d.roll % 20001 - 10000) * s.balance_minor
        / CASE s.account_id WHEN 6 THEN 550000 WHEN 5 THEN 1100000 ELSE 1550000 END AS change_minor
    FROM
      segments s
      JOIN days d ON d.account_id = s.account_id AND d.ago < s.days_ago AND d.ago >= s.next_day
  ),
  prices AS (
    SELECT
      *,
      SUM(change_minor) OVER (PARTITION BY account_id, days_ago ORDER BY ago DESC) AS movement,
      SUM(change_minor) OVER (PARTITION BY account_id, days_ago) AS total_movement
    FROM
      moves
  ),
  snapshots (account_id, days_ago, balance_minor) AS (
    SELECT * FROM recurring
    UNION ALL
    SELECT * FROM targets
    UNION ALL
    SELECT
      account_id,
      ago,
      balance_minor + movement
        + (next_balance - balance_minor - total_movement) * (days_ago - ago) / (days_ago - next_day)
    FROM
      prices
    WHERE
      ago > next_day AND (ago <= 30 OR roll % 100 < 34)
  )
INSERT INTO
  account_balance_snapshots (account_id, balance_date, balance_minor)
SELECT
  account_id,
  DATE('now', 'localtime', '-' || days_ago || ' days'),
  balance_minor
FROM
  snapshots
WHERE
  days_ago NOT IN (5, 19, 28); -- A few recent days with no updates.
