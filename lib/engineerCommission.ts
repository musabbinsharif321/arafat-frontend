import { parseProductDetails, toEnglishDigits } from './bengaliUtils';

export interface EngineerCommissionRule {
  id: string;
  productType: 'rod' | 'cement';
  brand: string;
  category?: string;
  rate: number;
}

export interface EngineerCommissionBreakdownItem {
  key: string;
  productType: 'rod' | 'cement';
  brand: string;
  category: string;
  label: string;
  quantity: number;
  unit: string;
  rate: number;
  amount: number;
}

export interface ParsedEngineerMeta {
  rodCommissionRate: number;
  cementCommissionRate: number;
  commissionRules: EngineerCommissionRule[];
  userNote: string;
}

const cleanDisplayVal = (val?: string | null) => {
  const trimmed = (val || '').trim();
  return trimmed === '—' || trimmed === '-' ? '' : trimmed;
};

const norm = (val?: string | null) =>
  toEnglishDigits(cleanDisplayVal(val))
    .toLowerCase()
    .replace(/(?:মি\.?লি\.?|মি\.?মি\.?|মিমি|mm)/gi, 'মিলি')
    .replace(/\s+/g, ' ')
    .trim();

export function makeCommissionGroupKey(
  productType: 'rod' | 'cement',
  brand?: string | null,
  category?: string | null
): string {
  return `${productType}|${norm(brand)}|${norm(category)}`;
}

export function formatCommissionRuleLabel(
  productType: 'rod' | 'cement',
  brand?: string | null,
  category?: string | null
): string {
  const b = (brand || '').trim();
  const c = (category || '').trim();
  if (b && c) return `${b} (${c})`;
  if (b) return b;
  if (c) return `${productType === 'rod' ? 'রড' : 'সিমেন্ট'} (${c})`;
  return productType === 'rod' ? 'সাধারণ রড' : 'সাধারণ সিমেন্ট';
}

export function parseEngineerNoteMeta(rawNote?: string | null): ParsedEngineerMeta {
  let rodCommissionRate = 0;
  let cementCommissionRate = 0;
  let commissionRules: EngineerCommissionRule[] = [];
  let userNote = rawNote || '';

  if (rawNote && typeof rawNote === 'string' && rawNote.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawNote.split('\n')[0]);
      rodCommissionRate = Number(parsed.rodCommissionRate || 0) || 0;
      cementCommissionRate = Number(parsed.cementCommissionRate || 0) || 0;
      if (Array.isArray(parsed.commissionRules)) {
        commissionRules = parsed.commissionRules
          .filter((r: any) => r && (r.productType === 'rod' || r.productType === 'cement'))
          .map((r: any, idx: number) => ({
            id: String(r.id || `rule_${idx}_${Date.now()}`),
            productType: r.productType === 'cement' ? 'cement' : 'rod',
            brand: String(r.brand || '').trim(),
            category: String(r.category || '').trim(),
            rate: Number(r.rate || 0) || 0,
          }))
          .filter((r: EngineerCommissionRule) => r.rate > 0 && (r.brand !== '' || (r.category || '') !== ''));
      }
      userNote =
        parsed.userNote !== undefined
          ? String(parsed.userNote || '')
          : rawNote.includes('\n')
          ? rawNote.substring(rawNote.indexOf('\n') + 1)
          : '';
    } catch {
      // Keep defaults
    }
  }

  return {
    rodCommissionRate,
    cementCommissionRate,
    commissionRules,
    userNote,
  };
}

export interface ClassifiedCommissionItem {
  productType: 'rod' | 'cement';
  brand: string;
  category: string;
  groupKey: string;
  label: string;
  quantity: number;
  unit: string;
}

export function classifyItemForCommission(item: {
  name?: string | null;
  category?: string | number | null;
  category_name?: string | null;
  brand?: string | null;
  unit?: string | null;
  quantity?: number | null;
  mmSize?: string | null;
  size?: string | null;
  variant?: string | null;
  cementType?: string | null;
}): ClassifiedCommissionItem | null {
  const name = item.name || '';
  const unit = item.unit || '';
  const rawCat = (typeof item.category === 'string' ? item.category : '') || item.category_name || '';
  const parsed = parseProductDetails({
    name,
    category: rawCat,
    brand: item.brand || undefined,
    mmSize: item.mmSize || undefined,
    size: item.size || undefined,
    variant: item.variant || undefined,
    cementType: item.cementType || undefined,
  });

  const lowerUnit = unit.toLowerCase();
  const lowerName = name.toLowerCase();

  const isCement =
    parsed.categoryName === 'সিমেন্ট' ||
    rawCat === 'সিমেন্ট' ||
    unit.includes('বস্তা') ||
    unit.includes('ব্যাগ') ||
    lowerUnit.includes('bag') ||
    name.includes('সিমেন্ট') ||
    lowerName.includes('cement');

  const isRod =
    !isCement &&
    (parsed.categoryName === 'রড' ||
      rawCat === 'রড' ||
      unit.includes('কেজি') ||
      lowerUnit.includes('kg') ||
      unit.includes('টন') ||
      lowerUnit.includes('ton') ||
      name.includes('রড') ||
      name.includes('মিলি') ||
      name.includes('মি.লি') ||
      name.includes('মি.মি') ||
      name.includes('মিমি'));

  const isRing =
    !isCement &&
    (parsed.categoryName === 'রিং' ||
      rawCat === 'রিং' ||
      name.includes('রিং') ||
      lowerName.includes('ring'));

  if (!isCement && !isRod && !isRing) {
    return null;
  }

  const productType: 'rod' | 'cement' = isCement ? 'cement' : 'rod';
  const brand = cleanDisplayVal(parsed.brandName) || cleanDisplayVal(item.brand);

  let category = '';
  if (productType === 'cement') {
    if (parsed.cementType) {
      category = parsed.cementType;
    } else if (rawCat && rawCat !== 'সিমেন্ট' && rawCat !== 'অন্যান্য') {
      category = cleanDisplayVal(rawCat);
    }
  } else {
    const cleanSize = cleanDisplayVal(parsed.sizeName);
    if (isRing) {
      category = 'রিং';
    } else if (rawCat && rawCat !== 'রড' && rawCat !== 'অন্যান্য') {
      category = toEnglishDigits(cleanDisplayVal(rawCat)).replace(/\s+/g, ' ').trim();
    } else if (cleanSize) {
      category = toEnglishDigits(cleanSize).replace(/\s+/g, ' ').trim();
    }
  }

  const isTon = lowerUnit.includes('ton') || unit.includes('টন');
  const rawQty = Number(item.quantity || 0) || 0;
  const quantity = productType === 'rod' ? Math.round(rawQty * (isTon ? 1000 : 1) * 100) / 100 : Math.round(rawQty * 100) / 100;

  return {
    productType,
    brand,
    category,
    groupKey: makeCommissionGroupKey(productType, brand, category),
    label: formatCommissionRuleLabel(productType, brand, category),
    quantity,
    unit: productType === 'rod' ? 'কেজি' : 'বস্তা',
  };
}

/**
 * Resolves the best-matching commission rate for a specific product group.
 * Priority:
 * 1. Exact productType + brand + category
 * 2. Exact productType + brand (rule applies to all categories of that brand)
 * 3. Exact productType + category (rule applies to all brands of that category)
 * 4. Engineer's default rod/cement rate
 */
export function resolveEngineerCommissionRate(
  group: { productType: 'rod' | 'cement'; brand: string; category: string },
  rules: EngineerCommissionRule[] | undefined,
  defaultRodRate: number,
  defaultCementRate: number
): number {
  const safeRules = Array.isArray(rules) ? rules : [];
  const gBrand = norm(group.brand);
  const gCat = norm(group.category);

  // 1. Exact brand + category
  if (gBrand && gCat) {
    const exact = safeRules.find(
      (r) =>
        r.productType === group.productType &&
        norm(r.brand) === gBrand &&
        norm(r.category) === gCat
    );
    if (exact && exact.rate > 0) return exact.rate;
  }

  // 2. Exact brand (with empty category = applies to all categories of this brand)
  if (gBrand) {
    const brandWide = safeRules.find(
      (r) =>
        r.productType === group.productType &&
        norm(r.brand) === gBrand &&
        !norm(r.category)
    );
    if (brandWide && brandWide.rate > 0) return brandWide.rate;
  }

  // 3. Exact category (with empty brand = applies to all brands of this category)
  if (gCat) {
    const catWide = safeRules.find(
      (r) =>
        r.productType === group.productType &&
        !norm(r.brand) &&
        norm(r.category) === gCat
    );
    if (catWide && catWide.rate > 0) return catWide.rate;
  }

  // 4. Fallback default rate
  return group.productType === 'rod' ? Number(defaultRodRate || 0) : Number(defaultCementRate || 0);
}

export interface InventoryCommissionTemplate {
  key: string;
  productType: 'rod' | 'cement';
  brand: string;
  category: string;
  label: string;
}

/**
 * Extracts unique Rod & Cement brand/category combinations from inventory products
 * so admins can easily set per-brand / per-category commission rates for an engineer.
 */
export function extractInventoryCommissionTemplates(
  products: Array<{
    name?: string | null;
    brand?: string | null;
    category?: string | number | null;
    category_name?: string | null;
    unit?: string | null;
  }>
): {
  cementTemplates: InventoryCommissionTemplate[];
  rodTemplates: InventoryCommissionTemplate[];
  cementBrands: string[];
  rodBrands: string[];
  cementCategories: string[];
  rodCategories: string[];
  cementCategoriesByBrand: Record<string, string[]>;
  rodCategoriesByBrand: Record<string, string[]>;
} {
  const cementMap = new Map<string, InventoryCommissionTemplate>();
  const rodMap = new Map<string, InventoryCommissionTemplate>();
  const cementBrandSet = new Set<string>();
  const rodBrandSet = new Set<string>();
  const cementCatSet = new Set<string>();
  const rodCatSet = new Set<string>();
  const cementCatsByBrand = new Map<string, Set<string>>();
  const rodCatsByBrand = new Map<string, Set<string>>();

  for (const p of products || []) {
    const info = classifyItemForCommission(p);
    if (!info) continue;
    if (!info.brand && !info.category) continue;

    if (info.productType === 'cement') {
      if (info.brand) cementBrandSet.add(info.brand);
      if (info.category) {
        cementCatSet.add(info.category);
        if (info.brand) {
          if (!cementCatsByBrand.has(info.brand)) cementCatsByBrand.set(info.brand, new Set());
          cementCatsByBrand.get(info.brand)!.add(info.category);
        }
      }
      if (!cementMap.has(info.groupKey)) {
        cementMap.set(info.groupKey, {
          key: info.groupKey,
          productType: 'cement',
          brand: info.brand,
          category: info.category,
          label: info.label,
        });
      }
    } else {
      if (info.brand) rodBrandSet.add(info.brand);
      if (info.category) {
        rodCatSet.add(info.category);
        if (info.brand) {
          if (!rodCatsByBrand.has(info.brand)) rodCatsByBrand.set(info.brand, new Set());
          rodCatsByBrand.get(info.brand)!.add(info.category);
        }
      }
      if (info.brand) {
        const brandOnlyKey = makeCommissionGroupKey('rod', info.brand, '');
        if (!rodMap.has(brandOnlyKey)) {
          rodMap.set(brandOnlyKey, {
            key: brandOnlyKey,
            productType: 'rod',
            brand: info.brand,
            category: '',
            label: `${info.brand} (সব সাইজ)`,
          });
        }
      }
      if (info.category && info.category === 'রিং') {
        if (!rodMap.has(info.groupKey)) {
          rodMap.set(info.groupKey, {
            key: info.groupKey,
            productType: 'rod',
            brand: info.brand,
            category: info.category,
            label: info.label,
          });
        }
      }
    }
  }

  const cementCategoriesByBrand: Record<string, string[]> = {};
  cementCatsByBrand.forEach((set, b) => {
    cementCategoriesByBrand[b] = Array.from(set).sort();
  });

  const rodCategoriesByBrand: Record<string, string[]> = {};
  rodCatsByBrand.forEach((set, b) => {
    rodCategoriesByBrand[b] = Array.from(set).sort();
  });

  return {
    cementTemplates: Array.from(cementMap.values()).sort((a, b) => a.label.localeCompare(b.label)),
    rodTemplates: Array.from(rodMap.values()).sort((a, b) => a.label.localeCompare(b.label)),
    cementBrands: Array.from(cementBrandSet).sort(),
    rodBrands: Array.from(rodBrandSet).sort(),
    cementCategories: Array.from(cementCatSet).sort(),
    rodCategories: Array.from(rodCatSet).sort(),
    cementCategoriesByBrand,
    rodCategoriesByBrand,
  };
}
