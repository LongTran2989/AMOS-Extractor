-- Probe 1 + 4, on the acceptance copy (data to 2026-10-01): the sample is Workorder 8904592 (MAINT, A/C A357),
-- Info 1 = "Remarks were modified to: QC DONE" by VAE03243 on 2026-09-20 05:27 (entry_date 19987, entry_time 327),
-- PC VAE-NO-DOCTEAM4, IP 10.4.101.49. (Info 2, 2026-12-15 by VAE02537, was added by hand after the copy: not findable here.)
-- Walks the Info up to bohi_changes -> bohi_version -> wo_header (primkey = event_perfno_i is the hypothesis under test).
-- Needs no parameter. probe_action_hex shows the raw bytes: 0a = \n, 0d0a = \r\n, 3c62722f3e = <br/>.
-- Note: bohi_info.entry_date and .user_sign have no index, so this scans bohi_info once.
SELECT
    bohi_info.infono_i,
    bohi_info.changesno_i,
    bohi_info.user_sign,
    bohi_info.entry_date,
    DATE '1971-12-31' + bohi_info.entry_date AS probe_entry_day,
    bohi_info.entry_time,
    bohi_info.entry_time / 60 AS probe_entry_hh,
    MOD(bohi_info.entry_time, 60) AS probe_entry_mi,
    bohi_info.pc_name,
    bohi_info.ip_address,
    LENGTH(bohi_info.action) AS probe_action_len,
    STRPOS(bohi_info.action, CHR(10)) AS probe_pos_lf,
    STRPOS(bohi_info.action, CHR(13)) AS probe_pos_cr,
    STRPOS(bohi_info.action, '<br') AS probe_pos_br,
    bohi_info.action,
    ENCODE(CONVERT_TO(bohi_info.action, 'UTF8'), 'hex') AS probe_action_hex,
    bohi_changes.changesno_i,
    bohi_changes.versionno_i,
    bohi_changes.user_sign,
    bohi_changes.changes_date,
    bohi_changes.changes_time,
    bohi_changes.action,
    LENGTH(bohi_changes.changes) AS probe_changes_len,
    bohi_version.versionno_i,
    bohi_version.mime_type,
    bohi_version.primkey,
    bohi_version.parent,
    bohi_version.description,
    bohi_version.storage_id,
    wo_header.event_perfno_i,
    wo_header.ac_registr,
    wo_header.type
FROM bohi_info
LEFT JOIN bohi_changes ON bohi_changes.changesno_i = bohi_info.changesno_i
LEFT JOIN bohi_version ON bohi_version.versionno_i = bohi_changes.versionno_i
LEFT JOIN wo_header ON wo_header.event_perfno_i = bohi_version.primkey
WHERE bohi_info.action ILIKE '%remark%'
  AND bohi_info.user_sign = 'VAE03243'
  AND bohi_info.entry_date = DATE '2026-09-20' - DATE '1971-12-31'
ORDER BY bohi_info.entry_date, bohi_info.entry_time, bohi_info.infono_i;
