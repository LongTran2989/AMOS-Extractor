-- Remarks audit (eSign), file 4 of 4: today's Remarks (wo_remarks), to check the last history snapshot.
-- One row per 70-character line slot. mutator/mutation are the last saver of the whole Remarks, NOT the author of the line.
-- mutation = days since 1971-12-31, mutation_time = milliseconds since midnight. Scope and parameter as in file 1.
SELECT
    wo_remarks.event_perfno_i,
    wo_remarks.recno,
    wo_remarks.text,
    wo_remarks.mutator,
    wo_remarks.mutation,
    wo_remarks.mutation_time
FROM wo_remarks
WHERE wo_remarks.event_perfno_i IN (
    SELECT wp_assignment.event_perfno_i
    FROM wp_assignment
    JOIN wp_header ON wp_header.wpno_i = wp_assignment.wpno_i
    WHERE wp_header.description LIKE '<INSERT_WP_DESC_HERE>'
  )
ORDER BY wo_remarks.event_perfno_i, wo_remarks.recno;
