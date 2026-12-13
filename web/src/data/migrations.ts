/**
 * When each migration of the app was made, in milliseconds, read from the names of the folders
 * under `drizzle/` when the site is built (`20261210160419_garmin` is 2026-12-10 16:04:19 UTC).
 * Drizzle keeps the same number in `__drizzle_migrations.created_at` of every database it migrates.
 */
export function migrationTimes(folders: string[]): number[] {
  return folders
    .map((folder) =>
      /(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})_[^/]*\/migration\.sql$/.exec(folder),
    )
    .filter((match) => match !== null)
    .map(([, y, mo, d, h, mi, s]) => Date.UTC(+y!, +mo! - 1, +d!, +h!, +mi!, +s!))
    .sort((a, b) => a - b);
}

/** The migrations this build of the site knows. */
export const KNOWN_MIGRATIONS = migrationTimes(
  Object.keys(import.meta.glob('../../../drizzle/*/migration.sql')),
);
