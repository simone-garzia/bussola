import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  SECTION_TEMPLATES,
  applyOperations,
  buildDemoTrip,
  createItem,
  createSection,
  createTrip as buildTrip,
  isDefaultSectionTitle,
  isValidISODate,
  newId,
  parseOperations,
  sanitizeFields,
  sanitizeTravelers,
  sanitizeTrips,
  type AppliedOperation,
  type Attachment,
  type CreateTripInput,
  type Expense,
  type ExpenseCategory,
  type GeoPoint,
  type ItemPatch,
  type ItemReminder,
  type Locale,
  type Section,
  type SectionType,
  type Trip,
  type TripPatch,
} from '@bussola/core';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { deleteAttachmentFile } from './attachments';
import { useI18n } from './i18n';
import { syncReminders } from './notifications';
import { removeChats } from './settings';

const STORAGE_KEY = 'bussola.trips.v1';
const MAX_SECTIONS = 20;

export interface CreateItemInput {
  title: string;
  fields?: Record<string, string>;
  notes?: string;
  done?: boolean;
  attachments?: Attachment[];
  geo?: GeoPoint;
  reminder?: ItemReminder;
  catalogId?: string;
}

export interface ExpenseInput {
  title: string;
  amount: number;
  category: ExpenseCategory;
  date?: string;
  notes?: string;
}

export interface AiUndoInfo {
  tripId: string;
  count: number;
}

export interface StoreApi {
  hydrated: boolean;
  trips: Trip[];
  getTrip(id: string): Trip | undefined;
  createTrip(input: CreateTripInput): string;
  updateTrip(id: string, patch: TripPatch): void;
  deleteTrip(id: string): Promise<void>;
  addSection(tripId: string, type: SectionType, opts?: { title?: string; icon?: string }): string | null;
  renameSection(tripId: string, sectionId: string, patch: { title?: string; icon?: string }): void;
  removeSection(tripId: string, sectionId: string): Promise<void>;
  moveSection(tripId: string, sectionId: string, direction: -1 | 1): void;
  addItem(tripId: string, sectionId: string, input: CreateItemInput): string | null;
  updateItem(tripId: string, sectionId: string, itemId: string, patch: ItemPatch): void;
  removeItem(tripId: string, sectionId: string, itemId: string): Promise<void>;
  toggleItem(tripId: string, sectionId: string, itemId: string): void;
  moveItem(tripId: string, sectionId: string, itemId: string, direction: -1 | 1): void;
  addExpense(tripId: string, input: ExpenseInput): string | null;
  updateExpense(tripId: string, expenseId: string, patch: Partial<ExpenseInput>): void;
  removeExpense(tripId: string, expenseId: string): void;
  applyAiOperations(tripId: string, rawOperations: unknown, locale?: Locale): { applied: AppliedOperation[]; skipped: number };
  /** Ultima applicazione AI annullabile (in memoria, per la barra «Annulla»). */
  aiUndo: AiUndoInfo | null;
  undoAiOperations(tripId: string): boolean;
  dismissAiUndo(): void;
  loadDemoTrip(locale?: Locale): string;
  replaceTrips(trips: Trip[]): Promise<void>;
  resetAll(): Promise<void>;
}

const StoreContext = createContext<StoreApi | null>(null);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sectionFileAttachments(section: Section): Attachment[] {
  const out: Attachment[] = [];
  for (const item of section.items) {
    for (const att of item.attachments) {
      if (att.kind === 'file') out.push(att);
    }
  }
  return out;
}

function collectFileAttachments(trips: Trip[]): Attachment[] {
  const out: Attachment[] = [];
  for (const trip of trips) {
    for (const section of trip.sections) out.push(...sectionFileAttachments(section));
  }
  return out;
}

function deleteFilesQuietly(attachments: Attachment[]): void {
  for (const att of attachments) {
    void deleteAttachmentFile(att).catch(() => undefined);
  }
}

export function TripProvider({ children }: { children: ReactNode }) {
  const { locale } = useI18n();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [aiUndo, setAiUndo] = useState<AiUndoInfo | null>(null);
  const tripsRef = useRef<Trip[]>([]);
  const aiSnapshotsRef = useRef<Map<string, Trip>>(new Map());

  const commit = useCallback((next: Trip[]) => {
    tripsRef.current = next;
    setTrips(next);
  }, []);

  // Caricamento iniziale dallo storage locale.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw && !cancelled) {
          const parsed: unknown = JSON.parse(raw);
          const rawTrips = isRecord(parsed) ? parsed.trips : parsed;
          const loaded = sanitizeTrips(rawTrips);
          tripsRef.current = loaded;
          setTrips(loaded);
        }
      } catch {
        // Storage corrotto o non disponibile: si parte da zero.
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Salvataggio automatico a ogni modifica.
  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, trips })).catch(() => undefined);
  }, [trips, hydrated]);

  // Riallinea i promemoria locali (notifiche) a ogni modifica di viaggi o lingua.
  useEffect(() => {
    if (!hydrated) return;
    void syncReminders(trips, locale);
  }, [trips, hydrated, locale]);

  const mutateTrip = useCallback(
    (tripId: string, updater: (trip: Trip, now: string) => Trip | null): Trip | null => {
      const current = tripsRef.current;
      const index = current.findIndex((t) => t.id === tripId);
      if (index < 0) return null;
      const now = new Date().toISOString();
      const updated = updater(current[index], now);
      if (!updated) return null;
      const next = current.slice();
      next[index] = updated;
      commit(next);
      return updated;
    },
    [commit],
  );

  const getTrip = useCallback((id: string) => trips.find((t) => t.id === id), [trips]);

  const createTrip = useCallback(
    (input: CreateTripInput): string => {
      const trip = buildTrip(input);
      commit([trip, ...tripsRef.current]);
      return trip.id;
    },
    [commit],
  );

  const updateTrip = useCallback(
    (id: string, patch: TripPatch) => {
      mutateTrip(id, (trip, now) => {
        const cleanPatch: TripPatch = { ...patch };
        if (cleanPatch.travelers !== undefined) cleanPatch.travelers = sanitizeTravelers(cleanPatch.travelers);
        const next: Trip = { ...trip, ...cleanPatch, updatedAt: now };
        if (next.startDate && next.endDate && next.endDate < next.startDate) {
          if (patch.startDate !== undefined && patch.endDate === undefined) next.endDate = next.startDate;
          else next.startDate = next.endDate;
        }
        return next;
      });
    },
    [mutateTrip],
  );

  const deleteTrip = useCallback(
    async (id: string) => {
      const trip = tripsRef.current.find((t) => t.id === id);
      if (!trip) return;
      commit(tripsRef.current.filter((t) => t.id !== id));
      deleteFilesQuietly(collectFileAttachments([trip]));
      await removeChats([id]);
    },
    [commit],
  );

  const addSection = useCallback(
    (tripId: string, type: SectionType, opts?: { title?: string; icon?: string }): string | null => {
      let createdId: string | null = null;
      mutateTrip(tripId, (trip, now) => {
        if (trip.sections.length >= MAX_SECTIONS) return null;
        if (type !== 'custom' && trip.sections.some((s) => s.type === type)) return null;
        const section = createSection(type, { title: opts?.title, icon: opts?.icon, now });
        createdId = section.id;
        return { ...trip, sections: [...trip.sections, section], updatedAt: now };
      });
      return createdId;
    },
    [mutateTrip],
  );

  const renameSection = useCallback(
    (tripId: string, sectionId: string, patch: { title?: string; icon?: string }) => {
      mutateTrip(tripId, (trip, now) => {
        const rawTitle = patch.title?.trim();
        const icon = patch.icon?.trim();
        if (patch.title !== undefined && !rawTitle) return null;
        if (patch.icon !== undefined && !icon) return null;
        return {
          ...trip,
          updatedAt: now,
          sections: trip.sections.map((s) => {
            if (s.id !== sectionId) return s;
            let title = s.title;
            let titleIsCustom = s.titleIsCustom;
            if (rawTitle !== undefined) {
              if (s.type === 'custom') {
                title = rawTitle;
                titleIsCustom = true;
              } else if (isDefaultSectionTitle(s.type, rawTitle)) {
                // Rinominata con il nome predefinito (in italiano o inglese):
                // torna a seguire la lingua dell'interfaccia.
                title = SECTION_TEMPLATES[s.type].title;
                titleIsCustom = false;
              } else {
                title = rawTitle;
                titleIsCustom = true;
              }
            }
            return { ...s, title, titleIsCustom, icon: icon ?? s.icon, updatedAt: now };
          }),
        };
      });
    },
    [mutateTrip],
  );

  const removeSection = useCallback(
    async (tripId: string, sectionId: string) => {
      let removed: Section | undefined;
      mutateTrip(tripId, (trip, now) => {
        removed = trip.sections.find((s) => s.id === sectionId);
        if (!removed) return null;
        return { ...trip, sections: trip.sections.filter((s) => s.id !== sectionId), updatedAt: now };
      });
      if (removed) deleteFilesQuietly(sectionFileAttachments(removed));
    },
    [mutateTrip],
  );

  const moveSection = useCallback(
    (tripId: string, sectionId: string, direction: -1 | 1) => {
      mutateTrip(tripId, (trip, now) => {
        const index = trip.sections.findIndex((s) => s.id === sectionId);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= trip.sections.length) return null;
        const sections = trip.sections.slice();
        [sections[index], sections[target]] = [sections[target], sections[index]];
        return { ...trip, sections, updatedAt: now };
      });
    },
    [mutateTrip],
  );

  const addItem = useCallback(
    (tripId: string, sectionId: string, input: CreateItemInput): string | null => {
      let createdId: string | null = null;
      mutateTrip(tripId, (trip, now) => {
        const section = trip.sections.find((s) => s.id === sectionId);
        if (!section) return null;
        const item = createItem(
          {
            title: input.title,
            fields: input.fields,
            notes: input.notes,
            done: section.type === 'inventory' ? input.done === true : false,
            attachments: input.attachments,
            geo: input.geo,
            reminder: input.reminder,
            catalogId: input.catalogId,
          },
          now,
        );
        if (!item.title) return null;
        createdId = item.id;
        return {
          ...trip,
          updatedAt: now,
          sections: trip.sections.map((s) =>
            s.id === sectionId ? { ...s, items: [...s.items, item], updatedAt: now } : s,
          ),
        };
      });
      return createdId;
    },
    [mutateTrip],
  );

  const updateItem = useCallback(
    (tripId: string, sectionId: string, itemId: string, patch: ItemPatch) => {
      mutateTrip(tripId, (trip, now) => {
        const section = trip.sections.find((s) => s.id === sectionId);
        const item = section?.items.find((i) => i.id === itemId);
        if (!section || !item) return null;
        const nextTitle = patch.title !== undefined ? patch.title.trim() : item.title;
        if (!nextTitle) return null;
        const nextItem = {
          ...item,
          title: nextTitle,
          done: section.type === 'inventory' && patch.done !== undefined ? patch.done : item.done,
          fields: patch.fields !== undefined ? sanitizeFields(patch.fields) : item.fields,
          notes: patch.notes !== undefined ? patch.notes.trim() : item.notes,
          attachments: patch.attachments ?? item.attachments,
          updatedAt: now,
        };
        if (patch.geo !== undefined) {
          if (patch.geo === null) delete nextItem.geo;
          else nextItem.geo = patch.geo;
        }
        if (patch.reminder !== undefined) {
          if (patch.reminder === null) delete nextItem.reminder;
          else nextItem.reminder = patch.reminder;
        }
        if (patch.catalogId !== undefined) nextItem.catalogId = patch.catalogId;
        return {
          ...trip,
          updatedAt: now,
          sections: trip.sections.map((s) =>
            s.id === sectionId
              ? { ...s, items: s.items.map((i) => (i.id === itemId ? nextItem : i)), updatedAt: now }
              : s,
          ),
        };
      });
    },
    [mutateTrip],
  );

  const removeItem = useCallback(
    async (tripId: string, sectionId: string, itemId: string) => {
      let removedAttachments: Attachment[] = [];
      mutateTrip(tripId, (trip, now) => {
        const section = trip.sections.find((s) => s.id === sectionId);
        const item = section?.items.find((i) => i.id === itemId);
        if (!section || !item) return null;
        removedAttachments = item.attachments;
        return {
          ...trip,
          updatedAt: now,
          sections: trip.sections.map((s) =>
            s.id === sectionId
              ? { ...s, items: s.items.filter((i) => i.id !== itemId), updatedAt: now }
              : s,
          ),
        };
      });
      deleteFilesQuietly(removedAttachments);
    },
    [mutateTrip],
  );

  const toggleItem = useCallback(
    (tripId: string, sectionId: string, itemId: string) => {
      mutateTrip(tripId, (trip, now) => {
        const section = trip.sections.find((s) => s.id === sectionId);
        if (!section || section.type !== 'inventory') return null;
        const item = section.items.find((i) => i.id === itemId);
        if (!item) return null;
        return {
          ...trip,
          updatedAt: now,
          sections: trip.sections.map((s) =>
            s.id === sectionId
              ? {
                  ...s,
                  items: s.items.map((i) => (i.id === itemId ? { ...i, done: !i.done, updatedAt: now } : i)),
                  updatedAt: now,
                }
              : s,
          ),
        };
      });
    },
    [mutateTrip],
  );

  const moveItem = useCallback(
    (tripId: string, sectionId: string, itemId: string, direction: -1 | 1) => {
      mutateTrip(tripId, (trip, now) => {
        const section = trip.sections.find((s) => s.id === sectionId);
        if (!section) return null;
        const index = section.items.findIndex((i) => i.id === itemId);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= section.items.length) return null;
        const items = section.items.slice();
        [items[index], items[target]] = [items[target], items[index]];
        return {
          ...trip,
          updatedAt: now,
          sections: trip.sections.map((s) => (s.id === sectionId ? { ...s, items, updatedAt: now } : s)),
        };
      });
    },
    [mutateTrip],
  );

  const addExpense = useCallback(
    (tripId: string, input: ExpenseInput): string | null => {
      const title = input.title.trim().slice(0, 120);
      const amount = Math.round(Number(input.amount) * 100) / 100;
      if (!title || !Number.isFinite(amount) || amount <= 0) return null;
      const created: Expense = {
        id: newId('exp'),
        title,
        amount,
        category: input.category,
        createdAt: new Date().toISOString(),
      };
      if (input.date && isValidISODate(input.date)) created.date = input.date;
      const notes = input.notes?.trim().slice(0, 500);
      if (notes) created.notes = notes;
      const updated = mutateTrip(tripId, (trip, now) => ({
        ...trip,
        updatedAt: now,
        expenses: [...(trip.expenses ?? []), created].slice(-500),
      }));
      return updated ? created.id : null;
    },
    [mutateTrip],
  );

  const updateExpense = useCallback(
    (tripId: string, expenseId: string, patch: Partial<ExpenseInput>) => {
      mutateTrip(tripId, (trip, now) => {
        const list = trip.expenses ?? [];
        if (!list.some((e) => e.id === expenseId)) return null;
        const expenses = list.map((expense) => {
          if (expense.id !== expenseId) return expense;
          const next: Expense = { ...expense };
          if (patch.title !== undefined) {
            const title = patch.title.trim().slice(0, 120);
            if (!title) return expense;
            next.title = title;
          }
          if (patch.amount !== undefined) {
            const amount = Math.round(Number(patch.amount) * 100) / 100;
            if (Number.isFinite(amount) && amount > 0) next.amount = amount;
          }
          if (patch.category !== undefined) next.category = patch.category;
          if (patch.date !== undefined) {
            if (patch.date && isValidISODate(patch.date)) next.date = patch.date;
            else delete next.date;
          }
          if (patch.notes !== undefined) {
            const notes = patch.notes.trim().slice(0, 500);
            if (notes) next.notes = notes;
            else delete next.notes;
          }
          return next;
        });
        return { ...trip, updatedAt: now, expenses };
      });
    },
    [mutateTrip],
  );

  const removeExpense = useCallback(
    (tripId: string, expenseId: string) => {
      mutateTrip(tripId, (trip, now) => {
        const list = trip.expenses ?? [];
        if (!list.some((e) => e.id === expenseId)) return null;
        return { ...trip, updatedAt: now, expenses: list.filter((e) => e.id !== expenseId) };
      });
    },
    [mutateTrip],
  );

  const applyAiOperations = useCallback(
    (tripId: string, rawOperations: unknown, locale: Locale = 'it'): { applied: AppliedOperation[]; skipped: number } => {
      const trip = tripsRef.current.find((t) => t.id === tripId);
      if (!trip) return { applied: [], skipped: 0 };
      const operations = parseOperations(rawOperations);
      const now = new Date().toISOString();
      const result = applyOperations(trip, operations, now, locale);
      if (result.applied.length > 0) {
        // Etichetta «AI» sugli elementi creati o modificati in questa operazione (F10).
        const marked: Trip = {
          ...result.trip,
          sections: result.trip.sections.map((section) => ({
            ...section,
            items: section.items.map((item) => (item.updatedAt === now ? { ...item, ai: true } : item)),
          })),
        };
        aiSnapshotsRef.current.set(tripId, trip);
        setAiUndo({ tripId, count: result.applied.length });
        commit(tripsRef.current.map((t) => (t.id === tripId ? marked : t)));
      }
      return { applied: result.applied, skipped: result.skipped.length };
    },
    [commit],
  );

  const undoAiOperations = useCallback(
    (tripId: string): boolean => {
      const snapshot = aiSnapshotsRef.current.get(tripId);
      if (!snapshot) return false;
      aiSnapshotsRef.current.delete(tripId);
      const current = tripsRef.current.find((t) => t.id === tripId);
      if (!current) {
        setAiUndo(null);
        return false;
      }
      const restored: Trip = { ...snapshot, updatedAt: new Date().toISOString() };
      commit(tripsRef.current.map((t) => (t.id === tripId ? restored : t)));
      setAiUndo(null);
      return true;
    },
    [commit],
  );

  const dismissAiUndo = useCallback(() => {
    setAiUndo(null);
  }, []);

  const loadDemoTrip = useCallback(
    (locale: Locale = 'it'): string => {
      const existing = tripsRef.current.find((t) => t.id === 'trip_demo_parigi');
      if (existing) return existing.id;
      const demo = buildDemoTrip(new Date(), locale);
      commit([demo, ...tripsRef.current]);
      return demo.id;
    },
    [commit],
  );

  const replaceTrips = useCallback(
    async (incoming: Trip[]) => {
      const previous = tripsRef.current;
      const clean = sanitizeTrips(incoming);
      const keptFileIds = new Set(collectFileAttachments(clean).map((a) => a.id));
      const removedFiles = collectFileAttachments(previous).filter((a) => !keptFileIds.has(a.id));
      const removedTripIds = previous.filter((t) => !clean.some((n) => n.id === t.id)).map((t) => t.id);
      commit(clean);
      deleteFilesQuietly(removedFiles);
      void removeChats(removedTripIds);
    },
    [commit],
  );

  const resetAll = useCallback(async () => {
    const previous = tripsRef.current;
    commit([]);
    deleteFilesQuietly(collectFileAttachments(previous));
    await removeChats(previous.map((t) => t.id));
    await AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined);
  }, [commit]);

  const api = useMemo<StoreApi>(
    () => ({
      hydrated,
      trips,
      getTrip,
      createTrip,
      updateTrip,
      deleteTrip,
      addSection,
      renameSection,
      removeSection,
      moveSection,
      addItem,
      updateItem,
      removeItem,
      toggleItem,
      moveItem,
      addExpense,
      updateExpense,
      removeExpense,
      applyAiOperations,
      aiUndo,
      undoAiOperations,
      dismissAiUndo,
      loadDemoTrip,
      replaceTrips,
      resetAll,
    }),
    [
      hydrated,
      trips,
      getTrip,
      createTrip,
      updateTrip,
      deleteTrip,
      addSection,
      renameSection,
      removeSection,
      moveSection,
      addItem,
      updateItem,
      removeItem,
      toggleItem,
      moveItem,
      addExpense,
      updateExpense,
      removeExpense,
      applyAiOperations,
      aiUndo,
      undoAiOperations,
      dismissAiUndo,
      loadDemoTrip,
      replaceTrips,
      resetAll,
    ],
  );

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>;
}

export function useTrips(): StoreApi {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useTrips deve essere usato dentro <TripProvider>.');
  return ctx;
}

/** Genera un nuovo id (riesportato per comodità dei componenti). */
export { newId };
