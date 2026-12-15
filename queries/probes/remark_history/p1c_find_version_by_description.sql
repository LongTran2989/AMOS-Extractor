-- Probe 1: the bohi_version rows of Workorder 8904592 found by their description text (the sample has two:
-- one without the number and one with it, the latter with PDF = 1). primkey / mime_type show what the row points at.
SELECT
    bohi_version.versionno_i,
    bohi_version.mime_type,
    bohi_version.primkey,
    bohi_version.parent,
    bohi_version.storage_id,
    bohi_version.revision,
    bohi_version.description,
    DATE '1971-12-31' + bohi_version.version_date AS probe_version_day,
    bohi_version.version_time
FROM bohi_version
WHERE bohi_version.description LIKE 'Workorder 8904592 /%'
   OR bohi_version.description LIKE 'Workorder  / Type: MAINT / A/C: A357 / ATA-Chapter: 52-36'
ORDER BY bohi_version.versionno_i;
