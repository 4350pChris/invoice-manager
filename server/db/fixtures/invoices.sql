-- Run manually in a development database: npx nuxt db sql < server/db/fixtures/invoices.sql
-- The demo client is excluded from Solidtime invoice creation because it uses PDF billing.
INSERT INTO clients (name, address, billingSource)
SELECT 'Demo client (UI test)', json_object('street', 'Example Street 1', 'postalCode', '12345', 'city', 'Berlin', 'country', 'Germany'), 'pdf'
WHERE NOT EXISTS (SELECT 1 FROM clients WHERE name = 'Demo client (UI test)');

WITH fixtures(year, month, status, number, issueDate, paymentDueDate, paymentDate, hours) AS (
  VALUES
    (2025, 12, 'paid', '9001/2026', '2026-01-03', '2026-02-02', '2026-01-25', 8),
    (2026, 6, 'cancelled', '9002/2026', '2026-07-01', '2026-07-31', NULL, 4),
    (2026, 7, 'paid', '9003/2026', '2026-08-03', '2026-09-02', '2026-08-20', 14),
    (2026, 8, 'sent', '9004/2026', '2026-09-01', '2026-10-01', NULL, 12),
    (2026, 9, 'finalized', '9005/2026', '2026-10-01', '2026-10-31', NULL, 10),
    (2026, 10, 'draft', NULL, NULL, NULL, NULL, 16),
    (2026, 11, 'draft', NULL, NULL, NULL, NULL, 6)
)
INSERT INTO invoices (
  source, clientId, business, client, currency, hourlyRateCents, vatRateBasisPoints,
  netAmountCents, vatAmountCents, grossAmountCents, year, month, status,
  number, issueDate, paymentDueDate, paymentDate
)
SELECT
  'solidtime', c.id,
  json_object(
    'name', 'Demo business', 'address', json(c.address), 'phone', '030 000000',
    'email', 'business@example.com', 'taxNumber', 'DEMO', 'bankName', 'Example Bank',
    'iban', 'DE00000000000000000000', 'bic', 'DEMOXXXX', 'issueLocation', 'Berlin', 'paymentTermDays', 30
  ),
  json_object('name', c.name, 'address', json(c.address), 'solidtimeClientId', '00000000-0000-4000-8000-000000000001', 'invoiceRecipientEmail', 'client@example.com'),
  'EUR', 4000, 1900, f.hours * 4000,
  CAST(round(f.hours * 4000 * 0.19) AS INTEGER),
  f.hours * 4000 + CAST(round(f.hours * 4000 * 0.19) AS INTEGER),
  f.year, f.month, f.status, f.number, f.issueDate, f.paymentDueDate, f.paymentDate
FROM fixtures f
CROSS JOIN clients c
WHERE c.name = 'Demo client (UI test)' AND c.billingSource = 'pdf'
  AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.clientId = c.id AND i.year = f.year AND i.month = f.month);

WITH projects(projectId, projectName, description) AS (
  VALUES
    ('00000000-0000-4000-8000-000000000002', 'Backend', 'API development, Bugfixing'),
    ('00000000-0000-4000-8000-000000000003', 'Frontend', 'UI implementation, Reviews')
)
INSERT OR IGNORE INTO invoice_rows (invoiceId, projectId, projectName, durationSeconds, durationMinutes, description, netAmountCents)
SELECT i.id, p.projectId, p.projectName,
  (i.netAmountCents / i.hourlyRateCents / 2) * 3600,
  (i.netAmountCents / i.hourlyRateCents / 2) * 60,
  p.description, i.netAmountCents / 2
FROM invoices i
JOIN clients c ON c.id = i.clientId
CROSS JOIN projects p
WHERE c.name = 'Demo client (UI test)';

WITH entries AS (
  SELECT r.*, printf('%04d-%02d-%02dT09:00:00Z', i.year, i.month,
    CASE WHEN r.projectName = 'Backend' THEN 10 ELSE 11 END) AS startedAt
  FROM invoice_rows r
  JOIN invoices i ON i.id = r.invoiceId
  JOIN clients c ON c.id = i.clientId
  WHERE c.name = 'Demo client (UI test)'
)
INSERT OR IGNORE INTO invoice_time_entries (invoiceId, projectId, id, start, end, durationSeconds, taskId, taskName, description)
SELECT invoiceId, projectId,
  printf('00000000-0000-4000-8000-%012d', invoiceId * 10 + CASE WHEN projectName = 'Backend' THEN 2 ELSE 3 END),
  startedAt, strftime('%Y-%m-%dT%H:%M:%SZ', startedAt, '+' || durationSeconds || ' seconds'),
  durationSeconds, NULL, CASE WHEN projectName = 'Backend' THEN 'API development' ELSE 'UI implementation' END, 'Sample time entry'
FROM entries;
