-- Already applied to Supabase project forge-sillage (migration version 20261206202707).
-- Cover the foreign key used by training_adjustments.workout_id.
CREATE INDEX IF NOT EXISTS training_adjustments_workout_id_idx
  ON public.training_adjustments (workout_id);
