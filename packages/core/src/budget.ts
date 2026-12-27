import type { Locale } from './locale';
import { sanitizeTravelers } from './trips';
import type { Expense, ExpenseCategory, SectionType, Trip } from './types';

/**
 * Budget del viaggio: confronta il preventivato (campi "prezzo" degli elementi)
 * con le spese effettive registrate dall'utente. Tutto locale, nessun backend.
 */

export type BudgetCategory = 'flights' | 'lodging' | 'transport' | 'food' | 'activities' | 'other';

export const BUDGET_CATEGORIES: BudgetCategory[] = ['flights', 'lodging', 'transport', 'food', 'activities', 'other'];

const SECTION_TO_BUDGET: Record<SectionType, BudgetCategory> = {
  flights: 'flights',
  lodging: 'lodging',
  transport: 'transport',
  food: 'food',
  tickets: 'activities',
  inventory: 'other',
  notes: 'other',
  custom: 'other',
};

export const EXPENSE_TO_BUDGET: Record<ExpenseCategory, BudgetCategory> = {
  food: 'food',
  transport: 'transport',
  lodging: 'lodging',
  activities: 'activities',
  shopping: 'other',
  other: 'other',
};

/**
 * Estrae il primo importo numerico da un testo tipo «148 €», «11,80 €», «€22», «1.200,50 €», «22–28 €» (→ 22).
 * Restituisce null se non c'è un numero valido.
 */
export function parsePriceAmount(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const match = /\d[\d.,]*/.exec(raw);
  if (!match) return null;
  let token = match[0].replace(/[.,]+$/, '');
  if (!token) return null;
  const hasComma = token.includes(',');
  const hasDot = token.includes('.');
  if (hasComma && hasDot) {
    // L'ultimo separatore è quello decimale.
    if (token.lastIndexOf(',') > token.lastIndexOf('.')) token = token.replace(/\./g, '').replace(',', '.');
    else token = token.replace(/,/g, '');
  } else if (hasComma) {
    const parts = token.split(',');
    token = parts.length === 2 && parts[1].length <= 2 ? `${parts[0]}.${parts[1]}` : parts.join('');
  } else if (hasDot) {
    const parts = token.split('.');
    token = parts.length === 2 && parts[1].length <= 2 ? token : parts.join('');
  }
  const value = Number(token);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export interface BudgetCategorySummary {
  category: BudgetCategory;
  planned: number;
  spent: number;
}

export interface TripBudget {
  travelers: number;
  plannedTotal: number;
  spentTotal: number;
  /** plannedTotal - spentTotal (può essere negativo). */
  remaining: number;
  byCategory: BudgetCategorySummary[];
}

export function budgetSummary(trip: Trip): TripBudget {
  const byCategory = new Map<BudgetCategory, BudgetCategorySummary>();
  for (const category of BUDGET_CATEGORIES) byCategory.set(category, { category, planned: 0, spent: 0 });

  for (const section of trip.sections) {
    const category = SECTION_TO_BUDGET[section.type];
    const bucket = byCategory.get(category)!;
    for (const item of section.items) {
      const amount = parsePriceAmount(item.fields.price);
      if (amount !== null) bucket.planned += amount;
    }
  }
  for (const expense of trip.expenses ?? []) {
    const bucket = byCategory.get(EXPENSE_TO_BUDGET[expense.category] ?? 'other')!;
    bucket.spent += expense.amount;
  }

  const summary = [...byCategory.values()].map((entry) => ({
    ...entry,
    planned: Math.round(entry.planned * 100) / 100,
    spent: Math.round(entry.spent * 100) / 100,
  }));
  const plannedTotal = Math.round(summary.reduce((sum, entry) => sum + entry.planned, 0) * 100) / 100;
  const spentTotal = Math.round(summary.reduce((sum, entry) => sum + entry.spent, 0) * 100) / 100;
  return {
    travelers: sanitizeTravelers(trip.travelers),
    plannedTotal,
    spentTotal,
    remaining: Math.round((plannedTotal - spentTotal) * 100) / 100,
    byCategory: summary,
  };
}

/** Formatta un importo: «1.234,50 €» (IT) / «€1,234.50» (EN). */
export function formatMoney(amount: number, locale: Locale = 'it'): string {
  const negative = amount < 0;
  const fixed = Math.abs(amount).toFixed(2);
  const [intPart, decPart] = fixed.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, locale === 'en' ? ',' : '.');
  const number = `${grouped}${locale === 'en' ? '.' : ','}${decPart}`;
  return negative ? `-${locale === 'en' ? '€' : ''}${number}${locale === 'en' ? '' : ' €'}` : `${locale === 'en' ? '€' : ''}${number}${locale === 'en' ? '' : ' €'}`;
}

/** Totale delle spese per persona (divide per il numero di viaggiatori). */
export function spentPerPerson(budget: TripBudget): number {
  return Math.round((budget.spentTotal / Math.max(1, budget.travelers)) * 100) / 100;
}

export function emptyBudget(): Omit<Expense, 'id' | 'createdAt'> {
  return { title: '', amount: 0, category: 'other' };
}
