import { Ionicons } from '@expo/vector-icons';
import {
  budgetSummary,
  formatDateIt,
  formatMoney,
  parsePriceAmount,
  sanitizeTravelers,
  spentPerPerson,
  todayISO,
  type BudgetCategory,
  type Expense,
  type ExpenseCategory,
  type Trip,
} from '@bussola/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { DateField } from '@/components/DateField';
import { TextField } from '@/components/Field';
import { Banner } from '@/components/ProgressBar';
import { confirmAction } from '@/lib/confirm';
import { hapticError, hapticLight, hapticSuccess } from '@/lib/haptics';
import { useI18n } from '@/lib/i18n';
import { animateLayout } from '@/lib/motion';
import { useTrips } from '@/lib/store';
import { fonts, layout, radius, shadow, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';
import type { TranslationKey } from '@/lib/translations';

const EXPENSE_CATEGORIES: { id: ExpenseCategory; emoji: string; key: TranslationKey }[] = [
  { id: 'food', emoji: '🍽️', key: 'budget.cat.food' },
  { id: 'transport', emoji: '🚆', key: 'budget.cat.transport' },
  { id: 'lodging', emoji: '🏨', key: 'budget.cat.lodging' },
  { id: 'activities', emoji: '🎟️', key: 'budget.cat.activities' },
  { id: 'shopping', emoji: '🛍️', key: 'budget.cat.shopping' },
  { id: 'other', emoji: '📦', key: 'budget.cat.other' },
];

const BUDGET_LABEL_KEYS: Record<BudgetCategory, TranslationKey> = {
  flights: 'budget.cat.flights',
  lodging: 'budget.cat.lodging',
  transport: 'budget.cat.transport',
  food: 'budget.cat.food',
  activities: 'budget.cat.activities',
  other: 'budget.cat.other',
};

function expenseCategoryMeta(category: ExpenseCategory) {
  return EXPENSE_CATEGORIES.find((c) => c.id === category) ?? EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
}

function parseAmountInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s/g, '').replace(',', '.');
  if (!cleaned) return null;
  const direct = parsePriceAmount(cleaned);
  if (direct !== null && direct > 0) return direct;
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

export default function TripBudgetScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string }>();
  const tripId = typeof params.id === 'string' ? params.id : '';
  const { t } = useI18n();
  const styles = useThemedStyles(createStyles);
  const { hydrated, getTrip } = useTrips();
  const trip = getTrip(tripId);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/trip/[id]', params: { id: tripId } });
  };

  if (!hydrated || !trip) {
    return (
      <View style={styles.root}>
        <View style={styles.column}>
          <AppHeader title={t('budget.title')} onClose={goBack} />
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{t('trip.notFoundTitle')}</Text>
            <Button title={t('common.home')} variant="secondary" onPress={() => router.replace('/')} />
          </View>
        </View>
      </View>
    );
  }

  return <BudgetBody trip={trip} insetsBottom={insets.bottom} />;
}

function BudgetBody({ trip, insetsBottom }: { trip: Trip; insetsBottom: number }) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { updateTrip, addExpense, updateExpense, removeExpense } = useTrips();
  const summary = useMemo(() => budgetSummary(trip), [trip]);
  const travelers = sanitizeTravelers(trip.travelers);
  const perPersonSpent = spentPerPerson(summary);
  const perPersonPlanned = Math.round((summary.plannedTotal / travelers) * 100) / 100;
  const perPersonRemaining = Math.round((summary.remaining / travelers) * 100) / 100;

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [title, setTitle] = useState('');
  const [amountText, setAmountText] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [date, setDate] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setAmountText('');
    setCategory('food');
    setDate(todayISO());
    setNotes('');
    setFormError(null);
    setSheetOpen(true);
  };

  const openEdit = (expense: Expense) => {
    setEditing(expense);
    setTitle(expense.title);
    setAmountText(String(expense.amount).replace('.', ','));
    setCategory(expense.category);
    setDate(expense.date ?? null);
    setNotes(expense.notes ?? '');
    setFormError(null);
    setSheetOpen(true);
  };

  const closeSheet = () => {
    if (saving) return;
    setSheetOpen(false);
  };

  const handleSave = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError(t('budget.titleError'));
      hapticError();
      return;
    }
    const amount = parseAmountInput(amountText);
    if (amount === null) {
      setFormError(t('budget.amountError'));
      hapticError();
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        updateExpense(trip.id, editing.id, { title: cleanTitle, amount, category, date: date ?? '', notes });
      } else {
        addExpense(trip.id, { title: cleanTitle, amount, category, ...(date ? { date } : {}), notes });
      }
      animateLayout();
      hapticSuccess();
      setSheetOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (expense: Expense) => {
    const ok = await confirmAction({
      title: t('budget.deleteConfirmTitle'),
      message: t('budget.deleteConfirmMessage', { title: expense.title, amount: formatMoney(expense.amount, locale) }),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    });
    if (!ok) return;
    animateLayout();
    removeExpense(trip.id, expense.id);
    hapticLight();
    if (editing?.id === expense.id) setSheetOpen(false);
  };

  const changeTravelers = (delta: number) => {
    const next = sanitizeTravelers(travelers + delta);
    if (next === travelers) return;
    hapticLight();
    updateTrip(trip.id, { travelers: next });
  };

  const expenses = useMemo(() => (trip.expenses ?? []).slice().sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.createdAt.localeCompare(a.createdAt)), [trip.expenses]);
  const maxCategory = Math.max(1, ...summary.byCategory.map((c) => Math.max(c.planned, c.spent)));

  const byDay = useMemo(() => {
    const groups = new Map<string, Expense[]>();
    for (const e of expenses) {
      const key = e.date ?? '';
      const list = groups.get(key) ?? [];
      list.push(e);
      groups.set(key, list);
    }
    return [...groups.entries()]
      .sort((a, b) => (a[0] === '' ? 1 : b[0] === '' ? -1 : b[0].localeCompare(a[0])))
      .map(([day, list]) => ({
        day,
        list,
        total: Math.round(list.reduce((s, e) => s + e.amount, 0) * 100) / 100,
      }));
  }, [expenses]);
  const maxDay = Math.max(1, ...byDay.map((g) => g.total));
  const over = summary.remaining < 0;

  return (
    <View style={styles.root}>
      <View style={styles.column}>
        <AppHeader title={t('budget.title')} subtitle={trip.name} onClose={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/trip/[id]', params: { id: trip.id } }))} />
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, { paddingBottom: insetsBottom + 120 }]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.subtitle}>{t('budget.subtitle')}</Text>

          <View style={[styles.summaryCard, shadow.card]}>
            <View style={styles.summaryRow}>
              <View style={styles.summaryCell}>
                <Text style={styles.summaryLabel}>{t('budget.planned')}</Text>
                <Text style={styles.summaryValue} numberOfLines={1} adjustsFontSizeToFit>
                  {formatMoney(summary.plannedTotal, locale)}
                </Text>
                <Text style={styles.perPerson}>{formatMoney(perPersonPlanned, locale)} {t('budget.perPerson')}</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryCell}>
                <Text style={styles.summaryLabel}>{t('budget.spent')}</Text>
                <Text style={[styles.summaryValue, { color: colors.primary }]} numberOfLines={1} adjustsFontSizeToFit>
                  {formatMoney(summary.spentTotal, locale)}
                </Text>
                <Text style={styles.perPerson}>{formatMoney(perPersonSpent, locale)} {t('budget.perPerson')}</Text>
              </View>
            </View>
            <View style={[styles.remainingBox, { backgroundColor: over ? colors.dangerSoft : colors.successSoft }]}>
              <Ionicons name={over ? 'alert-circle-outline' : 'wallet-outline'} size={18} color={over ? colors.danger : colors.success} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.remainingLabel, { color: over ? colors.danger : colors.success }]}>
                  {over ? t('budget.over', { amount: formatMoney(Math.abs(summary.remaining), locale) }) : t('budget.remaining')}
                </Text>
                {!over ? (
                  <Text style={[styles.remainingValue, { color: colors.success }]}>
                    {formatMoney(summary.remaining, locale)} · {formatMoney(perPersonRemaining, locale)} {t('budget.perPerson')}
                  </Text>
                ) : null}
              </View>
            </View>
            <View style={styles.travelersRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.travelersLabel}>{t('budget.travelers')}</Text>
                <Text style={styles.travelersHint}>{t('budget.travelersHint')}</Text>
              </View>
              <View style={styles.stepper}>
                <Pressable
                  onPress={() => changeTravelers(-1)}
                  disabled={travelers <= 1}
                  accessibilityRole="button"
                  accessibilityLabel={t('tripForm.travelersDec')}
                  style={({ pressed }) => [styles.stepBtn, travelers <= 1 && { opacity: 0.35 }, pressed && { opacity: 0.7 }]}
                >
                  <Ionicons name="remove" size={18} color={colors.ink} />
                </Pressable>
                <Text style={styles.stepValue}>{travelers}</Text>
                <Pressable
                  onPress={() => changeTravelers(1)}
                  disabled={travelers >= 20}
                  accessibilityRole="button"
                  accessibilityLabel={t('tripForm.travelersInc')}
                  style={({ pressed }) => [styles.stepBtn, travelers >= 20 && { opacity: 0.35 }, pressed && { opacity: 0.7 }]}
                >
                  <Ionicons name="add" size={18} color={colors.ink} />
                </Pressable>
              </View>
            </View>
          </View>

          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>{t('budget.categories')}</Text>
            <View style={styles.legendRow}>
              <View style={[styles.legendDot, { backgroundColor: colors.teal }]} />
              <Text style={styles.legendText}>{t('budget.legendPlanned')}</Text>
              <View style={[styles.legendDot, { backgroundColor: colors.primary, marginLeft: 10 }]} />
              <Text style={styles.legendText}>{t('budget.legendSpent')}</Text>
            </View>
          </View>
          <View style={styles.catCard}>
            {summary.byCategory.map((cat, index) => {
              const label = t(BUDGET_LABEL_KEYS[cat.category]);
              const hasData = cat.planned > 0 || cat.spent > 0;
              return (
                <View key={cat.category} style={[styles.catRow, index > 0 && styles.catBorder, !hasData && { opacity: 0.55 }]}>
                  <View style={styles.catTop}>
                    <Text style={styles.catLabel}>{label}</Text>
                    <View style={styles.catAmounts}>
                      <Text style={[styles.catAmount, { color: colors.teal }]}>{formatMoney(cat.planned, locale)}</Text>
                      <Text style={[styles.catAmount, { color: colors.primary }]}>{formatMoney(cat.spent, locale)}</Text>
                    </View>
                  </View>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${Math.round((cat.planned / maxCategory) * 100)}%`, backgroundColor: colors.teal }]} />
                  </View>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${Math.round((cat.spent / maxCategory) * 100)}%`, backgroundColor: colors.primary }]} />
                  </View>
                </View>
              );
            })}
            <Text style={styles.note}>{t('budget.chartNote')}</Text>
          </View>

          {byDay.length > 0 ? (
            <>
              <Text style={styles.sectionTitle}>{t('budget.byDay')}</Text>
              <View style={styles.dayChart}>
                {byDay.map((group) => (
                  <View key={group.day || 'none'} style={styles.dayBarItem}>
                    <Text style={styles.dayBarValue}>{formatMoney(group.total, locale)}</Text>
                    <View style={[styles.dayBarFill, { height: Math.max(6, Math.round((group.total / maxDay) * 70)), backgroundColor: colors.primary }]} />
                    <Text style={styles.dayBarLabel} numberOfLines={1}>
                      {group.day ? formatDateIt(group.day, locale).replace(/ \d{4}$/, '') : t('budget.noDate')}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>
              {expenses.length === 1 ? t('budget.expensesCountOne') : t('budget.expensesCount', { count: expenses.length })}
            </Text>
            <Button title={t('budget.add')} icon="add" size="sm" onPress={openNew} testID="budget-add-expense" />
          </View>

          {expenses.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="receipt-outline" size={26} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>{t('budget.emptyTitle')}</Text>
              <Text style={styles.emptyText}>{t('budget.emptyText')}</Text>
              <Button title={t('budget.add')} icon="add" onPress={openNew} testID="budget-add-expense-empty" />
            </View>
          ) : (
            <View style={styles.expensesList}>
              {byDay.map((group) => (
                <View key={group.day || 'none'} style={{ gap: 8 }}>
                  <View style={styles.dayHeadRow}>
                    <Text style={styles.dayHeadText}>
                      {group.day ? (group.day === todayISO() ? t('budget.today') : formatDateIt(group.day, locale)) : t('budget.noDate')}
                    </Text>
                    <Text style={styles.dayHeadTotal}>{formatMoney(group.total, locale)}</Text>
                  </View>
                  {group.list.map((expense) => {
                    const meta = expenseCategoryMeta(expense.category);
                    const catLabel = t(meta.key);
                    return (
                      <Pressable
                        key={expense.id}
                        onPress={() => openEdit(expense)}
                        accessibilityRole="button"
                        accessibilityLabel={`${expense.title}, ${formatMoney(expense.amount, locale)}`}
                        testID={`expense-${expense.id}`}
                        style={({ pressed }) => [styles.expenseRow, pressed && { opacity: 0.8 }]}
                      >
                        <View style={styles.expenseIcon}>
                          <Text style={styles.expenseEmoji}>{meta.emoji}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.expenseTitle} numberOfLines={1}>{expense.title}</Text>
                          <Text style={styles.expenseMeta} numberOfLines={1}>
                            {catLabel}{expense.notes ? ` · ${expense.notes}` : ''}
                          </Text>
                        </View>
                        <Text style={styles.expenseAmount}>{formatMoney(expense.amount, locale)}</Text>
                        <Pressable
                          onPress={(event) => {
                            event.stopPropagation?.();
                            void handleDelete(expense);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={t('common.deleteAria', { title: expense.title })}
                          hitSlop={8}
                          style={({ pressed }) => [styles.deleteBtn, pressed && { opacity: 0.6 }]}
                        >
                          <Ionicons name="trash-outline" size={16} color={colors.danger} />
                        </Pressable>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
          )}
        </ScrollView>

        <View style={[styles.fabWrap, { bottom: insetsBottom + 16 }]} pointerEvents="box-none">
          <Pressable
            onPress={openNew}
            accessibilityRole="button"
            accessibilityLabel={t('budget.add')}
            testID="budget-fab"
            style={({ pressed }) => [styles.fab, shadow.fab, pressed && { opacity: 0.9, transform: [{ scale: 0.97 }] }]}
          >
            <Ionicons name="add" size={20} color={colors.onPrimary} />
            <Text style={styles.fabText}>{t('budget.add')}</Text>
          </Pressable>
        </View>
      </View>

      <BottomSheet
        visible={sheetOpen}
        onClose={closeSheet}
        title={editing ? t('budget.editTitle') : t('budget.addTitle')}
        testID="expense-sheet"
        footer={
          <Button
            title={t('budget.save')}
            icon="checkmark"
            fullWidth
            size="lg"
            disabled={saving}
            onPress={handleSave}
            testID="budget-save-expense"
          />
        }
      >
        {formError ? <Banner tone="danger" message={formError} /> : null}
        <TextField
          label={t('budget.expenseTitle')}
          placeholder={t('budget.expenseTitlePlaceholder')}
          value={title}
          onChangeText={(value) => {
            setTitle(value);
            if (formError) setFormError(null);
          }}
          maxLength={120}
          testID="expense-title-input"
        />
        <TextField
          label={t('budget.amount')}
          placeholder={t('budget.amountPlaceholder')}
          value={amountText}
          onChangeText={(value) => {
            setAmountText(value);
            if (formError) setFormError(null);
          }}
          keyboardType="decimal-pad"
          maxLength={12}
          testID="expense-amount-input"
        />
        <Text style={styles.fieldLabel}>{t('budget.category')}</Text>
        <View style={styles.chipsWrap}>
          {EXPENSE_CATEGORIES.map((cat) => (
            <Chip
              key={cat.id}
              label={t(cat.key)}
              emoji={cat.emoji}
              selected={category === cat.id}
              onPress={() => setCategory(cat.id)}
              testID={`expense-cat-${cat.id}`}
            />
          ))}
        </View>
        <DateField label={t('budget.dateOptional')} value={date} onChange={setDate} testID="expense-date" />
        <TextField
          label={t('budget.notes')}
          value={notes}
          onChangeText={setNotes}
          multiline
          maxLength={300}
          testID="expense-notes-input"
        />
        {editing ? (
          <Button
            title={t('common.delete')}
            icon="trash-outline"
            variant="danger"
            fullWidth
            onPress={() => {
              void handleDelete(editing);
            }}
            testID="expense-delete"
          />
        ) : null}
      </BottomSheet>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.bg },
    column: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
    scroll: { flex: 1 },
    content: { paddingHorizontal: layout.gutter, paddingTop: 4, gap: 12 },
    empty: { alignItems: 'center', padding: 30, gap: 12 },
    emptyTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
    subtitle: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19.5, color: colors.inkSoft },

    summaryCard: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: 16, gap: 12 },
    summaryRow: { flexDirection: 'row', alignItems: 'stretch' },
    summaryCell: { flex: 1, gap: 3 },
    summaryDivider: { width: 1, backgroundColor: colors.line, marginHorizontal: 12 },
    summaryLabel: { fontFamily: fonts.semibold, fontSize: 11.5, letterSpacing: 0.8, textTransform: 'uppercase', color: colors.muted },
    summaryValue: { fontFamily: fonts.displayBold, fontSize: 24, lineHeight: 29, color: colors.ink },
    perPerson: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.muted },
    remainingBox: { flexDirection: 'row', alignItems: 'center', gap: 9, borderRadius: radius.md, padding: 11 },
    remainingLabel: { fontFamily: fonts.semibold, fontSize: 12.5 },
    remainingValue: { fontFamily: fonts.semibold, fontSize: 14, marginTop: 1 },
    travelersRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 11 },
    travelersLabel: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.ink },
    travelersHint: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.muted, marginTop: 1 },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.bg,
      borderRadius: radius.pill,
      padding: 3,
    },
    stepBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.line,
    },
    stepValue: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink, minWidth: 22, textAlign: 'center' },

    sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 6 },
    sectionTitle: { fontFamily: fonts.semibold, fontSize: 14.5, color: colors.ink },
    legendRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    legendDot: { width: 8, height: 8, borderRadius: 4 },
    legendText: { fontFamily: fonts.medium, fontSize: 11, color: colors.muted },
    catCard: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 4 },
    catRow: { paddingVertical: 9, gap: 5 },
    catBorder: { borderTopWidth: 1, borderTopColor: colors.line },
    catTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    catLabel: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.ink },
    catAmounts: { flexDirection: 'row', gap: 10 },
    catAmount: { fontFamily: fonts.semibold, fontSize: 12.5 },
    barTrack: { height: 6, borderRadius: 3, backgroundColor: colors.bg, overflow: 'hidden' },
    barFill: { height: 6, borderRadius: 3 },
    note: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.muted, marginTop: 4 },

    dayChart: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 8,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 14,
      paddingTop: 10,
      overflow: 'hidden',
    },
    dayBarItem: { flex: 1, alignItems: 'center', gap: 4, minWidth: 42 },
    dayBarValue: { fontFamily: fonts.semibold, fontSize: 9.5, color: colors.inkSoft },
    dayBarFill: { width: '70%', maxWidth: 34, borderRadius: 6, minHeight: 6 },
    dayBarLabel: { fontFamily: fonts.medium, fontSize: 10.5, color: colors.muted },

    expensesList: { gap: 12 },
    dayHeadRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 2 },
    dayHeadText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.inkSoft },
    dayHeadTotal: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.ink },
    expenseRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 11,
      minHeight: 58,
    },
    expenseIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.bg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    expenseEmoji: { fontSize: 17, lineHeight: 22 },
    expenseTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
    expenseMeta: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, marginTop: 1 },
    expenseAmount: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
    deleteBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    emptyCard: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 22,
      gap: 8,
    },
    emptyIcon: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
    emptyText: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19, color: colors.inkSoft, textAlign: 'center', marginBottom: 6 },

    fieldLabel: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.inkSoft },
    chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

    fabWrap: { position: 'absolute', right: 20, left: 0, alignItems: 'flex-end' },
    fab: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      height: 52,
      paddingLeft: 14,
      paddingRight: 20,
      borderRadius: radius.pill,
      backgroundColor: colors.primary,
    },
    fabText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.onPrimary },
  });
