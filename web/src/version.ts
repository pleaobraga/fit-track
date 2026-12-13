declare const __APP_VERSION__: string;

/** This build's version ("2026-12-12 18:53 · 4f2fdce"; "dev" under the dev server and the tests). */
export const SITE_VERSION: string = __APP_VERSION__;

/** The version as the "•••" menu says it, in the computer's time: "versão de 12/12/2026, 15:53 · 4f2fdce". */
export function versionText(version: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}) · (\S+)$/.exec(version);
  if (!match) return 'versão de desenvolvimento';
  const [, year, month, day, hour, minute, commit] = match;
  const at = new Date(
    Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute)),
  );
  const two = (value: number) => String(value).padStart(2, '0');
  return `versão de ${two(at.getDate())}/${two(at.getMonth() + 1)}/${at.getFullYear()}, ${two(at.getHours())}:${two(at.getMinutes())} · ${commit}`;
}
