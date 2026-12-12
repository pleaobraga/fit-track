/**
 * The name a new user gets on this computer: the phone's own name, or, when a user here already
 * has it, the same name with the next free number ("Galaxy S23 (2)"). Names are only labels:
 * users are told apart by their identity.
 */
export function suggestName(phoneName: string, taken: string[]): string {
  const name = phoneName.trim() || 'Celular';
  const used = new Set(taken.map((item) => item.trim()));
  if (!used.has(name)) return name;
  for (let n = 2; ; n += 1) {
    const candidate = `${name} (${n})`;
    if (!used.has(candidate)) return candidate;
  }
}
