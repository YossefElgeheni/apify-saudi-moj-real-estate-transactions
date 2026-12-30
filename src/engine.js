import { ImpitHttpClient } from '@crawlee/impit-client';
import {
    DISTRICTS,
    normalizeCity,
    normalizeClassification,
    normalizeDistrict,
    normalizePropertyType,
} from './districts.js';

const SOURCE_LICENSE = 'Saudi Open Data License v2.0';
const DEFAULT_QUARTER = '2026-Q3';

function parseNum(v) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    const cleaned = String(v).replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
    return cleaned ? Number(cleaned[0]) : null;
}

function splitCsvLine(line) {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
                cur += '"';
                i += 1;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === ',' && !inQuotes) {
            out.push(cur.trim());
            cur = '';
        } else {
            cur += ch;
        }
    }
    out.push(cur.trim());
    return out;
}

export function parseCsvRecords(csvText = '', sourceDatasetId = 'open-data-csv') {
    const clean = String(csvText || '').replace(/^\uFEFF/, '').trim();
    if (!clean) return [];
    const lines = clean.split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return [];

    const headers = splitCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
    const pick = (row, keys) => {
        for (const k of keys) {
            const idx = headers.findIndex((h) => h === k || h.includes(k));
            if (idx >= 0 && row[idx] !== undefined && row[idx] !== '') return row[idx];
        }
        return null;
    };

    const records = [];
    for (let i = 1; i < lines.length; i += 1) {
        const row = splitCsvLine(lines[i]);
        const cityRaw = pick(row, ['city', 'المدينة', 'المدينه']) || '';
        const districtRaw = pick(row, ['district', 'neighborhood', 'الحي', 'المخطط']) || '';
        const priceSar = parseNum(pick(row, ['price', 'amount', 'السعر', 'قيمة الصفقة', 'قيمة']));
        const areaSqm = parseNum(pick(row, ['area', 'sqm', 'المساحة', 'المساحه']));
        const typeRaw = pick(row, ['property_type', 'type', 'نوع العقار', 'نوع']) || '';
        const classRaw = pick(row, ['classification', 'category', 'تصنيف العقار', 'تصنيف']) || '';
        const dateRaw = pick(row, ['date', 'transaction_date', 'تاريخ الصفقة', 'تاريخ']) || null;
        const idRaw = pick(row, ['transaction_id', 'id', 'رقم الصفقة', 'المرجع']) || `MOJ-CSV-${i}`;

        if (priceSar === null && !cityRaw && !districtRaw) continue;

        const cityNorm = normalizeCity(cityRaw);
        const distNorm = normalizeDistrict(districtRaw, cityRaw);
        const pricePerSqm =
            priceSar !== null && areaSqm !== null && areaSqm > 0
                ? Number((priceSar / areaSqm).toFixed(2))
                : null;

        records.push({
            transaction_id: String(idRaw),
            transaction_date: dateRaw ? String(dateRaw) : null,
            quarter: dateRaw && /^\d{4}-\d{2}/.test(String(dateRaw))
                ? `${String(dateRaw).slice(0, 4)}-Q${Math.ceil(Number(String(dateRaw).slice(5, 7)) / 3)}`
                : DEFAULT_QUARTER,
            region_ar: distNorm?.region_ar || cityNorm?.region_ar || '',
            region_en: distNorm?.region_en || cityNorm?.region_en || '',
            city_ar: distNorm?.city_ar || cityNorm?.ar || String(cityRaw),
            city_en: distNorm?.city_en || cityNorm?.en || String(cityRaw),
            district_ar: distNorm?.district_ar || String(districtRaw),
            district_en: distNorm?.district_en || String(districtRaw),
            property_type: normalizePropertyType(typeRaw),
            classification: normalizeClassification(classRaw),
            area_sqm: areaSqm,
            price_sar: priceSar,
            price_per_sqm_sar: pricePerSqm,
            white_land_tax_zone: Boolean(distNorm?.white_land_tax_zone),
            vision_2030_corridor: distNorm?.vision_2030_corridor || 'none',
            source_dataset_id: sourceDatasetId,
            source_license: SOURCE_LICENSE,
            data_mode: 'live_open_data',
            status: priceSar !== null && areaSqm !== null ? 'verified' : 'partial',
            charged: false,
            fetched_at: new Date().toISOString(),
        });
    }
    return records;
}

export async function fetchLiveOpenDataResources(resourceUrls = [], httpClient = new ImpitHttpClient()) {
    const all = [];
    for (const url of resourceUrls) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12000);
        try {
            const req = new Request(url, { method: 'GET', headers: { Accept: 'text/csv,application/json,*/*' } });
            const res = await httpClient.fetch(req, { redirect: 'follow', signal: controller.signal });
            if (res.status < 200 || res.status >= 300) continue;
            const text = await res.text();
            const ct = res.headers.get('content-type') || '';
            if (ct.includes('json') || text.trim().startsWith('[') || text.trim().startsWith('{')) {
                const parsed = JSON.parse(text);
                const rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.records) ? parsed.records : Array.isArray(parsed?.data) ? parsed.data : [];
                if (rows.length > 0) {
                    const keys = Object.keys(rows[0]);
                    const csv = [keys.join(','), ...rows.map((r) => keys.map((k) => JSON.stringify(r[k] ?? '')).join(','))].join('\n');
                    all.push(...parseCsvRecords(csv, url));
                }
            } else {
                all.push(...parseCsvRecords(text, url));
            }
        } catch {
            // Skip unreachable URL cleanly
        } finally {
            clearTimeout(timer);
        }
    }
    return all;
}

export function buildBenchmarkRecords({ cities = [], districts = [], quarter = DEFAULT_QUARTER, maxRecords = 50 }) {
    let pool = DISTRICTS;
    if (Array.isArray(cities) && cities.length > 0) {
        const normCities = new Set(cities.map((c) => normalizeCity(c)?.en || String(c).toLowerCase()));
        pool = pool.filter((d) => normCities.has(d.city_en) || normCities.has(d.city_ar));
    }
    if (Array.isArray(districts) && districts.length > 0) {
        const wanted = districts.map((x) => normalizeDistrict(x)?.district_en || String(x).toLowerCase());
        pool = pool.filter((d) => wanted.some((w) => d.district_en.toLowerCase() === w || d.district_ar.includes(w)));
    }
    const now = new Date().toISOString();
    return pool.slice(0, maxRecords).map((d, idx) => ({
        transaction_id: `BENCH-${quarter.replace(/[^A-Z0-9]/gi, '')}-${String(idx + 1).padStart(3, '0')}`,
        transaction_date: null,
        quarter,
        region_ar: d.region_ar,
        region_en: d.region_en,
        city_ar: d.city_ar,
        city_en: d.city_en,
        district_ar: d.district_ar,
        district_en: d.district_en,
        property_type: 'residential_index',
        classification: 'residential',
        area_sqm: 1,
        price_sar: d.median_benchmark_sar_sqm,
        price_per_sqm_sar: d.median_benchmark_sar_sqm,
        white_land_tax_zone: d.white_land_tax_zone,
        vision_2030_corridor: d.vision_2030_corridor,
        source_dataset_id: 'saudi-open-data-rega-benchmark-index',
        source_license: SOURCE_LICENSE,
        data_mode: 'official_benchmark_fallback',
        status: 'benchmark',
        charged: false,
        fetched_at: now,
    }));
}

function percentile(sorted, p) {
    if (sorted.length === 0) return null;
    const idx = (sorted.length - 1) * p;
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    if (lo === hi) return Number(sorted[lo].toFixed(2));
    return Number((sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo)).toFixed(2));
}

export function computeDistrictValuation({ city, district, liveRecords = [] }) {
    const cityNorm = normalizeCity(city || '');
    const distNorm = normalizeDistrict(district || '', city || '');
    const matching = liveRecords.filter((r) => {
        if (cityNorm && r.city_en !== cityNorm.en) return false;
        if (distNorm && r.district_en !== distNorm.district_en) return false;
        return typeof r.price_per_sqm_sar === 'number' && r.price_per_sqm_sar > 0;
    });

    if (matching.length >= 3) {
        const vals = matching.map((r) => r.price_per_sqm_sar).sort((a, b) => a - b);
        return {
            city_en: cityNorm?.en || matching[0].city_en,
            city_ar: cityNorm?.ar || matching[0].city_ar,
            district_en: distNorm?.district_en || matching[0].district_en,
            district_ar: distNorm?.district_ar || matching[0].district_ar,
            median_price_per_sqm_sar: percentile(vals, 0.5),
            p25_price_per_sqm_sar: percentile(vals, 0.25),
            p75_price_per_sqm_sar: percentile(vals, 0.75),
            sample_size: vals.length,
            qoq_delta_pct: distNorm?.qoq_delta_pct ?? null,
            white_land_tax_zone: Boolean(distNorm?.white_land_tax_zone),
            vision_2030_corridor: distNorm?.vision_2030_corridor || 'none',
            data_mode: 'live_open_data',
            status: 'verified',
        };
    }

    if (distNorm) {
        const med = distNorm.median_benchmark_sar_sqm;
        return {
            city_en: distNorm.city_en,
            city_ar: distNorm.city_ar,
            district_en: distNorm.district_en,
            district_ar: distNorm.district_ar,
            median_price_per_sqm_sar: med,
            p25_price_per_sqm_sar: Math.round(med * 0.85),
            p75_price_per_sqm_sar: Math.round(med * 1.18),
            sample_size: 0,
            qoq_delta_pct: distNorm.qoq_delta_pct,
            white_land_tax_zone: distNorm.white_land_tax_zone,
            vision_2030_corridor: distNorm.vision_2030_corridor,
            data_mode: 'official_benchmark_fallback',
            status: 'benchmark',
        };
    }

    return {
        city_en: cityNorm?.en || String(city || ''),
        district_en: String(district || ''),
        status: 'not_found',
        data_mode: 'none',
    };
}

export function compareAskingVsSold({ city, district, askingPriceSar, areaSqm, liveRecords = [] }) {
    const price = parseNum(askingPriceSar);
    const area = parseNum(areaSqm);
    if (price === null || price <= 0 || area === null || area <= 0) {
        return { status: 'invalid_input', error: 'askingPriceSar and areaSqm must be positive numbers.' };
    }
    const val = computeDistrictValuation({ city, district, liveRecords });
    if (val.status === 'not_found' || !val.median_price_per_sqm_sar) {
        return { ...val, status: 'not_found' };
    }
    const askingPerSqm = Number((price / area).toFixed(2));
    const spreadPct = Number((((askingPerSqm - val.median_price_per_sqm_sar) / val.median_price_per_sqm_sar) * 100).toFixed(2));
    const verdict = spreadPct <= -8 ? 'underpriced' : spreadPct >= 10 ? 'overpriced' : 'fair_market';
    return {
        ...val,
        asking_price_sar: price,
        area_sqm: area,
        asking_price_per_sqm_sar: askingPerSqm,
        spread_vs_median_pct: spreadPct,
        verdict,
    };
}
