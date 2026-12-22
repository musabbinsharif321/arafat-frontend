'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  HardHat,
  Smartphone,
  Landmark,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  XCircle,
} from 'lucide-react';
import { api, EngineerWithdrawRequestData } from '@/lib/api';

const toBn = (val: string | number): string =>
  String(val).replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[parseInt(d, 10)]);

function formatTimeBn(iso: string): string {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const time = d.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
    const date = d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
    return `${date}, ${time}`;
  } catch {
    return '';
  }
}

function getChannelBadge(req: EngineerWithdrawRequestData) {
  if (req.payout_channel === 'bank') {
    return {
      label: req.bank_name || 'ব্যাংক',
      cls: 'bg-blue-50 text-blue-700 border-blue-200',
      isBank: true,
    };
  }
  switch (req.mfs_provider) {
    case 'bkash':
      return { label: 'বিকাশ', cls: 'bg-pink-50 text-pink-700 border-pink-200', isBank: false };
    case 'nagad':
      return { label: 'নগদ', cls: 'bg-orange-50 text-orange-700 border-orange-200', isBank: false };
    case 'rocket':
      return { label: 'রকেট', cls: 'bg-purple-50 text-purple-700 border-purple-200', isBank: false };
    case 'upay':
      return { label: 'উপায়', cls: 'bg-sky-50 text-sky-700 border-sky-200', isBank: false };
    default:
      return { label: 'MFS', cls: 'bg-slate-100 text-slate-700 border-slate-200', isBank: false };
  }
}

export function AdminWithdrawNotifications() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [requests, setRequests] = useState<EngineerWithdrawRequestData[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const loadRequests = useCallback(async (showSpinner = false) => {
    try {
      if (showSpinner) setLoading(true);
      const res = await api.portalWithdraws.list();
      setRequests(res.requests || []);
      setPendingCount(res.pending_count || 0);
    } catch {
      // silent background poll
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await api.portalWithdraws.list();
        if (!cancelled) {
          setRequests(res.requests || []);
          setPendingCount(res.pending_count || 0);
        }
      } catch {
        // silent poll
      }
    };
    void poll();
    const interval = setInterval(() => {
      void poll();
    }, 12000);

    const handleUpdated = () => {
      void poll();
    };
    window.addEventListener('withdrawRequestsUpdated', handleUpdated);
    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener('withdrawRequestsUpdated', handleUpdated);
    };
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const handleSelectRequest = (req: EngineerWithdrawRequestData) => {
    setOpen(false);
    const params = new URLSearchParams({
      action: 'create',
      type: 'expense',
      party: String(req.party_id),
      party_type: 'engineer',
      withdraw_request: String(req.id),
    });
    router.push(`/transactions?${params.toString()}`);
  };

  return (
    <div ref={dropdownRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void loadRequests(true);
        }}
        className="relative p-1.5 sm:p-2 text-slate-600 hover:text-[#0f293a] hover:bg-amber-50 rounded-xl transition-all flex items-center justify-center cursor-pointer"
        title="ইঞ্জিনিয়ার উত্তোলন রিকোয়েস্ট নোটিফিকেশন"
        aria-label="উত্তোলন রিকোয়েস্ট নোটিফিকেশন"
      >
        <Bell
          className={`h-4.5 w-4.5 sm:h-5 sm:w-5 ${
            pendingCount > 0 ? 'text-[#b88e2d]' : 'text-slate-600'
          }`}
        />
        {pendingCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 flex items-center justify-center text-[9px] font-black bg-rose-600 text-white rounded-full shadow-xs ring-2 ring-white animate-pulse">
            {toBn(pendingCount > 99 ? '99+' : pendingCount)}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 z-50 w-80 sm:w-[400px] rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden font-bengali animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="px-4 py-3 bg-[#0f293a] text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#d4af37]" />
              <span className="text-xs font-black">ইঞ্জিনিয়ার উত্তোলন রিকোয়েস্ট</span>
            </div>
            {pendingCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">
                {toBn(pendingCount)} অপেক্ষমাণ
              </span>
            )}
          </div>

          {/* Requests List */}
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {loading && requests.length === 0 ? (
              <div className="py-10 text-center text-xs font-semibold text-slate-400">
                লোড হচ্ছে...
              </div>
            ) : requests.length === 0 ? (
              <div className="py-10 px-6 text-center">
                <Bell className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-600">কোনো উত্তোলন রিকোয়েস্ট নেই</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  ইঞ্জিনিয়ার পোর্টাল থেকে উত্তোলন রিকোয়েস্ট পাঠালে এখানে দেখাবে।
                </p>
              </div>
            ) : (
              requests.map((req) => {
                const badge = getChannelBadge(req);
                const isPending = req.status === 'pending';
                const accountSummary =
                  req.payout_channel === 'mfs'
                    ? req.mfs_number
                    : `${req.bank_account_number}${req.bank_branch ? ` (${req.bank_branch})` : ''}`;

                return (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => handleSelectRequest(req)}
                    className={`w-full text-left px-4 py-3 hover:bg-amber-50/70 transition-colors flex items-start gap-3 cursor-pointer ${
                      isPending ? 'bg-amber-50/35' : 'bg-white opacity-80'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                        isPending
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <HardHat className="w-4.5 h-4.5" />
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-black text-slate-900 truncate">
                          {req.party_name}
                        </p>
                        <span className="text-xs font-black text-emerald-700 shrink-0">
                          ৳ {toBn(Number(req.amount || 0).toLocaleString('en-IN'))}
                        </span>
                      </div>

                      <div className="flex items-center flex-wrap gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-bold ${badge.cls}`}
                        >
                          {badge.isBank ? (
                            <Landmark className="w-2.5 h-2.5" />
                          ) : (
                            <Smartphone className="w-2.5 h-2.5" />
                          )}
                          {badge.label}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-slate-600 truncate">
                          {accountSummary}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-[10px] text-slate-400">
                          {formatTimeBn(req.created_at)}
                        </span>
                        {req.status === 'pending' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-700">
                            <Clock className="w-3 h-3" /> পেমেন্ট প্রদান করুন
                            <ArrowUpRight className="w-3 h-3" />
                          </span>
                        ) : req.status === 'paid' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                            <CheckCircle2 className="w-3 h-3" /> পরিশোধিত
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600">
                            <XCircle className="w-3 h-3" /> বাতিল
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
