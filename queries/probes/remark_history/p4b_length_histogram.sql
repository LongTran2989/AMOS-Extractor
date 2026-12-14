-- Probe 3: how often are Remarks Infos at or near 255 characters? (same window as p3)
SELECT
    LENGTH(bohi_info.action) AS probe_action_len,
    COUNT(*) AS probe_infos
FROM bohi_info
WHERE bohi_info.infono_i > (SELECT MAX(bohi_info.infono_i) FROM bohi_info) - 2000000
  AND bohi_info.action ILIKE '%remark%'
  AND LENGTH(bohi_info.action) >= 200
GROUP BY LENGTH(bohi_info.action)
ORDER BY LENGTH(bohi_info.action) DESC;
