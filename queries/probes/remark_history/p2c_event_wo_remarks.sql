-- Probe 4: today's Remarks of the same event (wo_remarks, 70 characters per row), to compare with the last Info snapshot.
SELECT
    wo_remarks.event_perfno_i,
    wo_remarks.recno,
    wo_remarks.recordno,
    LENGTH(wo_remarks.text) AS probe_text_len,
    wo_remarks.text,
    wo_remarks.created_by,
    DATE '1971-12-31' + wo_remarks.created_date AS probe_created_day,
    wo_remarks.mutator,
    DATE '1971-12-31' + wo_remarks.mutation AS probe_mutation_day,
    wo_remarks.mutation_time,
    wo_remarks.status
FROM wo_remarks
WHERE wo_remarks.event_perfno_i = '<INSERT_EVENT_PERFNO_HERE>'
ORDER BY wo_remarks.recno, wo_remarks.recordno;
