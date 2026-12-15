-- Probe 2: the same 3,669 Revisions counted by version type and by whether an Info hangs under them.
SELECT
    bohi_version.mime_type,
    LEFT(bohi_version.description, 20) AS probe_description_start,
    (LENGTH(bohi_changes.action) = 255) AS probe_at_limit,
    (bohi_changes.changes IS NULL OR LENGTH(bohi_changes.changes) = 0) AS probe_no_xml,
    COUNT(*) AS probe_changes,
    MAX(bohi_changes.changesno_i) AS probe_example_changesno
FROM bohi_changes
JOIN bohi_version ON bohi_version.versionno_i = bohi_changes.versionno_i
WHERE bohi_changes.changes_date >= DATE '2026-08-01' - DATE '1971-12-31'
  AND bohi_changes.action LIKE 'Remarks were modified%'
GROUP BY bohi_version.mime_type, LEFT(bohi_version.description, 20),
         (LENGTH(bohi_changes.action) = 255), (bohi_changes.changes IS NULL OR LENGTH(bohi_changes.changes) = 0)
ORDER BY COUNT(*) DESC;
