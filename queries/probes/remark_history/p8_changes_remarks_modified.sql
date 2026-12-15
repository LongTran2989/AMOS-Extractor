-- Probe 2 + 3 (follow-up of p5c): 3,669 bohi_changes rows (Revisions, not Infos) since 2026-08-01 have an action
-- starting "Remarks were modified". Which object are they on, do they also have an Info, and does their
-- changes XML hold the full Remarks text (a possible source for Infos cut at 255)? Newest 30.
SELECT
    bohi_changes.changesno_i,
    bohi_changes.user_sign,
    DATE '1971-12-31' + bohi_changes.changes_date AS probe_changes_day,
    bohi_changes.changes_time,
    LENGTH(bohi_changes.action) AS probe_action_len,
    bohi_changes.action,
    (SELECT COUNT(*) FROM bohi_info WHERE bohi_info.changesno_i = bohi_changes.changesno_i) AS probe_infos_under,
    LENGTH(bohi_changes.changes) AS probe_changes_len,
    bohi_changes.changes,
    bohi_version.mime_type,
    bohi_version.primkey,
    bohi_version.description
FROM bohi_changes
JOIN bohi_version ON bohi_version.versionno_i = bohi_changes.versionno_i
WHERE bohi_changes.changes_date >= DATE '2026-08-01' - DATE '1971-12-31'
  AND bohi_changes.action LIKE 'Remarks were modified%'
ORDER BY bohi_changes.changesno_i DESC
LIMIT 30;
