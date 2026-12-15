-- Remarks audit (eSign), file 3 of 4: every Remarks save logged as a Revision (History Viewer "Revision n",
-- action exactly 'Remarks were modified'). hist_rev_xml holds the wo_remarks rows before (DELETE / oldValue)
-- and after (INSERT / newValue) the save, in full (no 255 cut). The script reads only <name>wo_remarks</name>.
-- hist_rev_date = days since 1971-12-31, hist_rev_time = minutes since midnight, local time. Raw values.
-- Scope and parameter as in file 1. AMOS only. Export as CSV (the XML is long).
SELECT
    bohi_version.mime_type AS z_HIST_OBJECT_TYPE,
    bohi_version.primkey AS z_HIST_OBJECT_ID,
    bohi_changes.changesno_i AS z_HIST_REV_ID,
    bohi_changes.user_sign AS z_HIST_REV_SIGN,
    bohi_changes.changes_date AS z_HIST_REV_DATE,
    bohi_changes.changes_time AS z_HIST_REV_TIME,
    bohi_changes.pc_name AS z_HIST_REV_PC,
    bohi_changes.ip_address AS z_HIST_REV_IP,
    bohi_changes.changes AS z_HIST_REV_XML
FROM bohi_version
JOIN bohi_changes ON bohi_changes.versionno_i = bohi_version.versionno_i
WHERE bohi_version.mime_type IN ('WO', 'MET', 'CR', 'JCA', 'SCA')
  AND bohi_version.primkey IN (
    SELECT wp_assignment.event_perfno_i
    FROM wp_assignment
    JOIN wp_header ON wp_header.wpno_i = wp_assignment.wpno_i
    WHERE wp_header.description LIKE '<INSERT_WP_DESC_HERE>'
  )
  AND bohi_changes.action = 'Remarks were modified'
ORDER BY bohi_version.primkey, bohi_changes.changes_date, bohi_changes.changes_time, bohi_changes.changesno_i;
