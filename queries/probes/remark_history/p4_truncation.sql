-- Probe 3: Remarks Infos at the 255-character limit (same ~2,000,000-Info window as p3).
-- For each, the change it hangs under: does bohi_changes.changes (XML) hold the full Remarks text?
-- probe_changes_pos_remark > 0 means the XML mentions "emark"; read the XML of a few rows to see if the full text is there.
SELECT
    bohi_info.infono_i,
    bohi_info.user_sign,
    DATE '1971-12-31' + bohi_info.entry_date AS probe_entry_day,
    bohi_info.entry_time,
    LENGTH(bohi_info.action) AS probe_action_len,
    RIGHT(bohi_info.action, 40) AS probe_action_end,
    bohi_changes.changesno_i,
    bohi_changes.action,
    LENGTH(bohi_changes.changes) AS probe_changes_len,
    STRPOS(bohi_changes.changes, 'emark') AS probe_changes_pos_remark,
    bohi_changes.changes,
    bohi_version.mime_type,
    bohi_version.primkey,
    bohi_version.storage_id
FROM bohi_info
LEFT JOIN bohi_changes ON bohi_changes.changesno_i = bohi_info.changesno_i
LEFT JOIN bohi_version ON bohi_version.versionno_i = bohi_changes.versionno_i
WHERE bohi_info.infono_i > (SELECT MAX(bohi_info.infono_i) FROM bohi_info) - 2000000
  AND bohi_info.action ILIKE '%remark%'
  AND LENGTH(bohi_info.action) >= 250
ORDER BY bohi_info.infono_i DESC
LIMIT 50;
