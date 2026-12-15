-- Probe 3 (follow-up of p4/p4b): p4b found 2,640 "remark" Infos at exactly 255 characters, but p4's newest 50
-- were all under Maintenance Event versions (mime_type ME), not Workorders. This counts only the Workorder
-- Remarks Infos ("Remarks were modified to..."), split by version type and by "at the 255 limit" or not.
-- Same ~2,000,000-Info window as p3-p5.
SELECT
    bohi_version.mime_type,
    (LENGTH(bohi_info.action) = 255) AS probe_at_limit,
    COUNT(*) AS probe_infos,
    MAX(bohi_info.infono_i) AS probe_example_infono
FROM bohi_info
LEFT JOIN bohi_changes ON bohi_changes.changesno_i = bohi_info.changesno_i
LEFT JOIN bohi_version ON bohi_version.versionno_i = bohi_changes.versionno_i
WHERE bohi_info.infono_i > (SELECT MAX(bohi_info.infono_i) FROM bohi_info) - 2000000
  AND bohi_info.action LIKE 'Remarks were modified to%'
GROUP BY bohi_version.mime_type, (LENGTH(bohi_info.action) = 255)
ORDER BY bohi_version.mime_type, (LENGTH(bohi_info.action) = 255);
