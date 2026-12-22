'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Camera,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  Fingerprint,
  HardHat,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MapPin,
  Phone,
  Receipt,
  RefreshCw,
  Settings,
  ShieldAlert,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, PortalProfile } from '@/lib/api';
import { useAuth } from '@/lib/authContext';
import {
  isBiometricSupported,
  getBiometricProfileInfo,
  registerBiometricLogin,
  clearBiometricProfile,
  type BiometricProfileInfo,
} from '@/lib/biometricAuth';
import type { CustomerTab } from '@/components/portal/CustomerPortalView';
import { EngineerPortalView, EngineerTab } from '@/components/portal/EngineerPortalView';
import { buildWhatsAppUrl } from '@/components/portal/portalUtils';

const PWD_BANNER_DISMISS_KEY = 'hts_portal_pwd_hint_dismissed_v1';

export default function PortalPage() {
  const { user, logout } = useAuth();
  const [profiles, setProfiles] = useState<PortalProfile[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    if (settingsOpen) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [settingsOpen]);

  const handleEngineerPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('অনুগ্রহ করে একটি সঠিক ছবি নির্বাচন করুন');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('ছবির সাইজ ২MB এর নিচে হতে হবে');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      try {
        setUploadingPhoto(true);
        const res = await api.portal.updatePhoto(dataUrl);
        setProfiles((prev) =>
          prev.map((p) =>
            p.portal_type === 'engineer' ? { ...p, photo_url: res.photo_url } : p
          )
        );
        toast.success(res.detail || 'প্রোফাইল ছবি আপডেট হয়েছে');
      } catch (err: unknown) {
        const msg = err instanceof Error && err.message ? err.message : 'ছবি আপলোড করা সম্ভব হয়নি';
        toast.error(msg);
      } finally {
        setUploadingPhoto(false);
      }
    };
    reader.readAsDataURL(file);
  };
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Navigation tabs
  const [customerTab, setCustomerTab] = useState<CustomerTab>('overview');
  const [engineerTab, setEngineerTab] = useState<EngineerTab>('overview');
  const [tabSlideDir, setTabSlideDir] = useState<'right' | 'left'>('right');

  const engineerTabOrder: EngineerTab[] = ['overview', 'commissions', 'payouts', 'clients'];
  const switchEngineerTab = (next: EngineerTab) => {
    if (next === engineerTab) return;
    const currIdx = engineerTabOrder.indexOf(engineerTab);
    const nextIdx = engineerTabOrder.indexOf(next);
    setTabSlideDir(nextIdx >= currIdx ? 'right' : 'left');
    setEngineerTab(next);
    if (typeof window !== 'undefined' && window.scrollY > 40) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Password hint banner
  const [showPwdBanner, setShowPwdBanner] = useState(false);

  // Change password modal
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  // Biometric lock settings
  const [bioSupported, setBioSupported] = useState(false);
  const [bioProfile, setBioProfile] = useState<BiometricProfileInfo | null>(null);
  const [bioModalOpen, setBioModalOpen] = useState(false);
  const [bioPassword, setBioPassword] = useState('');
  const [showBioPwd, setShowBioPwd] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);

  useEffect(() => {
    let active = true;
    isBiometricSupported().then((supported) => {
      if (!active) return;
      setBioSupported(supported);
      if (supported) {
        setBioProfile(getBiometricProfileInfo());
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleEnableBiometric = async (e: React.FormEvent) => {
    e.preventDefault();
    const loginId = (user?.email || user?.username || activeProfile?.email || '').trim();
    if (!loginId) {
      toast.error('লগইন অ্যাকাউন্ট পাওয়া যায়নি।');
      return;
    }
    if (!bioPassword.trim()) {
      toast.error('আপনার বর্তমান পাসওয়ার্ড দিন।');
      return;
    }
    setBioBusy(true);
    try {
      // Verify current password first before saving to device biometric vault
      await api.auth.login(loginId, bioPassword);
      await registerBiometricLogin(loginId, bioPassword, activeProfile?.name || user?.full_name || loginId);
      setBioProfile(getBiometricProfileInfo());
      setBioPassword('');
      setBioModalOpen(false);
      toast.success('বায়োমেট্রিক লক সফলভাবে চালু হয়েছে!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'বায়োমেট্রিক লক চালু করা যায়নি। সঠিক পাসওয়ার্ড দিন।';
      toast.error(msg);
    } finally {
      setBioBusy(false);
    }
  };

  const handleDisableBiometric = () => {
    clearBiometricProfile();
    setBioProfile(null);
    setBioModalOpen(false);
    toast.success('এই ডিভাইস থেকে বায়োমেট্রিক লক বন্ধ করা হয়েছে।');
  };

  const handleSelectProfile = (idx: number) => {
    setSelectedIdx(idx);
    setCustomerTab('overview');
    setEngineerTab('overview');
  };

  const loadPortal = async (isManualRefresh = false) => {
    try {
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      const data = await api.portal.me();
      const engineerProfiles = (data.profiles || []).filter((p) => p.portal_type === 'engineer');
      setProfiles(engineerProfiles);
      if (!isManualRefresh) {
        setSelectedIdx(0);
      }
      if (isManualRefresh) {
        toast.success('তথ্য আপডেট করা হয়েছে');
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'পোর্টাল ডেটা লোড করা যায়নি।';
      setError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await api.portal.me();
        if (!active) return;
        const engineerProfiles = (data.profiles || []).filter((p) => p.portal_type === 'engineer');
        setProfiles(engineerProfiles);
        setSelectedIdx(0);
        try {
          const dismissed = localStorage.getItem(PWD_BANNER_DISMISS_KEY);
          if (!dismissed) setShowPwdBanner(true);
        } catch {
          // ignore storage errors
        }
      } catch (e: unknown) {
        if (!active) return;
        const msg = e instanceof Error ? e.message : 'পোর্টাল ডেটা লোড করা যায়নি।';
        setError(msg);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const activeProfile: PortalProfile | null = profiles[selectedIdx] || null;

  const dismissPwdBanner = () => {
    setShowPwdBanner(false);
    try {
      localStorage.setItem(PWD_BANNER_DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const pwd = newPassword.trim();
    if (pwd.length < 6) {
      toast.error('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
      return;
    }
    if (pwd !== confirmPassword.trim()) {
      toast.error('দুইটি পাসওয়ার্ড মেলেনি।');
      return;
    }
    try {
      setSavingPwd(true);
      await api.auth.updateProfile({ password: pwd });
      toast.success('পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে!');
      dismissPwdBanner();
      setPwdModalOpen(false);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'পাসওয়ার্ড পরিবর্তন করা যায়নি।';
      toast.error(msg);
    } finally {
      setSavingPwd(false);
    }
  };

  const pendingChequeCount =
    activeProfile?.portal_type === 'customer' ? activeProfile.pending_cheques.length : 0;

  const customerNavItems: {
    id: CustomerTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'overview', label: 'ওভারভিউ', icon: LayoutDashboard },
    { id: 'ledger', label: 'লেজার', icon: Receipt },
    { id: 'sites', label: 'সাইটসমূহ', icon: MapPin },
    { id: 'payments', label: 'পেমেন্ট', icon: CreditCard, badge: pendingChequeCount },
  ];

  const engineerNavItems: {
    id: EngineerTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'overview', label: 'ওভারভিউ', icon: LayoutDashboard },
    { id: 'commissions', label: 'কমিশন', icon: CheckCircle2 },
    { id: 'payouts', label: 'উত্তোলন', icon: Wallet },
    { id: 'clients', label: 'ক্লায়েন্ট', icon: Users },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8f7f3] flex flex-col items-center justify-center p-6 font-bengali">
        <div className="w-11 h-11 border-4 border-[#b88e2d] border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-sm font-bold text-[#4a3b2c]">আপনার পোর্টাল লোড হচ্ছে...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f7f3] text-[#2e2316] font-bengali pb-24 md:pb-12">
      {/* Top Sticky App Bar */}
      <header className="sticky top-0 z-30 bg-[#0f293a] text-white shadow-md border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          {/* Engineer Avatar & Name */}
          <div className="flex items-center gap-3 min-w-0">
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              onChange={handleEngineerPhotoChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              disabled={uploadingPhoto}
              title="প্রোফাইল ছবি পরিবর্তন করুন"
              aria-label="প্রোফাইল ছবি পরিবর্তন করুন"
              className="relative w-11 h-11 rounded-full ring-2 ring-[#d4af37]/70 hover:ring-[#d4af37] bg-gradient-to-b from-[#1e4c6b] to-[#133349] flex items-center justify-center flex-shrink-0 overflow-hidden shadow-sm transition cursor-pointer disabled:opacity-70"
            >
              {activeProfile?.portal_type === 'engineer' && activeProfile.photo_url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={activeProfile.photo_url}
                  alt={activeProfile.name || 'Engineer'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <svg
                  viewBox="0 0 40 40"
                  fill="none"
                  aria-hidden="true"
                  className="w-full h-full"
                >
                  <circle cx="20" cy="15" r="7" fill="currentColor" className="text-slate-200/90" />
                  <path
                    d="M7.5 36.5C8.8 29.8 13.8 25.5 20 25.5C26.2 25.5 31.2 29.8 32.5 36.5"
                    fill="currentColor"
                    className="text-slate-200/90"
                  />
                </svg>
              )}
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold truncate leading-tight">
                {activeProfile?.name || user?.full_name || 'ইঞ্জিনিয়ার'}
              </h1>
              {activeProfile?.phone && (
                <p className="inline-flex items-center gap-1 text-[11px] text-white/85 font-medium mt-0.5">
                  <Phone className="w-3 h-3 text-amber-300 flex-shrink-0" />
                  <span>{activeProfile.phone}</span>
                </p>
              )}
            </div>
          </div>

          {/* Header Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            <button
              onClick={() => loadPortal(true)}
              disabled={refreshing}
              className="inline-flex items-center justify-center p-2 rounded-xl bg-white/10 hover:bg-white/20 transition cursor-pointer disabled:opacity-60"
              title="রিফ্রেশ"
              aria-label="রিফ্রেশ"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>

            {/* Settings Dropdown (Password Change & Logout) */}
            <div ref={settingsRef} className="relative">
              <button
                type="button"
                onClick={() => setSettingsOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  settingsOpen
                    ? 'bg-[#d4af37] text-[#0f293a] shadow-xs'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
                title="সেটিংস"
                aria-label="সেটিংস"
                aria-expanded={settingsOpen}
              >
                <Settings className={`w-4 h-4 transition-transform duration-200 ${settingsOpen ? 'rotate-45' : ''}`} />
                <span className="hidden sm:inline">সেটিংস</span>
              </button>

              {settingsOpen && (
                <div className="absolute right-0 top-full mt-2 z-50 w-60 rounded-2xl bg-white text-[#2e2316] border border-[#e6dcc8] shadow-2xl overflow-hidden font-bengali">
                  <div className="px-4 py-3 bg-[#faf8f5] border-b border-[#efe6d6]">
                    <p className="text-xs font-extrabold text-[#0f293a] truncate">
                      {activeProfile?.name || user?.full_name || 'ইঞ্জিনিয়ার'}
                    </p>
                    {user?.email && (
                      <p className="text-[11px] text-[#7a6751] truncate mt-0.5">{user.email}</p>
                    )}
                  </div>

                  <div className="p-1.5 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsOpen(false);
                        photoInputRef.current?.click();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-[#f5f0e4] text-xs font-bold text-[#0f293a] transition cursor-pointer"
                    >
                      <span className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                        <Camera className="w-3.5 h-3.5" />
                      </span>
                      <span>{uploadingPhoto ? 'আপলোড হচ্ছে...' : 'প্রোফাইল ছবি পরিবর্তন'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSettingsOpen(false);
                        setPwdModalOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-[#f5f0e4] text-xs font-bold text-[#0f293a] transition cursor-pointer"
                    >
                      <span className="w-7 h-7 rounded-lg bg-amber-100 text-[#9a741c] flex items-center justify-center shrink-0">
                        <KeyRound className="w-3.5 h-3.5" />
                      </span>
                      <span>পাসওয়ার্ড পরিবর্তন</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSettingsOpen(false);
                        setBioPassword('');
                        setBioModalOpen(true);
                      }}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-[#f5f0e4] text-xs font-bold text-[#0f293a] transition cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                          <Fingerprint className="w-3.5 h-3.5" />
                        </span>
                        <span>বায়োমেট্রিক লক</span>
                      </span>
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                          bioProfile
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {bioProfile ? 'সক্রিয়' : 'বন্ধ'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSettingsOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-rose-50 text-xs font-bold text-rose-600 transition cursor-pointer"
                    >
                      <span className="w-7 h-7 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                        <LogOut className="w-3.5 h-3.5" />
                      </span>
                      <span>লগ আউট</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Desktop Navigation Bar */}
        {activeProfile && (
          <div className="hidden md:block bg-white text-[#2e2316] border-b border-[#e6dcc8]">
            <div className="max-w-5xl mx-auto px-4 flex items-center gap-1">
              {activeProfile.portal_type === 'customer'
                ? customerNavItems.map((item) => {
                    const Icon = item.icon;
                    const active = customerTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setCustomerTab(item.id)}
                        className={`relative px-4 py-3 text-xs font-extrabold flex items-center gap-2 transition cursor-pointer border-b-2 ${
                          active
                            ? 'border-[#b88e2d] text-[#0f293a]'
                            : 'border-transparent text-[#6b583e] hover:text-[#0f293a]'
                        }`}
                      >
                        <Icon className={`w-4 h-4 ${active ? 'text-[#b88e2d]' : ''}`} />
                        <span>{item.label}</span>
                        {item.badge && item.badge > 0 ? (
                          <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black">
                            {item.badge}
                          </span>
                        ) : null}
                      </button>
                    );
                  })
                : engineerNavItems.map((item) => {
                    const Icon = item.icon;
                    const active = engineerTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => switchEngineerTab(item.id)}
                        className={`relative px-4 py-3 text-xs font-extrabold flex items-center gap-2 transition cursor-pointer border-b-2 ${
                          active
                            ? 'border-[#b88e2d] text-[#0f293a]'
                            : 'border-transparent text-[#6b583e] hover:text-[#0f293a]'
                        }`}
                      >
                        <Icon className={`w-4 h-4 ${active ? 'text-[#b88e2d]' : ''}`} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 pt-5 pb-28 md:pb-8 space-y-4">
        {/* Password Security Reminder Banner */}
        {showPwdBanner && activeProfile && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-amber-950 min-w-0">
              <ShieldAlert className="w-4 h-4 text-amber-700 flex-shrink-0" />
              <p className="font-semibold">
                নিরাপত্তার জন্য প্রথমবার লগইন করলে আপনার অটো-জেনারেটেড পাসওয়ার্ডটি পরিবর্তন করে নিন।
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => setPwdModalOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-[#0f293a] text-white text-[11px] font-bold cursor-pointer"
              >
                পাসওয়ার্ড পরিবর্তন
              </button>
              <button
                onClick={dismissPwdBanner}
                className="p-1 rounded-lg hover:bg-amber-200/60 text-amber-900 cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Multi-Shop / Multi-Role Switcher */}
        {profiles.length > 1 && (
          <div className="bg-white rounded-2xl border border-[#e6dcc8] p-3 shadow-2xs">
            <p className="text-[11px] font-bold text-[#7a6751] mb-2">
              আপনার যুক্ত দোকান / প্রোফাইল নির্বাচন করুন:
            </p>
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {profiles.map((prof, idx) => {
                const isActive = idx === selectedIdx;
                return (
                  <button
                    key={`${prof.portal_type}-${prof.party_id}`}
                    onClick={() => handleSelectProfile(idx)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap flex-shrink-0 ${
                      isActive
                        ? 'bg-gradient-to-r from-[#b88e2d] to-[#d4af37] text-white border-[#b88e2d] shadow-xs'
                        : 'bg-[#faf8f5] text-[#4a3b2c] border-[#e6dcc8] hover:border-[#b88e2d]'
                    }`}
                  >
                    {prof.portal_type === 'engineer' ? (
                      <HardHat className="w-3.5 h-3.5" />
                    ) : (
                      <Building2 className="w-3.5 h-3.5" />
                    )}
                    <span>{prof.shop.business_name}</span>
                    <span className="opacity-85">
                      ({prof.portal_type === 'engineer' ? 'ইঞ্জিনিয়ার' : 'গ্রাহক'})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-4 text-xs sm:text-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span className="font-semibold">{error}</span>
            </div>
            <button
              onClick={() => loadPortal(true)}
              className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer flex-shrink-0"
            >
              আবার চেষ্টা করুন
            </button>
          </div>
        )}

        {/* Empty Profile State */}
        {!error && !activeProfile && (
          <div className="bg-white border border-[#e6dcc8] rounded-3xl p-10 text-center space-y-2.5 shadow-2xs">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 text-[#b88e2d] flex items-center justify-center mx-auto">
              <User className="w-7 h-7" />
            </div>
            <h2 className="text-base font-extrabold text-[#0f293a]">
              কোনো পোর্টাল প্রোফাইল পাওয়া যায়নি
            </h2>
            <p className="text-xs text-[#6b583e] max-w-md mx-auto">
              আপনার জিমেইল ({user?.email}) এখনো কোনো ইঞ্জিনিয়ার প্রোফাইলে যুক্ত নেই। অনুগ্রহ করে
              দোকানের সাথে যোগাযোগ করুন।
            </p>
          </div>
        )}

        {/* Active Portal View (Engineer Portal Only) */}
        {activeProfile && activeProfile.portal_type === 'engineer' && (
          <EngineerPortalView
            profile={activeProfile}
            activeTab={engineerTab}
            setActiveTab={switchEngineerTab}
            slideDirection={tabSlideDir}
          />
        )}
      </main>

      {/* Mobile Floating Dock Bottom Navigation Bar */}
      {activeProfile && (
        <nav
          aria-label="পোর্টাল নেভিগেশন"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 px-3 pb-[max(0.7rem,env(safe-area-inset-bottom))] pt-2 pointer-events-none"
        >
          <div className="pointer-events-auto max-w-md mx-auto bg-[#0f293a]/95 backdrop-blur-xl border border-white/10 ring-1 ring-[#d4af37]/25 rounded-[24px] p-1.5 shadow-[0_12px_32px_rgba(15,41,58,0.34)]">
            <div className="relative grid grid-cols-4">
              {/* Smooth Sliding Active Gold Pill */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-1/4 p-0.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{
                  transform: `translateX(${
                    Math.max(
                      0,
                      activeProfile.portal_type === 'customer'
                        ? customerNavItems.findIndex((i) => i.id === customerTab)
                        : engineerNavItems.findIndex((i) => i.id === engineerTab)
                    ) * 100
                  }%)`,
                }}
              >
                <div className="w-full h-full rounded-[18px] bg-gradient-to-b from-[#e0be53] to-[#b88e2d] shadow-[0_4px_12px_rgba(212,175,55,0.35)]" />
              </div>

              {activeProfile.portal_type === 'customer'
                ? customerNavItems.map((item) => {
                    const Icon = item.icon;
                    const active = customerTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setCustomerTab(item.id)}
                        className={`relative z-10 py-2 px-1 rounded-[18px] flex flex-col items-center justify-center gap-0.5 transition-colors duration-200 active:scale-95 cursor-pointer ${
                          active ? 'text-[#0f293a]' : 'text-white/70 hover:text-white'
                        }`}
                      >
                        <div className="relative">
                          <Icon className={`w-[19px] h-[19px] transition-transform duration-200 ${active ? 'scale-105 stroke-[2.3]' : 'stroke-[1.9]'}`} />
                          {item.badge && item.badge > 0 ? (
                            <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                              {item.badge}
                            </span>
                          ) : null}
                        </div>
                        <span
                          className={`text-[10px] leading-tight tracking-tight ${
                            active ? 'font-extrabold' : 'font-semibold'
                          }`}
                        >
                          {item.label}
                        </span>
                      </button>
                    );
                  })
                : engineerNavItems.map((item) => {
                    const Icon = item.icon;
                    const active = engineerTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => switchEngineerTab(item.id)}
                        className={`relative z-10 py-2 px-1 rounded-[18px] flex flex-col items-center justify-center gap-0.5 transition-colors duration-200 active:scale-95 cursor-pointer ${
                          active ? 'text-[#0f293a]' : 'text-white/70 hover:text-white'
                        }`}
                      >
                        <Icon className={`w-[19px] h-[19px] transition-transform duration-200 ${active ? 'scale-105 stroke-[2.3]' : 'stroke-[1.9]'}`} />
                        <span
                          className={`text-[10px] leading-tight tracking-tight ${
                            active ? 'font-extrabold' : 'font-semibold'
                          }`}
                        >
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
            </div>
          </div>
        </nav>
      )}

      {/* Floating Bottom-Right WhatsApp Contact Button */}
      {(() => {
        const waHref = buildWhatsAppUrl(
          activeProfile?.shop?.phone,
          `আসসালামু আলাইকুম, আমি ইঞ্জিনিয়ার ${activeProfile?.name || ''} বলছি।`
        );
        if (!waHref) return null;
        return (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="হোয়াটসঅ্যাপে যোগাযোগ করুন"
            title="হোয়াটসঅ্যাপে মেসেজ পাঠান"
            className="fixed bottom-24 md:bottom-6 right-4 sm:right-6 z-40 inline-flex items-center gap-2 h-12 sm:h-13 px-4 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] active:scale-95 text-white font-extrabold text-xs sm:text-sm shadow-[0_8px_24px_rgba(37,211,102,0.4)] transition-all"
          >
            <svg
              viewBox="0 0 32 32"
              className="w-5 h-5 sm:w-6 sm:h-6 fill-current shrink-0"
              aria-hidden="true"
            >
              <path d="M16.004 2.667C8.64 2.667 2.667 8.64 2.667 16c0 2.353.614 4.648 1.78 6.67L2.56 29.44l6.942-1.82A13.27 13.27 0 0 0 16.004 29.333C23.368 29.333 29.333 23.36 29.333 16S23.368 2.667 16.004 2.667zm0 24.444c-2.094 0-4.142-.562-5.932-1.624l-.425-.252-4.12 1.08 1.1-4.017-.277-.44a11.06 11.06 0 0 1-1.7-5.858c0-6.12 4.98-11.111 11.111-11.111 2.97 0 5.76 1.158 7.858 3.258a11.04 11.04 0 0 1 3.253 7.853c0 6.124-4.985 11.111-10.868 11.111zm6.094-8.322c-.334-.167-1.976-.975-2.282-1.087-.306-.111-.528-.167-.75.167-.223.334-.862 1.087-1.057 1.31-.195.222-.39.25-.723.083-.334-.167-1.41-.52-2.685-1.656-.993-.886-1.663-1.98-1.858-2.314-.195-.334-.02-.515.146-.681.15-.15.334-.39.5-.584.167-.195.223-.334.334-.557.111-.222.056-.417-.028-.584-.083-.167-.75-1.808-1.029-2.476-.27-.65-.546-.562-.75-.572-.194-.01-.417-.012-.64-.012-.222 0-.584.083-.89.417-.306.334-1.168 1.14-1.168 2.781 0 1.64 1.196 3.226 1.363 3.448.167.223 2.353 3.593 5.7 5.039.796.344 1.418.55 1.903.704.8.254 1.528.218 2.103.132.642-.096 1.976-.808 2.254-1.588.278-.78.278-1.448.195-1.588-.084-.14-.306-.223-.64-.39z" />
            </svg>
            <span className="hidden sm:inline">WhatsApp</span>
          </a>
        );
      })()}

      {/* Change Password Modal */}
      {pwdModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPwdModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl border border-[#e6dcc8] shadow-2xl w-full max-w-md p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-[#9a741c] flex items-center justify-center">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[#0f293a]">
                    পাসওয়ার্ড পরিবর্তন করুন
                  </h3>
                  <p className="text-[11px] text-[#7a6751]">কমপক্ষে ৬ অক্ষরের শক্তিশালী পাসওয়ার্ড দিন</p>
                </div>
              </div>
              <button
                onClick={() => setPwdModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#5c4c3a] mb-1">নতুন পাসওয়ার্ড</label>
                <div className="relative">
                  <input
                    type={showNewPwd ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="কমপক্ষে ৬ অক্ষর"
                    required
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-[#e6dcc8] text-sm focus:outline-none focus:border-[#b88e2d]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPwd((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7a6751] cursor-pointer"
                    aria-label="পাসওয়ার্ড দেখুন"
                  >
                    {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#5c4c3a] mb-1">
                  পাসওয়ার্ড নিশ্চিত করুন
                </label>
                <input
                  type={showNewPwd ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="পুনরায় লিখুন"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#e6dcc8] text-sm focus:outline-none focus:border-[#b88e2d]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPwdModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#e6dcc8] text-xs font-bold text-[#5c4c3a] cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#b88e2d] to-[#d4af37] text-white text-xs font-bold shadow cursor-pointer disabled:opacity-60"
                >
                  {savingPwd ? 'সংরক্ষণ হচ্ছে...' : 'পাসওয়ার্ড সেভ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Biometric Lock Settings Modal */}
      {bioModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setBioModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl border border-[#e6dcc8] shadow-2xl w-full max-w-md p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Fingerprint className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[#0f293a]">
                    বায়োমেট্রিক লক সেটিংস
                  </h3>
                  <p className="text-[11px] text-[#7a6751]">
                    ফিঙ্গারপ্রিন্ট বা ফেস আইডি দিয়ে দ্রুত লগইন
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBioModalOpen(false)}
                className="p-1.5 rounded-lg text-[#7a6751] hover:bg-slate-100 cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!bioSupported ? (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                এই ব্রাউজার বা অ্যাড্রেসে বায়োমেট্রিক লক সাপোর্ট করছে না (সিকিউর HTTPS এবং ফিঙ্গারপ্রিন্ট/ফেস আইডি সাপোর্টেড ডিভাইস প্রয়োজন)।
              </div>
            ) : bioProfile ? (
              <div className="space-y-4">
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1">
                  <p className="font-extrabold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    এই ডিভাইসে বায়োমেট্রিক লক চালু আছে
                  </p>
                  <p className="text-[11px] text-emerald-800/80">
                    অ্যাকাউন্ট: <span className="font-bold">{bioProfile.identifier}</span>
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setBioModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-[#e6dcc8] text-xs font-bold text-[#5c4c3a] cursor-pointer"
                  >
                    বন্ধ করুন
                  </button>
                  <button
                    type="button"
                    onClick={handleDisableBiometric}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow cursor-pointer"
                  >
                    বায়োমেট্রিক লক বন্ধ করুন
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleEnableBiometric} className="space-y-3">
                <p className="text-xs text-[#5c4c3a] leading-relaxed">
                  চালু করতে আপনার বর্তমান লগইন পাসওয়ার্ড দিন, এরপর ডিভাইসের ফিঙ্গারপ্রিন্ট / ফেস আইডি দিয়ে নিশ্চিত করুন।
                </p>
                <div>
                  <label className="block text-xs font-bold text-[#5c4c3a] mb-1">
                    বর্তমান পাসওয়ার্ড
                  </label>
                  <div className="relative">
                    <input
                      type={showBioPwd ? 'text' : 'password'}
                      value={bioPassword}
                      onChange={(e) => setBioPassword(e.target.value)}
                      placeholder="আপনার লগইন পাসওয়ার্ড লিখুন"
                      required
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-[#e6dcc8] text-sm focus:outline-none focus:border-[#b88e2d]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowBioPwd((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7a6751] cursor-pointer"
                      aria-label="পাসওয়ার্ড দেখুন"
                    >
                      {showBioPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setBioModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-[#e6dcc8] text-xs font-bold text-[#5c4c3a] cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    disabled={bioBusy}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0f293a] to-[#1a435e] text-amber-200 text-xs font-bold shadow cursor-pointer disabled:opacity-60"
                  >
                    {bioBusy ? 'সেটআপ হচ্ছে...' : 'বায়োমেট্রিক চালু করুন'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
