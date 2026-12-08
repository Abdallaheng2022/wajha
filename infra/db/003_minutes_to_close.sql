-- Minutes until the branch closes ("يغلق بعد 40 دقيقة"); NULL if closed now.
CREATE OR REPLACE FUNCTION minutes_to_close(p_branch uuid, p_local timestamp)
RETURNS int LANGUAGE sql STABLE AS $$
  WITH d AS (SELECT p_local::date AS today, p_local::time AS t),
  rules AS (
    SELECT oh.*, x.day FROM d,
      LATERAL (VALUES (d.today), (d.today - 1)) x(day)
      JOIN opening_hours oh ON oh.branch_id = p_branch
       AND (oh.special_date = x.day
            OR (oh.special_date IS NULL AND oh.weekday = extract(dow FROM x.day)
                AND NOT EXISTS (SELECT 1 FROM opening_hours s
                                WHERE s.branch_id = p_branch AND s.special_date = x.day)))
  ),
  ends AS (
    SELECT CASE
      WHEN r.day = d.today AND r.open <= r.close AND d.t >= r.open AND d.t < r.close
        THEN d.today + r.close
      WHEN r.day = d.today AND r.open > r.close AND d.t >= r.open
        THEN d.today + 1 + r.close
      WHEN r.day = d.today - 1 AND r.open > r.close AND d.t < r.close
        THEN d.today + r.close
    END AS end_ts
    FROM rules r, d WHERE NOT r.is_closed
  )
  SELECT (extract(epoch FROM (max(end_ts) - p_local)) / 60)::int
  FROM ends WHERE end_ts IS NOT NULL;
$$;
