-- Probe 1: what is the "8904592" in "Workorder 8904592 / Type: MAINT / A/C: A357" - wo_header.workorderno_display or event_perfno_i?
-- Lists every wo_header where either one equals it, and every bohi_version whose description starts with it or whose primkey equals it.
-- Run as is (sample number hard-coded); the answer tells which column is bohi_version.primkey's partner.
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
FULL JOIN bohi_version ON bohi_version.primkey = wo_header.event_perfno_i
WHERE wo_header.workorderno_display = 8904592
   OR wo_header.event_perfno_i = 8904592
   OR bohi_version.description LIKE 'Workorder 8904592 /%'
ORDER BY bohi_version.versionno_i;
