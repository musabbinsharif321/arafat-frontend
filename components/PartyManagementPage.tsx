'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Shell } from '@/components/Shell';
import { api, PartyData } from '@/lib/api';
import {
  Users,
  Plus,
  Search,
  Edit2,
  Trash2,
  Phone,
  Building2,
  MoreVertical,
  Filter,
  DollarSign,
  Camera,
  Mail,
  Receipt,
  MapPin,
  X,
  ShieldCheck,
  Save,
  Calendar,
  ChevronUp,
  ChevronDown,
  RotateCcw,
  ArrowLeft,
  Lightbulb,
  LayoutGrid,
  List,
  HardHat,
  BadgeCheck,
  Coins,
  Wallet,
  Sparkles,
  ArrowRight,
  FileSpreadsheet,
  KeyRound,
  Eye,
  EyeOff,
  Copy,
  Check,
  RefreshCw,
  Landmark,
  MessageCircle,
  Banknote
} from 'lucide-react';
import { DataImportModal } from '@/components/DataImportModal';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { bdLocationData } from '@/lib/bangladeshData';
import { BengaliDateRangePicker } from '@/components/ui/BengaliDateRangePicker';
import { BengaliDatePicker } from '@/components/ui/BengaliDatePicker';
import { TableRowActionMenu } from '@/components/TableRowActionMenu';
import { useAuth } from '@/lib/authContext';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { format } from 'date-fns';
import { bn } from 'date-fns/locale';
import { toEnglishDigits, normalizeForSearch } from '@/lib/bengaliUtils';
import {
  parseEngineerNoteMeta,
  extractInventoryCommissionTemplates,
  makeCommissionGroupKey,
  type EngineerCommissionRule,
  type InventoryCommissionTemplate
} from '@/lib/engineerCommission';

export const toBnDigits = (val: string | number | undefined | null): string => {
  if (val === undefined || val === null || val === '') return '';
  return String(val).replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[parseInt(d, 10)]);
};

export const formatBnDate = (dateVal: Date | string | undefined | null, pattern: string = 'dd MMMM yyyy') => {
  if (!dateVal) return '';
  try {
    const d = typeof dateVal === 'string' ? new Date(dateVal) : dateVal;
    if (isNaN(d.getTime())) return String(dateVal);
    const raw = format(d, pattern, { locale: bn });
    return toBnDigits(raw);
  } catch {
    return String(dateVal);
  }
};

export interface Party {
  id: string;
  name: string;
  businessName?: string;
  customerType?: string;
  supplyType?: string;
  phone: string;
  altPhone?: string;
  email?: string;
  country?: string;
  division?: string;
  district?: string;
  thana?: string;
  address: string;
  postcode?: string;
  idType?: string;
  nid?: string;
  tinNumber?: string;
  openingBalance?: number;
  creditLimit?: number;
  creditDays?: number;
  discountPercent?: number;
  rodCommissionRate?: number;
  cementCommissionRate?: number;
  commissionRules?: EngineerCommissionRule[];
  joinedDate?: string;
  note?: string;
  photoUrl?: string;
  bankName?: string;
  bankBranch?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  routingNumber?: string;
  totalDue?: number;
  advanceBalance?: number;
  totalPurchase?: number;
}

interface PartyManagementPageProps {
  type: 'customer' | 'supplier' | 'engineer';
}

import { useSearchParams } from 'next/navigation';

export default function PartyManagementPage({ type }: PartyManagementPageProps) {
  const { canModifyData } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const editIdParam = searchParams ? searchParams.get('edit') : null;
  const actionParam = searchParams ? searchParams.get('action') : null;
  const isCustomer = type === 'customer';
  const isSupplier = type === 'supplier';
  const isEngineer = type === 'engineer';

  const [parties, setParties] = useState<Party[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('সব');
  const [filterDue, setFilterDue] = useState('সব');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isFilterExpanded, setIsFilterExpanded] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [minDue, setMinDue] = useState('');
  const [maxDue, setMaxDue] = useState('');
  const [filterDivision, setFilterDivision] = useState('সব');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [partySummary, setPartySummary] = useState<{
    totalPages: number;
    filteredCount: number;
    totalCount: number;
    totalDue: number;
    totalAdvance: number;
  }>({
    totalPages: 1,
    filteredCount: 0,
    totalCount: 0,
    totalDue: 0,
    totalAdvance: 0,
  });
  const [prevFilterKey, setPrevFilterKey] = useState<string>('');
  const [userViewMode, setUserViewMode] = useState<'card' | 'table' | null>(null);
  const viewMode = userViewMode ?? (isEngineer ? 'card' : 'table');

  const handleResetFilters = () => {
    setSearch('');
    setStartDate('');
    setEndDate('');
    setFilterType('সব');
    setFilterDue('সব');
    setMinDue('');
    setMaxDue('');
    setFilterDivision('সব');
    setCurrentPage(1);
  };

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [editing, setEditing] = useState<Party | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [showFormPortalPwd, setShowFormPortalPwd] = useState(false);

  // Manual Engineer Portal Password Modal State
  const [portalModalParty, setPortalModalParty] = useState<Party | null>(null);
  const [portalEmail, setPortalEmail] = useState('');
  const [portalPasswordInput, setPortalPasswordInput] = useState('');
  const [showPortalPassword, setShowPortalPassword] = useState(true);
  const [portalSaving, setPortalSaving] = useState(false);
  const [savedPortalCreds, setSavedPortalCreds] = useState<{ email: string; password: string } | null>(null);
  const [copiedPortalCreds, setCopiedPortalCreds] = useState(false);

  const openPortalPasswordModal = (party: Party) => {
    setPortalModalParty(party);
    setPortalEmail(party.email || '');
    setPortalPasswordInput('');
    setShowPortalPassword(true);
    setSavedPortalCreds(null);
    setCopiedPortalCreds(false);
  };

  const handleGenerateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    let pwd = '';
    for (let i = 0; i < 8; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPortalPasswordInput(pwd);
    setShowPortalPassword(true);
  };

  const handleSavePortalPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!portalModalParty) return;
    const cleanEmail = portalEmail.trim().toLowerCase();
    const cleanPassword = portalPasswordInput.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      toast.error('সঠিক ইমেইল ঠিকানা দিন');
      return;
    }
    if (cleanPassword.length < 6) {
      toast.error('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে');
      return;
    }
    try {
      setPortalSaving(true);
      const res = await api.parties.setPortalPassword(portalModalParty.id, {
        email: cleanEmail,
        password: cleanPassword,
      });
      toast.success(res.detail || 'পোর্টাল পাসওয়ার্ড সেট করা হয়েছে');
      setSavedPortalCreds({ email: res.email || cleanEmail, password: cleanPassword });
      void fetchParties();
    } catch (err: unknown) {
      const msg = err instanceof Error && err.message ? err.message : 'পাসওয়ার্ড সেট করা সম্ভব হয়নি';
      toast.error(msg);
    } finally {
      setPortalSaving(false);
    }
  };

  const handleCopyPortalCreds = async () => {
    if (!savedPortalCreds || !portalModalParty) return;
    const loginUrl = typeof window !== 'undefined' ? `${window.location.origin}/login` : '/login';
    const text = `ইঞ্জিনিয়ার পোর্টাল লগইন তথ্য\nনাম: ${portalModalParty.name}\nলগইন লিংক: ${loginUrl}\nইমেইল: ${savedPortalCreds.email}\nপাসওয়ার্ড: ${savedPortalCreds.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPortalCreds(true);
      toast.success('লগইন তথ্য কপি করা হয়েছে');
      setTimeout(() => setCopiedPortalCreds(false), 2500);
    } catch {
      toast.error('কপি করা যায়নি');
    }
  };

  const toggleMenu = (e: React.MouseEvent<HTMLButtonElement>, partyId: string) => {
    e.stopPropagation();
    if (openMenuId === partyId) {
      setOpenMenuId(null);
      setMenuPos(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuHeight = 96;
    const menuWidth = 176;

    const openAbove = rect.top > menuHeight + 10;
    const top = openAbove ? rect.top - menuHeight - 6 : rect.bottom + 6;
    const left = Math.min(window.innerWidth - menuWidth - 10, Math.max(10, rect.right - menuWidth));

    setMenuPos({ top, left });
    setOpenMenuId(partyId);
  };

  // Form State
  const [formData, setFormData] = useState<{
    businessName: string;
    name: string;
    customerType: string;
    phone: string;
    altPhone: string;
    email: string;
    country: string;
    division: string;
    district: string;
    thana: string;
    address: string;
    postcode: string;
    idType: string;
    nid: string;
    tinNumber: string;
    openingBalance: number | string;
    openingBalanceType: 'due' | 'advance';
    creditLimit: number | string;
    creditDays: number | string;
    discountPercent: number | string;
    rodCommissionRate: number | string;
    cementCommissionRate: number | string;
    joinedDate: string;
    note: string;
    photoUrl: string;
    portalPassword: string;
    bankName: string;
    bankBranch: string;
    bankAccountName: string;
    bankAccountNumber: string;
    routingNumber: string;
  }>({
    businessName: '',
    name: '',
    customerType: isEngineer ? 'সিভিল ইঞ্জিনিয়ার' : isCustomer ? 'খুচরা গ্রাহক' : 'রড',
    phone: '',
    altPhone: '',
    email: '',
    country: 'বাংলাদেশ',
    division: 'ঢাকা',
    district: 'গোপালগঞ্জ',
    thana: '',
    address: '',
    postcode: '',
    idType: isEngineer ? 'IEB মেম্বারশিপ' : isCustomer ? 'NID' : 'TIN',
    nid: '',
    tinNumber: '',
    openingBalance: '',
    openingBalanceType: 'due',
    creditLimit: '',
    creditDays: 30,
    discountPercent: '',
    rodCommissionRate: '',
    cementCommissionRate: '',
    joinedDate: new Date().toISOString().split('T')[0],
    note: '',
    photoUrl: '',
    portalPassword: '',
    bankName: '',
    bankBranch: '',
    bankAccountName: '',
    bankAccountNumber: '',
    routingNumber: ''
  });

  // Brand & Category specific Engineer Commission Rules state (strictly from stock inventory)
  const [commissionRuleRows, setCommissionRuleRows] = useState<Array<{
    id: string;
    productType: 'rod' | 'cement';
    brand: string;
    category: string;
    rate: string;
  }>>([]);
  const [inventoryCommissionCatalog, setInventoryCommissionCatalog] = useState<{
    cementTemplates: InventoryCommissionTemplate[];
    rodTemplates: InventoryCommissionTemplate[];
    cementBrands: string[];
    rodBrands: string[];
    cementCategories: string[];
    rodCategories: string[];
    cementCategoriesByBrand: Record<string, string[]>;
    rodCategoriesByBrand: Record<string, string[]>;
  }>({
    cementTemplates: [],
    rodTemplates: [],
    cementBrands: [],
    rodBrands: [],
    cementCategories: [],
    rodCategories: [],
    cementCategoriesByBrand: {},
    rodCategoriesByBrand: {},
  });

  useEffect(() => {
    if (!isEngineer) return;
    let active = true;
    api.inventory.list().then((prods) => {
      if (!active || !Array.isArray(prods)) return;
      setInventoryCommissionCatalog(extractInventoryCommissionTemplates(prods));
    }).catch(() => {});
    return () => { active = false; };
  }, [isEngineer]);

  const handleAddCommissionRuleRow = (productType: 'rod' | 'cement', brand = '', category = '') => {
    setCommissionRuleRows(prev => [
      ...prev,
      {
        id: `rule_${productType}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        productType,
        brand,
        category,
        rate: '',
      },
    ]);
  };

  const handlePopulateInventoryCommissionRows = (productType: 'rod' | 'cement') => {
    const templates = productType === 'cement'
      ? inventoryCommissionCatalog.cementTemplates
      : inventoryCommissionCatalog.rodTemplates;
    if (templates.length === 0) {
      toast.info(productType === 'cement' ? 'ইনভেন্টরিতে কোনো সিমেন্ট ব্র্যান্ড পাওয়া যায়নি' : 'ইনভেন্টরিতে কোনো রড ব্র্যান্ড পাওয়া যায়নি');
      return;
    }
    setCommissionRuleRows(prev => {
      const existingKeys = new Set(prev.map(r => makeCommissionGroupKey(r.productType, r.brand, r.category)));
      const additions = templates
        .filter(t => !existingKeys.has(t.key))
        .map((t, idx) => ({
          id: `inv_${productType}_${Date.now()}_${idx}`,
          productType,
          brand: t.brand,
          category: t.category,
          rate: '',
        }));
      if (additions.length === 0) {
        toast.info('ইনভেন্টরির সব ব্র্যান্ড ইতিমধ্যে যোগ করা আছে');
        return prev;
      }
      toast.success(`${toBnDigits(additions.length)} টি ${productType === 'cement' ? 'সিমেন্ট' : 'রড'} ব্র্যান্ড/ক্যাটাগরি যোগ হয়েছে`);
      return [...prev, ...additions];
    });
  };

  // Cascading Location Helpers
  const selectedDivisionObj = bdLocationData.find(d => d.name === formData.division) || bdLocationData[0];
  const availableDistricts = selectedDivisionObj ? selectedDivisionObj.districts : [];
  const selectedDistrictObj = availableDistricts.find(d => d.name === formData.district) || availableDistricts[0];
  const availableThanas = selectedDistrictObj ? selectedDistrictObj.thanas : [];

  const openEdit = useCallback((p: Party) => {
    setEditing(p);
    setFormData({
      businessName: p.businessName || '',
      name: p.name || '',
      customerType: p.customerType || p.supplyType || (isEngineer ? 'সিভিল ইঞ্জিনিয়ার' : isCustomer ? 'খুচরা গ্রাহক' : 'রড'),
      phone: p.phone ? toBnDigits(p.phone) : '',
      altPhone: p.altPhone ? toBnDigits(p.altPhone) : '',
      email: p.email || '',
      country: p.country || 'বাংলাদেশ',
      division: p.division || 'ঢাকা',
      district: p.district || 'গোপালগঞ্জ',
      thana: p.thana || '',
      address: p.address || '',
      postcode: p.postcode || '',
      idType: p.idType || (isEngineer ? 'IEB মেম্বারশিপ' : isCustomer ? 'NID' : 'TIN'),
      nid: p.nid || '',
      tinNumber: p.tinNumber || '',
      openingBalance: p.openingBalance !== undefined && p.openingBalance !== null && p.openingBalance !== 0 ? String(Math.abs(p.openingBalance)) : '',
      openingBalanceType: (p.openingBalance || 0) < 0 ? 'advance' : 'due',
      creditLimit: p.creditLimit ? String(p.creditLimit) : '',
      creditDays: p.creditDays || 30,
      discountPercent: p.discountPercent ? String(p.discountPercent) : '',
      rodCommissionRate: p.rodCommissionRate !== undefined && p.rodCommissionRate > 0 ? String(p.rodCommissionRate) : '',
      cementCommissionRate: p.cementCommissionRate !== undefined && p.cementCommissionRate > 0 ? String(p.cementCommissionRate) : '',
      joinedDate: p.joinedDate || new Date().toISOString().split('T')[0],
      note: p.note || '',
      photoUrl: p.photoUrl || '',
      portalPassword: '',
      bankName: p.bankName || '',
      bankBranch: p.bankBranch || '',
      bankAccountName: p.bankAccountName || '',
      bankAccountNumber: p.bankAccountNumber || '',
      routingNumber: p.routingNumber || ''
    });
    setCommissionRuleRows(
      (p.commissionRules || []).map((r, idx) => ({
        id: r.id || `edit_rule_${idx}`,
        productType: r.productType,
        brand: r.brand || '',
        category: r.category || '',
        rate: r.rate > 0 ? String(r.rate) : '',
      }))
    );
    setShowFormPortalPwd(false);
    setIsAddOpen(true);
  }, [isCustomer, isEngineer]);

  const mapRawPartyToUi = useCallback((p: any): Party => {
    const parsedEngMeta = parseEngineerNoteMeta(p.note);
    const rodCommissionRate = parsedEngMeta.rodCommissionRate;
    const cementCommissionRate = parsedEngMeta.cementCommissionRate;
    const commissionRules = parsedEngMeta.commissionRules;
    const cleanNote = parsedEngMeta.userNote;

    const dueAmount = Number(p.total_due !== undefined && p.total_due !== null ? p.total_due : 0);
    const advanceAmount = Number(p.advance_balance || 0);

    return {
      id: String(p.id),
      name: p.name,
      businessName: p.business_name || '',
      customerType: p.customer_type || '',
      supplyType: p.supply_type || '',
      phone: p.phone,
      altPhone: p.alt_phone || '',
      email: p.email || '',
      country: p.country || 'বাংলাদেশ',
      division: p.division || 'ঢাকা',
      district: p.district || 'গোপালগঞ্জ',
      thana: p.thana || '',
      address: p.address || '',
      postcode: p.postcode || '',
      idType: p.id_type || 'NID',
      nid: p.nid || '',
      tinNumber: p.tin_number || '',
      openingBalance: Number(p.opening_balance || 0),
      creditLimit: Number(p.credit_limit || 0),
      creditDays: p.credit_days || 30,
      discountPercent: Number(p.discount_percent || 0),
      rodCommissionRate,
      cementCommissionRate,
      commissionRules,
      joinedDate: p.joined_date || '',
      note: cleanNote,
      photoUrl: p.photo_url || '',
      bankName: p.bank_name || '',
      bankBranch: p.bank_branch || '',
      bankAccountName: p.bank_account_name || '',
      bankAccountNumber: p.bank_account_number || '',
      routingNumber: p.routing_number || '',
      totalDue: dueAmount,
      advanceBalance: advanceAmount,
      totalPurchase: Number(p.total_purchases || 0)
    };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 150);
    return () => clearTimeout(t);
  }, [search]);

  const fetchParties = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.parties.listPaginated({
        party_type: type,
        page: currentPage,
        page_size: pageSize,
        q: debouncedSearch,
        filter_type: filterType,
        filter_due: filterDue,
        start_date: startDate,
        end_date: endDate,
        min_due: minDue,
        max_due: maxDue,
        division: filterDivision,
      });
      const partyList: Party[] = (res.results || []).map(mapRawPartyToUi);
      setParties(partyList);
      setPartySummary({
        totalPages: res.totalPages,
        filteredCount: res.filteredCount,
        totalCount: res.totalCount,
        totalDue: res.totalDue,
        totalAdvance: res.totalAdvance,
      });
      return partyList;
    } catch (err) {
      console.error('Error fetching paginated parties:', err);
      return [];
    } finally {
      setLoading(false);
    }
  }, [
    type,
    currentPage,
    pageSize,
    debouncedSearch,
    filterType,
    filterDue,
    startDate,
    endDate,
    minDue,
    maxDue,
    filterDivision,
    mapRawPartyToUi,
  ]);

  const resetForm = useCallback(() => {
    setEditing(null);
    setFormData({
      businessName: '',
      name: '',
      customerType: isEngineer ? 'সিভিল ইঞ্জিনিয়ার' : isCustomer ? 'খুচরা গ্রাহক' : 'রড',
      phone: '',
      altPhone: '',
      email: '',
      country: 'বাংলাদেশ',
      division: 'ঢাকা',
      district: 'গোপালগঞ্জ',
      thana: '',
      address: '',
      postcode: '',
      idType: isEngineer ? 'IEB মেম্বারশিপ' : isCustomer ? 'NID' : 'TIN',
      nid: '',
      tinNumber: '',
      openingBalance: '',
      openingBalanceType: 'due',
      creditLimit: '',
      creditDays: 30,
      discountPercent: '',
      rodCommissionRate: '',
      cementCommissionRate: '',
      joinedDate: new Date().toISOString().split('T')[0],
      note: '',
      photoUrl: '',
      portalPassword: '',
      bankName: '',
      bankBranch: '',
      bankAccountName: '',
      bankAccountNumber: '',
      routingNumber: ''
    });
    setCommissionRuleRows([]);
    setShowFormPortalPwd(false);
  }, [isEngineer, isCustomer]);

  const handleOpenAdd = useCallback(() => {
    resetForm();
    setIsAddOpen(true);
  }, [resetForm]);

  useEffect(() => {
    void fetchParties();
  }, [fetchParties]);

  useEffect(() => {
    let ignore = false;
    async function handleUrlActions() {
      if (editIdParam) {
        try {
          const rawP = await api.parties.get(editIdParam);
          if (!ignore && rawP) {
            openEdit(mapRawPartyToUi(rawP));
            router.replace(isEngineer ? '/engineers' : isCustomer ? '/customers' : '/suppliers');
          }
        } catch (err) {
          console.error('Error loading party for edit:', err);
        }
      } else if (actionParam === 'add' || actionParam === 'new') {
        handleOpenAdd();
        router.replace(isEngineer ? '/engineers' : isCustomer ? '/customers' : '/suppliers');
      }
    }
    void handleUrlActions();
    return () => { ignore = true; };
  }, [editIdParam, actionParam, openEdit, handleOpenAdd, router, isEngineer, isCustomer, mapRawPartyToUi]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        toast.error('ছবি ফাইল সাইজ ২MB এর নিচে হতে হবে');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData((prev) => ({ ...prev, photoUrl: reader.result as string }));
        toast.success('ছবি আপলোড সম্পন্ন হয়েছে');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error(isEngineer ? 'ইঞ্জিনিয়ারের নাম পূরণ করুন' : isCustomer ? 'গ্রাহকের নাম পূরণ করুন' : 'কোম্পানি বা প্রতিনিধির নাম পূরণ করুন');
      return;
    }
    if (!formData.phone.trim()) {
      toast.error('মোবাইল নম্বর পূরণ করুন');
      return;
    }

    const rawOpenBal = parseFloat(toEnglishDigits(formData.openingBalance) || '0') || 0;
    const openBal = formData.openingBalanceType === 'advance' ? -Math.abs(rawOpenBal) : Math.abs(rawOpenBal);
    const credLim = parseFloat(toEnglishDigits(formData.creditLimit) || '0') || 0;
    const credDays = parseInt(toEnglishDigits(formData.creditDays) || '30', 10) || 30;
    const discPct = parseFloat(toEnglishDigits(formData.discountPercent) || '0') || 0;
    const cleanPhone = toEnglishDigits(formData.phone).replace(/[^0-9]/g, '');
    const cleanAltPhone = formData.altPhone ? toEnglishDigits(formData.altPhone).replace(/[^0-9]/g, '') : undefined;

    const cleanedCommissionRules: EngineerCommissionRule[] = commissionRuleRows
      .map((r, idx) => ({
        id: r.id || `rule_${idx}`,
        productType: r.productType,
        brand: (r.brand || '').trim(),
        category: (r.category || '').trim(),
        rate: parseFloat(toEnglishDigits(r.rate) || '0') || 0,
      }))
      .filter((r) => r.rate > 0 && (r.brand !== '' || (r.category || '') !== ''));

    const meta = {
      rodCommissionRate: 0,
      cementCommissionRate: 0,
      commissionRules: cleanedCommissionRules,
      userNote: formData.note || ''
    };
    const notePayload = JSON.stringify(meta) + (formData.note ? `\n${formData.note}` : '');

    const cleanEmail = (formData.email || '').trim();
    const cleanJoinedDate = toEnglishDigits(formData.joinedDate || '').trim() || new Date().toISOString().split('T')[0];

    const payload: PartyData = {
      party_type: type,
      name: formData.name.trim(),
      business_name: formData.businessName.trim() || formData.name.trim(),
      customer_type: formData.customerType,
      supply_type: formData.customerType,
      phone: cleanPhone,
      alt_phone: cleanAltPhone,
      email: cleanEmail || undefined,
      country: formData.country,
      division: formData.division,
      district: formData.district,
      thana: formData.thana,
      address: formData.address,
      postcode: formData.postcode,
      id_type: formData.idType,
      nid: formData.nid,
      tin_number: formData.tinNumber,
      opening_balance: Number(openBal.toFixed(2)),
      credit_limit: Number(credLim.toFixed(2)),
      credit_days: credDays,
      discount_percent: Number(discPct.toFixed(2)),
      total_due: editing ? (editing.totalDue || 0) : (openBal > 0 ? Number(openBal.toFixed(2)) : 0),
      advance_balance: editing ? (editing.advanceBalance || 0) : (openBal < 0 ? Number(Math.abs(openBal).toFixed(2)) : 0),
      joined_date: cleanJoinedDate,
      note: isEngineer ? notePayload : formData.note,
      photo_url: formData.photoUrl,
      ...(isEngineer ? {
        bank_name: formData.bankName.trim(),
        bank_branch: formData.bankBranch.trim(),
        bank_account_name: formData.bankAccountName.trim(),
        bank_account_number: toEnglishDigits(formData.bankAccountNumber).trim(),
        routing_number: toEnglishDigits(formData.routingNumber).trim(),
      } : {})
    };

    const manualPortalPwd = isEngineer ? formData.portalPassword.trim() : '';
    if (manualPortalPwd) {
      if (!cleanEmail || !cleanEmail.includes('@')) {
        toast.error('পোর্টাল পাসওয়ার্ড সেট করতে একটি সঠিক ইমেইল ঠিকানা দিন');
        return;
      }
      if (manualPortalPwd.length < 6) {
        toast.error('পোর্টাল পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে');
        return;
      }
    }

    try {
      let savedPartyId: string | number | undefined;
      if (editing) {
        const updated = await api.parties.update(editing.id, payload);
        savedPartyId = updated?.id ?? editing.id;
        toast.success(isEngineer ? 'ইঞ্জিনিয়ারের তথ্য আপডেট হয়েছে' : isCustomer ? 'গ্রাহকের তথ্য আপডেট হয়েছে' : 'সরবরাহকারীর তথ্য আপডেট হয়েছে');
      } else {
        const created = await api.parties.create(payload);
        savedPartyId = created?.id;
        toast.success(isEngineer ? 'নতুন ইঞ্জিনিয়ার নিবন্ধিত হয়েছে' : isCustomer ? 'নতুন গ্রাহক নিবন্ধিত হয়েছে' : 'নতুন সরবরাহকারী নিবন্ধিত হয়েছে');
      }

      if (manualPortalPwd && savedPartyId) {
        await api.parties.setPortalPassword(savedPartyId, {
          email: cleanEmail,
          password: manualPortalPwd,
        });
        toast.success('ইঞ্জিনিয়ার পোর্টালের পাসওয়ার্ড সেট করা হয়েছে');
      }

      setIsAddOpen(false);
      resetForm();
      fetchParties();
    } catch (err: unknown) {
      console.error('Party save error:', err);
      const errMsg = err instanceof Error && err.message ? err.message : 'তথ্য সংরক্ষণ করা সম্ভব হয়নি';
      toast.error(errMsg);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(isEngineer ? 'এই ইঞ্জিনিয়ারের তথ্য মুছে ফেলবেন?' : isCustomer ? 'এই গ্রাহকের তথ্য মুছে ফেলবেন?' : 'এই সরবরাহকারীর তথ্য মুছে ফেলবেন?')) return;
    try {
      await api.parties.delete(id);
      toast.success('তথ্য মুছে ফেলা হয়েছে');
      fetchParties();
    } catch {
      toast.error('মুছে ফেলা সম্ভব হয়নি');
    }
  };

  const currentFilterKey = `${debouncedSearch}|${filterType}|${filterDue}|${startDate}|${endDate}|${minDue}|${maxDue}|${filterDivision}`;

  if (prevFilterKey !== currentFilterKey) {
    setPrevFilterKey(currentFilterKey);
    setCurrentPage(1);
  }

  const filteredCount = partySummary.filteredCount;
  const totalPartyCount = partySummary.totalCount;
  const totalPages = Math.max(1, partySummary.totalPages);
  const validCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + parties.length, filteredCount);
  const paginatedParties = parties;

  const totalDue = partySummary.totalDue;
  const totalAdvance = partySummary.totalAdvance;

  return (
    <Shell>
      {!isAddOpen ? (
        <div className="space-y-5 font-bengali pb-10">
        
        {/* 1. TOP TITLE, BREADCRUMB & HEADER ACTIONS */}
        {isEngineer ? (
          <div className="space-y-1">
            <p className="text-xs text-slate-400 font-medium sm:hidden">
              হোম &rsaquo; ইঞ্জিনিয়ার
            </p>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h1 className="text-2xl sm:text-xl font-black sm:font-bold text-slate-900 tracking-tight">
                  ইঞ্জিনিয়ার
                </h1>
                <p className="hidden sm:block text-xs text-slate-400 font-medium mt-0.5">
                  হোম &gt; ইঞ্জিনিয়ার
                </p>
              </div>

              {/* Mobile Engineer Actions: + নতুন ইঞ্জিনিয়ার + ⋮ Menu */}
              <div className="flex sm:hidden items-center gap-2 relative">
                {canModifyData && (
                  <Button
                    onClick={handleOpenAdd}
                    className="h-9 px-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-full shadow-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>নতুন ইঞ্জিনিয়ার</span>
                  </Button>
                )}
                <button
                  type="button"
                  onClick={() => setMobileMoreOpen((v) => !v)}
                  className="w-9 h-9 rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 flex items-center justify-center shadow-2xs cursor-pointer"
                  aria-label="আরও অপশন"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
                {mobileMoreOpen && (
                  <div className="absolute right-0 top-11 z-40 w-44 bg-white border border-slate-200 rounded-2xl shadow-lg p-1.5 space-y-1">
                    {canModifyData && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMoreOpen(false);
                          setIsImportOpen(true);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-orange-700 hover:bg-orange-50 cursor-pointer"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>এক্সেল ইমপোর্ট</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setMobileMoreOpen(false)}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-blue-600 hover:bg-blue-50 cursor-pointer"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>রিপোর্ট এক্সপোর্ট</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Desktop Engineer Actions */}
              <div className="hidden sm:flex flex-wrap items-center gap-2.5">
                <Button variant="outline" className="h-9 px-3.5 border-slate-200 text-blue-600 bg-white hover:bg-slate-50 font-bold text-xs rounded-md shadow-2xs flex items-center gap-1.5 cursor-pointer">
                  <Receipt className="w-3.5 h-3.5 text-blue-600" />
                  <span>রিপোর্ট এক্সপোর্ট</span>
                </Button>
                {canModifyData && (
                  <Button
                    variant="outline"
                    onClick={() => setIsImportOpen(true)}
                    className="h-9 px-3.5 border-orange-200 text-orange-700 bg-orange-50/50 hover:bg-orange-100/50 font-bold text-xs rounded-md shadow-2xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-orange-600" />
                    <span>এক্সেল ইমপোর্ট</span>
                  </Button>
                )}
                {canModifyData && (
                  <Button
                    onClick={handleOpenAdd}
                    className="h-9 px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-md shadow-2xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>নতুন ইঞ্জিনিয়ার</span>
                  </Button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                {isCustomer ? 'কাস্টমার' : 'সরবরাহকারী'}
              </h1>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                হোম &gt; {isCustomer ? 'কাস্টমার' : 'সরবরাহকারী'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              {canModifyData && (
                <Button
                  onClick={handleOpenAdd}
                  className="h-9 px-3.5 sm:px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl sm:rounded-md shadow-2xs flex items-center gap-1.5 cursor-pointer sm:order-last"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isCustomer ? 'নতুন কাস্টমার' : 'নতুন সরবরাহকারী'}</span>
                </Button>
              )}

              {isCustomer && (
                <Link href="/customers/dues">
                  <Button variant="outline" className="h-9 px-3 sm:px-3.5 border-rose-200 text-rose-600 bg-rose-50/50 hover:bg-rose-100/50 font-bold text-xs rounded-xl sm:rounded-md shadow-2xs flex items-center gap-1.5 cursor-pointer">
                    <Receipt className="w-3.5 h-3.5 text-rose-600" />
                    <span>বাকী তালিকা</span>
                  </Button>
                </Link>
              )}

              <Button variant="outline" className="h-9 px-3 sm:px-3.5 border-slate-200 text-blue-600 bg-white hover:bg-slate-50 font-bold text-xs rounded-xl sm:rounded-md shadow-2xs flex items-center gap-1.5 cursor-pointer">
                <Receipt className="w-3.5 h-3.5 text-blue-600" />
                <span>রিপোর্ট এক্সপোর্ট</span>
              </Button>

              {canModifyData && (
                <Button
                  variant="outline"
                  onClick={() => setIsImportOpen(true)}
                  className="h-9 px-3 sm:px-3.5 border-orange-200 text-orange-700 bg-orange-50/50 hover:bg-orange-100/50 font-bold text-xs rounded-xl sm:rounded-md shadow-2xs flex items-center gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-orange-600" />
                  <span>এক্সেল ইমপোর্ট</span>
                </Button>
              )}
            </div>
          </div>
        )}

        {/* 2. 4 TOP METRIC CARDS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          
          {/* CARD 1: সর্বমোট কাস্টমার/সরবরাহকারী/ইঞ্জিনিয়ার */}
          <div className="bg-white border border-slate-200/80 sm:border-blue-100 rounded-2xl sm:rounded-md p-3.5 sm:p-4 shadow-2xs flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full sm:rounded-md bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
              <Users className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold text-slate-500 truncate">{isEngineer ? 'সর্বমোট ইঞ্জিনিয়ার' : isCustomer ? 'সর্বমোট কাস্টমার' : 'সর্বমোট সরবরাহকারী'}</p>
              <p className="text-base sm:text-xl font-black text-slate-900 mt-0.5 truncate">
                {toBnDigits(totalPartyCount)} <span className="text-xs font-bold text-slate-700 sm:font-medium sm:text-slate-500">জন</span>
              </p>
              <p className="hidden sm:block text-[10px] text-slate-400 font-medium mt-0.5">{isEngineer ? 'তালিকাভুক্ত ইঞ্জিনিয়ার' : isCustomer ? 'সকল কাস্টমারের সংখ্যা' : 'সকল সরবরাহকারীর সংখ্যা'}</p>
            </div>
          </div>

          {/* CARD 2: সক্রিয় কাস্টমার/সরবরাহকারী/প্রজেক্ট */}
          <div className="bg-white border border-slate-200/80 sm:border-emerald-100 rounded-2xl sm:rounded-md p-3.5 sm:p-4 shadow-2xs flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full sm:rounded-md bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
              <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold text-slate-500 truncate">{isEngineer ? 'সক্রিয় প্রজেক্ট' : isCustomer ? 'সক্রিয় কাস্টমার' : 'সক্রিয় সরবরাহকারী'}</p>
              <p className="text-base sm:text-xl font-black text-slate-900 mt-0.5 truncate">
                {toBnDigits(totalPartyCount)} <span className="text-xs font-bold text-slate-700 sm:font-medium sm:text-slate-500">{isEngineer ? 'টি' : 'জন'}</span>
              </p>
              <p className="hidden sm:block text-[10px] text-slate-400 font-medium mt-0.5">{isEngineer ? 'চলমান কনস্ট্রাকশন' : 'লেনদেন করেছেন'}</p>
            </div>
          </div>

          {/* CARD 3: মোট বাকি/পাওনা */}
          <div className="bg-white border border-slate-200/80 sm:border-amber-100 rounded-2xl sm:rounded-md p-3.5 sm:p-4 shadow-2xs flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full sm:rounded-md bg-rose-50 text-rose-600 flex items-center justify-center flex-shrink-0 font-bold text-base sm:text-lg">
              ৳
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold text-slate-500 truncate">{isEngineer ? 'মোট পাওনা' : 'মোট বাকি'}</p>
              <p className="text-base sm:text-xl font-black text-rose-600 mt-0.5 truncate">
                ৳ {toBnDigits(totalDue.toLocaleString('en-IN'))}
              </p>
              <p className="hidden sm:block text-[10px] text-slate-400 font-medium mt-0.5">{isEngineer ? 'ইঞ্জিনিয়ারদের পাওনা ব্যালেন্স' : isCustomer ? 'সকল কাস্টমারের বাকি' : 'সকল পাওয়া পাওনা'}</p>
            </div>
          </div>

          {/* CARD 4: মোট অগ্রিম জমা */}
          <div className="bg-white border border-slate-200/80 sm:border-emerald-100 rounded-2xl sm:rounded-md p-3.5 sm:p-4 shadow-2xs flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full sm:rounded-md bg-teal-50 text-teal-600 flex items-center justify-center flex-shrink-0">
              <Wallet className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold text-slate-500 truncate">{isEngineer ? 'অগ্রিম কমিশন' : 'মোট অগ্রিম জমা'}</p>
              <p className="text-base sm:text-xl font-black text-teal-600 mt-0.5 truncate">
                ৳ {toBnDigits(totalAdvance.toLocaleString('en-IN'))}
              </p>
              <p className="hidden sm:block text-[10px] text-slate-400 font-medium mt-0.5">গ্রাহকদের অগ্রিম জমার পরিমাণ</p>
            </div>
          </div>

        </div>

        {/* MOBILE-FIRST SEARCH & PILLS FOR ENGINEER */}
        {isEngineer && (
          <div className="sm:hidden space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  placeholder="ইঞ্জিনিয়ার খুঁজুন (নাম, পদবী, ফোন)..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-10 h-11 rounded-2xl bg-white border-slate-200 text-xs font-semibold text-slate-900 shadow-2xs placeholder:text-slate-400"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsFilterExpanded((v) => !v)}
                className={cn(
                  'w-11 h-11 rounded-2xl border flex items-center justify-center shadow-2xs transition cursor-pointer shrink-0',
                  isFilterExpanded
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-white border-slate-200 text-slate-600'
                )}
                aria-label="ফিল্টার"
              >
                <Filter className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {[
                { id: 'সব', label: `সব (${toBnDigits(totalPartyCount)})` },
                { id: 'বকেয়া আছে', label: `পাওনা আছে${filterDue === 'সব' ? ` (${toBnDigits(parties.filter(p => (p.totalDue || 0) > 0).length)})` : ''}` },
                { id: 'পরিশোধিত', label: `পরিশোধিত${filterDue === 'সব' ? ` (${toBnDigits(parties.filter(p => (p.totalDue || 0) <= 0).length)})` : ''}` },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setFilterDue(pill.id)}
                  className={cn(
                    'px-4 py-1.5 rounded-full text-xs font-bold transition-all border whitespace-nowrap cursor-pointer',
                    filterDue === pill.id
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  )}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {isFilterExpanded && (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 shadow-2xs space-y-3">
                <BengaliDateRangePicker
                  startDate={startDate}
                  endDate={endDate}
                  onChange={(start, end) => {
                    setStartDate(start);
                    setEndDate(end);
                  }}
                  placeholder="যোগদানের তারিখ ফিল্টার"
                  compact={false}
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label className="text-[11px] font-bold text-slate-600">পদবী</Label>
                    <Select value={filterType} onValueChange={(val) => setFilterType(val || 'সব')}>
                      <SelectTrigger className="w-full h-9 bg-slate-50 border-slate-200 rounded-xl text-xs font-bold">
                        <SelectValue placeholder="সকল পদবী" />
                      </SelectTrigger>
                      <SelectContent className="font-bengali text-xs font-bold">
                        <SelectItem value="সব">সকল পদবী</SelectItem>
                        <SelectItem value="সিভিল ইঞ্জিনিয়ার">সিভিল ইঞ্জিনিয়ার</SelectItem>
                        <SelectItem value="স্ট্রাকচারাল ইঞ্জিনিয়ার">স্ট্রাকচারাল ইঞ্জিনিয়ার</SelectItem>
                        <SelectItem value="ডিপ্লোমা ইঞ্জিনিয়ার">ডিপ্লোমা ইঞ্জিনিয়ার</SelectItem>
                        <SelectItem value="আর্কিটেক্ট">আর্কিটেক্ট</SelectItem>
                        <SelectItem value="কন্ট্রাকটর">কন্ট্রাকটর</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] font-bold text-slate-600">বিভাগ</Label>
                    <Select value={filterDivision} onValueChange={(val) => setFilterDivision(val || 'সব')}>
                      <SelectTrigger className="w-full h-9 bg-slate-50 border-slate-200 rounded-xl text-xs font-bold">
                        <SelectValue placeholder="সকল বিভাগ" />
                      </SelectTrigger>
                      <SelectContent className="font-bengali text-xs font-bold">
                        <SelectItem value="সব">সকল বিভাগ</SelectItem>
                        {Object.keys(bdLocationData).map((div) => (
                          <SelectItem key={div} value={div}>{div}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {(search || startDate || endDate || filterType !== 'সব' || filterDue !== 'সব' || minDue || maxDue || filterDivision !== 'সব') && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleResetFilters}
                    className="w-full h-9 rounded-xl border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold"
                  >
                    <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> ফিল্টার রিসেট করুন
                  </Button>
                )}
              </div>
            )}
          </div>
        )}

        {/* COMPACT & EFFICIENT FILTER CARD (Desktop for Engineer, All sizes for Customer/Supplier) */}
        <Card className={cn('border border-slate-200/80 shadow-xs rounded-2xl sm:rounded-md bg-white p-3 sm:p-4 font-bengali space-y-3', isEngineer && 'hidden sm:block')}>
          {/* Top Row: Search + Date Range + Status Quick Pills + More Filter Toggle */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 sm:gap-3">
            
            {/* Unified Search Box */}
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder={isEngineer ? "ইঞ্জিনিয়ারের নাম, পদবী, মোবাইল, ফার্ম বা কাজের এলাকা দিয়ে খুঁজুন..." : isCustomer ? "কাস্টমার নাম, মোবাইল, বা ইমেইল দিয়ে খুঁজুন..." : "কোম্পানি বা সরবরাহকারীর নাম, ফোন দিয়ে খুঁজুন..."}
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-10 h-10 rounded-md bg-slate-50/80 border-slate-200 text-xs font-bold text-slate-900 focus:bg-white transition-all placeholder:text-slate-400"
              />
              {search && (
                <button 
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Bengali Date Range Filter */}
            <BengaliDateRangePicker
              startDate={startDate}
              endDate={endDate}
              onChange={(start, end) => {
                setStartDate(start);
                setEndDate(end);
              }}
              placeholder="যোগদানের তারিখ ফিল্টার"
              compact={false}
            />

            {/* Quick Status/Due Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
              {[
                { id: 'সব', label: isEngineer ? 'সব ইঞ্জিনিয়ার' : isCustomer ? 'সব কাস্টমার' : 'সব সরবরাহকারী' },
                { id: 'বকেয়া আছে', label: isEngineer ? 'পাওনা আছে' : 'বকেয়া আছে' },
                { id: 'পরিশোধিত', label: 'হিসাব পরিষ্কার' },
              ].map(p => (
                <button
                  key={p.id}
                  onClick={() => setFilterDue(p.id)}
                  className={cn(
                    "px-3.5 py-1.5 rounded-md text-xs font-bold transition-all border whitespace-nowrap",
                    filterDue === p.id
                      ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* More Filters Toggle */}
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsFilterExpanded(!isFilterExpanded)}
                className="h-10 px-3.5 rounded-md border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 flex items-center gap-1.5"
              >
                <Filter className="w-3.5 h-3.5 text-blue-600" />
                <span>আরও ফিল্টার</span>
                {isFilterExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </Button>

              {(search || startDate || endDate || filterType !== 'সব' || filterDue !== 'সব' || minDue || maxDue || filterDivision !== 'সব') && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                  className="h-10 px-2.5 rounded-md text-rose-600 hover:bg-rose-50 font-bold text-xs flex items-center gap-1"
                  title="ফিল্টার রিসেট করুন"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </Button>
              )}
            </div>
          </div>

          {/* Secondary Collapsible Drawer */}
          {isFilterExpanded && (
            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 animate-in fade-in duration-200">
              
              {/* Type Selector */}
              <div className="space-y-1">
                <Label className="text-[11px] font-bold text-slate-600">পদবী / শ্রেণী / ধরন</Label>
                <Select value={filterType} onValueChange={(val) => setFilterType(val || 'সব')}>
                  <SelectTrigger className="w-full h-9 bg-slate-50/50 border-slate-200 rounded-md text-xs font-bold">
                    <SelectValue placeholder="সকল ধরন" />
                  </SelectTrigger>
                  <SelectContent className="font-bengali text-xs font-bold">
                    <SelectItem value="সব">সকল ধরন</SelectItem>
                    {isEngineer ? (
                      <>
                        <SelectItem value="সিভিল ইঞ্জিনিয়ার">সিভিল ইঞ্জিনিয়ার</SelectItem>
                        <SelectItem value="স্ট্রাকচারাল ইঞ্জিনিয়ার">স্ট্রাকচারাল ইঞ্জিনিয়ার</SelectItem>
                        <SelectItem value="ডিপ্লোমা ইঞ্জিনিয়ার">ডিপ্লোমা ইঞ্জিনিয়ার</SelectItem>
                        <SelectItem value="আর্কিটেক্ট">আর্কিটেক্ট / স্থপতি</SelectItem>
                        <SelectItem value="কনসালটেন্ট">কনসালটেন্ট</SelectItem>
                        <SelectItem value="সাইট সুপারভাইজার">সাইট সুপারভাইজার</SelectItem>
                        <SelectItem value="কন্ট্রাকটর">কন্ট্রাকটর / হেড মিস্ত্রি</SelectItem>
                      </>
                    ) : isCustomer ? (
                      <>
                        <SelectItem value="খুচরা গ্রাহক">খুচরা ক্রেতা</SelectItem>
                        <SelectItem value="কন্ট্রাকটর">ঠিকাদার</SelectItem>
                        <SelectItem value="পাইকারি গ্রাহক">পাইকারি</SelectItem>
                      </>
                    ) : (
                      <>
                        <SelectItem value="রড">রড</SelectItem>
                        <SelectItem value="সিমেন্ট">সিমেন্ট</SelectItem>
                        <SelectItem value="রড ও সিমেন্ট">রড ও সিমেন্ট</SelectItem>
                        <SelectItem value="অন্যান্য">অন্যান্য</SelectItem>
                      </>
                    )}
                  </SelectContent>
                </Select>
              </div>

              {/* Division Selector */}
              <div className="space-y-1">
                <Label className="text-[11px] font-bold text-slate-600">বিভাগ</Label>
                <Select value={filterDivision} onValueChange={(val) => setFilterDivision(val || 'সব')}>
                  <SelectTrigger className="w-full h-9 bg-slate-50/50 border-slate-200 rounded-md text-xs font-bold">
                    <SelectValue placeholder="সকল বিভাগ" />
                  </SelectTrigger>
                  <SelectContent className="font-bengali text-xs font-bold">
                    <SelectItem value="সব">সকল বিভাগ</SelectItem>
                    {Object.keys(bdLocationData).map((div) => (
                      <SelectItem key={div} value={div}>{div}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Due Range */}
              <div className="space-y-1">
                <Label className="text-[11px] font-bold text-slate-600">বকেয়া / পাওনার পরিমাণ (৳)</Label>
                <div className="flex items-center gap-1.5">
                  <Input
                    placeholder="সর্বনিম্ন"
                    value={minDue}
                    onChange={e => setMinDue(e.target.value)}
                    className="rounded-md h-9 bg-slate-50/50 border-slate-200 text-xs font-bold"
                  />
                  <span className="text-slate-300 text-xs">-</span>
                  <Input
                    placeholder="সর্বোচ্চ"
                    value={maxDue}
                    onChange={e => setMaxDue(e.target.value)}
                    className="rounded-md h-9 bg-slate-50/50 border-slate-200 text-xs font-bold"
                  />
                </div>
              </div>

            </div>
          )}
        </Card>


        {viewMode === 'card' ? (
          /* CARD GRID VIEW */
          <div className="space-y-4">
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <div key={n} className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs space-y-3 animate-pulse w-full">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-slate-200" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-slate-200 rounded w-3/4" />
                        <div className="h-3 bg-slate-200 rounded w-1/2" />
                      </div>
                    </div>
                    <div className="space-y-2 pt-1">
                      <div className="h-3 bg-slate-200 rounded w-full" />
                      <div className="h-3 bg-slate-200 rounded w-4/5" />
                    </div>
                    <div className="h-10 bg-slate-100 rounded-lg" />
                    <div className="h-8 bg-slate-200 rounded" />
                  </div>
                ))}
              </div>
            ) : filteredCount === 0 ? (
              <Card className="bg-white border border-slate-200/80 rounded-xl shadow-xs p-12 text-center">
                <div className="w-14 h-14 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
                  {isEngineer ? <HardHat className="w-7 h-7" /> : <Users className="w-7 h-7" />}
                </div>
                <h3 className="text-base font-bold text-slate-800 mb-1">কোনো {isEngineer ? 'ইঞ্জিনিয়ারের' : isCustomer ? 'কাস্টমারের' : 'সরবরাহকারীর'} তথ্য পাওয়া যায়নি</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
                  {search || startDate || endDate || filterType !== 'সব' || filterDue !== 'সব' || minDue || maxDue || filterDivision !== 'সব'
                    ? 'আপনার ফিল্টারের শর্ত অনুযায়ী কোনো তথ্য মেলেনি। ফিল্টার রিসেট করে আবার চেষ্টা করুন।'
                    : `এখনই আপনার প্রথম ${isEngineer ? 'ইঞ্জিনিয়ার' : isCustomer ? 'কাস্টমার' : 'সরবরাহকারী'} যোগ করুন।`}
                </p>
                {canModifyData && (
                  <Button onClick={handleOpenAdd} className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer">
                    <Plus className="w-4 h-4 mr-1.5" />
                    নতুন যোগ করুন
                  </Button>
                )}
              </Card>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                {paginatedParties.map((p) => {
                  const isWholesale = p.customerType === 'পাইকারি গ্রাহক';
                  const isContractor = p.customerType === 'কন্ট্রাকটর';
                  const suppType = p.customerType || p.supplyType || 'রড';
                  const engRole = p.customerType || 'সিভিল ইঞ্জিনিয়ার';
                  const profileRoute = isEngineer ? `/engineers/${p.id}` : isCustomer ? `/customers/${p.id}` : `/suppliers/${p.id}`;

                  if (isEngineer) {
                    const hasCommission = (p.rodCommissionRate || 0) > 0 || (p.cementCommissionRate || 0) > 0 || (p.commissionRules && p.commissionRules.length > 0);
                    const dueAmt = Number(p.totalDue || 0);
                    const hasDue = dueAmt > 0;
                    const locText = [p.district, p.division].filter(Boolean)[0] || p.thana || '';
                    const rateSummaryText =
                      p.commissionRules && p.commissionRules.length > 0
                        ? `${toBnDigits(p.commissionRules.length)}টি ব্র্যান্ড নির্ধারিত`
                        : hasCommission
                        ? 'নির্ধারিত'
                        : 'নির্ধারিত নয়';

                    return (
                      <div
                        key={p.id}
                        onClick={() => router.push(profileRoute)}
                        className="group relative bg-white border border-slate-200/80 hover:border-blue-400 rounded-2xl p-4 shadow-2xs hover:shadow-md transition-all duration-200 flex flex-col justify-between cursor-pointer overflow-hidden w-full"
                      >
                        <div className="space-y-3.5">
                          {/* Header: Circular Dark Avatar + Name/Subtitle + Status Pill */}
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="relative shrink-0">
                                <div className="w-11 h-11 rounded-full bg-[#0b172a] text-white font-black text-base flex items-center justify-center overflow-hidden">
                                  {p.photoUrl ? (
                                    /* eslint-disable-next-line @next/next/no-img-element */
                                    <img src={p.photoUrl} alt={p.name} className="w-full h-full object-cover" />
                                  ) : (
                                    <span>{p.name?.charAt(0) || 'ই'}</span>
                                  )}
                                </div>
                                <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" title="সক্রিয়" />
                              </div>

                              <div className="min-w-0">
                                <h3 className="font-black text-slate-900 text-[15px] leading-tight truncate group-hover:text-blue-600 transition-colors">
                                  {p.name}
                                </h3>
                                <p className="text-xs text-slate-500 font-medium truncate mt-0.5">
                                  {engRole}{locText ? ` • ${locText}` : ''}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap',
                                  hasDue
                                    ? 'bg-amber-50 text-amber-700 border-amber-200/70'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
                                )}
                              >
                                <span
                                  className={cn(
                                    'w-1.5 h-1.5 rounded-full',
                                    hasDue ? 'bg-amber-500' : 'bg-emerald-500'
                                  )}
                                />
                                {hasDue ? 'পাওনা রয়েছে' : 'পরিশোধিত'}
                              </span>
                              <div className="hidden sm:block" onClick={(e) => e.stopPropagation()}>
                                <TableRowActionMenu
                                  onView={() => router.push(profileRoute)}
                                  onEdit={() => openEdit(p)}
                                  onDelete={() => handleDelete(p.id)}
                                  canEdit={canModifyData}
                                  canDelete={canModifyData}
                                />
                              </div>
                            </div>
                          </div>

                          {/* 2-Column Clean Gray Info Strip (কমিশন পাওনা | কমিশন রেট) */}
                          <div className="bg-slate-50/90 rounded-xl px-3.5 py-2.5 border border-slate-100 grid grid-cols-2 divide-x divide-slate-200/80">
                            <div className="pr-3 min-w-0">
                              <p className="text-[11px] font-medium text-slate-500 truncate">কমিশন পাওনা</p>
                              <p className="text-sm font-black text-slate-900 mt-0.5 truncate">
                                ৳ {toBnDigits(dueAmt.toLocaleString('en-IN'))}
                              </p>
                            </div>
                            <div className="pl-3 min-w-0">
                              <p className="text-[11px] font-medium text-slate-500 truncate">কমিশন রেট</p>
                              <p className="text-sm font-black text-slate-900 mt-0.5 truncate">
                                {rateSummaryText}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Card Footer Actions */}
                        <div className="pt-3.5 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          {hasDue && canModifyData ? (
                            <>
                              <Button
                                type="button"
                                onClick={() => router.push(`/transactions?type=expense&action=create&party=${p.id}&party_type=engineer`)}
                                className="flex-1 h-10 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Banknote className="w-4 h-4" />
                                <span>কমিশন দিন</span>
                              </Button>
                              <Button
                                type="button"
                                onClick={() => router.push(profileRoute)}
                                variant="outline"
                                className="flex-1 h-10 text-xs font-bold text-blue-700 bg-white hover:bg-blue-50 border-slate-200 rounded-xl flex items-center justify-center cursor-pointer"
                              >
                                প্রোফাইল
                              </Button>
                            </>
                          ) : (
                            <Button
                              type="button"
                              onClick={() => router.push(profileRoute)}
                              variant="outline"
                              className="flex-1 h-10 text-xs font-bold text-blue-700 bg-white hover:bg-blue-50 border-slate-200 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <span>প্রোফাইল ও হিসাব</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </Button>
                          )}

                          <a
                            href={`tel:${p.phone}`}
                            className="h-10 w-10 rounded-xl border border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50 text-blue-600 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                            title="ফোন কল করুন"
                          >
                            <Phone className="w-4 h-4" />
                          </a>

                          {canModifyData && (
                            <button
                              type="button"
                              onClick={() => openPortalPasswordModal(p)}
                              className="hidden sm:flex h-10 w-10 rounded-xl border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 items-center justify-center transition-colors shadow-2xs shrink-0 cursor-pointer"
                              title="পোর্টাল লগইন পাসওয়ার্ড সেট করুন"
                            >
                              <KeyRound className="w-4 h-4" />
                            </button>
                          )}

                          {canModifyData && (
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              className="h-8.5 w-8.5 rounded-xl border border-slate-200 hover:border-amber-400 hover:bg-amber-50 text-slate-700 hover:text-amber-600 flex items-center justify-center transition-colors shadow-2xs shrink-0 cursor-pointer"
                              title="তথ্য সম্পাদনা"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  }

                  /* Default Card Layout for Customers & Suppliers */
                  return (
                    <div
                      key={p.id}
                      onClick={() => router.push(profileRoute)}
                      className="group relative bg-white border border-slate-200/80 hover:border-blue-400 rounded-2xl p-5 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between cursor-pointer overflow-hidden w-full max-w-[320px]"
                    >
                      {/* Top Gradient Accent Line */}
                      <div className={cn(
                        "absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r",
                        isCustomer 
                          ? "from-emerald-500 via-teal-500 to-blue-500"
                          : "from-amber-500 via-orange-500 to-rose-500"
                      )} />

                      <div className="space-y-4">
                        {/* Header: Avatar, Name, Degree/Firm, Actions */}
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="relative shrink-0">
                              <div className="w-13 h-13 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-black text-lg flex items-center justify-center shadow-xs border-2 border-white ring-1 ring-slate-200/80 overflow-hidden">
                                {p.photoUrl ? (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img src={p.photoUrl} alt={p.name} className="w-full h-full object-cover" />
                                ) : (
                                  <span>{p.name?.charAt(0) || 'ক'}</span>
                                )}
                              </div>
                              <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white" title="সক্রিয়" />
                            </div>

                            <div className="min-w-0">
                              <h3 className="font-black text-slate-900 text-sm tracking-tight truncate group-hover:text-blue-600 transition-colors">
                                {p.name}
                              </h3>
                              {p.businessName ? (
                                <p className="text-xs text-slate-500 font-medium flex items-center gap-1 mt-0.5 truncate">
                                  <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                                  <span className="truncate">{p.businessName}</span>
                                </p>
                              ) : (
                                <p className="text-xs text-slate-400 font-medium flex items-center gap-1 mt-0.5 truncate">
                                  <span>{isCustomer ? 'কাস্টমার' : 'সরবরাহকারী'}</span>
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Action Menu (stops propagation) */}
                          <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                            <TableRowActionMenu
                              onView={() => router.push(profileRoute)}
                              onEdit={() => openEdit(p)}
                              onDelete={() => handleDelete(p.id)}
                              canEdit={canModifyData}
                              canDelete={canModifyData}
                            />
                          </div>
                        </div>

                        {/* Badges Row */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {isCustomer ? (
                            <span className={cn(
                              "inline-block font-bold text-[11px] px-2.5 py-0.5 rounded-md border",
                              isContractor
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : isWholesale
                                ? "bg-purple-50 text-purple-700 border-purple-200"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            )}>
                              {isContractor ? 'ঠিকাদার' : isWholesale ? 'পাইকারি' : 'খুচরা ক্রেতা'}
                            </span>
                          ) : (
                            <span className={cn(
                              "inline-block font-bold text-[11px] px-2.5 py-0.5 rounded-md border",
                              suppType === 'সিমেন্ট'
                                ? "bg-cyan-50 text-cyan-700 border-cyan-200"
                                : suppType === 'রড ও সিমেন্ট'
                                ? "bg-purple-50 text-purple-700 border-purple-200"
                                : "bg-amber-50 text-amber-800 border-amber-200"
                            )}>
                              {suppType}
                            </span>
                          )}

                          <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200/60 font-bold text-[10px] px-2 py-0.5 rounded-md ml-auto">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            সক্রিয়
                          </span>
                        </div>

                        {/* Contact & Location Details */}
                        <div className="space-y-1.5 text-xs text-slate-600 bg-slate-50/60 rounded-lg p-2.5 border border-slate-100">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-400 font-medium text-[11px]">মোবাইল:</span>
                            <a
                              href={`tel:${p.phone}`}
                              onClick={(e) => e.stopPropagation()}
                              className="font-bold text-slate-800 hover:text-blue-600 flex items-center gap-1 tracking-wider"
                            >
                              <Phone className="w-3 h-3 text-blue-600" />
                              <span>{toBnDigits(p.phone)}</span>
                            </a>
                          </div>

                          {(p.address || p.district) && (
                            <div className="flex items-start justify-between gap-2 text-[11px]">
                              <span className="text-slate-400 font-medium shrink-0">ঠিকানা:</span>
                              <span className="text-right font-medium text-slate-700 truncate max-w-[190px]">
                                {[p.thana, p.district].filter(Boolean).join(', ') || p.address}
                              </span>
                            </div>
                          )}

                          {p.joinedDate && (
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="text-slate-400 font-medium">যোগদান:</span>
                              <span className="font-medium text-slate-700">{formatBnDate(p.joinedDate, 'dd MMMM yyyy')}</span>
                            </div>
                          )}
                        </div>

                        {/* Financial Balance Banner */}
                        <div className={cn(
                          "p-3 rounded-xl border flex items-center justify-between",
                          (p.advanceBalance || 0) > 0 || (p.totalDue || 0) < 0
                            ? "bg-emerald-50/50 border-emerald-200/70"
                            : (p.totalDue || 0) > 0
                            ? "bg-rose-50/50 border-rose-200/70"
                            : "bg-slate-50/50 border-slate-200/70"
                        )}>
                          <div>
                            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                              {(p.advanceBalance || 0) > 0 || (p.totalDue || 0) < 0 
                                ? 'অগ্রিম জমা' 
                                : (isCustomer ? 'মোট বকেয়া' : 'মোট প্রদেয়')}
                            </p>
                            <p className={cn(
                              "text-base font-black tracking-tight mt-0.5",
                              (p.advanceBalance || 0) > 0 || (p.totalDue || 0) < 0
                                ? "text-emerald-700"
                                : (p.totalDue || 0) > 0
                                ? "text-rose-600"
                                : "text-slate-700"
                            )}>
                              {(p.advanceBalance || 0) > 0
                                ? `৳ ${toBnDigits((p.advanceBalance || 0).toLocaleString('en-IN'))}`
                                : (p.totalDue || 0) < 0
                                ? `৳ ${toBnDigits(Math.abs(p.totalDue || 0).toLocaleString('en-IN'))}`
                                : `৳ ${toBnDigits((p.totalDue || 0).toLocaleString('en-IN'))}`
                              }
                            </p>
                          </div>

                          <div className="text-right">
                            <span className={cn(
                              "text-[10px] font-black px-2 py-0.5 rounded-md",
                              (p.advanceBalance || 0) > 0 || (p.totalDue || 0) < 0
                                ? "bg-emerald-100 text-emerald-800"
                                : (p.totalDue || 0) > 0
                                ? "bg-rose-100 text-rose-800"
                                : "bg-slate-100 text-slate-600"
                            )}>
                              {(p.advanceBalance || 0) > 0 || (p.totalDue || 0) < 0 ? 'অগ্রিম জমা' : (p.totalDue || 0) > 0 ? 'বকেয়া বাকি' : 'পরিশোধিত'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Card Footer: Quick Actions */}
                      <div className="pt-4 mt-4 border-t border-slate-100 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <Button
                          type="button"
                          onClick={() => router.push(profileRoute)}
                          className="flex-1 h-8.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <span>প্রোফাইল ও লেজার</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Button>

                        <a
                          href={`tel:${p.phone}`}
                          className="h-8.5 w-8.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50 text-slate-700 hover:text-blue-600 flex items-center justify-center transition-colors cursor-pointer"
                          title="কল করুন"
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </a>

                        {canModifyData && (
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="h-8.5 w-8.5 rounded-xl border border-slate-200 hover:border-amber-400 hover:bg-amber-50 text-slate-700 hover:text-amber-600 flex items-center justify-center transition-colors cursor-pointer"
                            title="তথ্য সম্পাদনা"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination Footer for Card View */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-xs font-semibold text-slate-500 bg-white border border-slate-200/80 rounded-md p-3 shadow-2xs">
              <div>
                মোট <strong className="text-slate-900 font-bold">{toBnDigits(filteredCount)}</strong> জন {isEngineer ? 'ইঞ্জিনিয়ারের' : isCustomer ? 'কাস্টমারের' : 'সরবরাহকারীর'} মধ্যে {filteredCount === 0 ? '০' : `${toBnDigits(startIndex + 1)} থেকে ${toBnDigits(endIndex)}`} দেখানো হচ্ছে
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <Button 
                  variant="outline" 
                  size="icon" 
                  disabled={validCurrentPage <= 1}
                  onClick={() => setCurrentPage(1)}
                  className="w-7 h-7 rounded-lg border-slate-200 text-xs text-slate-600 disabled:opacity-40"
                  title="প্রথম পেজ"
                >
                  «
                </Button>
                <Button 
                  variant="outline" 
                  size="icon" 
                  disabled={validCurrentPage <= 1}
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  className="w-7 h-7 rounded-lg border-slate-200 text-xs text-slate-600 disabled:opacity-40"
                  title="পূর্ববর্তী পেজ"
                >
                  ‹
                </Button>

                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter(p => p === 1 || p === totalPages || Math.abs(p - validCurrentPage) <= 1)
                  .map((page, idx, arr) => {
                    const prev = arr[idx - 1];
                    const showEllipsis = prev && page - prev > 1;
                    return (
                      <React.Fragment key={page}>
                        {showEllipsis && <span className="text-slate-400 px-1 text-xs">...</span>}
                        <Button
                          variant={validCurrentPage === page ? "default" : "outline"}
                          onClick={() => setCurrentPage(page)}
                          className={cn(
                            "w-7 h-7 rounded-lg text-xs font-bold p-0",
                            validCurrentPage === page
                              ? "bg-blue-600 hover:bg-blue-700 text-white"
                              : "border-slate-200 text-slate-600 hover:bg-slate-100"
                          )}
                        >
                          {toBnDigits(page)}
                        </Button>
                      </React.Fragment>
                    );
                  })}

                <Button 
                  variant="outline" 
                  size="icon" 
                  disabled={validCurrentPage >= totalPages}
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  className="w-7 h-7 rounded-lg border-slate-200 text-xs text-slate-600 disabled:opacity-40"
                  title="পরবর্তী পেজ"
                >
                  ›
                </Button>
                <Button 
                  variant="outline" 
                  size="icon" 
                  disabled={validCurrentPage >= totalPages}
                  onClick={() => setCurrentPage(totalPages)}
                  className="w-7 h-7 rounded-lg border-slate-200 text-xs text-slate-600 disabled:opacity-40"
                  title="শেষ পেজ"
                >
                  »
                </Button>

                <Select 
                  value={String(pageSize)} 
                  onValueChange={(val) => {
                    setPageSize(Number(val));
                    setCurrentPage(1);
                  }}
                >
                  <SelectTrigger className="w-24 h-7 rounded-lg border-slate-200 text-xs font-bold ml-2">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="font-bengali text-xs">
                    <SelectItem value="10">১০ / পেজ</SelectItem>
                    <SelectItem value="25">২৫ / পেজ</SelectItem>
                    <SelectItem value="50">৫০ / পেজ</SelectItem>
                    <SelectItem value="100">১০০ / পেজ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        ) : (
        /* 3. TABLE CONTAINER CARD */
        <Card className="bg-white border border-slate-200/80 rounded-md shadow-xs overflow-hidden">
          <CardContent className="p-3 sm:p-5 space-y-4">
            {/* Mobile Card List (md:hidden) */}
            <div className="md:hidden space-y-2.5">
              {loading ? (
                <div className="text-center py-12 text-slate-400 font-bold text-xs">লোড হচ্ছে...</div>
              ) : parties.length === 0 ? (
                <div className="text-center py-12 text-slate-400 font-bold text-xs">কোনো তথ্য পাওয়া যায়নি</div>
              ) : (
                paginatedParties.map((p) => {
                  const isWholesale = p.customerType === 'পাইকারি গ্রাহক';
                  const isContractor = p.customerType === 'কন্ট্রাকটর';
                  const suppType = p.customerType || p.supplyType || 'রড';
                  const engRole = p.customerType || 'সিভিল ইঞ্জিনিয়ার';
                  const profileRoute = isEngineer ? `/engineers/${p.id}` : isCustomer ? `/customers/${p.id}` : `/suppliers/${p.id}`;

                  return (
                    <div
                      key={p.id}
                      onClick={() => router.push(profileRoute)}
                      className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-2.5 active:scale-[0.99] transition-transform cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 font-bold text-sm flex items-center justify-center border border-blue-200 flex-shrink-0 overflow-hidden">
                            {p.photoUrl ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img src={p.photoUrl} alt="" className="w-full h-full object-cover" />
                            ) : (
                              p.name?.charAt(0) || 'ই'
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-black text-slate-900 text-sm truncate">{p.name}</p>
                            <p className="text-[11px] text-slate-500 font-semibold truncate">
                              {p.phone ? toBnDigits(p.phone) : 'ফোন নেই'}
                              {p.businessName ? ` • ${p.businessName}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 flex-shrink-0" onClick={e => e.stopPropagation()}>
                          <TableRowActionMenu
                            onView={() => router.push(profileRoute)}
                            onEdit={() => openEdit(p)}
                            onDelete={() => handleDelete(p.id)}
                            canEdit={canModifyData}
                            canDelete={canModifyData}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                        <span className="inline-block font-bold text-[11px] px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700">
                          {isEngineer
                            ? engRole
                            : isCustomer
                            ? (isContractor ? 'ঠিকাদার' : isWholesale ? 'পাইকারি' : 'খুচরা ক্রেতা')
                            : suppType}
                        </span>
                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 font-semibold block">
                            {isEngineer ? 'পাওনা / ব্যালেন্স' : 'মোট বকেয়া'}
                          </span>
                          <span className={cn(
                            "font-black text-sm",
                            isEngineer
                              ? "text-emerald-700"
                              : (p.totalDue || 0) < 0 ? "text-emerald-600" : "text-rose-600"
                          )}>
                            {isEngineer
                              ? `৳ ${toBnDigits((p.totalDue || 0).toLocaleString('en-IN'))}`
                              : (p.totalDue || 0) < 0
                                ? `-৳ ${toBnDigits(Math.abs(p.totalDue || 0).toLocaleString('en-IN'))}`
                                : `৳ ${toBnDigits((p.totalDue || 0).toLocaleString('en-IN'))}`
                            }
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Table (hidden md:block) */}
            <div className="hidden md:block border border-slate-200/80 rounded-md overflow-hidden">
              <Table>
                <TableHeader className="bg-slate-50/80 border-b border-slate-200">
                  <TableRow className="text-xs text-slate-700 font-black">
                    <TableHead className="py-3 px-4 text-left font-black text-slate-900 w-12">ক্রমিক</TableHead>
<TableHead className="py-3 px-4 text-left font-black text-slate-900">
                      {isEngineer ? 'ইঞ্জিনিয়ারের নাম ও ডিগ্রি' : isCustomer ? 'কাস্টমারের নাম' : 'কোম্পানি / সরবরাহকারী'}
                    </TableHead>
                    <TableHead className="py-3 px-4 text-left font-black text-slate-900">মোবাইল নম্বর</TableHead>
                    <TableHead className="py-3 px-4 text-left font-black text-slate-900">
                      {isEngineer ? 'পদবী / ক্যাটাগরি' : isCustomer ? 'গ্রুপ' : 'সরবরাহের ধরন'}
                    </TableHead>
                    <TableHead className="py-3 px-4 text-right font-black text-slate-900">
                      {isEngineer ? 'মোট পাওনা / ব্যালেন্স' : 'মোট বকেয়া'}
                    </TableHead>
                    <TableHead className="py-3 px-4 text-left font-black text-slate-900">যুক্ত হওয়ার তারিখ</TableHead>
                    <TableHead className="py-3 px-4 text-center font-black text-slate-900">স্ট্যাটাস</TableHead>
                    <TableHead className="py-3 px-4 text-center font-black text-slate-900">অ্যাকশন</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="text-xs font-bold text-slate-800 divide-y divide-slate-100">
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-12 text-slate-400 font-bold">
                        লোড হচ্ছে...
                      </TableCell>
                    </TableRow>
                  ) : filteredCount === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-12 text-slate-400 font-bold">
                        কোনো তথ্য পাওয়া যায়নি
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedParties.map((p, idx) => {
                      const isWholesale = p.customerType === 'পাইকারি গ্রাহক';
                      const isContractor = p.customerType === 'কন্ট্রাকটর';
                      const suppType = p.customerType || p.supplyType || 'রড';
                      const engRole = p.customerType || 'সিভিল ইঞ্জিনিয়ার';
                      const profileRoute = isEngineer ? `/engineers/${p.id}` : isCustomer ? `/customers/${p.id}` : `/suppliers/${p.id}`;

                      return (
                        <TableRow
                          key={p.id}
                          onClick={() => router.push(profileRoute)}
                          className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                        >
                          <TableCell className="py-3.5 px-4 text-left text-slate-500 font-mono font-bold">
                            {toBnDigits(String(startIndex + idx + 1).padStart(2, '0'))}
                          </TableCell>

                          <TableCell className="py-3.5 px-4 text-left">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 font-bold text-xs flex items-center justify-center border border-blue-200 flex-shrink-0">
                                {p.photoUrl ? (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img src={p.photoUrl} alt="" className="w-full h-full rounded-full object-cover" />
                                ) : (
                                  p.name?.charAt(0) || 'ই'
                                )}
                              </div>
                              <div>
                                <p className="font-bold text-slate-900 text-xs">{p.name}</p>
                                <p className="text-[11px] text-slate-400 font-medium">{p.businessName ? `${p.businessName} • ` : ''}{p.email ? p.email : (p.phone ? toBnDigits(p.phone) : '')}</p>
                              </div>
                            </div>
                          </TableCell>

                          <TableCell className="py-3.5 px-4 text-left text-slate-700 font-medium">
                            {toBnDigits(p.phone)}
                          </TableCell>

                          <TableCell className="py-3.5 px-4 text-left">
                            {isEngineer ? (
                              <div className="space-y-1">
                                <span className={cn(
                                  "inline-block font-bold text-[11px] px-3 py-0.5 rounded-md",
                                  engRole.includes('আর্কিটেক্ট')
                                    ? "bg-purple-100/80 text-purple-700"
                                    : engRole.includes('স্ট্রাকচারাল')
                                    ? "bg-amber-100/80 text-amber-800"
                                    : engRole.includes('ডিপ্লোমা')
                                    ? "bg-cyan-100/80 text-cyan-700"
                                    : "bg-blue-100/80 text-blue-700"
                                )}>
                                  {engRole}
                                </span>
                                {((p.rodCommissionRate || 0) > 0 || (p.cementCommissionRate || 0) > 0 || (p.commissionRules && p.commissionRules.length > 0)) && (
                                  <div className="text-[10px] text-emerald-800 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 inline-flex flex-wrap gap-1">
                                    {p.rodCommissionRate ? <span>রড: ৳{toBnDigits(p.rodCommissionRate)}/কেজি</span> : null}
                                    {p.cementCommissionRate ? <span>সিমেন্ট: ৳{toBnDigits(p.cementCommissionRate)}/বস্তা</span> : null}
                                    {p.commissionRules && p.commissionRules.length > 0 ? (
                                      <span className="text-orange-700">• {toBnDigits(p.commissionRules.length)} ব্র্যান্ড রেট</span>
                                    ) : null}
                                  </div>
                                )}
                              </div>
                            ) : isCustomer ? (
                              <span className={cn(
                                "inline-block font-bold text-[11px] px-3 py-0.5 rounded-md",
                                isContractor
                                  ? "bg-blue-100/80 text-blue-700"
                                  : isWholesale
                                  ? "bg-purple-100/80 text-purple-700"
                                  : "bg-emerald-100/80 text-emerald-700"
                              )}>
                                {isContractor ? 'ঠিকাদার' : isWholesale ? 'পাইকারি' : 'খুচরা ক্রেতা'}
                              </span>
                            ) : (
                              <span className={cn(
                                "inline-block font-bold text-[11px] px-3 py-0.5 rounded-md",
                                suppType === 'সিমেন্ট'
                                  ? "bg-cyan-100/80 text-cyan-700"
                                  : suppType === 'রড ও সিমেন্ট'
                                  ? "bg-purple-100/80 text-purple-700"
                                  : suppType === 'অন্যান্য'
                                  ? "bg-slate-100/80 text-slate-700"
                                  : "bg-amber-100/80 text-amber-800"
                              )}>
                                {suppType}
                              </span>
                            )}
                          </TableCell>

                          <TableCell className={cn(
                            "py-3.5 px-4 text-right font-black",
                            isEngineer 
                              ? "text-emerald-700" 
                              : (p.totalDue || 0) < 0 ? "text-emerald-600" : "text-rose-600"
                          )}>
                            {isEngineer
                              ? `৳ ${toBnDigits((p.totalDue || 0).toLocaleString('en-IN'))}`
                              : (p.totalDue || 0) < 0
                                ? `-৳ ${toBnDigits(Math.abs(p.totalDue || 0).toLocaleString('en-IN'))}`
                                : `৳ ${toBnDigits((p.totalDue || 0).toLocaleString('en-IN'))}`
                            }
                          </TableCell>

                          <TableCell className="py-3.5 px-4 text-left">
                            <p className="text-slate-700 font-medium text-[11px]">{p.joinedDate ? formatBnDate(p.joinedDate, 'dd MMMM yyyy') : '—'}</p>
                          </TableCell>

                          <TableCell className="py-3.5 px-4 text-center">
                            <span className="inline-flex items-center gap-1 bg-emerald-100/80 text-emerald-700 font-bold text-[11px] px-2.5 py-0.5 rounded-md">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                              সক্রিয়
                            </span>
                          </TableCell>

                          <TableCell className="py-3.5 px-4 text-right" onClick={e => e.stopPropagation()}>
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {isEngineer && canModifyData && (
                                <button
                                  type="button"
                                  onClick={() => openPortalPasswordModal(p)}
                                  className="h-8 w-8 rounded-lg border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 flex items-center justify-center transition-colors cursor-pointer"
                                  title="পোর্টাল লগইন পাসওয়ার্ড সেট করুন"
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <TableRowActionMenu
                                onView={() => router.push(profileRoute)}
                                onEdit={() => openEdit(p)}
                                onDelete={() => handleDelete(p.id)}
                                canEdit={canModifyData}
                                canDelete={canModifyData}
                              />
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-xs font-semibold text-slate-500">
              <div>
                মোট <strong className="text-slate-900 font-bold">{toBnDigits(filteredCount)}</strong> জন {isEngineer ? 'ইঞ্জিনিয়ারের' : isCustomer ? 'কাস্টমারের' : 'সরবরাহকারীর'} মধ্যে {filteredCount === 0 ? '০' : `${toBnDigits(startIndex + 1)} থেকে ${toBnDigits(endIndex)}`} দেখানো হচ্ছে
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <Button 
                  variant="outline" 
                  size="icon" 
                  disabled={validCurrentPage <= 1}
                  onClick={() => setCurrentPage(1)}
                  className="w-7 h-7 rounded-lg border-slate-200 text-xs text-slate-600 disabled:opacity-40"
                  title="প্রথম পেজ"
                >
                  «
                </Button>
                <Button 
                  variant="outline" 
                  size="icon" 
                  disabled={validCurrentPage <= 1}
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  className="w-7 h-7 rounded-lg border-slate-200 text-xs text-slate-600 disabled:opacity-40"
                  title="পূর্ববর্তী পেজ"
                >
                  ‹
                </Button>

                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter(p => p === 1 || p === totalPages || Math.abs(p - validCurrentPage) <= 1)
                  .map((page, idx, arr) => {
                    const prev = arr[idx - 1];
                    const showEllipsis = prev && page - prev > 1;
                    return (
                      <React.Fragment key={page}>
                        {showEllipsis && <span className="text-slate-400 px-1 text-xs">...</span>}
                        <Button
                          variant={validCurrentPage === page ? "default" : "outline"}
                          onClick={() => setCurrentPage(page)}
                          className={cn(
                            "w-7 h-7 rounded-lg text-xs font-bold p-0",
                            validCurrentPage === page
                              ? "bg-blue-600 hover:bg-blue-700 text-white"
                              : "border-slate-200 text-slate-600 hover:bg-slate-100"
                          )}
                        >
                          {toBnDigits(page)}
                        </Button>
                      </React.Fragment>
                    );
                  })}

                <Button 
                  variant="outline" 
                  size="icon" 
                  disabled={validCurrentPage >= totalPages}
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  className="w-7 h-7 rounded-lg border-slate-200 text-xs text-slate-600 disabled:opacity-40"
                  title="পরবর্তী পেজ"
                >
                  ›
                </Button>
                <Button 
                  variant="outline" 
                  size="icon" 
                  disabled={validCurrentPage >= totalPages}
                  onClick={() => setCurrentPage(totalPages)}
                  className="w-7 h-7 rounded-lg border-slate-200 text-xs text-slate-600 disabled:opacity-40"
                  title="শেষ পেজ"
                >
                  »
                </Button>

                <Select 
                  value={String(pageSize)} 
                  onValueChange={(val) => {
                    setPageSize(Number(val));
                    setCurrentPage(1);
                  }}
                >
                  <SelectTrigger className="w-24 h-7 rounded-lg border-slate-200 text-xs font-bold ml-2">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="font-bengali text-xs">
                    <SelectItem value="10">১০ / পেজ</SelectItem>
                    <SelectItem value="25">২৫ / পেজ</SelectItem>
                    <SelectItem value="50">৫০ / পেজ</SelectItem>
                    <SelectItem value="100">১০০ / পেজ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

          </CardContent>
        </Card>
        )}
      </div>
      ) : (
        /* CREATE / EDIT IN-PAGE VIEW (Direct Page View, Framed Container) */
        <div className="space-y-4 animate-in fade-in duration-300 font-bengali">
          <div className="w-full bg-slate-100 border-2 border-slate-300 shadow-xl rounded-md overflow-hidden flex flex-col min-h-[calc(100vh-100px)]">
            
            {/* FRAME TOP HEADER BAR */}
            <div className="bg-white border-b border-slate-300 px-6 py-3.5 flex items-center justify-between shadow-xs flex-shrink-0">
              <div className="flex items-center gap-3">
                <Button 
                  variant="ghost"
                  size="icon"
                  onClick={() => { setIsAddOpen(false); resetForm(); }}
                  className="w-9 h-9 rounded-md bg-blue-100 hover:bg-blue-200 text-blue-700 font-bold shadow-xs flex-shrink-0 transition-colors"
                  title="তালিকায় ফিরে যান"
                >
                  <ArrowLeft className="w-5 h-5" />
                </Button>
                <div>
                  <span className="text-[10px] font-black tracking-widest text-blue-600 uppercase block">
                    {isEngineer ? 'ইঞ্জিনিয়ার ব্যবস্থাপনা' : isCustomer ? 'কাস্টমার ব্যবস্থাপনা' : 'সরবরাহকারী ব্যবস্থাপনা'}
                  </span>
                  <h1 className="text-lg font-black text-slate-900 tracking-tight leading-none">
                    {editing
                      ? isEngineer ? 'ইঞ্জিনিয়ারের তথ্য সম্পাদনা করুন' : isCustomer ? 'গ্রাহকের তথ্য সম্পাদনা করুন' : 'সরবরাহকারীর তথ্য সম্পাদনা করুন'
                      : isEngineer ? 'নতুন ইঞ্জিনিয়ার নিবন্ধন করুন' : isCustomer ? 'নতুন গ্রাহক যোগ করুন' : 'নতুন কোম্পানি / সরবরাহকারী যোগ করুন'}
                  </h1>
                </div>
              </div>

              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => { setIsAddOpen(false); resetForm(); }}
                className="h-9 w-9 rounded-md hover:bg-rose-50 hover:text-rose-600 text-slate-500 transition-colors"
                title="বন্ধ করুন"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>

            {/* MAIN FORM GRID INSIDE FRAME */}
            <form onSubmit={handleSubmit} className="p-4 md:p-6 w-full space-y-6 flex-1 overflow-y-auto font-bengali">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* --- LEFT COLUMN (WIDE ~75%) --- */}
                <div className="lg:col-span-9 space-y-5">
                  
                  {/* STEP 1: ❶ প্রাথমিক ও পেশাগত তথ্য */}
                  <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                    <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                      <span className="w-6 h-6 rounded-md bg-blue-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                        ১
                      </span>
                      <h2 className="text-sm font-black text-slate-900 tracking-wide">
                        {isEngineer ? 'প্রাথমিক ও পেশাগত তথ্য' : 'প্রাথমিক তথ্য'}
                      </h2>
                    </div>

                    <div className={cn("grid grid-cols-1 gap-3 text-xs font-bold text-slate-700", (isCustomer || isEngineer) ? "md:grid-cols-3" : "md:grid-cols-2")}>
                      <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-700">
                          {isEngineer ? 'ইঞ্জিনিয়ারের পুরো নাম' : isCustomer ? 'গ্রাহকের নাম' : 'কোম্পানি / প্রতিনিধির নাম'} <span className="text-rose-500">*</span>
                        </Label>
                        <Input
                          required
                          value={formData.name}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          placeholder=""
                          className="rounded-xl h-10 bg-white border-slate-200 font-bold"
                        />
                      </div>

                      {(isCustomer || isEngineer) && (
                        <div className="space-y-1">
                          <Label className="text-xs font-bold text-slate-700">
                            {isEngineer ? 'ফার্ম / কনস্ট্রাকশন কোম্পানি / অফিসের নাম' : 'ব্যবসা / প্রতিষ্ঠানের নাম'} <span className="text-xs font-normal text-slate-400">(ঐচ্ছিক)</span>
                          </Label>
                          <Input
                            value={formData.businessName}
                            onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                            placeholder=""
                            className="rounded-xl h-10 bg-white border-slate-200 font-bold"
                          />
                        </div>
                      )}

                      <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-700">
                          {isEngineer ? 'পদবী / ক্যাটাগরি' : isCustomer ? 'গ্রাহকের ধরন (ঐচ্ছিক)' : 'সরবরাহের ধরন / ক্যাটাগরি (ঐচ্ছিক)'}
                        </Label>
                        <Select
                          value={formData.customerType}
                          onValueChange={(val: string | null) =>
                            setFormData({ ...formData, customerType: val || (isEngineer ? 'সিভিল ইঞ্জিনিয়ার' : isCustomer ? 'খুচরা গ্রাহক' : 'রড') })
                          }
                        >
                          <SelectTrigger className="rounded-xl h-10 bg-white border-slate-200 font-bold">
                            <SelectValue placeholder="" />
                          </SelectTrigger>
                          <SelectContent className="font-bengali text-xs">
                            {isEngineer ? (
                              <>
                                <SelectItem value="সিভিল ইঞ্জিনিয়ার">📐 সিভিল ইঞ্জিনিয়ার</SelectItem>
                                <SelectItem value="স্ট্রাকচারাল ইঞ্জিনিয়ার">🏛️ স্ট্রাকচারাল ইঞ্জিনিয়ার</SelectItem>
                                <SelectItem value="ডিপ্লোমা ইঞ্জিনিয়ার">🏗️ ডিপ্লোমা ইঞ্জিনিয়ার</SelectItem>
                                <SelectItem value="আর্কিটেক্ট">🎨 আর্কিটেক্ট / স্থপতি</SelectItem>
                                <SelectItem value="কনসালটেন্ট">💼 কনসালটেন্ট</SelectItem>
                                <SelectItem value="সাইট সুপারভাইজার">👷‍♂️ সাইট সুপারভাইজার</SelectItem>
                                <SelectItem value="কন্ট্রাকটর">🛠️ ঠিকাদার / হেড মিস্ত্রি</SelectItem>
                              </>
                            ) : isCustomer ? (
                              <>
                                <SelectItem value="খুচরা গ্রাহক">খুচরা গ্রাহক</SelectItem>
                                <SelectItem value="পাইকারি গ্রাহক">পাইকারি গ্রাহক</SelectItem>
                                <SelectItem value="কন্ট্রাকটর">কন্ট্রাকটর / ডেভেলপার</SelectItem>
                              </>
                            ) : (
                              <>
                                <SelectItem value="রড">🧱 রড সরবরাহকারী</SelectItem>
                                <SelectItem value="সিমেন্ট">🏗️ সিমেন্ট সরবরাহকারী</SelectItem>
                                <SelectItem value="রড ও সিমেন্ট">🏢 রড ও সিমেন্ট সরবরাহকারী</SelectItem>
                                <SelectItem value="অন্যান্য">📦 সাধারণ / অন্যান্য সরবরাহকারী</SelectItem>
                              </>
                            )}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-bold text-slate-700 pt-1">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-bold text-slate-700">
                            মোবাইল নম্বর <span className="text-rose-500">*</span>
                          </Label>
                          <button
                            type="button"
                            onClick={() => setFormData((prev) => ({ ...prev, altPhone: prev.altPhone ? '' : '01' }))}
                            className="text-[11px] font-bold text-orange-600 hover:underline flex items-center gap-1"
                          >
                            + অতিরিক্ত নম্বর
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div className="relative">
                            <Phone className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                            <Input
                              required
                              value={formData.phone}
                              maxLength={11}
                              onChange={(e) => {
                                const val = toBnDigits(e.target.value).replace(/[^০-৯]/g, '').slice(0, 11);
                                setFormData({ ...formData, phone: val });
                              }}
                              placeholder="০১৭১..."
                              className="rounded-xl h-10 bg-white border-slate-200 pr-9 font-bold font-bengali text-sm tracking-wide"
                            />
                          </div>
                          {formData.altPhone !== undefined && (
                            <div className="relative">
                              <Phone className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                              <Input
                                value={formData.altPhone}
                                maxLength={11}
                                onChange={(e) => {
                                  const val = toBnDigits(e.target.value).replace(/[^০-৯]/g, '').slice(0, 11);
                                  setFormData({ ...formData, altPhone: val });
                                }}
                                placeholder="০১৭১..."
                                className="rounded-xl h-10 bg-white border-slate-200 pr-9 font-bold font-bengali text-sm tracking-wide"
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-700">
                          {isEngineer ? 'ইমেইল ঠিকানা (পোর্টাল লগইনের জন্য)' : 'ইমেইল ঠিকানা (ঐচ্ছিক)'}
                        </Label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                          <Input
                            type="email"
                            value={formData.email}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            placeholder={isEngineer ? 'engineer@gmail.com' : ''}
                            className="rounded-xl h-10 bg-white border-slate-200 pr-9 font-bold"
                          />
                        </div>
                      </div>

                      {isEngineer && (
                        <div className="space-y-1">
                          <Label className="text-xs font-bold text-slate-700">
                            পোর্টাল লগইন পাসওয়ার্ড (ম্যানুয়াল — ঐচ্ছিক)
                          </Label>
                          <div className="relative">
                            <Input
                              type={showFormPortalPwd ? 'text' : 'password'}
                              value={formData.portalPassword}
                              onChange={(e) => setFormData({ ...formData, portalPassword: e.target.value })}
                              placeholder="ন্যূনতম ৬ অক্ষর (যেমন: 123456)"
                              className="rounded-xl h-10 bg-white border-slate-200 pr-10 font-bold"
                            />
                            <button
                              type="button"
                              onClick={() => setShowFormPortalPwd((v) => !v)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                              title={showFormPortalPwd ? 'লুকান' : 'দেখুন'}
                            >
                              {showFormPortalPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-500 font-medium">
                            কোনো ইমেইল বা SMS যাবে না — আপনি পাসওয়ার্ড সেট করে সরাসরি ইঞ্জিনিয়ারকে দিতে পারবেন।
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* STEP 2: ❷ ঠিকানা ও প্রজেক্ট তথ্য */}
                  <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                    <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                      <span className="w-6 h-6 rounded-full bg-orange-500 text-white font-black text-xs flex items-center justify-center shadow-xs">
                        ২
                      </span>
                      <h2 className="text-sm font-black text-slate-900 tracking-wide">
                        {isEngineer ? 'ঠিকানা ও চলমান সাইট / প্রজেক্টের তথ্য' : 'ঠিকানা ও অবস্থান তথ্য (ঐচ্ছিক)'}
                      </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-bold text-slate-700">
                      <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-700">
                          দেশ
                        </Label>
                        <Select
                          value={formData.country}
                          onValueChange={(val: string | null) =>
                            setFormData({ ...formData, country: val || 'বাংলাদেশ' })
                          }
                        >
                          <SelectTrigger className="rounded-xl h-10 bg-white border-slate-200 font-bold">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="font-bengali text-xs">
                            <SelectItem value="বাংলাদেশ">বাংলাদেশ</SelectItem>
                            <SelectItem value="আন্তর্জাতিক">আন্তর্জাতিক</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-700">
                          বিভাগ
                        </Label>
                        <Select
                          value={formData.division}
                          onValueChange={(val: string | null) => {
                            const newDiv = val || 'ঢাকা';
                            const divObj = bdLocationData.find(d => d.name === newDiv);
                            const firstDist = newDiv === 'ঢাকা'
                              ? (divObj?.districts.find(d => d.name === 'গোপালগঞ্জ')?.name || divObj?.districts[0]?.name || '')
                              : (divObj && divObj.districts.length > 0 ? divObj.districts[0].name : '');
                            const distObj = divObj?.districts.find(d => d.name === firstDist);
                            const firstThana = distObj && distObj.thanas.length > 0 ? distObj.thanas[0] : '';
                            setFormData({
                              ...formData,
                              division: newDiv,
                              district: firstDist,
                              thana: firstThana
                            });
                          }}
                        >
                          <SelectTrigger className="rounded-xl h-10 bg-white border-slate-200 font-bold">
                            <SelectValue placeholder="বিভাগ নির্বাচন করুন" />
                          </SelectTrigger>
                          <SelectContent className="font-bengali text-xs">
                            {bdLocationData.map((d) => (
                              <SelectItem key={d.name} value={d.name}>
                                {d.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-700">জেলা</Label>
                        <Select
                          value={formData.district}
                          onValueChange={(val: string | null) => {
                            const newDist = val || '';
                            const distObj = availableDistricts.find(d => d.name === newDist);
                            const firstThana = distObj && distObj.thanas.length > 0 ? distObj.thanas[0] : '';
                            setFormData({
                              ...formData,
                              district: newDist,
                              thana: firstThana
                            });
                          }}
                        >
                          <SelectTrigger className="rounded-xl h-10 bg-white border-slate-200 font-bold">
                            <SelectValue placeholder="জেলা নির্বাচন করুন" />
                          </SelectTrigger>
                          <SelectContent className="font-bengali text-xs">
                            {availableDistricts.map((dst) => (
                              <SelectItem key={dst.name} value={dst.name}>
                                {dst.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs font-bold text-slate-700">
                      <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-700">উপজেলা / থানা</Label>
                        <Select
                          value={formData.thana}
                          onValueChange={(val: string | null) => setFormData({ ...formData, thana: val || '' })}
                        >
                          <SelectTrigger className="rounded-xl h-10 bg-white border-slate-200 font-bold">
                            <SelectValue placeholder="থানা নির্বাচন করুন" />
                          </SelectTrigger>
                          <SelectContent className="font-bengali text-xs">
                            {availableThanas.map((th) => (
                              <SelectItem key={th} value={th}>
                                {th}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="md:col-span-2 space-y-1">
                        <Label className="text-xs font-bold text-slate-700">
                          {isEngineer ? 'বিস্তারিত চেম্বার / অফিসের ঠিকানা' : 'বিস্তারিত ঠিকানা (বিল্ডিং / রোড / এলাকা)'}
                        </Label>
                        <Input
                          value={formData.address}
                          onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                          placeholder=""
                          className="rounded-xl h-10 bg-white border-slate-200 font-bold"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-700">পোস্ট কোড</Label>
                        <Input
                          value={formData.postcode}
                          onChange={(e) => setFormData({ ...formData, postcode: e.target.value })}
                          placeholder=""
                          className="rounded-xl h-10 bg-white border-slate-200 font-bold"
                        />
                      </div>
                    </div>
                  </div>

                  {/* STEP 3: ❸ আর্থিক পলিসি, কমিশন ও পরিচয়পত্র */}
                  <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                    <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                      <span className="w-6 h-6 rounded-md bg-blue-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                        ৩
                      </span>
                      <h2 className="text-sm font-black text-slate-900 tracking-wide">
                        {isEngineer ? 'কমিশন পলিসি, আইডি ও হিসাবের শর্তাবলী' : 'আর্থিক পলিসি ও পরিচয়পত্র'}
                      </h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-bold text-slate-700">
                      <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-700">পরিচয়পত্রের ধরন</Label>
                        <Select
                          value={formData.idType}
                          onValueChange={(val: string | null) => setFormData({ ...formData, idType: val || (isEngineer ? 'IEB মেম্বারশিপ' : 'জাতীয় পরিচয়পত্র') })}
                        >
                          <SelectTrigger className="rounded-xl h-10 bg-white border-slate-200 font-bold">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="font-bengali text-xs">
                            {isEngineer ? (
                              <>
                                <SelectItem value="IEB মেম্বারশিপ">IEB মেম্বারশিপ কার্ড</SelectItem>
                                <SelectItem value="রাজউক লাইসেন্স">রাজউক লাইসেন্স</SelectItem>
                                <SelectItem value="জাতীয় পরিচয়পত্র">জাতীয় পরিচয়পত্র (এনআইডি)</SelectItem>
                                <SelectItem value="ট্রেড লাইসেন্স">ট্রেড লাইসেন্স</SelectItem>
                                <SelectItem value="পাসপোর্ট">পাসপোর্ট</SelectItem>
                                <SelectItem value="অন্যান্য">অন্যান্য পরিচয়পত্র</SelectItem>
                              </>
                            ) : (
                              <>
                                <SelectItem value="জাতীয় পরিচয়পত্র">জাতীয় পরিচয়পত্র (এনআইডি)</SelectItem>
                                <SelectItem value="ট্রেড লাইসেন্স">ট্রেড লাইসেন্স</SelectItem>
                                <SelectItem value="পাসপোর্ট">পাসপোর্ট</SelectItem>
                                <SelectItem value="জন্ম নিবন্ধন">জন্ম নিবন্ধন</SelectItem>
                                <SelectItem value="অন্যান্য">অন্যান্য পরিচয়পত্র</SelectItem>
                              </>
                            )}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-700">
                          {isEngineer ? 'মেম্বারশিপ / লাইসেন্স / এনআইডি নম্বর' : 'পরিচয়পত্র / লাইসেন্স নম্বর'}
                        </Label>
                        <Input
                          value={formData.nid}
                          onChange={(e) => setFormData({ ...formData, nid: e.target.value })}
                          placeholder=""
                          className="rounded-xl h-10 bg-white border-slate-200 font-bold"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-700">ই-টিন (টিন) নম্বর</Label>
                        <Input
                          value={formData.tinNumber}
                          onChange={(e) => setFormData({ ...formData, tinNumber: e.target.value })}
                          placeholder=""
                          className="rounded-xl h-10 bg-white border-slate-200 font-bold"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs font-bold text-slate-700 pt-1">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-bold text-slate-700">
                            {isEngineer ? 'প্রারম্ভিক কমিশন (৳)' : 'প্রারম্ভিক ব্যালেন্স (৳)'}
                          </Label>
                          {!isEngineer && (
                            <div className="flex items-center gap-2 text-[10px] font-bold">
                              <label className="flex items-center gap-1 cursor-pointer">
                                <input 
                                  type="radio" 
                                  name="opBalType" 
                                  checked={formData.openingBalanceType === 'due'} 
                                  onChange={() => setFormData({ ...formData, openingBalanceType: 'due' })} 
                                  className="accent-rose-600" 
                                />
                                <span className={formData.openingBalanceType === 'due' ? 'text-rose-600 font-black' : 'text-slate-400'}>বকেয়া</span>
                              </label>
                              <label className="flex items-center gap-1 cursor-pointer">
                                <input 
                                  type="radio" 
                                  name="opBalType" 
                                  checked={formData.openingBalanceType === 'advance'} 
                                  onChange={() => setFormData({ ...formData, openingBalanceType: 'advance' })} 
                                  className="accent-emerald-600" 
                                />
                                <span className={formData.openingBalanceType === 'advance' ? 'text-emerald-600 font-black' : 'text-slate-400'}>অগ্রিম</span>
                              </label>
                            </div>
                          )}
                        </div>
                        <Input
                          type="text"
                          inputMode="decimal"
                          value={formData.openingBalance ?? ''}
                          onChange={(e) =>
                            setFormData({ ...formData, openingBalance: e.target.value })
                          }
                          placeholder="০.০০"
                          className={cn(
                            "rounded-xl h-10 bg-white border-slate-200 font-black transition-colors",
                            formData.openingBalanceType === 'advance' ? "text-emerald-600 focus:border-emerald-500" : "text-rose-600 focus:border-rose-500"
                          )}
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-700">
                          {isEngineer ? 'সর্বোচ্চ পাওনা লিমিট (৳)' : 'বাকি বা ঋণের সীমা (৳)'}
                        </Label>
                        <Input
                          type="text"
                          inputMode="decimal"
                          value={formData.creditLimit ?? ''}
                          onChange={(e) =>
                            setFormData({ ...formData, creditLimit: e.target.value })
                          }
                          placeholder=""
                          className="rounded-xl h-10 bg-white border-slate-200 font-bold"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-700">
                          {isEngineer ? 'রেফারেল কমিশন হার (%)' : 'স্পেশাল কমিশন / ছাড় (%)'}
                        </Label>
                        <Input
                          type="text"
                          inputMode="decimal"
                          value={formData.discountPercent ?? ''}
                          onChange={(e) =>
                            setFormData({ ...formData, discountPercent: e.target.value })
                          }
                          placeholder=""
                          className="rounded-xl h-10 bg-white border-slate-200 font-bold"
                        />
                      </div>

                      {/* Pure Bengali Date Selector */}
                      <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-700">যুক্ত হওয়ার তারিখ</Label>
                        <BengaliDatePicker
                          value={formData.joinedDate}
                          onChange={(val) => setFormData({ ...formData, joinedDate: val })}
                          placeholder=""
                          className="w-full"
                        />
                      </div>
                    </div>

                    {/* Engineer Specific Rod & Cement Commission Per-Unit Inputs */}
                    {isEngineer && (
                      <div className="p-4 bg-orange-50/80 border border-orange-200 rounded-2xl space-y-4">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center font-bold text-base shrink-0">
                            👷‍♂️
                          </div>
                          <div>
                            <h4 className="text-xs font-black text-orange-950">পণ্যভিত্তিক বিক্রয় কমিশন রেট (ব্র্যান্ড ও ক্যাটাগরি অনুযায়ী)</h4>
                            <p className="text-[11px] text-orange-700 font-semibold">
                              প্রতিটি সিমেন্ট ও রডের ব্র্যান্ড এবং ক্যাটাগরির জন্য আলাদা আলাদা কমিশন রেট নির্ধারণ করে দিন।
                            </p>
                          </div>
                        </div>

                        {/* Brand & Category Specific Cement Rates (Strictly from Stock) */}
                        <div className="bg-white rounded-xl border border-sky-200 p-3 space-y-2.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div>
                              <h5 className="text-xs font-black text-sky-950">🧱 স্টকের সিমেন্ট ব্র্যান্ড ও ক্যাটাগরি রেট (৳ / বস্তা)</h5>
                              <p className="text-[10px] text-slate-500 font-medium">আপনার স্টকে থাকা সিমেন্ট ব্র্যান্ড ও ক্যাটাগরি অনুযায়ী আলাদা কমিশন নির্ধারণ করুন</p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handlePopulateInventoryCommissionRows('cement')}
                                className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[10px] font-bold transition-colors cursor-pointer"
                              >
                                স্টক থেকে সব লোড
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAddCommissionRuleRow('cement')}
                                disabled={inventoryCommissionCatalog.cementBrands.length === 0}
                                className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <Plus className="w-3 h-3" /> যোগ করুন
                              </button>
                            </div>
                          </div>

                          {inventoryCommissionCatalog.cementBrands.length === 0 ? (
                            <p className="text-[11px] text-slate-400 italic py-2 text-center bg-slate-50 rounded-lg border border-dashed border-slate-200">
                              স্টকে এখনো কোনো সিমেন্ট পণ্য যোগ করা নেই
                            </p>
                          ) : commissionRuleRows.filter(r => r.productType === 'cement').length === 0 ? (
                            <p className="text-[11px] text-slate-400 italic py-2 text-center bg-slate-50 rounded-lg border border-dashed border-slate-200">
                              কোনো সিমেন্ট রেট যোগ করা হয়নি — &quot;স্টক থেকে সব লোড&quot; বা &quot;+ যোগ করুন&quot; ক্লিক করুন
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {commissionRuleRows.filter(r => r.productType === 'cement').map((row) => {
                                const cementBrandOptions = Array.from(new Set([
                                  ...inventoryCommissionCatalog.cementBrands,
                                  ...(row.brand ? [row.brand] : [])
                                ]));
                                const brandSpecificCats = row.brand && inventoryCommissionCatalog.cementCategoriesByBrand[row.brand]
                                  ? inventoryCommissionCatalog.cementCategoriesByBrand[row.brand]
                                  : inventoryCommissionCatalog.cementCategories;
                                const cementCatOptions = Array.from(new Set([
                                  ...brandSpecificCats,
                                  ...(row.category ? [row.category] : [])
                                ]));
                                return (
                                  <div key={row.id} className="grid grid-cols-12 gap-2 items-center bg-sky-50/40 p-2 rounded-lg border border-sky-100">
                                    <div className="col-span-5">
                                      <Select
                                        value={row.brand || '__none__'}
                                        onValueChange={(val) => {
                                          const nextBrand = val === '__none__' ? '' : (val || '');
                                          const validCats = nextBrand ? (inventoryCommissionCatalog.cementCategoriesByBrand[nextBrand] || []) : inventoryCommissionCatalog.cementCategories;
                                          setCommissionRuleRows(prev => prev.map(r => r.id === row.id ? {
                                            ...r,
                                            brand: nextBrand,
                                            category: validCats.includes(r.category) ? r.category : (validCats.length === 1 ? validCats[0] : '')
                                          } : r));
                                        }}
                                      >
                                        <SelectTrigger className="h-9 text-xs font-bold bg-white border-sky-200 rounded-lg w-full">
                                          <span className="truncate text-left flex-1">
                                            {row.brand || 'স্টকের সিমেন্ট ব্র্যান্ড বাছুন'}
                                          </span>
                                        </SelectTrigger>
                                        <SelectContent className="font-bengali bg-white z-[120] max-h-60">
                                          {cementBrandOptions.map(b => (
                                            <SelectItem key={b} value={b}>{b}</SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    </div>
                                    <div className="col-span-3">
                                      <Select
                                        value={row.category || '__all__'}
                                        onValueChange={(val) => {
                                          setCommissionRuleRows(prev => prev.map(r => r.id === row.id ? { ...r, category: val === '__all__' ? '' : (val || '') } : r));
                                        }}
                                      >
                                        <SelectTrigger className="h-9 text-xs font-semibold bg-white border-sky-200 rounded-lg w-full">
                                          <span className="truncate text-left flex-1">
                                            {row.category || 'সব ক্যাটাগরি'}
                                          </span>
                                        </SelectTrigger>
                                        <SelectContent className="font-bengali bg-white z-[120] max-h-60">
                                          <SelectItem value="__all__">সব ক্যাটাগরি</SelectItem>
                                          {cementCatOptions.map(c => (
                                            <SelectItem key={c} value={c}>{c}</SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    </div>
                                    <div className="col-span-3 relative">
                                      <Input
                                        type="text"
                                        inputMode="decimal"
                                        value={row.rate}
                                        onChange={(e) => setCommissionRuleRows(prev => prev.map(r => r.id === row.id ? { ...r, rate: e.target.value } : r))}
                                        placeholder="০.০০"
                                        className="h-9 text-xs font-black text-emerald-700 bg-white border-sky-200 rounded-lg pl-6"
                                      />
                                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-black text-slate-400">৳</span>
                                    </div>
                                    <div className="col-span-1 flex justify-end">
                                      <button
                                        type="button"
                                        onClick={() => setCommissionRuleRows(prev => prev.filter(r => r.id !== row.id))}
                                        className="w-8 h-8 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center cursor-pointer"
                                        title="মুছে ফেলুন"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Brand & Category Specific Rod Rates (Strictly from Stock) */}
                        <div className="bg-white rounded-xl border border-amber-200 p-3 space-y-2.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div>
                              <h5 className="text-xs font-black text-amber-950">🏗️ স্টকের রড ব্র্যান্ড ও ক্যাটাগরি রেট (৳ / কেজি)</h5>
                              <p className="text-[10px] text-slate-500 font-medium">আপনার স্টকে থাকা রড ব্র্যান্ড ও সাইজ/ক্যাটাগরি অনুযায়ী আলাদা কমিশন নির্ধারণ করুন</p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handlePopulateInventoryCommissionRows('rod')}
                                className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold transition-colors cursor-pointer"
                              >
                                স্টক থেকে সব লোড
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAddCommissionRuleRow('rod')}
                                disabled={inventoryCommissionCatalog.rodBrands.length === 0}
                                className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <Plus className="w-3 h-3" /> যোগ করুন
                              </button>
                            </div>
                          </div>

                          {inventoryCommissionCatalog.rodBrands.length === 0 ? (
                            <p className="text-[11px] text-slate-400 italic py-2 text-center bg-slate-50 rounded-lg border border-dashed border-slate-200">
                              স্টকে এখনো কোনো রড পণ্য যোগ করা নেই
                            </p>
                          ) : commissionRuleRows.filter(r => r.productType === 'rod').length === 0 ? (
                            <p className="text-[11px] text-slate-400 italic py-2 text-center bg-slate-50 rounded-lg border border-dashed border-slate-200">
                              কোনো রড রেট যোগ করা হয়নি — &quot;স্টক থেকে সব লোড&quot; বা &quot;+ যোগ করুন&quot; ক্লিক করুন
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {commissionRuleRows.filter(r => r.productType === 'rod').map((row) => {
                                const rodBrandOptions = Array.from(new Set([
                                  ...inventoryCommissionCatalog.rodBrands,
                                  ...(row.brand ? [row.brand] : [])
                                ]));
                                const brandSpecificCats = row.brand && inventoryCommissionCatalog.rodCategoriesByBrand[row.brand]
                                  ? inventoryCommissionCatalog.rodCategoriesByBrand[row.brand]
                                  : inventoryCommissionCatalog.rodCategories;
                                const rodCatOptions = Array.from(new Set([
                                  ...brandSpecificCats,
                                  ...(row.category ? [row.category] : [])
                                ]));
                                return (
                                  <div key={row.id} className="grid grid-cols-12 gap-2 items-center bg-amber-50/40 p-2 rounded-lg border border-amber-100">
                                    <div className="col-span-5">
                                      <Select
                                        value={row.brand || '__none__'}
                                        onValueChange={(val) => {
                                          const nextBrand = val === '__none__' ? '' : (val || '');
                                          const validCats = nextBrand ? (inventoryCommissionCatalog.rodCategoriesByBrand[nextBrand] || []) : inventoryCommissionCatalog.rodCategories;
                                          setCommissionRuleRows(prev => prev.map(r => r.id === row.id ? {
                                            ...r,
                                            brand: nextBrand,
                                            category: validCats.includes(r.category) ? r.category : ''
                                          } : r));
                                        }}
                                      >
                                        <SelectTrigger className="h-9 text-xs font-bold bg-white border-amber-200 rounded-lg w-full">
                                          <span className="truncate text-left flex-1">
                                            {row.brand || 'স্টকের রড ব্র্যান্ড বাছুন'}
                                          </span>
                                        </SelectTrigger>
                                        <SelectContent className="font-bengali bg-white z-[120] max-h-60">
                                          {rodBrandOptions.map(b => (
                                            <SelectItem key={b} value={b}>{b}</SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    </div>
                                    <div className="col-span-3">
                                      <Select
                                        value={row.category || '__all__'}
                                        onValueChange={(val) => {
                                          setCommissionRuleRows(prev => prev.map(r => r.id === row.id ? { ...r, category: val === '__all__' ? '' : (val || '') } : r));
                                        }}
                                      >
                                        <SelectTrigger className="h-9 text-xs font-semibold bg-white border-amber-200 rounded-lg w-full">
                                          <span className="truncate text-left flex-1">
                                            {row.category || 'সব সাইজ / ক্যাটাগরি'}
                                          </span>
                                        </SelectTrigger>
                                        <SelectContent className="font-bengali bg-white z-[120] max-h-60">
                                          <SelectItem value="__all__">সব সাইজ / ক্যাটাগরি</SelectItem>
                                          {rodCatOptions.map(c => (
                                            <SelectItem key={c} value={c}>{c}</SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    </div>
                                    <div className="col-span-3 relative">
                                      <Input
                                        type="text"
                                        inputMode="decimal"
                                        value={row.rate}
                                        onChange={(e) => setCommissionRuleRows(prev => prev.map(r => r.id === row.id ? { ...r, rate: e.target.value } : r))}
                                        placeholder="০.০০"
                                        className="h-9 text-xs font-black text-emerald-700 bg-white border-amber-200 rounded-lg pl-6"
                                      />
                                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-black text-slate-400">৳</span>
                                    </div>
                                    <div className="col-span-1 flex justify-end">
                                      <button
                                        type="button"
                                        onClick={() => setCommissionRuleRows(prev => prev.filter(r => r.id !== row.id))}
                                        className="w-8 h-8 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center cursor-pointer"
                                        title="মুছে ফেলুন"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Engineer Specific Bank Account Information */}
                    {isEngineer && (
                      <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl space-y-3">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                            <Landmark className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-black text-emerald-950">ব্যাংক অ্যাকাউন্ট তথ্য (ঐচ্ছিক)</h4>
                            <p className="text-[11px] text-emerald-700 font-semibold">
                              কমিশন পেমেন্ট বা ব্যাংক ট্রান্সফারের জন্য ইঞ্জিনিয়ারের ব্যাংক অ্যাকাউন্টের বিবরণ সংরক্ষণ করুন।
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-1">
                          <div className="space-y-1">
                            <Label className="text-xs font-bold text-slate-700">ব্যাংকের নাম</Label>
                            <Input
                              value={formData.bankName}
                              onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                              placeholder=""
                              className="rounded-xl h-10 bg-white border-emerald-200 font-bold text-xs"
                            />
                          </div>

                          <div className="space-y-1">
                            <Label className="text-xs font-bold text-slate-700">শাখার নাম (Branch)</Label>
                            <Input
                              value={formData.bankBranch}
                              onChange={(e) => setFormData({ ...formData, bankBranch: e.target.value })}
                              placeholder=""
                              className="rounded-xl h-10 bg-white border-emerald-200 font-bold text-xs"
                            />
                          </div>

                          <div className="space-y-1">
                            <Label className="text-xs font-bold text-slate-700">অ্যাকাউন্ট হোল্ডারের নাম</Label>
                            <Input
                              value={formData.bankAccountName}
                              onChange={(e) => setFormData({ ...formData, bankAccountName: e.target.value })}
                              placeholder=""
                              className="rounded-xl h-10 bg-white border-emerald-200 font-bold text-xs"
                            />
                          </div>

                          <div className="space-y-1 sm:col-span-2">
                            <Label className="text-xs font-bold text-slate-700">অ্যাকাউন্ট নম্বর (Account Number)</Label>
                            <Input
                              value={formData.bankAccountNumber}
                              onChange={(e) => setFormData({ ...formData, bankAccountNumber: e.target.value })}
                              placeholder=""
                              data-no-bangla="true"
                              className="rounded-xl h-10 bg-white border-emerald-200 font-mono font-bold text-xs no-bangla"
                            />
                          </div>

                          <div className="space-y-1">
                            <Label className="text-xs font-bold text-slate-700">রাউটিং নম্বর (ঐচ্ছিক)</Label>
                            <Input
                              value={formData.routingNumber}
                              onChange={(e) => setFormData({ ...formData, routingNumber: e.target.value })}
                              placeholder=""
                              data-no-bangla="true"
                              className="rounded-xl h-10 bg-white border-emerald-200 font-mono font-bold text-xs no-bangla"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="space-y-1 pt-1">
                      <Label className="text-xs font-bold text-slate-700">
                        {isEngineer ? 'চলমান সাইট / প্রজেক্ট বা চুক্তির বিশেষ নোট' : 'বিশেষ মন্তব্য / নোট'}
                      </Label>
                      <Input
                        value={formData.note}
                        onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                        placeholder=""
                        className="rounded-xl h-10 bg-white border-slate-200 font-bold"
                      />
                    </div>
                  </div>
                </div>

                {/* --- RIGHT COLUMN (NARROW SIDEBAR PANEL ~25%) --- */}
                <div className="lg:col-span-3 space-y-4">
                  {/* CARD 1: LOGO / PHOTO UPLOAD */}
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3 text-center">
                    <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-widest text-left">
                      {isEngineer ? 'ইঞ্জিনিয়ারের ছবি' : isCustomer ? 'গ্রাহকের ছবি / লোগো' : 'কোম্পানির লোগো / ছবি'}
                    </h2>

                    <div className="flex flex-col items-center gap-2.5">
                      <div className="relative w-20 h-20 rounded-2xl overflow-hidden bg-slate-50 border-2 border-blue-200 flex items-center justify-center shadow-inner group">
                        {formData.photoUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img src={formData.photoUrl} alt="লোগো / ছবি" className="w-full h-full object-cover" />
                        ) : isEngineer ? (
                          <Users className="w-9 h-9 text-blue-400" />
                        ) : isCustomer ? (
                          <Users className="w-9 h-9 text-slate-300" />
                        ) : (
                          <Building2 className="w-9 h-9 text-slate-300" />
                        )}
                      </div>

                      <div className="space-y-1.5 w-full">
                        <p className="text-[10px] text-slate-400 font-bold leading-tight">
                          {isEngineer ? 'প্রোফাইল ছবি আপলোড করুন' : 'ছবি বা লোগো আপলোড করুন'}
                          <br />
                          <span className="text-[9px] text-slate-400 font-semibold">জেপিজি বা পিএনজি (সর্বোচ্চ ২ মেগাবাইট)</span>
                        </p>

                        <label className="cursor-pointer w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold transition-colors">
                          <Camera className="w-3.5 h-3.5" /> {formData.photoUrl ? 'ছবি পরিবর্তন করুন' : 'ছবি আপলোড করুন'}
                          <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                        </label>

                        {formData.photoUrl && (
                          <div>
                            <button
                              type="button"
                              onClick={() => setFormData((prev) => ({ ...prev, photoUrl: '' }))}
                              className="text-[11px] text-rose-600 font-bold hover:underline"
                            >
                              ছবি মুছুন
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* CARD 2: QUICK INFO */}
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3 text-xs font-bold text-slate-700">
                    <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">দ্রুত তথ্য</h2>

                    <div className="space-y-2.5 pt-0.5 text-[11px]">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500 font-semibold">
                          {isEngineer ? 'ইঞ্জিনিয়ার আইডি' : isCustomer ? 'গ্রাহক আইডি' : 'কোম্পানি আইডি'}
                        </span>
                        <span className="font-mono bg-slate-100 text-slate-800 px-2 py-0.5 rounded text-[10px] font-bold">
                          {isEngineer ? (editing ? `ইঞ্জি-${toBnDigits(editing.id)}` : 'স্বয়ংক্রিয় তৈরি') : isCustomer ? (editing ? `গ্রাহক-${toBnDigits(editing.id)}` : 'স্বয়ংক্রিয় তৈরি') : (editing ? `সরবরাহকারী-${toBnDigits(editing.id)}` : 'স্বয়ংক্রিয় তৈরি')}
                        </span>
                      </div>

                      <div className="flex justify-between items-center">
                        <span className="text-slate-500 font-semibold">স্ট্যাটাস</span>
                        <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                          সক্রিয়
                        </span>
                      </div>

                      <div className="flex justify-between items-center">
                        <span className="text-slate-500 font-semibold">
                          {isEngineer ? 'পদবী' : isCustomer ? 'গ্রাহকের ধরন' : 'সরবরাহের ধরন'}
                        </span>
                        <span className="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                          {formData.customerType || (isEngineer ? 'সিভিল ইঞ্জিনিয়ার' : isCustomer ? 'খুচরা গ্রাহক' : 'রড')}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* STICKY BOTTOM ACTION BAR INSIDE FRAME */}
              <div className="bg-white border-t border-slate-200 px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm font-bengali flex-shrink-0 mt-6 rounded-b-2xl">
                <div className="flex items-center gap-2 text-slate-500 text-xs font-semibold">
                  <Lightbulb className="w-4 h-4 text-blue-600 flex-shrink-0" />
                  <span>
                    💡 {isEngineer ? 'ইঞ্জিনিয়ারের তথ্য সংরক্ষণের পূর্বে সঠিকতা যাচাই করে নিন।' : isCustomer ? 'গ্রাহকের তথ্য সংরক্ষণের পূর্বে সঠিকতা যাচাই করে নিন।' : 'কোম্পানির তথ্য সংরক্ষণের পূর্বে যাচাই করে নিন।'}
                  </span>
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => { setIsAddOpen(false); resetForm(); }}
                    className="rounded-xl h-11 px-5 font-bold text-slate-600 border-slate-300 hover:bg-slate-50 cursor-pointer"
                  >
                    বাতিল করুন
                  </Button>

                  <Button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-700 text-white font-black px-6 h-11 rounded-xl shadow-md shadow-blue-600/20 active:scale-95 transition-all text-sm cursor-pointer"
                  >
                    <Save className="w-4 h-4 mr-2 inline" />
                    {isEngineer ? 'ইঞ্জিনিয়ার সংরক্ষণ করুন' : isCustomer ? 'গ্রাহকের তথ্য সংরক্ষণ করুন' : 'সরবরাহকারী সংরক্ষণ করুন'}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Excel/CSV Bulk Data Import Modal */}
      <DataImportModal
        open={isImportOpen}
        onOpenChange={setIsImportOpen}
        defaultType={isCustomer ? 'customers' : isEngineer ? 'customers' : 'suppliers'}
        onSuccess={fetchParties}
      />

      {/* Manual Engineer Portal Password Modal */}
      {portalModalParty && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 font-bengali"
          onClick={() => setPortalModalParty(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#0f293a] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-[#d4af37]">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black">ইঞ্জিনিয়ার পোর্টাল পাসওয়ার্ড</h3>
                  <p className="text-[11px] text-slate-300 font-medium">
                    {portalModalParty.name} • {toBnDigits(portalModalParty.phone)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPortalModalParty(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePortalPassword} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">লগইন ইমেইল ঠিকানা</Label>
                <Input
                  type="email"
                  required
                  value={portalEmail}
                  onChange={(e) => setPortalEmail(e.target.value)}
                  placeholder="engineer@gmail.com"
                  className="h-10 rounded-xl border-slate-200 font-bold text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-slate-700">নতুন পাসওয়ার্ড (ম্যানুয়াল)</Label>
                  <button
                    type="button"
                    onClick={handleGenerateRandomPassword}
                    className="text-[11px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>অটো তৈরি করুন</span>
                  </button>
                </div>
                <div className="relative">
                  <Input
                    type={showPortalPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={portalPasswordInput}
                    onChange={(e) => setPortalPasswordInput(e.target.value)}
                    placeholder="কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড লিখুন"
                    className="h-10 rounded-xl border-slate-200 pr-10 font-bold text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPortalPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPortalPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">
                  কোনো ইমেইল বা SMS পাঠানো হবে না। পাসওয়ার্ড সেভ করে সরাসরি ইঞ্জিনিয়ারকে দিন।
                </p>
              </div>

              {savedPortalCreds && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
                  <p className="text-xs font-black text-emerald-800">
                    পাসওয়ার্ড সেভ হয়েছে — নিচের তথ্য ইঞ্জিনিয়ারকে দিন:
                  </p>
                  <div className="text-xs space-y-1 bg-white rounded-lg p-2.5 border border-emerald-100 font-mono text-slate-800">
                    <div><span className="font-bengali font-bold text-slate-500">ইমেইল:</span> {savedPortalCreds.email}</div>
                    <div><span className="font-bengali font-bold text-slate-500">পাসওয়ার্ড:</span> {savedPortalCreds.password}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleCopyPortalCreds}
                      className="flex-1 h-9 rounded-lg border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedPortalCreds ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedPortalCreds ? 'কপি হয়েছে' : 'তথ্য কপি করুন'}</span>
                    </Button>
                    {portalModalParty.phone && (
                      <a
                        href={`https://wa.me/${portalModalParty.phone.replace(/[^0-9]/g, '').startsWith('88') ? portalModalParty.phone.replace(/[^0-9]/g, '') : '88' + portalModalParty.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`ইঞ্জিনিয়ার পোর্টাল লগইন তথ্য\nনাম: ${portalModalParty.name}\nলগইন লিংক: ${typeof window !== 'undefined' ? window.location.origin + '/login' : '/login'}\nইমেইল: ${savedPortalCreds.email}\nপাসওয়ার্ড: ${savedPortalCreds.password}`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </a>
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPortalModalParty(null)}
                  className="h-9 px-4 rounded-xl text-xs font-bold cursor-pointer"
                >
                  বন্ধ করুন
                </Button>
                <Button
                  type="submit"
                  disabled={portalSaving}
                  className="h-9 px-5 rounded-xl bg-[#0f293a] hover:bg-[#173c54] text-white text-xs font-bold cursor-pointer"
                >
                  {portalSaving ? 'সেভ হচ্ছে...' : 'পাসওয়ার্ড সেভ করুন'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Shell>
  );
}
