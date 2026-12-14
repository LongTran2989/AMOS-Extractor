-- Probe 1 + 2 + 4: the whole history tree of one event, as History Viewer should show it.
-- Fill in the event_perfno_i found by p1 (keep the quotes). Lists every bohi_version whose primkey is that number
-- (any mime_type, so a hit on another object type shows up too), plus their parent and child versions,
-- with all bohi_changes and bohi_info rows under them. A version with no changes, or a change with no info, still shows.
SELECT
    bohi_version.versionno_i,
    bohi_version.parent,
    bohi_version.mime_type,
    bohi_version.primkey,
    bohi_version.description,
    bohi_version.storage_id,
    bohi_version.version_date,
    bohi_version.version_time,
    bohi_changes.changesno_i,
    bohi_changes.user_sign,
    DATE '1971-12-31' + bohi_changes.changes_date AS probe_changes_day,
    bohi_changes.changes_time,
    bohi_changes.action,
    bohi_changes.pc_name,
    bohi_changes.ip_address,
    LENGTH(bohi_changes.changes) AS probe_changes_len,
    STRPOS(bohi_changes.changes, 'emark') AS probe_changes_pos_remark,
    bohi_info.infono_i,
    bohi_info.user_sign,
    DATE '1971-12-31' + bohi_info.entry_date AS probe_entry_day,
    bohi_info.entry_time,
    bohi_info.pc_name,
    bohi_info.ip_address,
    LENGTH(bohi_info.action) AS probe_action_len,
    bohi_info.action
FROM bohi_version
LEFT JOIN bohi_changes ON bohi_changes.versionno_i = bohi_version.versionno_i
LEFT JOIN bohi_info ON bohi_info.changesno_i = bohi_changes.changesno_i
WHERE bohi_version.primkey = '<INSERT_EVENT_PERFNO_HERE>'
   OR bohi_version.versionno_i IN (SELECT bohi_version.parent FROM bohi_version WHERE bohi_version.primkey = '<INSERT_EVENT_PERFNO_HERE>')
   OR bohi_version.parent IN (SELECT bohi_version.versionno_i FROM bohi_version WHERE bohi_version.primkey = '<INSERT_EVENT_PERFNO_HERE>')
ORDER BY bohi_version.versionno_i, bohi_changes.changes_date, bohi_changes.changes_time, bohi_changes.changesno_i,
         bohi_info.entry_date, bohi_info.entry_time, bohi_info.infono_i;
