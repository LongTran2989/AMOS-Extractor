-- Probe 2 (last, part a): every Remarks Revision (bohi_changes.action = 'Remarks were modified') from 2026-08-01 to 2026-09-30.
-- Compared offline with p9b to see whether one save is logged both as a Revision and as an Info.
SELECT
    bohi_version.mime_type,
    bohi_version.primkey,
    bohi_changes.changesno_i,
    bohi_changes.user_sign,
    bohi_changes.changes_date,
    bohi_changes.changes_time
FROM bohi_changes
JOIN bohi_version ON bohi_version.versionno_i = bohi_changes.versionno_i
WHERE bohi_changes.changes_date BETWEEN DATE '2026-08-01' - DATE '1971-12-31' AND DATE '2026-09-30' - DATE '1971-12-31'
  AND bohi_changes.action = 'Remarks were modified'
ORDER BY bohi_version.primkey, bohi_changes.changes_date, bohi_changes.changes_time;
