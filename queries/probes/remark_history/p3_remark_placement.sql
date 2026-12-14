-- Probe 2: where do "remark" Infos hang? Counts by version type, for the most recent ~2,000,000 Infos
-- (the infono_i window uses the primary key, so it is cheap; widen or narrow the number as needed).
-- probe_no_change = Info with changesno_i NULL; probe_dangling = changesno_i set but no bohi_changes row;
-- probe_wo_found = bohi_version.primkey matches a wo_header.event_perfno_i.
SELECT
    bohi_version.mime_type,
    LEFT(bohi_version.description, 20) AS probe_description_start,
    (bohi_info.changesno_i IS NULL) AS probe_no_change,
    (bohi_info.changesno_i IS NOT NULL AND bohi_changes.changesno_i IS NULL) AS probe_dangling,
    (wo_header.event_perfno_i IS NOT NULL) AS probe_wo_found,
    (bohi_version.parent IS NOT NULL) AS probe_has_parent,
    COUNT(*) AS probe_infos,
    MIN(bohi_info.infono_i) AS probe_min_infono,
    MAX(bohi_info.infono_i) AS probe_max_infono,
    DATE '1971-12-31' + MIN(bohi_info.entry_date) AS probe_first_day,
    DATE '1971-12-31' + MAX(bohi_info.entry_date) AS probe_last_day
FROM bohi_info
LEFT JOIN bohi_changes ON bohi_changes.changesno_i = bohi_info.changesno_i
LEFT JOIN bohi_version ON bohi_version.versionno_i = bohi_changes.versionno_i
LEFT JOIN wo_header ON wo_header.event_perfno_i = bohi_version.primkey
WHERE bohi_info.infono_i > (SELECT MAX(bohi_info.infono_i) FROM bohi_info) - 2000000
  AND bohi_info.action ILIKE '%remark%'
GROUP BY bohi_version.mime_type, LEFT(bohi_version.description, 20),
         (bohi_info.changesno_i IS NULL), (bohi_info.changesno_i IS NOT NULL AND bohi_changes.changesno_i IS NULL),
         (wo_header.event_perfno_i IS NOT NULL), (bohi_version.parent IS NOT NULL)
ORDER BY COUNT(*) DESC;
