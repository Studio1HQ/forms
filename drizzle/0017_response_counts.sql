-- Each form keeps the number of its responses, so lists of forms don't count rows.
ALTER TABLE "forms" ADD COLUMN "responses" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
-- Runs once for each statement that adds or deletes responses, with all of its rows in "changed".
CREATE FUNCTION count_responses() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE forms SET responses = forms.responses + (CASE WHEN TG_OP = 'INSERT' THEN c.n ELSE -c.n END)
  FROM (SELECT form_id, count(*)::int AS n FROM changed GROUP BY form_id) c
  WHERE forms.id = c.form_id;
  RETURN NULL;
END
$$;--> statement-breakpoint
-- From here until this migration ends, nobody else can add or delete responses, so the count below is exact.
CREATE TRIGGER submissions_added AFTER INSERT ON "submissions" REFERENCING NEW TABLE AS changed FOR EACH STATEMENT EXECUTE FUNCTION count_responses();--> statement-breakpoint
CREATE TRIGGER submissions_removed AFTER DELETE ON "submissions" REFERENCING OLD TABLE AS changed FOR EACH STATEMENT EXECUTE FUNCTION count_responses();--> statement-breakpoint
UPDATE "forms" SET responses = c.n FROM (SELECT form_id, count(*)::int AS n FROM "submissions" GROUP BY form_id) c WHERE "forms".id = c.form_id;
