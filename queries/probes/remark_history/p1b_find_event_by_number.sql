-- Probe 1: what is the "8904592" in "Workorder 8904592 / Type: MAINT / A/C: A357" - wo_header.workorderno_display or event_perfno_i?
-- Starts from wo_header (the number as workorderno_display or as event_perfno_i) and shows the bohi_version rows whose
-- primkey equals that wo_header.event_perfno_i. No rows in the bohi_version columns = primkey is not event_perfno_i.
-- (p1c does the same from the bohi_version side, by description.)
SELECT
    wo_header.event_perfno_i,
    wo_header.workorderno_display,
    wo_header.ac_registr,
    wo_header.type,
    bohi_version.versionno_i,
    bohi_version.mime_type,
    bohi_version.primkey,
    bohi_version.parent,
    bohi_version.description,
    DATE '1971-12-31' + bohi_version.version_date AS probe_version_day,
    bohi_version.version_time
FROM wo_header
LEFT JOIN bohi_version ON bohi_version.primkey = wo_header.event_perfno_i
WHERE wo_header.workorderno_display = 8904592
   OR wo_header.event_perfno_i = 8904592
ORDER BY bohi_version.versionno_i;
