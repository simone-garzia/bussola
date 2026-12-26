/** Generatore di id leggibile e senza dipendenze (funziona anche su Hermes). */
export function newId(prefix: string): string {
  const time = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8).padEnd(6, '0');
  return `${prefix}_${time}${rand}`;
}
