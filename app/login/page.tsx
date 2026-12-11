'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Lock, User as UserIcon, Mail, Phone, Eye, EyeOff, 
  ArrowRight, AlertCircle, ShieldCheck, ShieldAlert, Loader2,
  Package, Receipt, BarChart3
} from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { toEnglishDigits } from '@/lib/bengaliUtils';

const SAVED_IDENTIFIER_KEY = 'dokan_saved_identifier';
const REMEMBER_ME_KEY = 'dokan_remember_me';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Restore remembered identifier on mount
  useEffect(() => {
    try {
      const isRemembered = localStorage.getItem(REMEMBER_ME_KEY) === 'true';
      const savedIdentifier = localStorage.getItem(SAVED_IDENTIFIER_KEY);
      if (isRemembered && savedIdentifier) {
        setTimeout(() => {
          setIdentifier(savedIdentifier);
          setRememberMe(true);
        }, 0);
      }
    } catch (e) {}
  }, []);

  // Detect input type dynamically for clean icon rendering
  const isEmail = identifier.includes('@');
  const isPhone = /^(\+88)?01[3-9]\d{8}$/.test(identifier.trim());

  // Check caps lock status
  const handleKeyUp = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.getModifierState) {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = toEnglishDigits(identifier).trim();
    const cleanPass = password;

    if (!cleanId) {
      setErrorMessage('অনুগ্রহ করে আপনার ইমেইল, ইউজারনেম অথবা মোবাইল নম্বর দিন।');
      return;
    }

    if (!cleanPass) {
      setErrorMessage('অনুগ্রহ করে পাসওয়ার্ড দিন।');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const success = await login(cleanId, cleanPass);
      if (success) {
        if (rememberMe) {
          localStorage.setItem(REMEMBER_ME_KEY, 'true');
          localStorage.setItem(SAVED_IDENTIFIER_KEY, cleanId);
        } else {
          localStorage.removeItem(REMEMBER_ME_KEY);
          localStorage.removeItem(SAVED_IDENTIFIER_KEY);
        }

        toast.success('স্বাগতম! সফলভাবে লগইন হয়েছে।');
        router.push('/');
      }
    } catch (err: any) {
      const msg = err.message || 'ভুল ইমেইল/ইউজারনেম অথবা পাসওয়ার্ড! সঠিক তথ্য দিন।';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const IdentifierIcon = isEmail ? Mail : isPhone ? Phone : UserIcon;

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#faf8f5] text-slate-800 flex flex-col justify-center items-center p-4 sm:p-6 font-bengali">
      {/* Subtle Ambient Background Decor */}
      <div
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage: 'radial-gradient(#d4af37 0.75px, transparent 0.75px)',
          backgroundSize: '24px 24px',
        }}
      />
      <div className="pointer-events-none absolute -top-32 -left-32 w-96 h-96 rounded-full bg-amber-300/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-yellow-600/15 blur-3xl" />

      <div className="relative z-10 w-full max-w-4xl">
        {/* Main Split Login Card */}
        <div className="bg-white/95 backdrop-blur-xl border border-[#b88e2d]/20 rounded-3xl shadow-[0_24px_60px_-15px_rgba(46,35,22,0.14)] overflow-hidden grid grid-cols-1 md:grid-cols-12">
          
          {/* Left Brand Showcase Panel (Desktop) */}
          <div className="hidden md:flex md:col-span-5 flex-col justify-between p-8 bg-gradient-to-br from-[#1f170b] via-[#3d2d12] to-[#7c5c1c] text-white relative overflow-hidden">
            {/* Subtle Radial Highlight */}
            <div className="pointer-events-none absolute -top-20 -right-20 w-64 h-64 rounded-full bg-amber-400/15 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-red-500/10 blur-2xl" />

            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-amber-200 tracking-wide mb-6">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                D&amp;B SOFTWARE &bull; ERP
              </div>

              <div className="w-28 h-20 mb-5 flex items-center justify-start">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo.png"
                  alt="মেসার্স দেলোয়ার এন্ড ব্রাদার্স"
                  className="w-full h-full object-contain object-left drop-shadow-[0_6px_16px_rgba(0,0,0,0.45)]"
                />
              </div>

              <h2 className="text-2xl font-black text-white leading-snug tracking-tight">
                মেসার্স দেলোয়ার এন্ড ব্রাদার্স
              </h2>
              <p className="text-xs text-amber-100/80 mt-1.5 font-medium leading-relaxed">
                রড ও সিমেন্ট ব্যবসার সম্পূর্ণ ডিজিটাল হিসাব, স্টক ও চালান ব্যবস্থাপনা সিস্টেম।
              </p>
            </div>

            <div className="relative z-10 space-y-3 my-8">
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/5 border border-white/10">
                <div className="w-8 h-8 rounded-lg bg-amber-400/15 flex items-center justify-center text-amber-300 shrink-0">
                  <Receipt className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">দ্রুত ক্রয়-বিক্রয় চালান</p>
                  <p className="text-[10.5px] text-amber-100/70">অটোমেটিক কাস্টমার ও সাপ্লায়ার লেজার</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/5 border border-white/10">
                <div className="w-8 h-8 rounded-lg bg-amber-400/15 flex items-center justify-center text-amber-300 shrink-0">
                  <Package className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">রড ও সিমেন্ট স্টক ট্র্যাকিং</p>
                  <p className="text-[10.5px] text-amber-100/70">ল্যান্ডেড কস্টসহ রিয়েল-টাইম মজুদ হিসাব</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/5 border border-white/10">
                <div className="w-8 h-8 rounded-lg bg-amber-400/15 flex items-center justify-center text-amber-300 shrink-0">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">লাইভ ক্যাশ, ব্যাংক ও রিপোর্ট</p>
                  <p className="text-[10.5px] text-amber-100/70">দৈনিক ক্যাশ শিট ও লাভ-ক্ষতি বিবরণী</p>
                </div>
              </div>
            </div>

            <div className="relative z-10 pt-4 border-t border-white/10 flex items-center justify-between text-[11px] text-amber-100/70">
              <span>নিরাপদ ক্লাউড ব্যাকআপ</span>
              <span className="font-semibold text-amber-200">v2.0</span>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="md:col-span-7 p-6 sm:p-9 lg:p-10 flex flex-col justify-center">
            {/* Mobile Brand Header */}
            <div className="text-center mb-6 md:hidden">
              <div className="inline-flex items-center justify-center w-24 h-16 mb-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo.png"
                  alt="মেসার্স দেলোয়ার এন্ড ব্রাদার্স"
                  className="w-full h-full object-contain drop-shadow-sm"
                />
              </div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight">
                মেসার্স দেলোয়ার এন্ড ব্রাদার্স
              </h1>
              <p className="text-xs text-slate-500 mt-1 font-semibold">
                অনুমোদিত জিমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন
              </p>
            </div>

            {/* Desktop Greeting Header */}
            <div className="hidden md:block mb-6">
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                স্বাগতম! সিস্টেমে লগইন করুন
              </h1>
              <p className="text-xs text-slate-500 mt-1 font-medium">
                আপনার অনুমোদিত জিমেইল (Gmail) বা ইউজারনেম এবং পাসওয়ার্ড দিন
              </p>
            </div>

            {/* Access Policy Notice */}
            <div className="mb-5 p-3 bg-amber-50/80 border border-amber-200/80 rounded-xl text-amber-900 text-xs flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="leading-snug text-[11.5px]">
                <strong className="font-bold">সিস্টেম অ্যাক্সেস পলিসি:</strong> শুধুমাত্র অ্যাডমিন কর্তৃক অনুমতিপ্রাপ্ত জিমেইল অ্যাকাউন্টে সিস্টেম ওপেন হবে।
              </div>
            </div>

            {/* Error Alert */}
            {errorMessage && (
              <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-start gap-2.5 font-bold animate-in fade-in-0 duration-150">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600 mt-0.5" />
                <span className="leading-snug">{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Identifier Input */}
              <div className="space-y-1.5">
                <label className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>অনুমোদিত জিমেইল / ইউজারনেম</span>
                  <span className="text-[10px] text-slate-400 font-normal">English (EN)</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <IdentifierIcon className="w-4 h-4 text-[#b88e2d]" />
                  </div>
                  <Input
                    type="text"
                    required
                    autoFocus
                    placeholder="example@gmail.com"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    data-no-bangla="true"
                    lang="en"
                    dir="ltr"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="no-bangla pl-10 bg-slate-50/80 border-slate-200 focus:bg-white focus:border-[#b88e2d] focus:ring-2 focus:ring-[#b88e2d]/20 text-xs sm:text-sm h-11 rounded-xl transition-all font-sans font-medium"
                  />
                </div>
              </div>

              {/* Password Input */}
              <div className="space-y-1.5">
                <label className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>পাসওয়ার্ড</span>
                  <span className="text-[10px] text-slate-400 font-normal">English (EN)</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <Lock className="w-4 h-4 text-slate-400" />
                  </div>
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Enter password..."
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyUp={handleKeyUp}
                    onKeyDown={handleKeyUp}
                    data-no-bangla="true"
                    lang="en"
                    dir="ltr"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="no-bangla pl-10 pr-11 bg-slate-50/80 border-slate-200 focus:bg-white focus:border-[#b88e2d] focus:ring-2 focus:ring-[#b88e2d]/20 text-xs sm:text-sm h-11 rounded-xl transition-all font-sans font-medium"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                    title={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Caps Lock Alert */}
                {capsLockOn && (
                  <div className="p-2 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-[11px] font-bold flex items-center gap-1.5 animate-in fade-in-0 duration-150">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                    <span>কিবোর্ডে Caps Lock অন রয়েছে</span>
                  </div>
                )}
              </div>

              {/* Remember Me Checkbox */}
              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#b88e2d] focus:ring-[#b88e2d] focus:ring-offset-0 cursor-pointer accent-[#b88e2d]"
                  />
                  <span className="text-xs font-semibold text-slate-600">
                    আমাকে মনে রাখুন (Remember Me)
                  </span>
                </label>
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-11 bg-gradient-to-r from-[#8c6b1c] via-[#b88e2d] to-[#c99e32] hover:from-[#7a5c16] hover:to-[#b88e2d] text-white font-bold text-sm rounded-xl shadow-lg shadow-[#b88e2d]/25 gap-2 cursor-pointer transition-all active:scale-[0.99] mt-2"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>লগইন করা হচ্ছে...</span>
                  </span>
                ) : (
                  <>
                    <span>লগইন করুন</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </form>
          </div>
        </div>

        {/* Minimal Clean Footer */}
        <p className="text-center text-[11px] text-slate-500/80 font-medium mt-6">
          © ২০২৬ মেসার্স দেলোয়ার এন্ড ব্রাদার্স &bull; D&amp;B Software
        </p>
      </div>
    </div>
  );
}
