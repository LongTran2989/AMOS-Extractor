-- Probe 3: the newest 30 Workorder Remarks Infos cut at 255 characters, with the full action text,
-- so we can see where the cut falls (mid-line? are new lines added at the top or the bottom?).
-- Note one event_perfno_i (primkey) from here and run p2c with it: wo_remarks holds today's full text of that event.
SELECT
    bohi_info.infono_i,
    bohi_info.user_sign,
    DATE '1971-12-31' + bohi_info.entry_date AS probe_entry_day,
    bohi_info.entry_time,
    LENGTH(bohi_info.action) AS probe_action_len,
    bohi_info.action,
    bohi_version.mime_type,
    bohi_version.primkey,
    bohi_version.description
FROM bohi_info
JOIN bohi_changes ON bohi_changes.changesno_i = bohi_info.changesno_i
JOIN bohi_version ON bohi_version.versionno_i = bohi_changes.versionno_i
WHERE bohi_info.infono_i > (SELECT MAX(bohi_info.infono_i) FROM bohi_info) - 2000000
  AND bohi_info.action LIKE 'Remarks were modified to%'
  AND LENGTH(bohi_info.action) = 255
ORDER BY bohi_info.infono_i DESC
LIMIT 30;
