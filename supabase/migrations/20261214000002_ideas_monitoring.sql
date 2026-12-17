-- Tool-Monitoring: Kosten des Ideen-Radars in monitoring_ai_costs aufnehmen. Additiv, mehrfach ausführbar.
-- NICHT automatisch ausführen. Erst nach 20261214000001_ideas.sql einspielen (sonst fehlt die Quelle
-- einfach, die Funktion prüft jede Tabelle per to_regclass).
--
-- Körper unverändert aus 20261111000002_tool_monitoring.sql, nur die Zeile «ideen» ist neu.
-- Keine Tabellen, keine Erweiterungen, keine Cron-Jobs.
--
-- Rückbau: 20261111000002_tool_monitoring.sql erneut einspielen.

SET lock_timeout = '3s';

CREATE OR REPLACE FUNCTION public.monitoring_ai_costs(p_since timestamptz)
RETURNS TABLE (source text, day date, cost_usd numeric, calls bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  r       record;
  v_parts text[] := ARRAY[]::text[];
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('analyses',       'public.analyses',                 't.cost_usd'),
      ('chat',           'public.chat_messages',            't.cost_usd'),
      ('norm_summaries', 'public.project_norm_summaries',   't.cost_usd'),
      ('kenndaten',      'public.project_kenndaten_kosten', 't.cost_usd'),
      ('oereb_ocr',      'public.oereb_ocr_runs',           'COALESCE(t.cost_usd, t.reserved_usd)'),
      ('ideen',          'public.hub_idea_ai_calls',        'COALESCE(t.cost_usd, t.reserved_usd)')
    ) AS v(src, tbl, expr)
  LOOP
    IF pg_catalog.to_regclass(r.tbl) IS NOT NULL
       AND EXISTS (SELECT 1 FROM pg_catalog.pg_attribute a
                    WHERE a.attrelid = pg_catalog.to_regclass(r.tbl)
                      AND a.attname = 'cost_usd' AND NOT a.attisdropped) THEN
      v_parts := v_parts || format(
        'SELECT %L::text AS src, (t.created_at AT TIME ZONE ''Europe/Zurich'')::date AS d, (%s)::numeric AS c FROM %s t WHERE t.created_at >= $1',
        r.src, r.expr, r.tbl);
    END IF;
  END LOOP;

  IF array_length(v_parts, 1) IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY EXECUTE
    'SELECT u.src, u.d, COALESCE(SUM(u.c), 0)::numeric, COUNT(*)::bigint FROM ('
    || array_to_string(v_parts, ' UNION ALL ')
    || ') u GROUP BY u.src, u.d ORDER BY u.d, u.src'
    USING p_since;
END $$;

REVOKE ALL ON FUNCTION public.monitoring_ai_costs(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.monitoring_ai_costs(timestamptz) TO service_role;

RESET lock_timeout;

NOTIFY pgrst, 'reload schema';
