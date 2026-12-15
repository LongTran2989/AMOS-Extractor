-- Probe 2 (last): Remarks edits are logged two ways - as an Info ("Remarks were modified to:<br/>...", text cut at 255)
-- and as a Revision (bohi_changes.action = 'Remarks were modified', full wo_remarks rows in the XML).
-- Does one save write both (then the script must not count it twice), or is each save logged only one way?
-- Matches the two on same object (primkey), same user, same day and time within 1 minute, for 2026-08-01 .. 2026-09-30.
-- One row per direction: how many Revisions have a matching Info, and how many Infos have a matching Revision.
WITH revisions AS (
    SELECT bohi_version.primkey, bohi_changes.user_sign, bohi_changes.changes_date, bohi_changes.changes_time
    FROM bohi_changes
    JOIN bohi_version ON bohi_version.versionno_i = bohi_changes.versionno_i
    WHERE bohi_changes.changes_date BETWEEN DATE '2026-08-01' - DATE '1971-12-31' AND DATE '2026-09-30' - DATE '1971-12-31'
      AND bohi_changes.action = 'Remarks were modified'
), infos AS (
    SELECT bohi_version.primkey, bohi_info.user_sign, bohi_info.entry_date, bohi_info.entry_time
    FROM bohi_info
    JOIN bohi_changes ON bohi_changes.changesno_i = bohi_info.changesno_i
    JOIN bohi_version ON bohi_version.versionno_i = bohi_changes.versionno_i
    WHERE bohi_info.infono_i > (SELECT MAX(bohi_info.infono_i) FROM bohi_info) - 2000000
      AND bohi_info.entry_date BETWEEN DATE '2026-08-01' - DATE '1971-12-31' AND DATE '2026-09-30' - DATE '1971-12-31'
      AND bohi_info.action LIKE 'Remarks were modified to%'
)
SELECT 'revisions' AS probe_side,
       COUNT(*) AS probe_total,
       SUM(CASE WHEN EXISTS (SELECT 1 FROM infos
                             WHERE infos.primkey = revisions.primkey AND infos.user_sign = revisions.user_sign
                               AND infos.entry_date = revisions.changes_date
                               AND ABS(infos.entry_time - revisions.changes_time) <= 1) THEN 1 ELSE 0 END) AS probe_matched
FROM revisions
UNION ALL
SELECT 'infos',
       COUNT(*),
       SUM(CASE WHEN EXISTS (SELECT 1 FROM revisions
                             WHERE revisions.primkey = infos.primkey AND revisions.user_sign = infos.user_sign
                               AND revisions.changes_date = infos.entry_date
                               AND ABS(revisions.changes_time - infos.entry_time) <= 1) THEN 1 ELSE 0 END)
FROM infos;
