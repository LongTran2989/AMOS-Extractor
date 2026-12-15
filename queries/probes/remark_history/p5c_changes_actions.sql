-- Probe 2 + 5: do remark edits also (or only) show up as bohi_changes.action? (bohi_changes has an index on changes_date)
SELECT
    LEFT(bohi_changes.action, 40) AS probe_prefix,
    COUNT(*) AS probe_changes,
    MAX(bohi_changes.changesno_i) AS probe_example_changesno
FROM bohi_changes
WHERE bohi_changes.changes_date >= DATE '2026-08-01' - DATE '1971-12-31'
  AND bohi_changes.action ILIKE '%remark%'
GROUP BY LEFT(bohi_changes.action, 40)
ORDER BY COUNT(*) DESC
LIMIT 200;
