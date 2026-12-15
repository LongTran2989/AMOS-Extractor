-- Remarks audit (eSign), file 1 of 4: which work orders are in scope, and in which workpack.
-- One row per workpack x work order (a WO assigned to two matching WPs gives two rows; the script joins on event_perfno_i).
-- Parameter: <INSERT_WP_DESC_HERE> = workpack description pattern, with your own % wildcards (e.g. A357-2508%).
-- Run on AMOS and export as CSV. Files 2-4 use the same parameter. Plain SELECT only (the AMOS client refuses WITH).
SELECT DISTINCT
    wp_header.wpno_i AS z_WP_ID,
    wp_header.wpno AS z_WP_NO,
    wp_header.description AS z_WP_DESC,
    wp_assignment.event_perfno_i,
    wo_header.ac_registr,
    wo_header.type
FROM wp_header
JOIN wp_assignment ON wp_assignment.wpno_i = wp_header.wpno_i
LEFT JOIN wo_header ON wo_header.event_perfno_i = wp_assignment.event_perfno_i
WHERE wp_header.description LIKE '<INSERT_WP_DESC_HERE>'
ORDER BY wp_header.wpno, wp_assignment.event_perfno_i;
