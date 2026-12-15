-- Remarks audit (eSign), file 2 of 4: every Remarks save logged as an Info (History Viewer "Info n").
-- hist_info_action = "Remarks were modified to:<br/>line<br/>line..." = the whole Remarks after the save, cut at 255 characters.
-- hist_info_date = days since 1971-12-31, hist_info_time = minutes since midnight, local time. Raw values, no conversion.
-- Scope: work orders of the workpacks whose description matches <INSERT_WP_DESC_HERE> (same as file 1).
-- AMOS only (bohi_* is not in the DWH). Export as CSV (not Excel: long text).
SELECT
    bohi_version.mime_type AS z_HIST_OBJECT_TYPE,
    bohi_version.primkey AS z_HIST_OBJECT_ID,
    bohi_info.infono_i AS z_HIST_INFO_ID,
    bohi_info.user_sign AS z_HIST_INFO_SIGN,
    bohi_info.entry_date AS z_HIST_INFO_DATE,
    bohi_info.entry_time AS z_HIST_INFO_TIME,
    bohi_info.pc_name AS z_HIST_INFO_PC,
    bohi_info.ip_address AS z_HIST_INFO_IP,
    bohi_info.action AS z_HIST_INFO_ACTION
FROM bohi_version
JOIN bohi_changes ON bohi_changes.versionno_i = bohi_version.versionno_i
JOIN bohi_info ON bohi_info.changesno_i = bohi_changes.changesno_i
WHERE bohi_version.mime_type IN ('WO', 'MET', 'CR', 'JCA', 'SCA')
  AND bohi_version.primkey IN (
    SELECT wp_assignment.event_perfno_i
    FROM wp_assignment
    JOIN wp_header ON wp_header.wpno_i = wp_assignment.wpno_i
    WHERE wp_header.description LIKE '<INSERT_WP_DESC_HERE>'
  )
  AND bohi_info.action LIKE 'Remarks were modified to%'
ORDER BY bohi_version.primkey, bohi_info.entry_date, bohi_info.entry_time, bohi_info.infono_i;
