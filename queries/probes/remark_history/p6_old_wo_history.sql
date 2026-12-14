-- Fallback only if p1/p2 do not match the History Viewer: the old wo_history table (CSV: "no longer filled",
-- replaced by bohi_* with APN 1418). Shows whether this event still has remark rows there.
SELECT
    wo_history.wo_historyno_i,
    wo_history.event_perfno_i,
    wo_history.login_sign,
    DATE '1971-12-31' + wo_history.hist_date AS probe_hist_day,
    wo_history.time,
    wo_history.pc_name,
    wo_history.pc_ip,
    wo_history.status,
    wo_history.action
FROM wo_history
WHERE wo_history.event_perfno_i = '<INSERT_EVENT_PERFNO_HERE>'
ORDER BY wo_history.hist_date, wo_history.time, wo_history.wo_historyno_i;
