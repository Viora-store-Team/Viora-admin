"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Banknote,
  Check,
  CircleAlert,
  Copy,
  Info,
  Percent,
  Receipt,
  RotateCw,
  Store,
  TicketPercent,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import Button from "@/components/ui/Button";
import IconButton from "@/components/ui/IconButton";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import PageHeader from "@/components/ui/PageHeader";
import Select from "@/components/ui/Select";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import ErrorBanner from "@/components/ui/ErrorBanner";
import Pagination from "@/components/ui/Pagination";
import Spinner from "@/components/ui/Spinner";
import { TableShell, Td, Thead, Tr } from "@/components/ui/Table";
import {
  createPayout,
  fetchAdminSettlements,
  fetchCommissionSettings,
  fetchPayoutBalances,
  fetchPayout,
  fetchPayouts,
  fetchSettlementSummary,
  updateCommissionSettings,
  voidPayout,
  type AdminPayoutBalance,
  type AdminPayoutRecord,
  type AdminSettlement,
} from "@/lib/admin/api";
import type { Pagination as PaginationInfo } from "@/lib/api";
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/format";
import { dispatchToast } from "@/lib/toast";

type PaidFilter = "all" | "paid" | "unpaid";
type FinanceView = "overview" | "payouts" | "settlements";

const value = (item: unknown): number | null => {
  if (typeof item === "number") return Number.isFinite(item) ? item : null;
  if (item && typeof item === "object") {
    const nested = asRecord(item);
    if (nested) return value(firstValue(nested, ["amount", "value", "total", "balance", "_value", "unpaidAmount", "amountDue", "due", "available", "remaining"]));
  }
  if (typeof item !== "string" || !item.trim()) return null;
  const parsed = Number(item.replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
};
const money = (item: unknown) => {
  const parsed = value(item);
  return parsed === null ? "—" : formatCurrency(parsed);
};
const isVoided = (status: string) => ["voided", "void", "cancelled", "canceled"].includes(status.toLowerCase());
type FinanceSection = "commission" | "balances" | "payouts" | "settlements";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function firstValue(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const result = record[key];
    if (result !== undefined && result !== null && result !== "") return result;
  }
  return undefined;
}

function responseRows<T>(response: Record<string, unknown>, keys: string[]): T[] {
  const payload = asRecord(response.data);
  for (const key of keys) {
    const direct = response[key];
    if (Array.isArray(direct)) return direct as T[];
    const nested = payload?.[key];
    if (Array.isArray(nested)) return nested as T[];
  }
  if (Array.isArray(response.data)) return response.data as T[];
  return [];
}

function normalizeBalance(item: AdminPayoutBalance): AdminPayoutBalance {
  const raw = item as Record<string, unknown>;
  const store = asRecord(raw.store) ?? asRecord(raw.merchant) ?? {};
  const totals = asRecord(raw.totals) ?? asRecord(raw.balance) ?? {};
  const unpaid = asRecord(raw.unpaid);
  const until = unpaid?.until;
  return {
    ...item,
    storeId: Number(firstValue(raw, ["storeId", "merchantId", "id"]) ?? store.id ?? 0),
    storeName: String(firstValue(raw, ["storeName", "merchantName", "name"]) ?? store.name ?? store.storeName ?? `متجر #${Number(store.id ?? raw.storeId ?? raw.merchantId ?? raw.id ?? 0)}`),
    earned: firstValue(raw, ["earned", "entitled", "entitlement", "totalEarned", "earnedAmount", "totalEntitled", "totalEntitlement", "merchantEarnings"]) as AdminPayoutBalance["earned"],
    paid: (firstValue(raw, ["paid", "received", "totalPaid", "paidAmount", "transferredAmount", "totalReceived"]) ?? firstValue(totals, ["paid", "received", "totalPaid", "transferredAmount", "totalReceived"])) as AdminPayoutBalance["paid"],
    outstanding: (firstValue(raw, ["unpaid", "outstanding", "pending", "balance", "due", "amountDue", "pendingAmount", "unpaidAmount", "remainingBalance", "amountOwed"]) ?? firstValue(totals, ["unpaid", "outstanding", "pending", "due", "amountDue", "unpaidAmount", "remainingBalance", "amountOwed"])) as AdminPayoutBalance["outstanding"],
    payoutAccounts: readPayoutAccounts(raw),
    payoutUntil: typeof until === "string" ? until : undefined,
  };
}

function readPayoutAccounts(raw: Record<string, unknown>): Record<string, unknown>[] {
  const list = raw.payoutAccounts ?? raw.payout_accounts;
  if (Array.isArray(list)) {
    return list.map(asRecord).filter((account): account is Record<string, unknown> => account !== null);
  }
  const payout = asRecord(raw.payout);
  const one = asRecord(raw.payoutAccount) ?? asRecord(raw.payout_account) ?? asRecord(raw.account) ?? asRecord(payout?.account);
  return one ? [one] : [];
}

function moneyInput(item: unknown): string | number | null {
  if (typeof item === "number") return Number.isFinite(item) && item > 0 ? item : null;
  if (typeof item === "string") return item.trim() || null;
  if (item && typeof item === "object") {
    const nested = asRecord(item);
    if (!nested) return null;
    return moneyInput(firstValue(nested, ["amount", "value", "total", "balance", "unpaidAmount", "amountDue", "due", "available", "remaining"]));
  }
  return null;
}

function normalizeSettlement(item: AdminSettlement): AdminSettlement {
  const raw = item as Record<string, unknown>;
  const store = asRecord(raw.store) ?? {};
  const order = asRecord(raw.order) ?? {};
  const paidValue = firstValue(raw, ["paid", "isPaid", "isSettled", "transferred"]);
  const payoutId = firstValue(raw, ["payoutId", "payout_id"]);
  return {
    ...item,
    id: Number(raw.id ?? order.id ?? 0),
    orderId: Number(firstValue(raw, ["orderId", "storeOrderId"]) ?? order.id ?? 0),
    storeId: Number(raw.storeId ?? store.id ?? 0),
    storeName: String(firstValue(raw, ["storeName", "merchantName"]) ?? store.name ?? ""),
    amount: (firstValue(raw, ["amount", "storeDue", "entitlement", "entitledAmount", "merchantAmount", "storeAmount", "netAmount", "earned", "amountDue", "total", "merchantEarnings", "storeEarnings", "commissionableAmount"]) as string | number | undefined) ?? "",
    createdAt: String(firstValue(raw, ["createdAt", "closedAt", "settledAt", "orderClosedAt"]) ?? order.createdAt ?? ""),
    paid: paidValue === true || paidValue === 1 || (typeof paidValue === "string" && ["true", "1", "paid"].includes(paidValue.toLowerCase())) || (payoutId !== undefined && payoutId !== null && payoutId !== 0 && payoutId !== ""),
  };
}

function normalizePayout(item: AdminPayoutRecord): AdminPayoutRecord {
  const raw = item as unknown as Record<string, unknown>;
  const store = asRecord(raw.store) ?? {};
  const orders = Array.isArray(raw.orders) ? raw.orders : [];
  return {
    ...item,
    id: Number(raw.id ?? raw.payoutId ?? 0),
    storeId: Number(raw.storeId ?? raw.merchantId ?? store.id ?? 0),
    storeName: String(firstValue(raw, ["storeName", "merchantName"]) ?? store.name ?? ""),
    amount: (firstValue(raw, ["amount", "paidAmount", "total", "transferAmount"]) as string | number | undefined) ?? "",
    status: String(raw.status ?? (raw.voidedAt ? "voided" : "current")),
    createdAt: String(raw.createdAt ?? raw.paidAt ?? ""),
    orderIds: Array.isArray(raw.orderIds) ? raw.orderIds as number[] : orders.map((order) => Number(asRecord(order)?.id)).filter(Number.isFinite),
    reason: typeof raw.reason === "string" ? raw.reason : typeof raw.voidReason === "string" ? raw.voidReason : null,
  };
}

export default function FinancePage() {
  const [commission, setCommission] = useState<number | null>(null);
  const [customStoresCount, setCustomStoresCount] = useState<number | null>(null);
  const [balanceStoresCount, setBalanceStoresCount] = useState<number | null>(null);
  const [balanceTotalUnpaid, setBalanceTotalUnpaid] = useState<number | null>(null);
  /** خصومات وتوصيل مجاني موّلتها Viora — `null` لو الملخص ما وصل. */
  const [platformPromoCost, setPlatformPromoCost] = useState<number | null>(null);
  const [commissionInput, setCommissionInput] = useState("");
  const [balances, setBalances] = useState<AdminPayoutBalance[]>([]);
  const [payouts, setPayouts] = useState<AdminPayoutRecord[]>([]);
  const [settlements, setSettlements] = useState<AdminSettlement[]>([]);
  const [payoutPagination, setPayoutPagination] = useState<PaginationInfo | undefined>();
  const [settlementPagination, setSettlementPagination] = useState<PaginationInfo | undefined>();
  const [payoutPage, setPayoutPage] = useState(1);
  const [settlementPage, setSettlementPage] = useState(1);
  const [paidFilter, setPaidFilter] = useState<PaidFilter>("all");
  const [activeView, setActiveView] = useState<FinanceView>("overview");
  const [payoutStatus, setPayoutStatus] = useState<"all" | "current" | "voided">("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [sectionErrors, setSectionErrors] = useState<Partial<Record<FinanceSection, string>>>({});
  const [payoutTarget, setPayoutTarget] = useState<AdminPayoutBalance | null>(null);
  const [payoutMethod, setPayoutMethod] = useState("");
  const [voidTarget, setVoidTarget] = useState<number | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [payoutDetail, setPayoutDetail] = useState<AdminPayoutRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const showToast = dispatchToast;

  const load = useCallback(async () => {
    setLoading(true);
    setSectionErrors({});
    // الملخص ثانوي: فشله ما بيعطّل باقي الصفحة، بس الكرت بيظهر «—»
    fetchSettlementSummary().then((res) => {
      const cost = res.success ? Number(res.summary?.platformPromoCost) : NaN;
      setPlatformPromoCost(Number.isFinite(cost) ? cost : null);
    });
    const [commissionRes, balancesRes, payoutsRes, settlementsRes] = await Promise.all([
      fetchCommissionSettings(),
      fetchPayoutBalances(),
      fetchPayouts({ page: payoutPage, status: payoutStatus === "all" ? "" : payoutStatus }),
      fetchAdminSettlements({
        page: settlementPage,
        paid: paidFilter === "all" ? undefined : paidFilter === "paid",
      }),
    ]);

    const nextErrors: Partial<Record<FinanceSection, string>> = {};
    if (commissionRes.success) {
      const settings = commissionRes.settings ?? commissionRes.commission;
      const payload = asRecord(commissionRes.data) ?? {};
      const nestedSettings = asRecord(payload.settings) ?? asRecord(payload.commission) ?? {};
      const rate = settings?.defaultRate ?? settings?.percent ?? commissionRes.defaultRate ?? payload.defaultRate ?? payload.defaultCommission ?? payload.commissionRate ?? payload.rate ?? nestedSettings.defaultRate ?? nestedSettings.defaultCommission ?? nestedSettings.rate;
      const parsedRate = value(rate);
      if (parsedRate !== null) {
        setCommission(parsedRate);
        setCommissionInput(String(parsedRate));
      } else {
        setCommission(null);
        setCommissionInput("");
        nextErrors.commission = "تعذر قراءة نسبة العمولة الحالية؛ أوقفت الحفظ حتى لا تتغير بالخطأ.";
      }
      setCustomStoresCount(settings?.customStoresCount ?? settings?.customRateStores ?? commissionRes.customStoresCount ?? (typeof (payload.customStoresCount ?? nestedSettings.customStoresCount) === "number" ? Number(payload.customStoresCount ?? nestedSettings.customStoresCount) : null));
    } else {
      setCommission(null);
      setCustomStoresCount(null);
      nextErrors.commission = commissionRes.message || "تعذر تحميل نسبة العمولة. حاولي تحديث البيانات.";
    }
    if (balancesRes.success) {
      const rows = responseRows<AdminPayoutBalance>(balancesRes, ["balances", "stores", "items", "rows"]);
      setBalances(rows.map(normalizeBalance));
      const totals = asRecord(balancesRes.totals) ?? {};
      setBalanceStoresCount(value(totals.storesCount) ?? null);
      setBalanceTotalUnpaid(value(totals.unpaidAmount) ?? null);
    } else {
      setBalances([]);
      setBalanceStoresCount(null);
      setBalanceTotalUnpaid(null);
      nextErrors.balances = balancesRes.message || "تعذر تحميل مستحقات المتاجر. حاولي تحديث البيانات.";
    }
    if (payoutsRes.success) {
      const payload = asRecord(payoutsRes.data) ?? {};
      setPayouts(responseRows<AdminPayoutRecord>(payoutsRes, ["payouts", "items", "rows", "payments"]).map(normalizePayout));
      setPayoutPagination(payoutsRes.pagination ?? payload.pagination as PaginationInfo | undefined);
    } else {
      setPayouts([]);
      nextErrors.payouts = payoutsRes.message || "تعذر تحميل سجل التحويلات. حاولي تحديث البيانات.";
    }
    if (settlementsRes.success) {
      const payload = asRecord(settlementsRes.data) ?? {};
      const rows = responseRows<AdminSettlement>(settlementsRes, ["settlements", "items", "rows"]);
      setSettlements(rows.map(normalizeSettlement));
      setSettlementPagination(settlementsRes.pagination ?? payload.pagination as PaginationInfo | undefined);
    } else {
      setSettlements([]);
      nextErrors.settlements = settlementsRes.message || "تعذر تحميل تفاصيل الطلبات. حاولي تحديث البيانات.";
    }

    setSectionErrors(nextErrors);
    setLoading(false);
    return Object.keys(nextErrors).length === 0;
  }, [paidFilter, payoutPage, payoutStatus, settlementPage]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, refreshKey]);

  const sortedBalances = useMemo(
    () => [...balances].sort((a, b) => (value(b.outstanding) ?? 0) - (value(a.outstanding) ?? 0)),
    [balances],
  );
  const storesOwedUnknown = balanceStoresCount === null;
  const storesOwed = balanceStoresCount ?? 0;

  const saveCommission = async () => {
    const nextRate = Number(commissionInput);
    if (!Number.isFinite(nextRate) || nextRate < 0 || nextRate > 100) {
      showToast("warning", "أدخلي نسبة بين 0 و100.");
      return;
    }
    setBusy("commission");
    try {
      const res = await updateCommissionSettings(nextRate);
      if (!res.success) {
        showToast("error", res.message || "ما قدرنا نحفظ العمولة. حاولي مرة ثانية.");
        return;
      }
      setCommission(nextRate);
      showToast("success", "انحفظت العمولة، وبتنطبق على الطلبات الجديدة.");
    } catch {
      showToast("error", "صار خطأ أثناء حفظ العمولة. حاولي مرة ثانية.");
    } finally {
      setBusy("");
    }
  };

  const openPayout = (store: AdminPayoutBalance) => {
    const accounts = store.payoutAccounts ?? [];
    setPayoutMethod(accounts.length === 1 ? String(accounts[0].method ?? "") : "");
    setPayoutTarget(store);
  };

  const confirmPayout = async () => {
    if (!payoutTarget || !payoutMethod) return;
    const store = payoutTarget;
    const expectedAmount = moneyInput(store.outstanding);
    if (expectedAmount === null) {
      showToast("error", "ما في مبلغ مستحق واضح. حدّثي الشاشة قبل التسجيل.");
      return;
    }
    setBusy(`payout-${store.storeId}`);
    try {
      const res = await createPayout({
        storeId: store.storeId,
        method: payoutMethod,
        expectedAmount,
        until: store.payoutUntil,
      });
      if (!res.success) {
        showToast("error", res.message || "ما قدرنا نسجّل التحويل. راجعي سجل التحويل وحاولي مرة ثانية.");
        return;
      }
      setPayoutTarget(null);
      showToast("success", `تسجّل تحويل ${store.storeName} وأُرسل له إشعار.`);
      setRefreshKey((key) => key + 1);
    } catch {
      showToast("error", "صار خطأ أثناء تسجيل التحويل. تحققي من السجل قبل إعادة المحاولة.");
    } finally {
      setBusy("");
    }
  };

  const confirmVoid = async () => {
    if (voidTarget === null || voidReason.trim().length < 3) return;
    setBusy(`void-${voidTarget}`);
    try {
      const res = await voidPayout(voidTarget, voidReason.trim());
      if (!res.success) {
        showToast("error", res.message || "ما قدرنا نلغي التحويل. حاولي مرة ثانية.");
        return;
      }
      setVoidTarget(null);
      setVoidReason("");
      showToast("success", "انلغى سجل التحويل ورجعت الطلبات للمستحقات غير المدفوعة.");
      setRefreshKey((key) => key + 1);
    } catch {
      showToast("error", "صار خطأ أثناء إلغاء التحويل. حاولي مرة ثانية.");
    } finally {
      setBusy("");
    }
  };

  const showPayoutDetail = async (id: number) => {
    setDetailLoading(true);
    const res = await fetchPayout(id);
    setDetailLoading(false);
    const payload = asRecord(res.data) ?? {};
    const detail = res.payout ?? (asRecord(payload.payout) as AdminPayoutRecord | null) ?? (typeof res.id === "number" ? res as unknown as AdminPayoutRecord : null);
    if (!res.success || !detail) {
      showToast("error", res.message || "ما قدرنا نحمّل تفاصيل التحويل.");
      return;
    }
    setPayoutDetail(normalizePayout(detail));
    showToast("info", "انفتحت تفاصيل التحويل.");
  };

  const refreshData = async () => {
    setBusy("refresh");
    const ok = await load();
    setBusy("");
    showToast(ok ? "success" : "warning", ok ? "تحدّثت البيانات." : "تحدّثت الصفحة، لكن بعض البيانات ما زالت غير متاحة.");
  };

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 pb-10">
      <PageHeader title="العمولات والتحويلات" subtitle="تابعي مستحقات المتاجر وسجّلي التحويلات بعد تنفيذها. كل الأرقام هنا من بيانات الخادم." action={<Button variant="secondary" disabled={loading || busy === "refresh"} icon={<RotateCw className={`size-4 ${loading || busy === "refresh" ? "animate-spin" : ""}`} />} onClick={() => void refreshData()}>{busy === "refresh" ? "جارٍ التحديث…" : "تحديث البيانات"}</Button>} />

      {loading ? <Spinner /> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard icon={Percent} label="عمولة الطلبات الجديدة" value={commission === null ? "—" : `${commission}%`} tone="primary" />
            <MetricCard icon={Store} label="متاجر في كشف المستحقات" value={storesOwedUnknown ? "—" : formatNumber(storesOwed)} tone="info" />
            <MetricCard icon={Banknote} label="إجمالي بانتظار التحويل" value={balanceTotalUnpaid === null ? "—" : formatCurrency(balanceTotalUnpaid)} tone="success" />
            <MetricCard icon={TicketPercent} label="تكلفة أكواد Viora" value={platformPromoCost === null ? "—" : formatCurrency(platformPromoCost)} tone="primary" />
          </div>

          <nav aria-label="أقسام المالية" className="grid grid-cols-1 gap-2 rounded-2xl border border-border bg-surface p-2 shadow-sm sm:grid-cols-3">
            {([ ["overview", "مستحقات المتاجر", Wallet], ["payouts", "سجل التحويلات", ArrowLeftRight], ["settlements", "مستحقات الطلبات", Receipt] ] as const).map(([view, label, Icon]) => (
              <Button key={view} size="sm" variant={activeView === view ? "primary" : "ghost"} aria-pressed={activeView === view} onClick={() => setActiveView(view)} icon={<Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />} className="w-full">{label}</Button>
            ))}
          </nav>

          <Card className={activeView === "overview" ? "overflow-hidden" : "hidden"}>
            <CardHeader title="نسبة العمولة" action={<span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary">طلبات جديدة فقط</span>} />
            <CardBody className="gap-4">
              {sectionErrors.commission && <ErrorBanner message={`تعذر تحميل العمولة: ${sectionErrors.commission}`} onRetry={() => setRefreshKey((key) => key + 1)} />}
              <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
                <div>
                  <p className="max-w-2xl text-sm leading-6 text-text-secondary">تُحسب العمولة على الطلبات التي تُنشأ بعد حفظ النسبة. الطلبات السابقة ومتاجر النسبة الخاصة لا تتأثر.</p>
                  <div className="mt-4 flex flex-wrap items-end gap-4">
                    <div className="flex items-center gap-2">
                        <Input
                          id="default-commission"
                          label="النسبة الافتراضية"
                          aria-label="نسبة العمولة الافتراضية"
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={commissionInput}
                          onChange={setCommissionInput}
                          className="w-36"
                        />
                        <span className="self-end pb-3 font-bold text-text-secondary">%</span>
                    </div>
                    <Button onClick={saveCommission} disabled={commission === null || busy === "commission" || Number(commissionInput) === commission} icon={<Check className="size-4" />}>
                      {busy === "commission" ? "جارٍ الحفظ…" : "حفظ النسبة"}
                    </Button>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-2xl bg-surface-muted px-4 py-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-surface text-primary"><Percent className="size-5" /></span>
                  <span><span className="block text-xs font-bold text-text-secondary">متاجر بمعدل خاص</span><strong className="mt-0.5 block text-lg text-heading">{customStoresCount === null ? "—" : formatNumber(customStoresCount)}</strong></span>
                </div>
              </div>
            </CardBody>
          </Card>

          <Card className={activeView === "overview" ? "overflow-hidden" : "hidden"}>
            <CardHeader title="المبالغ المستحقة للمتاجر" action={<span className="rounded-full bg-info-soft px-3 py-1 text-xs font-bold text-info">مرتبة حسب الأعلى</span>} />
            <CardBody className="gap-4">
              <div className="flex gap-3 rounded-2xl border border-info/15 bg-info-soft/60 px-4 py-3 text-sm leading-6 text-heading">
                <Info className="mt-1 size-4 shrink-0 text-info" />
                <p>الطلبات المغلقة تزيد مستحقات المتجر. التحويل يتم خارج اللوحة؛ بعد ما تحوّلي المبلغ، سجّليه هنا ليظهر بالسجل ويصل إشعار للمتجر.</p>
              </div>
              {sectionErrors.balances && <ErrorBanner message={`تعذر تحميل الأرصدة: ${sectionErrors.balances}`} onRetry={() => setRefreshKey((key) => key + 1)} />}
              {sortedBalances.length === 0 && !sectionErrors.balances ? <p className="py-6 text-center text-sm text-text-secondary">لا توجد مستحقات متاحة حالياً.</p> : sortedBalances.length > 0 ? (
                <TableShell minWidth="min-w-[700px]">
                  <Thead columns={["المتجر", "بانتظار التحويل", "طريقة الاستلام", "الإجراء"]} />
                  <tbody className="divide-y divide-border/70">
                    {sortedBalances.map((store) => (
                      <Tr key={store.storeId}>
                        <Td className="font-bold text-heading">{store.storeName || `متجر #${store.storeId}`}</Td>
                        <Td className="font-bold text-heading">{money(store.outstanding)}</Td>
                        <Td className="text-xs text-text-secondary">{store.payoutAccounts && store.payoutAccounts.length > 0 ? <div className="flex min-w-[220px] flex-col gap-2">{store.payoutAccounts.map((account) => <PayoutAccountDetails key={String(account.method)} account={account} compact />)}</div> :<span className="inline-flex items-center gap-1.5 text-warning"><CircleAlert className="size-3.5" />لم يضف المتجر وسيلة استلام</span>}</Td>
                        <Td><Button size="sm" disabled={value(store.outstanding) === null || (value(store.outstanding) ?? 0) <= 0 || !store.payoutAccounts?.length || busy === `payout-${store.storeId}`} onClick={() => openPayout(store)} icon={<ArrowLeftRight className="size-4" />}>{busy === `payout-${store.storeId}` ? "جارٍ التسجيل…" : "تسجيل التحويل"}</Button></Td>
                      </Tr>
                    ))}
                  </tbody>
                </TableShell>
              ) : null}
            </CardBody>
          </Card>

          <Card className={activeView === "payouts" ? "overflow-hidden" : "hidden"}>
            <CardHeader title="سجل التحويلات" action={<Select id="payout-status-filter" ariaLabel="فلتر حالة التحويل" value={payoutStatus} onChange={(value) => { setPayoutPage(1); setPayoutStatus(value as typeof payoutStatus); }} options={[{ value: "all", label: "كل التحويلات" }, { value: "current", label: "سارية" }, { value: "voided", label: "ملغاة" }]} />} />
            <CardBody>
              {sectionErrors.payouts && <ErrorBanner message={`تعذر تحميل سجل الدفعات: ${sectionErrors.payouts}`} onRetry={() => setRefreshKey((key) => key + 1)} />}
              {payouts.length === 0 && !sectionErrors.payouts ? <p className="py-6 text-center text-sm text-text-secondary">لا توجد دفعات مطابقة.</p> : payouts.length > 0 ? (
                <TableShell minWidth="min-w-[760px]">
                  <Thead columns={["رقم الدفعة", "المتجر", "المبلغ", "التاريخ", "الحالة", "الإجراءات"]} />
                  <tbody className="divide-y divide-border/70">
                    {payouts.map((payout) => (
                      <Tr key={payout.id}>
                        <Td className="font-bold text-heading">#{payout.id}</Td>
                        <Td>{payout.storeName ?? `متجر #${payout.storeId}`}</Td>
                        <Td>{money(payout.amount)}</Td>
                        <Td>{formatDateTime(payout.createdAt)}</Td>
                        <Td><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${isVoided(payout.status) ? "bg-danger-soft text-danger" : "bg-success-soft text-success"}`}>{isVoided(payout.status) ? "ملغى" : "تم التحويل"}</span></Td>
                        <Td><div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={() => void showPayoutDetail(payout.id)} disabled={detailLoading}>{detailLoading ? "جارٍ التحميل…" : "عرض التفاصيل"}</Button>{!isVoided(payout.status) && <Button size="sm" variant="danger" onClick={() => { setVoidTarget(payout.id); setVoidReason(""); }}>إلغاء التحويل</Button>}</div></Td>
                      </Tr>
                    ))}
                  </tbody>
                </TableShell>
              ) : null}
              {payoutPagination && <Pagination pagination={payoutPagination} disabled={loading} onChange={setPayoutPage} />}
            </CardBody>
          </Card>

          <Card className={activeView === "settlements" ? "overflow-hidden" : "hidden"}>
            <CardHeader title="مستحقات كل طلب" action={<Select id="settlement-paid-filter" ariaLabel="فلتر حالة تحويل الطلب" value={paidFilter} onChange={(value) => { setSettlementPage(1); setPaidFilter(value as PaidFilter); }} options={[{ value: "all", label: "كل الطلبات" }, { value: "paid", label: "تم تحويلها" }, { value: "unpaid", label: "بانتظار التحويل" }]} />} />
            <CardBody>
              {sectionErrors.settlements && <ErrorBanner message={`تعذر تحميل التسويات: ${sectionErrors.settlements}`} onRetry={() => setRefreshKey((key) => key + 1)} />}
              {settlements.length === 0 && !sectionErrors.settlements ? <p className="py-6 text-center text-sm text-text-secondary">لا توجد تسويات مطابقة.</p> : settlements.length > 0 ? (
                <TableShell minWidth="min-w-[920px]">
                  <Thead columns={["الطلب", "المتجر", "المستحق", "الخصم", "توصيل مجاني", "تاريخ الإغلاق", "التحويل"]} />
                  <tbody className="divide-y divide-border/70">
                    {settlements.map((settlement) => (
                      <Tr key={settlement.id}>
                        <Td className="font-bold text-heading">#{settlement.orderId}</Td>
                        <Td>{settlement.storeName || `متجر #${settlement.storeId}`}</Td>
                        <Td className="font-bold text-heading">{money(settlement.amount)}</Td>
                        <Td><PromoAmount value={settlement.discountAmount} fundedBy={settlement.promoFundedBy} /></Td>
                        <Td><PromoAmount value={settlement.deliveryWaived} fundedBy={settlement.promoFundedBy} /></Td>
                        <Td>{formatDateTime(settlement.createdAt)}</Td>
                        <Td><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${settlement.paid ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}`}>{settlement.paid ? "تم التحويل" : "بانتظار التحويل"}</span></Td>
                      </Tr>
                    ))}
                  </tbody>
                </TableShell>
              ) : null}
              {settlementPagination && <Pagination pagination={settlementPagination} disabled={loading} onChange={setSettlementPage} />}
            </CardBody>
          </Card>
        </>
      )}

      {payoutTarget && (
        <Modal open onClose={() => { if (busy !== `payout-${payoutTarget.storeId}`) setPayoutTarget(null); }} title="تسجيل تحويل للمتجر" description="راجعي المعلومات قبل تسجيله" size="md" labelledById="record-payout-title" footer={<><Button variant="secondary" onClick={() => setPayoutTarget(null)} disabled={busy === `payout-${payoutTarget.storeId}`}>رجوع</Button><Button onClick={() => void confirmPayout()} disabled={!payoutMethod || busy === `payout-${payoutTarget.storeId}`} icon={<Check className="size-4" />}>{busy === `payout-${payoutTarget.storeId}` ? "جارٍ التسجيل…" : "تم التحويل، سجّله"}</Button></>}>
            <dl className="mb-4 grid grid-cols-2 gap-3 rounded-2xl bg-app-bg p-4 text-sm"><div><dt className="text-text-secondary">المتجر</dt><dd className="mt-1 font-bold text-heading">{payoutTarget.storeName}</dd></div><div><dt className="text-text-secondary">المبلغ المستحق</dt><dd className="mt-1 font-bold text-heading">{money(payoutTarget.outstanding)}</dd></div></dl>
            <div className="mb-5 flex gap-2 rounded-2xl border border-warning/20 bg-warning-soft/70 p-3 text-sm leading-6 text-warning"><Info className="mt-1 size-4 shrink-0" /><p>التسجيل لا يحوّل المال. كمّلي التحويل خارج اللوحة أولاً. عند التأكيد سيُسجّل الخادم الدفعة ويرسل إشعاراً للمتجر.</p></div>
            {(payoutTarget.payoutAccounts ?? []).length === 0 ? (
              <p className="mb-4 text-xs leading-5 text-text-secondary">التسجيل بانتظار ما يضيف المتجر طريقة استلام.</p>
            ) : (
              <>
                <div className="mb-4"><Select id="payout-method" label="طريقة التحويل" value={payoutMethod} onChange={setPayoutMethod} placeholder={(payoutTarget.payoutAccounts ?? []).length > 1 ? "اختاري الطريقة" : undefined} options={(payoutTarget.payoutAccounts ?? []).map((account) => ({ value: String(account.method ?? ""), label: accountSummary(account) }))} /></div>
                <div className="mb-5">
                  <h3 className="mb-2 text-xs font-bold text-text-secondary">وسائل الاستلام اللي أضافها المتجر</h3>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(payoutTarget.payoutAccounts ?? []).map((account) => (
                      <div key={String(account.method)} className={`rounded-xl ${String(account.method) === payoutMethod ? "ring-2 ring-primary" : ""}`}>
                        <PayoutAccountDetails account={account} />
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
        </Modal>
      )}

      {voidTarget !== null && (
        <Modal open onClose={() => { if (busy !== `void-${voidTarget}`) setVoidTarget(null); }} title={`إلغاء التحويل #${voidTarget}`} description="لا يُحذف السجل؛ ترجع الطلبات للمستحقات غير المدفوعة." size="md" labelledById="void-payout-title" footer={<><Button variant="secondary" onClick={() => setVoidTarget(null)} disabled={busy === `void-${voidTarget}`}>رجوع</Button><Button variant="danger" onClick={() => void confirmVoid()} disabled={voidReason.trim().length < 3 || busy === `void-${voidTarget}`} icon={<Check className="size-4" />}>{busy === `void-${voidTarget}` ? "جارٍ الإلغاء…" : "تأكيد الإلغاء"}</Button></>}>
          <Input id="void-reason" label="سبب الإلغاء" value={voidReason} onChange={setVoidReason} maxLength={500} multiline rows={3} placeholder="اكتبي السبب (3 أحرف على الأقل)" />
        </Modal>
      )}

      {payoutDetail && (
        <Modal open onClose={() => setPayoutDetail(null)} title={`تحويل رقم #${payoutDetail.id}`} size="md" labelledById="payout-detail-title">
            <div className="mb-5 flex items-center justify-between gap-4"><p className="text-xs font-bold text-text-secondary">معلومات التحويل</p><IconButton label="إغلاق التفاصيل" icon={<X className="size-4" strokeWidth={1.75} aria-hidden="true" />} size="sm" onClick={() => setPayoutDetail(null)} /></div>
            <dl className="grid grid-cols-2 gap-3 rounded-2xl bg-app-bg p-4 text-sm"><div><dt className="text-text-secondary">المتجر</dt><dd className="mt-1 font-bold">{payoutDetail.storeName ?? `متجر #${payoutDetail.storeId}`}</dd></div><div><dt className="text-text-secondary">المبلغ</dt><dd className="mt-1 font-bold">{money(payoutDetail.amount)}</dd></div><div><dt className="text-text-secondary">التاريخ</dt><dd className="mt-1 font-bold">{formatDateTime(payoutDetail.createdAt)}</dd></div><div><dt className="text-text-secondary">الحالة</dt><dd className="mt-1 font-bold">{isVoided(payoutDetail.status) ? "ملغى" : "تم التحويل"}</dd></div></dl>
            {(payoutDetail.method || payoutDetail.accountNumber) && <div className="mt-5"><h3 className="mb-2 text-sm font-bold">انحوّل على</h3><PayoutAccountDetails account={payoutDetail as unknown as Record<string, unknown>} /></div>}
            {(payoutDetail.reference || payoutDetail.note) && <dl className="mt-4 grid gap-2 text-sm">{payoutDetail.reference && <div><dt className="text-text-secondary">رقم المرجع</dt><dd dir="ltr" className="ltr-nums mt-0.5 font-bold text-start">{payoutDetail.reference}</dd></div>}{payoutDetail.note && <div><dt className="text-text-secondary">ملاحظة</dt><dd className="mt-0.5">{payoutDetail.note}</dd></div>}</dl>}
            {payoutDetail.orderIds &&<div className="mt-5"><h3 className="mb-2 text-sm font-bold">الطلبات المشمولة ({formatNumber(payoutDetail.orderIds.length)})</h3><p className="break-words text-sm text-text-secondary">{payoutDetail.orderIds.length ? payoutDetail.orderIds.map((id) => `#${id}`).join("، ") : "لا توجد طلبات مرتبطة."}</p></div>}
            {payoutDetail.reason && <p className="mt-4 rounded-xl bg-surface-muted p-3 text-sm">سبب الإلغاء: {payoutDetail.reason}</p>}
        </Modal>
      )}

    </div>
  );
}

const PAYOUT_METHOD_LABELS: Record<string, string> = {
  BANK_OF_PALESTINE: "بنك فلسطين",
  JAWWAL_PAY: "جوال باي",
  PALPAY: "بال باي",
};

function accountFields(account: Record<string, unknown>) {
  const method = typeof account.method === "string" ? account.method : "";
  return {
    label: typeof account.methodLabel === "string" ? account.methodLabel : (PAYOUT_METHOD_LABELS[method] || "حساب"),
    accountName: typeof account.accountName === "string" ? account.accountName : "",
    accountNumber: typeof account.accountNumber === "string" ? account.accountNumber : "",
  };
}

function accountSummary(account: Record<string, unknown>) {
  const { label, accountName, accountNumber } = accountFields(account);
  return [label, accountName, accountNumber].filter(Boolean).join(" · ");
}

/** تفاصيل وسيلة الاستلام زي ما كتبها التاجر بالزبط: الطريقة، اسم صاحب الحساب، والرقم مع نسخ. */
function PayoutAccountDetails({ account, compact = false }: { account: Record<string, unknown>; compact?: boolean }) {
  const { label, accountName, accountNumber } = accountFields(account);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      dispatchToast("error", "ما قدرنا ننسخ الرقم. انسخيه يدوياً.");
    }
  };
  return (
    <div className={`rounded-xl border border-border bg-surface ${compact ? "px-3 py-2" : "p-3"} text-start`}>
      <p className="text-xs font-bold text-primary">{label}</p>
      <dl className={`mt-1 grid ${compact ? "gap-0.5" : "gap-1.5"} text-xs`}>
        <div className="flex flex-wrap items-baseline gap-x-1.5"><dt className="text-text-secondary">الاسم:</dt><dd className="font-bold text-heading">{accountName || "—"}</dd></div>
        <div className="flex flex-wrap items-center gap-x-1.5">
          <dt className="text-text-secondary">الرقم:</dt>
          <dd dir="ltr" className="ltr-nums select-all font-bold text-heading">{accountNumber || "—"}</dd>
          {accountNumber && <IconButton label={copied ? "تم النسخ" : "نسخ الرقم"} icon={copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />} size="sm" onClick={() => void copy()} />}
        </div>
      </dl>
    </div>
  );
}

/** مبلغ عرض (خصم/توصيل معفى) مع مين موّله — «—» لو صفر أو بلا كود. */
function PromoAmount({ value, fundedBy }: { value?: string | null; fundedBy?: string | null }) {
  const amount = Number(value ?? 0);
  if (!(amount > 0)) return <span className="text-text-secondary">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="ltr-nums font-bold text-heading">− {formatCurrency(amount)}</span>
      <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-bold text-text-secondary">
        {fundedBy === "PLATFORM" ? "Viora" : "المتجر"}
      </span>
    </span>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  tone: "primary" | "info" | "success";
}) {
  const toneClass = tone === "primary"
    ? "bg-primary-soft text-primary"
    : tone === "info"
      ? "bg-info-soft text-info"
      : "bg-success-soft text-success";
  return (
    <Card className="overflow-hidden">
      <CardBody className="flex items-center gap-4 p-4 sm:p-5">
        <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${toneClass}`}><Icon className="size-5" /></span>
        <span className="min-w-0"><span className="block text-xs font-bold text-text-secondary">{label}</span><strong className="mt-1 block truncate text-xl font-bold text-heading sm:text-2xl">{value}</strong></span>
      </CardBody>
    </Card>
  );
}
