-- Probe 5: the most common Info starts under Workorder versions, without the "remark" filter, to catch remark
-- actions worded differently (e.g. "Remark deleted", a localized text). Smaller window: ~200,000 Infos.
-- Replace 'Workorder%' with the mime_type filter found in p1 if the description does not start that way.
SELECT
    LEFT(bohi_info.action, 40) AS probe_prefix,
    COUNT(*) AS probe_infos,
    MAX(bohi_info.infono_i) AS probe_example_infono
FROM bohi_info
JOIN bohi_changes ON bohi_changes.changesno_i = bohi_info.changesno_i
JOIN bohi_version ON bohi_version.versionno_i = bohi_changes.versionno_i
WHERE bohi_info.infono_i > (SELECT MAX(bohi_info.infono_i) FROM bohi_info) - 200000
  AND bohi_version.description LIKE 'Workorder%'
GROUP BY LEFT(bohi_info.action, 40)
ORDER BY COUNT(*) DESC
LIMIT 200;
