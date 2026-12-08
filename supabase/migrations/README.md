# Supabase migration chain — production safety lock

The linked production database currently records ten migration versions, but the original SQL source files for the complete history are not present in this repository.

**Do not run `supabase db push`, `migration repair`, or apply any reconstructed SQL to production until the exact migration history has been recovered and compared.**

The reconstructed SQL is kept under `supabase/schema-snapshots/` for forensic/reference use only. It is not a migration and must not be copied into this directory.

When the historical sources are recovered:
1. Restore the exact files with their recorded version timestamps.
2. Compare `supabase migration list --remote` against the local chain.
3. Rebuild a clean local database and apply the full chain.
4. Verify schema diff, RLS, function grants, and representative data invariants.
5. Apply only a new, reviewed incremental migration to production.

Until those steps pass, this directory intentionally contains no SQL migrations. CI enforces that lock.
