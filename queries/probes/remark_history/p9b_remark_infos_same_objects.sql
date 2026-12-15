-- Probe 2 (last, part b): every Remarks Info, any date, of the objects that have a Remarks Revision in p9a.
-- Compared offline with p9a (same object, same user, same minute = logged both ways).
SELECT
    bohi_version.mime_type,
    bohi_version.primkey,
    bohi_info.infono_i,
    bohi_info.user_sign,
    bohi_info.entry_date,
    bohi_info.entry_time,
    LENGTH(bohi_info.action) AS probe_action_len
FROM bohi_info
JOIN bohi_changes ON bohi_changes.changesno_i = bohi_info.changesno_i
JOIN bohi_version ON bohi_version.versionno_i = bohi_changes.versionno_i
WHERE bohi_info.action LIKE 'Remarks were modified to%'
  AND bohi_version.primkey IN (
      SELECT bohi_version.primkey
      FROM bohi_changes
      JOIN bohi_version ON bohi_version.versionno_i = bohi_changes.versionno_i
      WHERE bohi_changes.changes_date BETWEEN DATE '2026-08-01' - DATE '1971-12-31' AND DATE '2026-09-30' - DATE '1971-12-31'
        AND bohi_changes.action = 'Remarks were modified'
  )
ORDER BY bohi_version.primkey, bohi_info.entry_date, bohi_info.entry_time;
