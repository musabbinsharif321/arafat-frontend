'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  Filter,
  HardHat,
  Landmark,
  Layers,
  MapPin,
  Package,
  Printer,
  RotateCcw,
  Search,
  Smartphone,
  TrendingUp,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, type EngineerWithdrawRequestData, type PortalEngineerProfile } from '@/lib/api';
import {
  fmtQty,
  fmtRodWeight,
  fmtTaka,
  paymentMethodLabel,
  printEngineerStatement,
} from './portalUtils';
import { EngineerWithdrawModal } from './EngineerWithdrawModal';

export type EngineerTab = 'overview' | 'commissions' | 'payouts' | 'clients';

interface EngineerPortalViewProps {
  profile: PortalEngineerProfile;
  activeTab: EngineerTab;
  setActiveTab: (tab: EngineerTab) => void;
  slideDirection?: 'right' | 'left';
}

export function EngineerPortalView({
  profile,
  activeTab,
  setActiveTab,
  slideDirection = 'right',
}: EngineerPortalViewProps) {
  const c = profile.shop.currency || '৳';

  // Withdraw Request State
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [withdrawRequests, setWithdrawRequests] = useState<EngineerWithdrawRequestData[]>([]);

  useEffect(() => {
    let cancelled = false;
    const loadWithdraws = async () => {
      try {
        const res = await api.portalWithdraws.list({ party_id: profile.party_id });
        if (!cancelled) {
          setWithdrawRequests(res.requests || []);
        }
      } catch {
        // silent
      }
    };
    void loadWithdraws();
    return () => {
      cancelled = true;
    };
  }, [profile.party_id]);

  // Filters
  const [commSearch, setCommSearch] = useState('');
  const [commDateFrom, setCommDateFrom] = useState('');
  const [commDateTo, setCommDateTo] = useState('');
  const [payoutSearch, setPayoutSearch] = useState('');

  const commissionRules = profile.summary.commission_rules || [];
  const cementCommissionRules = useMemo(
    () => commissionRules.filter((r) => r.productType === 'cement'),
    [commissionRules]
  );
  const rodCommissionRules = useMemo(
    () => commissionRules.filter((r) => r.productType === 'rod'),
    [commissionRules]
  );
  const [ratesExpanded, setRatesExpanded] = useState(true);
  const [selectedCommissionEntry, setSelectedCommissionEntry] = useState<
    PortalEngineerProfile['commission_entries'][number] | null
  >(null);
  const [selectedClient, setSelectedClient] = useState<
    NonNullable<PortalEngineerProfile['client_breakdown']>[number] | null
  >(null);

  const selectedClientEntries = useMemo(() => {
    if (!selectedClient) return [];
    const targetName = (selectedClient.customer_name || '').trim();
    const targetSite = (selectedClient.site_name || '').trim();
    return profile.commission_entries.filter((entry) => {
      const eName = (entry.customer_name || 'সাধারণ গ্রাহক').trim();
      const eSite = (entry.site_name || '').trim();
      return eName === targetName && eSite === targetSite;
    });
  }, [selectedClient, profile.commission_entries]);

  const filteredCommissions = useMemo(() => {
    const q = commSearch.trim().toLowerCase();
    return profile.commission_entries.filter((entry) => {
      if (commDateFrom && entry.date < commDateFrom) return false;
      if (commDateTo && entry.date > commDateTo) return false;
      if (q) {
        const breakdownHit = (entry.commission_breakdown || []).some(
          (b) =>
            (b.label || '').toLowerCase().includes(q) ||
            (b.brand || '').toLowerCase().includes(q) ||
            (b.category || '').toLowerCase().includes(q)
        );
        const hit =
          breakdownHit ||
          (entry.invoice_no || '').toLowerCase().includes(q) ||
          (entry.customer_name || '').toLowerCase().includes(q) ||
          (entry.site_name || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [profile.commission_entries, commSearch, commDateFrom, commDateTo]);

  const filteredTotals = useMemo(() => {
    return filteredCommissions.reduce(
      (acc, e) => ({
        rod_kg: acc.rod_kg + Number(e.rod_kg || 0),
        cement_bags: acc.cement_bags + Number(e.cement_bags || 0),
        commission: acc.commission + Number(e.commission || 0),
      }),
      { rod_kg: 0, cement_bags: 0, commission: 0 }
    );
  }, [filteredCommissions]);

  const filteredPayouts = useMemo(() => {
    const q = payoutSearch.trim().toLowerCase();
    if (!q) return profile.payouts;
    return profile.payouts.filter(
      (p) =>
        (p.invoice_no || '').toLowerCase().includes(q) ||
        (p.note || '').toLowerCase().includes(q) ||
        paymentMethodLabel(p.payment_method).toLowerCase().includes(q)
    );
  }, [profile.payouts, payoutSearch]);

  const totalRodKg = useMemo(() => {
    if (typeof profile.summary.total_rod_kg === 'number') return profile.summary.total_rod_kg;
    return profile.commission_entries.reduce((sum, e) => sum + Number(e.rod_kg || 0), 0);
  }, [profile.summary.total_rod_kg, profile.commission_entries]);

  const totalCementBags = useMemo(() => {
    if (typeof profile.summary.total_cement_bags === 'number') {
      return profile.summary.total_cement_bags;
    }
    return profile.commission_entries.reduce((sum, e) => sum + Number(e.cement_bags || 0), 0);
  }, [profile.summary.total_cement_bags, profile.commission_entries]);

  const paidPercent = useMemo(() => {
    const earned = Number(profile.summary.total_commission_earned || 0);
    const paid = Number(profile.summary.total_commission_paid || 0);
    if (earned <= 0) return 0;
    return Math.min(100, Math.max(0, Math.round((paid / earned) * 100)));
  }, [profile.summary]);

  const clientBreakdown = useMemo(() => {
    if (profile.client_breakdown && profile.client_breakdown.length > 0) {
      return profile.client_breakdown;
    }
    const map = new Map<
      string,
      {
        customer_name: string;
        site_name: string;
        sales_count: number;
        rod_kg: number;
        cement_bags: number;
        commission: number;
      }
    >();
    for (const e of profile.commission_entries) {
      const cname = e.customer_name || 'সাধারণ গ্রাহক';
      const sname = e.site_name || '';
      const key = `${cname}::${sname}`;
      const existing = map.get(key) || {
        customer_name: cname,
        site_name: sname,
        sales_count: 0,
        rod_kg: 0,
        cement_bags: 0,
        commission: 0,
      };
      existing.sales_count += 1;
      existing.rod_kg += Number(e.rod_kg || 0);
      existing.cement_bags += Number(e.cement_bags || 0);
      existing.commission += Number(e.commission || 0);
      map.set(key, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.commission - a.commission);
  }, [profile.client_breakdown, profile.commission_entries]);

  const monthlyTrend = profile.monthly_trend || [];
  const hasTrendData = monthlyTrend.some((m) => m.commission > 0 || m.payout > 0);


  const handlePrintStatement = () => {
    const parts: string[] = [];
    if (commDateFrom || commDateTo) {
      parts.push(`তারিখ: ${commDateFrom || '...'} থেকে ${commDateTo || '...'}`);
    }
    if (commSearch.trim()) parts.push(`সার্চ: ${commSearch.trim()}`);
    printEngineerStatement(
      profile,
      filteredCommissions,
      filteredPayouts,
      parts.length ? parts.join(' • ') : 'সকল রেকর্ড'
    );
  };

  return (
    <div className="overflow-x-clip">
      <div
        key={activeTab}
        className={`space-y-5 ${
          slideDirection === 'left' ? 'portal-slide-from-left' : 'portal-slide-from-right'
        }`}
      >
      {/* ==================== OVERVIEW TAB ==================== */}
      {activeTab === 'overview' && (
        <>
          {/* Commission Wallet Hero Card */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0f293a] via-[#17394f] to-[#4c3810] text-white p-5 sm:p-6 shadow-lg">
            <div className="pointer-events-none absolute -right-12 -top-12 w-48 h-48 rounded-full bg-[#d4af37]/20 blur-2xl" />

            <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              {/* Left: Engineer Info & Rates */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold text-amber-200">
                    <HardHat className="w-3 h-3" /> ইঞ্জিনিয়ার পার্টনার
                  </span>
                  {commissionRules.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setRatesExpanded(true);
                        document
                          .getElementById('engineer-rate-chart')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#d4af37]/20 hover:bg-[#d4af37]/30 border border-[#d4af37]/30 text-amber-100 text-[11px] font-bold transition cursor-pointer"
                    >
                      <Award className="w-3 h-3" /> {commissionRules.length}টি পণ্যের কমিশন রেট
                    </button>
                  ) : (
                    <>
                      {profile.summary.rod_commission_rate > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#d4af37]/25 text-amber-100 text-[11px] font-bold">
                          রড: {fmtTaka(profile.summary.rod_commission_rate, c)}/কেজি
                        </span>
                      )}
                      {profile.summary.cement_commission_rate > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-400/20 text-sky-100 text-[11px] font-bold">
                          সিমেন্ট: {fmtTaka(profile.summary.cement_commission_rate, c)}/বস্তা
                        </span>
                      )}
                    </>
                  )}
                </div>

                {/* Paid vs Earned Progress */}
                <div className="pt-1 max-w-md space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-200">
                    <span>কমিশন উত্তোলন অগ্রগতি</span>
                    <span className="font-bold text-emerald-300">{paidPercent}% উত্তোলিত</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#d4af37] to-emerald-400 transition-all duration-500"
                      style={{ width: `${paidPercent}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Right: Wallet Balance & Quick Actions */}
              <div className="flex flex-col sm:items-end gap-3 lg:min-w-[260px]">
                <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-2xl px-4 py-3.5 sm:text-right w-full sm:w-auto">
                  <p className="text-[11px] font-semibold text-amber-200">বর্তমান পাওনা কমিশন</p>
                  <p className="text-2xl sm:text-3xl font-black tracking-tight mt-0.5 text-white">
                    {fmtTaka(profile.summary.commission_due, c)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setWithdrawModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#d4af37] hover:bg-[#c39e2b] text-[#0f293a] text-xs font-extrabold shadow-sm transition cursor-pointer"
                  >
                    <Wallet className="w-3.5 h-3.5" /> উত্তোলন রিকোয়েস্ট
                  </button>
                  <button
                    onClick={handlePrintStatement}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold transition cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> স্টেটমেন্ট PDF
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 4 KPI & Volume Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border border-[#e6dcc8] p-4 shadow-2xs flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#7a6751]">মোট অর্জিত কমিশন</p>
                <p className="text-lg sm:text-xl font-black text-[#0f293a] mt-1 truncate">
                  {fmtTaka(profile.summary.total_commission_earned, c)}
                </p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-[#0f293a]/10 text-[#0f293a] flex items-center justify-center flex-shrink-0">
                <Award className="w-4 h-4" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-emerald-200/80 p-4 shadow-2xs flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-emerald-800">মোট উত্তোলন</p>
                <p className="text-lg sm:text-xl font-black text-emerald-700 mt-1 truncate">
                  {fmtTaka(profile.summary.total_commission_paid, c)}
                </p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#e6dcc8] p-4 shadow-2xs flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#7a6751]">মোট রেফার্ড রড</p>
                <p className="text-sm sm:text-base font-black text-[#0f293a] mt-1">
                  {fmtRodWeight(totalRodKg)}
                </p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#0f293a] flex items-center justify-center flex-shrink-0">
                <Layers className="w-4 h-4" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#e6dcc8] p-4 shadow-2xs flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#8c6b1c]">মোট রেফার্ড সিমেন্ট</p>
                <p className="text-base sm:text-lg font-black text-[#9a741c] mt-1">
                  {fmtQty(totalCementBags)} বস্তা
                </p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-[#9a741c] flex items-center justify-center flex-shrink-0">
                <Package className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Dedicated Commission Rate Chart Card */}
          {commissionRules.length > 0 && (
            <div
              id="engineer-rate-chart"
              className="bg-white rounded-3xl border border-[#e6dcc8] shadow-2xs overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setRatesExpanded((prev) => !prev)}
                className="w-full px-4 sm:px-5 py-3.5 bg-[#faf8f5] border-b border-[#efe6d6] flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#d4af37]/15 text-[#9a741c] flex items-center justify-center">
                    <Award className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-extrabold text-[#0f293a]">
                      আমার কমিশন রেট চার্ট
                    </h3>
                    <p className="text-[11px] text-[#7a6751]">
                      মোট {commissionRules.length}টি ব্র্যান্ড/ক্যাটাগরির নির্ধারিত রেট
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-[#8c6b1c] px-2.5 py-1 rounded-lg bg-white border border-[#e6dcc8]">
                  {ratesExpanded ? 'লুকান' : 'দেখুন'}
                </span>
              </button>

              {ratesExpanded && (
                <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Cement Rates Column */}
                  {cementCommissionRules.length > 0 && (
                    <div className="rounded-2xl border border-sky-200/70 bg-sky-50/40 overflow-hidden">
                      <div className="px-3.5 py-2.5 bg-sky-50 border-b border-sky-200/60 flex items-center justify-between">
                        <span className="text-xs font-extrabold text-sky-950 flex items-center gap-1.5">
                          <Package className="w-3.5 h-3.5 text-sky-600" /> সিমেন্ট রেট
                        </span>
                        <span className="text-[10px] font-bold text-sky-700 bg-white px-2 py-0.5 rounded-full border border-sky-200/70">
                          প্রতি বস্তা
                        </span>
                      </div>
                      <div className="divide-y divide-sky-100">
                        {cementCommissionRules.map((rule, idx) => (
                          <div
                            key={rule.id || `cement-${idx}`}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white/70"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#0f293a] truncate">
                                {rule.brand || 'সকল সিমেন্ট'}
                              </p>
                              {rule.category && (
                                <p className="text-[10px] font-semibold text-sky-700">
                                  {rule.category}
                                </p>
                              )}
                            </div>
                            <span className="text-xs font-black text-sky-900 bg-sky-100/80 px-2.5 py-1 rounded-lg whitespace-nowrap">
                              {fmtTaka(rule.rate, c)} / বস্তা
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Rod Rates Column */}
                  {rodCommissionRules.length > 0 && (
                    <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 overflow-hidden">
                      <div className="px-3.5 py-2.5 bg-amber-50 border-b border-amber-200/70 flex items-center justify-between">
                        <span className="text-xs font-extrabold text-[#6e5010] flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-[#b88e2d]" /> রড রেট
                        </span>
                        <span className="text-[10px] font-bold text-[#8c6b1c] bg-white px-2 py-0.5 rounded-full border border-amber-200/80">
                          প্রতি কেজি
                        </span>
                      </div>
                      <div className="divide-y divide-amber-100">
                        {rodCommissionRules.map((rule, idx) => (
                          <div
                            key={rule.id || `rod-${idx}`}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white/70"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#0f293a] truncate">
                                {rule.brand || 'সকল রড'}
                              </p>
                              {rule.category && (
                                <p className="text-[10px] font-semibold text-[#8c6b1c]">
                                  {rule.category}
                                </p>
                              )}
                            </div>
                            <span className="text-xs font-black text-[#6e5010] bg-amber-100/80 px-2.5 py-1 rounded-lg whitespace-nowrap">
                              {fmtTaka(rule.rate, c)} / কেজি
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Monthly Commission Trend Chart */}
          {hasTrendData && (
            <div className="bg-white rounded-3xl border border-[#e6dcc8] p-4 sm:p-5 shadow-2xs">
              <div className="flex items-center gap-2 mb-3">
                <TrendingUp className="w-4 h-4 text-[#b88e2d]" />
                <h3 className="text-sm font-extrabold text-[#2e2316]">
                  গত ৬ মাসের কমিশন অর্জন ও উত্তোলন
                </h3>
              </div>
              <div className="w-full h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyTrend} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#efe6d6" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6b583e' }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#6b583e' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e6dcc8',
                        fontSize: '12px',
                      }}
                      formatter={(val: unknown, name: unknown) => [
                        fmtTaka(Number(val || 0), c),
                        name === 'commission' ? 'অর্জিত কমিশন' : 'উত্তোলন',
                      ]}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: '11px' }}
                      formatter={(value) => (value === 'commission' ? 'অর্জিত কমিশন' : 'উত্তোলন')}
                    />
                    <Bar dataKey="commission" fill="#b88e2d" radius={[6, 6, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="payout" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Recent Commission Entries */}
          <div className="bg-white rounded-3xl border border-[#e6dcc8] shadow-2xs overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-[#efe6d6] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#b88e2d]" />
                <h3 className="text-sm font-extrabold text-[#2e2316]">সাম্প্রতিক কমিশন এন্ট্রি</h3>
              </div>
              <button
                onClick={() => setActiveTab('commissions')}
                className="text-xs font-bold text-[#9a741c] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
              >
                সব দেখুন ({profile.commission_entries.length}) <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {profile.commission_entries.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#7a6751]">
                এখনো কোনো কমিশন এন্ট্রি পাওয়া যায়নি।
              </div>
            ) : (
              <div className="divide-y divide-[#f2eadc]">
                {profile.commission_entries.slice(0, 5).map((entry) => {
                  const breakdown = entry.commission_breakdown || [];
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => setSelectedCommissionEntry(entry)}
                      className="w-full text-left px-4 sm:px-5 py-3.5 hover:bg-[#fcfaf6] transition flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-extrabold text-[#0f293a] truncate">
                          {entry.customer_name || 'সাধারণ গ্রাহক'}
                          {entry.site_name ? ` • ${entry.site_name}` : ''}
                        </p>
                        <p className="text-[11px] text-[#7a6751] flex flex-wrap items-center gap-1.5">
                          <span>{entry.invoice_no} • {entry.date}</span>
                          {breakdown.length > 0 ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#faf8f5] border border-[#e6dcc8] text-[10px] font-bold text-[#6b583e]">
                              {breakdown.length}টি পণ্য • বিস্তারিত
                            </span>
                          ) : (
                            <span>
                              • রড {fmtQty(entry.rod_kg)} কেজি, সিমেন্ট {fmtQty(entry.cement_bags)} বস্তা
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-sm font-black text-emerald-700">
                          + {fmtTaka(entry.commission, c)}
                        </span>
                        <Eye className="w-3.5 h-3.5 text-[#8c6b1c]" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* ==================== COMMISSIONS TAB ==================== */}
      {activeTab === 'commissions' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white rounded-3xl border border-[#e6dcc8] p-4 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0f293a]">
                <Filter className="w-3.5 h-3.5 text-[#b88e2d]" />
                <span>কমিশন সার্চ ও তারিখ ফিল্টার</span>
              </div>
              <div className="flex items-center gap-2">
                {(commSearch || commDateFrom || commDateTo) && (
                  <button
                    onClick={() => {
                      setCommSearch('');
                      setCommDateFrom('');
                      setCommDateTo('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#e6dcc8] text-[11px] font-bold text-[#6b583e] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> রিসেট
                  </button>
                )}
                <button
                  onClick={handlePrintStatement}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0f293a] text-white text-[11px] font-bold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> স্টেটমেন্ট PDF
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8c7a64] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={commSearch}
                  onChange={(e) => setCommSearch(e.target.value)}
                  placeholder="গ্রাহক, সাইট, চালান বা ব্র্যান্ড খুঁজুন..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#e6dcc8] bg-[#faf8f5] text-xs focus:outline-none focus:border-[#b88e2d]"
                />
              </div>
              <div className="relative flex items-center">
                <Calendar className="w-3.5 h-3.5 text-[#8c7a64] absolute left-3 pointer-events-none" />
                <input
                  type="date"
                  value={commDateFrom}
                  onChange={(e) => setCommDateFrom(e.target.value)}
                  aria-label="শুরুর তারিখ"
                  className="w-full pl-8 pr-2.5 py-2 rounded-xl border border-[#e6dcc8] bg-[#faf8f5] text-xs focus:outline-none focus:border-[#b88e2d]"
                />
              </div>
              <div className="relative flex items-center">
                <Calendar className="w-3.5 h-3.5 text-[#8c7a64] absolute left-3 pointer-events-none" />
                <input
                  type="date"
                  value={commDateTo}
                  onChange={(e) => setCommDateTo(e.target.value)}
                  aria-label="শেষের তারিখ"
                  className="w-full pl-8 pr-2.5 py-2 rounded-xl border border-[#e6dcc8] bg-[#faf8f5] text-xs focus:outline-none focus:border-[#b88e2d]"
                />
              </div>
            </div>

            {/* Filtered Totals Strip */}
            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] bg-[#faf8f5] border border-[#efe6d6] rounded-xl px-3 py-2">
              <span className="font-bold text-[#5c4c3a]">
                ফিল্টার ফলাফল ({filteredCommissions.length}টি):
              </span>
              <span className="font-bold text-[#0f293a]">
                রড: {fmtRodWeight(filteredTotals.rod_kg)}
              </span>
              <span className="font-bold text-[#8c6b1c]">
                সিমেন্ট: {fmtQty(filteredTotals.cement_bags)} বস্তা
              </span>
              <span className="font-black text-emerald-700 ml-auto">
                মোট কমিশন: {fmtTaka(filteredTotals.commission, c)}
              </span>
            </div>
          </div>

          {/* Commission List */}
          <div className="bg-white rounded-3xl border border-[#e6dcc8] shadow-2xs overflow-hidden">
            {filteredCommissions.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#7a6751]">
                এই ফিল্টারে কোনো কমিশন এন্ট্রি পাওয়া যায়নি।
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#faf8f5] text-[#6b583e] border-b border-[#efe6d6]">
                      <tr>
                        <th className="py-3 px-4 text-left">তারিখ ও চালান</th>
                        <th className="py-3 px-3 text-left">গ্রাহক / সাইট</th>
                        <th className="py-3 px-3 text-left">পণ্য সারসংক্ষেপ</th>
                        <th className="py-3 px-3 text-right">মোট কমিশন</th>
                        <th className="py-3 px-4 text-right">বিবরণ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f2eadc]">
                      {filteredCommissions.map((entry) => {
                        const breakdown = entry.commission_breakdown || [];
                        return (
                          <tr
                            key={entry.id}
                            onClick={() => setSelectedCommissionEntry(entry)}
                            className="hover:bg-[#fcfaf6] transition cursor-pointer"
                          >
                            <td className="py-3 px-4">
                              <p className="font-extrabold text-[#0f293a]">{entry.invoice_no}</p>
                              <p className="text-[11px] text-[#7a6751]">{entry.date}</p>
                            </td>
                            <td className="py-3 px-3">
                              <p className="font-bold text-[#2e2316]">{entry.customer_name || '-'}</p>
                              {entry.site_name && (
                                <p className="text-[11px] text-[#8c6b1c] flex items-center gap-1">
                                  <MapPin className="w-3 h-3" /> {entry.site_name}
                                </p>
                              )}
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                {entry.rod_kg > 0 && (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200/70 font-semibold text-[#6e5010]">
                                    রড: {fmtQty(entry.rod_kg)} কেজি
                                  </span>
                                )}
                                {entry.cement_bags > 0 && (
                                  <span className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200/70 font-semibold text-sky-900">
                                    সিমেন্ট: {fmtQty(entry.cement_bags)} বস্তা
                                  </span>
                                )}
                                {breakdown.length > 0 && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#faf8f5] border border-[#e6dcc8] text-[10px] font-bold text-[#6b583e]">
                                    {breakdown.length}টি আইটেম
                                  </span>
                                )}
                                {entry.rod_kg <= 0 && entry.cement_bags <= 0 && breakdown.length === 0 && (
                                  <span className="text-[#8c7a64]">-</span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right font-black text-emerald-700 whitespace-nowrap">
                              + {fmtTaka(entry.commission, c)}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedCommissionEntry(entry);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#faf8f5] hover:bg-[#f2eadc] border border-[#e6dcc8] text-[11px] font-bold text-[#0f293a] transition cursor-pointer"
                              >
                                <Eye className="w-3 h-3 text-[#b88e2d]" /> বিস্তারিত
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-[#f2eadc]">
                  {filteredCommissions.map((entry) => {
                    const breakdown = entry.commission_breakdown || [];
                    return (
                      <div
                        key={entry.id}
                        onClick={() => setSelectedCommissionEntry(entry)}
                        className="p-4 space-y-2.5 hover:bg-[#fcfaf6] transition cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#0f293a]">
                              {entry.customer_name || 'সাধারণ গ্রাহক'}
                            </p>
                            {entry.site_name && (
                              <p className="text-[11px] text-[#8c6b1c] font-semibold flex items-center gap-1">
                                <MapPin className="w-3 h-3" /> {entry.site_name}
                              </p>
                            )}
                            <p className="text-[11px] text-[#7a6751]">
                              {entry.invoice_no} • {entry.date}
                            </p>
                          </div>
                          <span className="text-sm font-black text-emerald-700 flex-shrink-0">
                            + {fmtTaka(entry.commission, c)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1.5 text-[11px]">
                            {entry.rod_kg > 0 && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200/70 font-semibold text-[#6e5010]">
                                রড: {fmtQty(entry.rod_kg)} কেজি
                              </span>
                            )}
                            {entry.cement_bags > 0 && (
                              <span className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200/70 font-semibold text-sky-900">
                                সিমেন্ট: {fmtQty(entry.cement_bags)} বস্তা
                              </span>
                            )}
                            {breakdown.length > 0 && (
                              <span className="px-2 py-0.5 rounded-md bg-[#faf8f5] border border-[#e6dcc8] text-[10px] font-bold text-[#6b583e]">
                                {breakdown.length}টি আইটেম
                              </span>
                            )}
                          </div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#faf8f5] border border-[#e6dcc8] text-[11px] font-bold text-[#0f293a] flex-shrink-0">
                            <Eye className="w-3 h-3 text-[#b88e2d]" /> বিস্তারিত
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================== PAYOUTS TAB ==================== */}
      {activeTab === 'payouts' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-[#e6dcc8] p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#8c7a64] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={payoutSearch}
                onChange={(e) => setPayoutSearch(e.target.value)}
                placeholder="ভাউচার নং, মাধ্যম বা নোট খুঁজুন..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#e6dcc8] bg-[#faf8f5] text-xs focus:outline-none focus:border-[#b88e2d]"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWithdrawModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#b88e2d] to-[#d4af37] hover:from-[#a47d24] hover:to-[#c29d2c] text-white text-xs font-extrabold shadow-xs transition cursor-pointer"
              >
                <Wallet className="w-3.5 h-3.5" /> নতুন উত্তোলন রিকোয়েস্ট
              </button>
              <button
                onClick={handlePrintStatement}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0f293a] text-white text-xs font-bold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> PDF
              </button>
            </div>
          </div>

          {/* Submitted Withdraw Requests Tracker */}
          {withdrawRequests.length > 0 && (
            <div className="bg-white rounded-3xl border border-[#e6dcc8] shadow-2xs overflow-hidden">
              <div className="px-4 py-3 bg-[#faf8f5] border-b border-[#efe6d6] flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-[#0f293a] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#b88e2d]" />
                  আপনার উত্তোলন রিকোয়েস্টসমূহ
                </h3>
                <span className="text-[11px] font-bold text-[#7a6751]">
                  মোট {withdrawRequests.length}টি
                </span>
              </div>
              <div className="divide-y divide-[#f2eadc]">
                {withdrawRequests.map((req) => (
                  <div
                    key={req.id}
                    className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#0f293a]/5 text-[#0f293a] border border-[#0f293a]/10">
                          {req.payout_channel === 'bank' ? (
                            <Landmark className="w-3 h-3 text-[#b88e2d]" />
                          ) : (
                            <Smartphone className="w-3 h-3 text-[#b88e2d]" />
                          )}
                          {req.payout_channel === 'bank'
                            ? req.bank_name
                            : req.mfs_provider_label || req.mfs_provider.toUpperCase()}
                        </span>
                        <span className="text-xs font-mono font-bold text-[#3f3120]">
                          {req.payout_channel === 'bank'
                            ? `${req.bank_account_number}${req.bank_branch ? ` (${req.bank_branch})` : ''}`
                            : req.mfs_number}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#7a6751]">
                        {new Date(req.created_at).toLocaleDateString('bn-BD', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                        {req.note ? ` • ${req.note}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="text-sm font-black text-[#0f293a]">
                        {fmtTaka(req.amount, c)}
                      </span>
                      {req.status === 'pending' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                          <Clock className="w-3 h-3" /> অপেক্ষমাণ
                        </span>
                      ) : req.status === 'paid' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" /> পরিশোধিত
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          <XCircle className="w-3 h-3" /> বাতিল
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white rounded-3xl border border-[#e6dcc8] shadow-2xs overflow-hidden">
            {filteredPayouts.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#7a6751]">
                কোনো উত্তোলন রেকর্ড পাওয়া যায়নি।
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#faf8f5] text-[#6b583e] border-b border-[#efe6d6]">
                      <tr>
                        <th className="py-3 px-4 text-left">তারিখ ও ভাউচার</th>
                        <th className="py-3 px-3 text-left">মাধ্যম</th>
                        <th className="py-3 px-3 text-left">নোট</th>
                        <th className="py-3 px-4 text-right">উত্তোলিত পরিমাণ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f2eadc]">
                      {filteredPayouts.map((p) => (
                        <tr key={p.id} className="hover:bg-[#fcfaf6]">
                          <td className="py-3 px-4">
                            <p className="font-extrabold text-[#0f293a]">{p.invoice_no}</p>
                            <p className="text-[11px] text-[#7a6751]">{p.date}</p>
                          </td>
                          <td className="py-3 px-3">
                            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                              {paymentMethodLabel(p.payment_method)}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-[#6b583e]">{p.note || '-'}</td>
                          <td className="py-3 px-4 text-right font-black text-emerald-700">
                            {fmtTaka(p.amount, c)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden divide-y divide-[#f2eadc]">
                  {filteredPayouts.map((p) => (
                    <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-extrabold text-[#0f293a]">{p.invoice_no}</p>
                        <p className="text-[11px] text-[#7a6751]">
                          {p.date} • {paymentMethodLabel(p.payment_method)}
                        </p>
                        {p.note && <p className="text-[11px] text-[#6b583e]">{p.note}</p>}
                      </div>
                      <span className="text-sm font-black text-emerald-700 flex-shrink-0">
                        {fmtTaka(p.amount, c)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================== CLIENTS & SITES LEADERBOARD TAB ==================== */}
      {activeTab === 'clients' && (
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-extrabold text-[#0f293a]">
              রেফার্ড গ্রাহক ও সাইট তালিকা ({clientBreakdown.length}টি)
            </h3>
            <p className="text-xs text-[#7a6751]">
              সর্বোচ্চ কমিশন অনুযায়ী সাজানো আপনার রেফার্ড ক্লায়েন্ট ও প্রজেক্টসমূহ।
            </p>
          </div>

          {clientBreakdown.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#e6dcc8] p-10 text-center space-y-2">
              <Users className="w-9 h-9 text-[#d4c4a8] mx-auto" />
              <p className="text-xs text-[#7a6751]">এখনো কোনো রেফার্ড ক্লায়েন্ট রেকর্ড নেই।</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {clientBreakdown.map((item, idx) => (
                <button
                  type="button"
                  key={`${item.customer_name}-${item.site_name}-${idx}`}
                  onClick={() => setSelectedClient(item)}
                  className="w-full text-left bg-white rounded-3xl border border-[#e6dcc8] hover:border-[#d4af37] hover:shadow-md p-4 shadow-2xs space-y-3 transition-all cursor-pointer group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black flex-shrink-0 ${
                          idx === 0
                            ? 'bg-[#d4af37] text-white'
                            : idx === 1
                            ? 'bg-[#0f293a] text-white'
                            : 'bg-[#faf8f5] border border-[#e6dcc8] text-[#5c4c3a]'
                        }`}
                      >
                        #{idx + 1}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-extrabold text-[#0f293a] group-hover:text-[#8c6b1c] transition-colors truncate">
                          {item.customer_name}
                        </h4>
                        {item.site_name ? (
                          <p className="text-[11px] text-[#8c6b1c] font-semibold truncate flex items-center gap-1">
                            <MapPin className="w-3 h-3 flex-shrink-0" /> {item.site_name}
                          </p>
                        ) : (
                          <p className="text-[11px] text-[#7a6751]">মূল অ্যাকাউন্ট</p>
                        )}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-[10px] font-bold text-[#7a6751]">মোট কমিশন</p>
                      <p className="text-sm font-black text-emerald-700">
                        {fmtTaka(item.commission, c)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 text-[11px]">
                    <span className="px-2.5 py-1 rounded-lg bg-[#faf8f5] border border-[#ece2d0] font-bold text-[#5c4c3a]">
                      {item.sales_count}টি চালান
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-bold text-[#0f293a]">
                      রড: {fmtRodWeight(item.rod_kg)}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 font-bold text-[#8c6b1c]">
                      সিমেন্ট: {fmtQty(item.cement_bags)} বস্তা
                    </span>
                  </div>

                  <div className="pt-2 border-t border-[#f3ece0] flex items-center justify-between text-[11px] font-bold text-[#8c6b1c]">
                    <span>কমিশন হিস্ট্রি ও চালান বিস্তারিত দেখুন</span>
                    <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      </div>

      {/* Client Commission History Modal */}
      {selectedClient && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-3 sm:p-4"
          onClick={() => setSelectedClient(null)}
        >
          <div
            className="bg-white rounded-3xl border border-[#e6dcc8] shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 bg-gradient-to-r from-[#0f293a] to-[#1d425a] text-white flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#d4af37]/25 text-amber-200 text-[10px] font-bold">
                  ক্লায়েন্ট কমিশন হিস্ট্রি
                </span>
                <h3 className="text-base sm:text-lg font-black mt-1 truncate">
                  {selectedClient.customer_name}
                </h3>
                <p className="text-xs text-slate-200 truncate flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-amber-300 flex-shrink-0" />
                  {selectedClient.site_name || 'মূল অ্যাকাউন্ট'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedClient(null)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Summary KPI Strip */}
            <div className="px-5 py-3 bg-[#faf8f5] border-b border-[#efe6d6] grid grid-cols-3 gap-2">
              <div className="bg-white rounded-2xl border border-[#ece2d0] p-2.5 text-center">
                <p className="text-[10px] font-bold text-[#7a6751]">মোট চালান</p>
                <p className="text-sm font-black text-[#0f293a] mt-0.5">{selectedClient.sales_count}টি</p>
              </div>
              <div className="bg-white rounded-2xl border border-[#ece2d0] p-2.5 text-center">
                <p className="text-[10px] font-bold text-[#7a6751]">মোট মালামাল</p>
                <p className="text-[11px] font-extrabold text-[#0f293a] mt-0.5 leading-tight">
                  {selectedClient.rod_kg > 0 ? `রড ${fmtRodWeight(selectedClient.rod_kg)}` : ''}
                  {selectedClient.rod_kg > 0 && selectedClient.cement_bags > 0 ? ' • ' : ''}
                  {selectedClient.cement_bags > 0 ? `সিমেন্ট ${fmtQty(selectedClient.cement_bags)} বস্তা` : ''}
                  {selectedClient.rod_kg <= 0 && selectedClient.cement_bags <= 0 ? '—' : ''}
                </p>
              </div>
              <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200/80 p-2.5 text-center">
                <p className="text-[10px] font-bold text-emerald-800">মোট প্রাপ্ত কমিশন</p>
                <p className="text-sm font-black text-emerald-700 mt-0.5">
                  + {fmtTaka(selectedClient.commission, c)}
                </p>
              </div>
            </div>

            {/* Invoice Commission History List */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-2.5 flex-1">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold text-[#6b583e]">
                  চালানভিত্তিক কমিশন হিস্ট্রি ({selectedClientEntries.length}টি)
                </p>
                <span className="text-[10px] font-semibold text-[#7a6751]">
                  বিস্তারিত দেখতে চালানে ক্লিক করুন
                </span>
              </div>

              {selectedClientEntries.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#7a6751]">
                  এই ক্লায়েন্টের কোনো চালান রেকর্ড পাওয়া যায়নি।
                </div>
              ) : (
                <div className="space-y-2.5">
                  {selectedClientEntries.map((entry) => {
                    const breakdownCount = (entry.commission_breakdown || []).length;
                    return (
                      <button
                        type="button"
                        key={`client-entry-${entry.id}`}
                        onClick={() => setSelectedCommissionEntry(entry)}
                        className="w-full text-left p-3.5 rounded-2xl border border-[#e6dcc8] bg-white hover:border-[#d4af37] hover:bg-[#fffdf8] transition-all cursor-pointer flex items-center justify-between gap-3 group"
                      >
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs sm:text-sm font-black text-[#0f293a] group-hover:text-[#8c6b1c] transition-colors">
                              {entry.invoice_no}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7a6751]">
                              <Calendar className="w-3 h-3" /> {entry.date}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            {entry.rod_kg > 0 && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200/70 font-bold text-[#6e5010]">
                                রড: {fmtRodWeight(entry.rod_kg)}
                              </span>
                            )}
                            {entry.cement_bags > 0 && (
                              <span className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200/70 font-bold text-sky-900">
                                সিমেন্ট: {fmtQty(entry.cement_bags)} বস্তা
                              </span>
                            )}
                            {breakdownCount > 0 && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 font-bold text-slate-700">
                                {breakdownCount}টি ব্র্যান্ড/আইটেম
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0 space-y-1">
                          <p className="text-sm font-black text-emerald-700 whitespace-nowrap">
                            + {fmtTaka(entry.commission, c)}
                          </p>
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#8c6b1c]">
                            <Eye className="w-3 h-3" /> বিস্তারিত
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3 bg-[#faf8f5] border-t border-[#efe6d6] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedClient(null)}
                className="px-4 py-2 rounded-xl bg-[#0f293a] hover:bg-[#17394f] text-white text-xs font-bold transition cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Commission Invoice Breakdown Details Modal */}
      {selectedCommissionEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-3 sm:p-4"
          onClick={() => setSelectedCommissionEntry(null)}
        >
          <div
            className="bg-white rounded-3xl border border-[#e6dcc8] shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-4 bg-gradient-to-r from-[#0f293a] to-[#1d425a] text-white flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-[#d4af37]/25 text-amber-200 text-[10px] font-bold">
                    কমিশন বিস্তারিত
                  </span>
                  <span className="text-[11px] text-slate-200 font-semibold">
                    {selectedCommissionEntry.date}
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-black mt-1 truncate">
                  {selectedCommissionEntry.invoice_no}
                </h3>
                <p className="text-xs text-slate-200 truncate">
                  {selectedCommissionEntry.customer_name || 'সাধারণ গ্রাহক'}
                  {selectedCommissionEntry.site_name ? ` • ${selectedCommissionEntry.site_name}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCommissionEntry(null)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Summary Highlight Strip */}
            <div className="px-5 py-3 bg-[#faf8f5] border-b border-[#efe6d6] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {selectedCommissionEntry.rod_kg > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200/80 font-bold text-[#6e5010]">
                    মোট রড: {fmtRodWeight(selectedCommissionEntry.rod_kg)}
                  </span>
                )}
                {selectedCommissionEntry.cement_bags > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200/80 font-bold text-sky-900">
                    মোট সিমেন্ট: {fmtQty(selectedCommissionEntry.cement_bags)} বস্তা
                  </span>
                )}
              </div>
              <div className="text-right">
                <span className="text-[10px] font-bold text-[#7a6751] block">মোট অর্জিত কমিশন</span>
                <span className="text-base font-black text-emerald-700">
                  + {fmtTaka(selectedCommissionEntry.commission, c)}
                </span>
              </div>
            </div>

            {/* Product-wise Breakdown List */}
            <div className="p-5 overflow-y-auto space-y-2.5">
              <p className="text-[11px] font-extrabold text-[#6b583e]">
                পণ্য ও ব্র্যান্ড অনুযায়ী কমিশন হিসাব
              </p>
              {(selectedCommissionEntry.commission_breakdown || []).length > 0 ? (
                <div className="space-y-2">
                  {(selectedCommissionEntry.commission_breakdown || []).map((item, idx) => (
                    <div
                      key={item.key || `${selectedCommissionEntry.id}-modal-${idx}`}
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                        item.productType === 'cement'
                          ? 'bg-sky-50/50 border-sky-200/70'
                          : 'bg-amber-50/50 border-amber-200/70'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                              item.productType === 'cement'
                                ? 'bg-sky-100 text-sky-900'
                                : 'bg-amber-100 text-[#6e5010]'
                            }`}
                          >
                            {item.productType === 'cement' ? 'সিমেন্ট' : 'রড'}
                          </span>
                          <span className="text-xs font-extrabold text-[#0f293a] truncate">
                            {item.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#6b583e] font-semibold">
                          {fmtQty(item.quantity)} {item.unit} × {fmtTaka(item.rate, c)}/{item.unit}
                        </p>
                      </div>
                      <span className="text-sm font-black text-emerald-700 whitespace-nowrap">
                        {fmtTaka(item.amount, c)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedCommissionEntry.rod_kg > 0 && (
                    <div className="p-3 rounded-2xl border bg-amber-50/50 border-amber-200/70 flex items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-extrabold text-[#0f293a] block">রড</span>
                        <span className="text-[11px] text-[#6b583e] font-semibold">
                          {fmtQty(selectedCommissionEntry.rod_kg)} কেজি
                          {selectedCommissionEntry.rod_rate > 0
                            ? ` × ${fmtTaka(selectedCommissionEntry.rod_rate, c)}/কেজি`
                            : ''}
                        </span>
                      </div>
                      <span className="text-sm font-black text-emerald-700">
                        {fmtTaka(
                          selectedCommissionEntry.rod_kg * (selectedCommissionEntry.rod_rate || 0),
                          c
                        )}
                      </span>
                    </div>
                  )}
                  {selectedCommissionEntry.cement_bags > 0 && (
                    <div className="p-3 rounded-2xl border bg-sky-50/50 border-sky-200/70 flex items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-extrabold text-[#0f293a] block">সিমেন্ট</span>
                        <span className="text-[11px] text-[#6b583e] font-semibold">
                          {fmtQty(selectedCommissionEntry.cement_bags)} বস্তা
                          {selectedCommissionEntry.cement_rate > 0
                            ? ` × ${fmtTaka(selectedCommissionEntry.cement_rate, c)}/বস্তা`
                            : ''}
                        </span>
                      </div>
                      <span className="text-sm font-black text-emerald-700">
                        {fmtTaka(
                          selectedCommissionEntry.cement_bags *
                            (selectedCommissionEntry.cement_rate || 0),
                          c
                        )}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 bg-[#faf8f5] border-t border-[#efe6d6] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedCommissionEntry(null)}
                className="px-4 py-2 rounded-xl bg-[#0f293a] hover:bg-[#17394f] text-white text-xs font-bold transition cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      <EngineerWithdrawModal
        open={withdrawModalOpen}
        onClose={() => setWithdrawModalOpen(false)}
        partyId={profile.party_id}
        engineerName={profile.name}
        engineerPhone={profile.phone}
        availableBalance={profile.summary.commission_due}
        currency={c}
        onSuccess={(created) => {
          setWithdrawRequests((prev) => [created, ...prev]);
        }}
      />
    </div>
  );
}
