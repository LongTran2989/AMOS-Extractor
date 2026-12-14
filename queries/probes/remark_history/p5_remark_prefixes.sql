-- Probe 5: every distinct start of a "remark" Info (same window as p3). probe_example_infono is one Info to look at in p1/p2 style.
SELECT
    LEFT(bohi_info.action, 40) AS probe_prefix,
    COUNT(*) AS probe_infos,
    MAX(bohi_info.infono_i) AS probe_example_infono
FROM bohi_info
WHERE bohi_info.infono_i > (SELECT MAX(bohi_info.infono_i) FROM bohi_info) - 2000000
  AND bohi_info.action ILIKE '%remark%'
GROUP BY LEFT(bohi_info.action, 40)
ORDER BY COUNT(*) DESC
LIMIT 200;
