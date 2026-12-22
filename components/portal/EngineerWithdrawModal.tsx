'use client';

import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Landmark,
  Smartphone,
  Wallet,
  X,
  Send,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, EngineerWithdrawRequestData } from '@/lib/api';
import { fmtTaka } from './portalUtils';

interface EngineerWithdrawModalProps {
  open: boolean;
  onClose: () => void;
  partyId: number;
  engineerName: string;
  engineerPhone?: string;
  availableBalance: number;
  currency?: string;
  onSuccess: (created: EngineerWithdrawRequestData) => void;
}

const MFS_PROVIDERS: {
  id: 'bkash' | 'nagad' | 'rocket' | 'upay';
  nameBn: string;
  nameEn: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
  dotBg: string;
}[] = [
  {
    id: 'bkash',
    nameBn: 'বিকাশ',
    nameEn: 'bKash',
    accentBg: 'bg-[#E2136E]/10',
    accentBorder: 'border-[#E2136E]',
    accentText: 'text-[#C20E5E]',
    dotBg: 'bg-[#E2136E]',
  },
  {
    id: 'nagad',
    nameBn: 'নগদ',
    nameEn: 'Nagad',
    accentBg: 'bg-[#F16522]/10',
    accentBorder: 'border-[#F16522]',
    accentText: 'text-[#D65112]',
    dotBg: 'bg-[#F16522]',
  },
  {
    id: 'rocket',
    nameBn: 'রকেট',
    nameEn: 'Rocket',
    accentBg: 'bg-[#8C3494]/10',
    accentBorder: 'border-[#8C3494]',
    accentText: 'text-[#75267C]',
    dotBg: 'bg-[#8C3494]',
  },
  {
    id: 'upay',
    nameBn: 'উপায়',
    nameEn: 'Upay',
    accentBg: 'bg-[#00529B]/10',
    accentBorder: 'border-[#00529B]',
    accentText: 'text-[#004480]',
    dotBg: 'bg-[#00529B]',
  },
];

const toEnDigits = (s: string) =>
  s.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));

export function EngineerWithdrawModal({
  open,
  onClose,
  partyId,
  engineerName,
  engineerPhone = '',
  availableBalance,
  currency = '৳',
  onSuccess,
}: EngineerWithdrawModalProps) {
  const [amount, setAmount] = useState<string>(
    availableBalance > 0 ? String(Math.round(availableBalance)) : ''
  );
  const [channel, setChannel] = useState<'mfs' | 'bank'>('mfs');
  const [mfsProvider, setMfsProvider] = useState<'bkash' | 'nagad' | 'rocket' | 'upay'>('bkash');
  const [mfsNumber, setMfsNumber] = useState<string>(engineerPhone || '');

  const [bankName, setBankName] = useState('');
  const [bankBranch, setBankBranch] = useState('');
  const [bankAccountName, setBankAccountName] = useState(engineerName || '');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [routingNumber, setRoutingNumber] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const numericAmount = parseFloat(toEnDigits(amount || '0')) || 0;
  const selectedMfsObj = MFS_PROVIDERS.find((m) => m.id === mfsProvider);

  const handlePreset = (ratio: number) => {
    if (availableBalance <= 0) return;
    const val = Math.max(1, Math.round(availableBalance * ratio));
    setAmount(String(val));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount <= 0) {
      toast.error('সঠিক টাকার পরিমাণ লিখুন');
      return;
    }

    if (channel === 'mfs') {
      const digits = toEnDigits(mfsNumber).replace(/[^0-9]/g, '');
      if (digits.length < 11) {
        toast.error('সঠিক ১১ সংখ্যার মোবাইল ব্যাংকিং নম্বর দিন');
        return;
      }
    } else {
      if (!bankName.trim()) {
        toast.error('ব্যাংকের নাম লিখুন');
        return;
      }
      if (!bankAccountName.trim()) {
        toast.error('অ্যাকাউন্ট হোল্ডারের নাম লিখুন');
        return;
      }
      if (!bankAccountNumber.trim()) {
        toast.error('ব্যাংক অ্যাকাউন্ট নম্বর লিখুন');
        return;
      }
    }

    try {
      setSubmitting(true);
      const created = await api.portalWithdraws.create({
        party_id: partyId,
        amount: Number(numericAmount.toFixed(2)),
        payout_channel: channel,
        mfs_provider: channel === 'mfs' ? mfsProvider : undefined,
        mfs_number: channel === 'mfs' ? toEnDigits(mfsNumber).trim() : undefined,
        bank_name: channel === 'bank' ? bankName.trim() : undefined,
        bank_branch: channel === 'bank' ? bankBranch.trim() : undefined,
        bank_account_name: channel === 'bank' ? bankAccountName.trim() : undefined,
        bank_account_number: channel === 'bank' ? toEnDigits(bankAccountNumber).trim() : undefined,
        routing_number: channel === 'bank' ? toEnDigits(routingNumber).trim() : undefined,
        note: note.trim() || undefined,
      });
      toast.success('উত্তোলন রিকোয়েস্ট সফলভাবে পাঠানো হয়েছে!');
      onSuccess(created);
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'উত্তোলন রিকোয়েস্ট পাঠানো সম্ভব হয়নি';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 font-bengali"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92vh] bg-white rounded-t-3xl sm:rounded-3xl border border-[#e6dcc8] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Navy + Gold Header */}
        <div className="bg-gradient-to-r from-[#0f293a] via-[#15374d] to-[#2c2b18] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#d4af37]/20 border border-[#d4af37]/40 text-[#f3d16c] flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-extrabold leading-tight">
                কমিশন উত্তোলন রিকোয়েস্ট
              </h3>
              <p className="text-[11px] text-amber-200 font-semibold mt-0.5 truncate">
                উত্তোলনযোগ্য পাওনা: {fmtTaka(availableBalance, currency)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white transition cursor-pointer shrink-0"
            aria-label="বন্ধ করুন"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Step 1: Amount */}
          <div className="space-y-2">
            <label className="block text-xs font-extrabold text-[#0f293a]">
              ১. উত্তোলনের পরিমাণ ({currency}) *
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-black text-[#b88e2d]">
                {currency}
              </span>
              <input
                type="text"
                inputMode="decimal"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="যেমন: 5000"
                className="w-full h-12 pl-9 pr-4 rounded-2xl border-2 border-[#e5dac6] focus:border-[#b88e2d] focus:ring-2 focus:ring-[#b88e2d]/20 outline-none text-lg font-black text-[#0f293a] bg-[#fbfaf7] transition"
              />
            </div>
            {availableBalance > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {[
                  { label: '২৫%', ratio: 0.25 },
                  { label: '৫০%', ratio: 0.5 },
                  { label: 'সম্পূর্ণ পাওনা', ratio: 1 },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => handlePreset(chip.ratio)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#f5f0e4] hover:bg-[#e9dec6] text-[#5e4a2b] border border-[#e2d4b7] transition cursor-pointer"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Step 2: Channel Selector (MFS vs Bank) */}
          <div className="space-y-2">
            <label className="block text-xs font-extrabold text-[#0f293a]">
              ২. টাকা গ্রহণের মাধ্যম নির্বাচন করুন *
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setChannel('mfs')}
                className={`relative p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center gap-3 ${
                  channel === 'mfs'
                    ? 'border-[#0f293a] bg-[#0f293a]/5 shadow-xs'
                    : 'border-[#e6dcc8] bg-white hover:border-[#cbb894]'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    channel === 'mfs'
                      ? 'bg-[#0f293a] text-[#f3d16c]'
                      : 'bg-[#f5f0e4] text-[#6f5d47]'
                  }`}
                >
                  <Smartphone className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-extrabold text-[#0f293a]">
                    মোবাইল ব্যাংকিং
                  </p>
                  <p className="text-[10px] font-semibold text-[#7a6751] truncate">
                    বিকাশ, নগদ, রকেট, উপায়
                  </p>
                </div>
                {channel === 'mfs' && (
                  <CheckCircle2 className="w-4 h-4 text-[#0f293a] absolute top-2.5 right-2.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setChannel('bank')}
                className={`relative p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center gap-3 ${
                  channel === 'bank'
                    ? 'border-[#0f293a] bg-[#0f293a]/5 shadow-xs'
                    : 'border-[#e6dcc8] bg-white hover:border-[#cbb894]'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    channel === 'bank'
                      ? 'bg-[#0f293a] text-[#f3d16c]'
                      : 'bg-[#f5f0e4] text-[#6f5d47]'
                  }`}
                >
                  <Landmark className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-extrabold text-[#0f293a]">
                    ব্যাংক ট্রান্সফার
                  </p>
                  <p className="text-[10px] font-semibold text-[#7a6751] truncate">
                    সরাসরি ব্যাংক অ্যাকাউন্টে
                  </p>
                </div>
                {channel === 'bank' && (
                  <CheckCircle2 className="w-4 h-4 text-[#0f293a] absolute top-2.5 right-2.5" />
                )}
              </button>
            </div>
          </div>

          {/* Step 3A: MFS Details */}
          {channel === 'mfs' && (
            <div className="space-y-4 p-4 rounded-2xl bg-[#fbfaf7] border border-[#e8decb]">
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-[#0f293a]">
                  ৩. MFS মাধ্যম নির্বাচন করুন *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {MFS_PROVIDERS.map((prov) => {
                    const active = mfsProvider === prov.id;
                    return (
                      <button
                        key={prov.id}
                        type="button"
                        onClick={() => setMfsProvider(prov.id)}
                        className={`relative px-3 py-2.5 rounded-xl border-2 transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${
                          active
                            ? `${prov.accentBorder} ${prov.accentBg} shadow-xs scale-[1.01]`
                            : 'border-[#e6dcc8] bg-white hover:border-[#cbb894]'
                        }`}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full ${prov.dotBg}`} />
                        <span
                          className={`text-xs font-black ${
                            active ? prov.accentText : 'text-[#2e2316]'
                          }`}
                        >
                          {prov.nameBn}
                        </span>
                        <span className="text-[10px] font-bold text-[#7c6a53]">
                          {prov.nameEn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#3f3120]">
                  {selectedMfsObj?.nameBn} পার্সোনাল / অ্যাকাউন্ট নম্বর *
                </label>
                <input
                  type="tel"
                  required
                  value={mfsNumber}
                  onChange={(e) => setMfsNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#dcd0ba] bg-white text-sm font-extrabold tracking-wide text-[#0f293a] focus:outline-none focus:border-[#b88e2d] focus:ring-2 focus:ring-[#b88e2d]/20"
                />
              </div>
            </div>
          )}

          {/* Step 3B: Bank Details */}
          {channel === 'bank' && (
            <div className="space-y-3 p-4 rounded-2xl bg-[#fbfaf7] border border-[#e8decb]">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#0f293a]">
                <Building2 className="w-4 h-4 text-[#b88e2d]" />
                <span>৩. ব্যাংক অ্যাকাউন্টের তথ্য দিন</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-[#5a4a35]">
                    ব্যাংকের নাম *
                  </label>
                  <input
                    type="text"
                    required
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="যেমন: ইসলামী ব্যাংক / ডাচ-বাংলা"
                    className="w-full h-10 px-3 rounded-xl border border-[#dcd0ba] bg-white text-xs sm:text-sm font-bold text-[#0f293a] focus:outline-none focus:border-[#b88e2d]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-[#5a4a35]">
                    শাখার নাম (Branch)
                  </label>
                  <input
                    type="text"
                    value={bankBranch}
                    onChange={(e) => setBankBranch(e.target.value)}
                    placeholder="যেমন: মতিঝিল / গোপালগঞ্জ শাখা"
                    className="w-full h-10 px-3 rounded-xl border border-[#dcd0ba] bg-white text-xs sm:text-sm font-bold text-[#0f293a] focus:outline-none focus:border-[#b88e2d]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-[#5a4a35]">
                    অ্যাকাউন্ট হোল্ডারের নাম *
                  </label>
                  <input
                    type="text"
                    required
                    value={bankAccountName}
                    onChange={(e) => setBankAccountName(e.target.value)}
                    placeholder="অ্যাকাউন্টধারীর পূর্ণ নাম"
                    className="w-full h-10 px-3 rounded-xl border border-[#dcd0ba] bg-white text-xs sm:text-sm font-bold text-[#0f293a] focus:outline-none focus:border-[#b88e2d]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-[#5a4a35]">
                    অ্যাকাউন্ট নম্বর *
                  </label>
                  <input
                    type="text"
                    required
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    placeholder="A/C Number"
                    className="w-full h-10 px-3 rounded-xl border border-[#dcd0ba] bg-white text-xs sm:text-sm font-mono font-bold text-[#0f293a] focus:outline-none focus:border-[#b88e2d]"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="block text-[11px] font-bold text-[#5a4a35]">
                    রাউটিং নম্বর (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    value={routingNumber}
                    onChange={(e) => setRoutingNumber(e.target.value)}
                    placeholder="Routing Number (যদি জানা থাকে)"
                    className="w-full h-10 px-3 rounded-xl border border-[#dcd0ba] bg-white text-xs sm:text-sm font-mono font-bold text-[#0f293a] focus:outline-none focus:border-[#b88e2d]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Optional Note */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#5a4a35]">
              অতিরিক্ত নোট (ঐচ্ছিক)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="কোনো বিশেষ নির্দেশনা থাকলে লিখুন..."
              className="w-full h-10 px-3.5 rounded-xl border border-[#dcd0ba] bg-white text-xs sm:text-sm font-medium text-[#2e2316] focus:outline-none focus:border-[#b88e2d]"
            />
          </div>

          {/* Summary & Actions */}
          <div className="pt-2 border-t border-[#eee5d5] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="text-xs text-[#5a4a35]">
              <span className="font-semibold">রিকোয়েস্ট পরিমাণ: </span>
              <span className="font-black text-[#0f293a] text-sm">
                {fmtTaka(numericAmount, currency)}
              </span>
              <span className="text-[#8a765d]">
                {' '}• {channel === 'mfs' ? selectedMfsObj?.nameBn : (bankName.trim() || 'ব্যাংক')}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-4 rounded-xl border border-[#dcd0ba] text-xs font-bold text-[#5a4a35] hover:bg-[#f5f0e4] transition cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#b88e2d] to-[#d4af37] hover:from-[#a47d24] hover:to-[#c29d2c] text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shadow-md transition cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? 'পাঠানো হচ্ছে...' : 'রিকোয়েস্ট পাঠান'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
