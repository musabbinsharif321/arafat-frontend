'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { History, Search, X, ArrowLeft, Clock, User, FileText, ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api, InvoiceEditLogData } from '@/lib/api';
import { toBengaliDigits } from '@/lib/bengaliUtils';
import { format } from 'date-fns';
import { bn } from 'date-fns/locale';
import { cn } from '@/lib/utils';

interface EditLogButtonProps {
  transactionType: string;
  title?: string;
  className?: string;
}

const ROLE_LABELS: Record<string, string> = {
  developer: 'ডেভেলপার',
  admin: 'অ্যাডমিন',
  manager: 'ম্যানেজার',
  viewer: 'ভিউয়ার',
  staff: 'ভিউয়ার',
};

const formatBnDateTime = (iso: string) => {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return toBengaliDigits(format(d, 'dd/MM/yyyy hh:mm a', { locale: bn }));
  } catch {
    return iso;
  }
};

export function EditLogButton({
  transactionType,
  title = 'এডিট লগ ইতিহাস',
  className,
}: EditLogButtonProps) {
  const [open, setOpen] = useState(false);
  const [logs, setLogs] = useState<InvoiceEditLogData[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedLog, setSelectedLog] = useState<InvoiceEditLogData | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.editLogs.list({ transaction_type: transactionType });
      setLogs(data);
    } finally {
      setLoading(false);
    }
  }, [transactionType]);

  useEffect(() => {
    if (open) {
      loadLogs();
    }
  }, [open, loadLogs]);

  const filteredLogs = logs.filter((l) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (l.invoice_no || '').toLowerCase().includes(q) ||
      (l.edited_by_name || '').toLowerCase().includes(q) ||
      (l.summary || '').toLowerCase().includes(q) ||
      (l.reason || '').toLowerCase().includes(q)
    );
  });

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          setSelectedLog(null);
          setOpen(true);
        }}
        className={cn(
          'border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bengali font-bold shadow-xs cursor-pointer flex items-center gap-2',
          className
        )}
      >
        <History className="w-4 h-4 text-amber-600" />
        <span>এডিট লগ</span>
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 font-bengali animate-in fade-in">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {selectedLog ? (
                  <button
                    type="button"
                    onClick={() => setSelectedLog(null)}
                    className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                    title="তালিকায় ফিরে যান"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <History className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="font-black text-base text-slate-900 truncate">
                    {selectedLog ? `এডিট বিস্তারিত — #${selectedLog.invoice_no}` : title}
                  </h3>
                  <p className="text-xs text-slate-500 truncate">
                    {selectedLog
                      ? `${selectedLog.edited_by_name} • ${formatBnDateTime(selectedLog.created_at)}`
                      : `মোট ${toBengaliDigits(filteredLogs.length)} টি এডিট রেকর্ড`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-200 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            {!selectedLog ? (
              <div className="flex-1 overflow-hidden flex flex-col">
                <div className="p-4 border-b border-slate-100">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="চালান নং, এডিটকারী বা পরিবর্তনের বিবরণ দিয়ে খুঁজুন..."
                      className="pl-9 h-10 text-xs rounded-xl bg-slate-50 border-slate-200"
                    />
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                  {loading ? (
                    <div className="py-16 flex flex-col items-center justify-center text-slate-500 gap-2">
                      <Loader2 className="w-6 h-6 animate-spin text-amber-600" />
                      <span className="text-xs font-bold">এডিট লগ লোড হচ্ছে...</span>
                    </div>
                  ) : filteredLogs.length === 0 ? (
                    <div className="py-16 text-center text-slate-400 text-sm font-semibold">
                      এখনো কোনো এডিট লগ পাওয়া যায়নি।
                    </div>
                  ) : (
                    filteredLogs.map((log) => (
                      <button
                        key={log.id}
                        type="button"
                        onClick={() => setSelectedLog(log)}
                        className="w-full text-left p-3.5 rounded-xl border border-slate-200 bg-white hover:bg-amber-50/40 hover:border-amber-300 transition-all cursor-pointer group"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 text-white text-xs font-black">
                              #{log.invoice_no}
                            </span>
                            <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                              <User className="w-3.5 h-3.5 text-slate-400" />
                              {log.edited_by_name}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold">
                              {ROLE_LABELS[log.edited_by_role] || log.edited_by_role}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 font-semibold flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {formatBnDateTime(log.created_at)}
                          </span>
                        </div>
                        <p className="mt-2 text-xs text-slate-700 font-medium line-clamp-2">
                          {log.summary || 'তথ্য আপডেট করা হয়েছে'}
                        </p>
                        {log.reason && (
                          <p className="mt-1 text-[11px] text-amber-800 font-semibold">
                            কারণ: {log.reason}
                          </p>
                        )}
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* Meta summary */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <div>
                    <p className="text-slate-500 font-semibold">কে এডিট করেছেন</p>
                    <p className="font-black text-slate-900 mt-0.5">
                      {selectedLog.edited_by_name} ({ROLE_LABELS[selectedLog.edited_by_role] || selectedLog.edited_by_role})
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 font-semibold">তারিখ ও সময়</p>
                    <p className="font-black text-slate-900 mt-0.5">{formatBnDateTime(selectedLog.created_at)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 font-semibold">চালান নং</p>
                    <p className="font-black text-slate-900 mt-0.5">#{selectedLog.invoice_no}</p>
                  </div>
                </div>

                {selectedLog.reason && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs">
                    <p className="font-bold text-amber-900 flex items-center gap-1.5">
                      <FileText className="w-4 h-4" /> এডিটের কারণ:
                    </p>
                    <p className="text-slate-800 mt-1 font-medium">{selectedLog.reason}</p>
                  </div>
                )}

                {/* Field changes */}
                {selectedLog.changes && selectedLog.changes.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-black text-slate-800 uppercase tracking-wide">
                      পরিবর্তিত তথ্যসমূহ
                    </h4>
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-100 text-slate-600 font-bold">
                          <tr>
                            <th className="text-left px-3 py-2">তথ্য</th>
                            <th className="text-left px-3 py-2">আগে ছিল</th>
                            <th className="text-left px-3 py-2">এখন হয়েছে</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {selectedLog.changes.map((c, idx) => (
                            <tr key={idx} className="hover:bg-slate-50">
                              <td className="px-3 py-2 font-bold text-slate-800">{c.label}</td>
                              <td className="px-3 py-2 text-rose-600 font-semibold line-through">{c.old_value}</td>
                              <td className="px-3 py-2 text-emerald-700 font-bold flex items-center gap-1">
                                <ArrowRight className="w-3 h-3 shrink-0" />
                                <span>{c.new_value}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Items diff */}
                {selectedLog.items_diff && selectedLog.items_diff.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-black text-slate-800 uppercase tracking-wide">
                      পণ্যের পরিবর্তন
                    </h4>
                    <div className="space-y-2">
                      {selectedLog.items_diff.map((it, idx) => (
                        <div
                          key={idx}
                          className={cn(
                            'p-3 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2',
                            it.action === 'added'
                              ? 'bg-emerald-50/70 border-emerald-200'
                              : it.action === 'removed'
                              ? 'bg-rose-50/70 border-rose-200'
                              : 'bg-amber-50/60 border-amber-200'
                          )}
                        >
                          <div>
                            <span
                              className={cn(
                                'inline-block px-2 py-0.5 rounded text-[10px] font-black mr-2',
                                it.action === 'added'
                                  ? 'bg-emerald-600 text-white'
                                  : it.action === 'removed'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-amber-600 text-white'
                              )}
                            >
                              {it.action === 'added' ? 'নতুন যোগ' : it.action === 'removed' ? 'বাদ দেওয়া হয়েছে' : 'পরিবর্তিত'}
                            </span>
                            <span className="font-bold text-slate-900">{it.product_name}</span>
                          </div>
                          <div className="text-slate-700 font-semibold">
                            {it.action === 'added' ? (
                              <span>
                                {toBengaliDigits(it.new_qty)} {it.unit} × ৳{toBengaliDigits(it.new_price)} = ৳{toBengaliDigits(it.new_total)}
                              </span>
                            ) : it.action === 'removed' ? (
                              <span className="line-through text-rose-700">
                                {toBengaliDigits(it.old_qty)} {it.unit} × ৳{toBengaliDigits(it.old_price)} = ৳{toBengaliDigits(it.old_total)}
                              </span>
                            ) : (
                              <span>
                                <span className="text-rose-600 line-through mr-1.5">
                                  {toBengaliDigits(it.old_qty)} {it.unit} (৳{toBengaliDigits(it.old_total)})
                                </span>
                                ➔{' '}
                                <span className="text-emerald-700 font-bold ml-1">
                                  {toBengaliDigits(it.new_qty)} {it.unit} (৳{toBengaliDigits(it.new_total)})
                                </span>
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
