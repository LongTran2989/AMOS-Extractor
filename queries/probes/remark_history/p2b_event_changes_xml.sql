-- Probe 3: the full bohi_changes.changes XML of the event's changes, to see whether it carries the whole Remarks text
-- (needed if an Info is cut at 255 characters). Same parameter as p2. Copy the XML of the rows near the Remarks Infos.
SELECT
    bohi_changes.changesno_i,
    bohi_changes.versionno_i,
    bohi_changes.user_sign,
    DATE '1971-12-31' + bohi_changes.changes_date AS probe_changes_day,
    bohi_changes.changes_time,
    bohi_changes.action,
    LENGTH(bohi_changes.changes) AS probe_changes_len,
    bohi_changes.changes
FROM bohi_changes
WHERE bohi_changes.versionno_i IN (SELECT bohi_version.versionno_i FROM bohi_version WHERE bohi_version.primkey = '<INSERT_EVENT_PERFNO_HERE>')
ORDER BY bohi_changes.changes_date, bohi_changes.changes_time, bohi_changes.changesno_i;
