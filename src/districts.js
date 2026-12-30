/**
 * Deterministic AR <-> EN normalizer for 150+ Saudi districts across major cities
 * with White Land Tax zone & Vision 2030 growth corridor tags.
 */

const CITY_DEFS = [
    { ar: 'الرياض', en: 'Riyadh', region_ar: 'منطقة الرياض', region_en: 'Riyadh Region', corridor: 'Riyadh Metro & Vision 2030', aliases: ['riyadh', 'الرياض', 'riyad'] },
    { ar: 'جدة', en: 'Jeddah', region_ar: 'منطقة مكة المكرمة', region_en: 'Makkah Region', corridor: 'Jeddah Central & Red Sea', aliases: ['jeddah', 'جدة', 'جده', 'jiddah'] },
    { ar: 'الدمام', en: 'Dammam', region_ar: 'المنطقة الشرقية', region_en: 'Eastern Province', corridor: 'Eastern Logistics Hub', aliases: ['dammam', 'الدمام'] },
    { ar: 'الخبر', en: 'Al Khobar', region_ar: 'المنطقة الشرقية', region_en: 'Eastern Province', corridor: 'Eastern Waterfront', aliases: ['khobar', 'al khobar', 'الخبر'] },
    { ar: 'الظهران', en: 'Dhahran', region_ar: 'المنطقة الشرقية', region_en: 'Eastern Province', corridor: 'Dhahran Innovation', aliases: ['dhahran', 'الظهران'] },
    { ar: 'مكة المكرمة', en: 'Makkah', region_ar: 'منطقة مكة المكرمة', region_en: 'Makkah Region', corridor: 'Makkah Pilgrim Capacity', aliases: ['makkah', 'mecca', 'مكة', 'مكة المكرمة', 'مكه'] },
    { ar: 'المدينة المنورة', en: 'Madinah', region_ar: 'منطقة المدينة المنورة', region_en: 'Madinah Region', corridor: 'Madinah Knowledge & Pilgrim', aliases: ['madinah', 'medina', 'المدينة', 'المدينة المنورة', 'المدينه'] },
    { ar: 'الطائف', en: 'Taif', region_ar: 'منطقة مكة المكرمة', region_en: 'Makkah Region', corridor: 'New Taif Highlands', aliases: ['taif', 'الطائف', 'الطايف'] },
    { ar: 'أبها', en: 'Abha', region_ar: 'منطقة عسير', region_en: 'Asir Region', corridor: 'Soudah & Asir Tourism', aliases: ['abha', 'أبها', 'ابها'] },
    { ar: 'تبوك', en: 'Tabuk', region_ar: 'منطقة تبوك', region_en: 'Tabuk Region', corridor: 'NEOM & Red Sea Gateway', aliases: ['tabuk', 'تبوك'] },
    { ar: 'بريدة', en: 'Buraidah', region_ar: 'منطقة القصيم', region_en: 'Qassim Region', corridor: 'Qassim Agri-Logistics', aliases: ['buraidah', 'buraydah', 'بريدة', 'بريده', 'القصيم', 'qassim'] },
];

// [cityEn, districtAr, districtEn, whiteLandTax, medianSarPerSqmBenchmark, qoqDeltaPct, corridorOverride]
const RAW_DISTRICTS = [
    // Riyadh (45)
    ['Riyadh', 'العليا', 'Al Olaya', true, 8900, 3.2, 'King Fahd Spine'],
    ['Riyadh', 'الياسمين', 'Al Yasmin', true, 6400, 4.1, 'North Riyadh Growth'],
    ['Riyadh', 'الملقا', 'Al Malqa', true, 7600, 5.4, 'North Riyadh Growth'],
    ['Riyadh', 'حطين', 'Hittin', true, 9200, 6.0, 'Diriyah & North Spine'],
    ['Riyadh', 'النرجس', 'Al Narjis', true, 5900, 4.8, 'North Riyadh Growth'],
    ['Riyadh', 'الصحافة', 'Al Sahafah', true, 6800, 3.5, 'North Riyadh Growth'],
    ['Riyadh', 'العقيق', 'Al Aqiq', true, 7400, 4.0, 'KAFD Financial Corridor'],
    ['Riyadh', 'النخيل', 'Al Nakheel', true, 8500, 3.8, 'Diriyah & KAFD'],
    ['Riyadh', 'الدرعية', 'Diriyah', false, 11200, 7.5, 'Diriyah Gate Giga-Project'],
    ['Riyadh', 'قرطبة', 'Qurtubah', true, 5600, 3.1, 'East-North Airport Corridor'],
    ['Riyadh', 'الرمال', 'Al Rimal', true, 3900, 2.9, 'East Riyadh Growth'],
    ['Riyadh', 'المونسية', 'Al Munsiyah', true, 4400, 2.6, 'East Riyadh Growth'],
    ['Riyadh', 'العارض', 'Al Arid', true, 5200, 5.1, 'North Riyadh Growth'],
    ['Riyadh', 'القيروان', 'Al Qirawan', true, 6100, 4.7, 'North Riyadh Growth'],
    ['Riyadh', 'بنبان', 'Banban', true, 2400, 3.9, 'King Salman Airport Corridor'],
    ['Riyadh', 'طويق', 'Tuwaiq', true, 2900, 1.8, 'West Riyadh Expansion'],
    ['Riyadh', 'لبن', 'Dharat Laban', true, 3300, 2.2, 'West Riyadh Expansion'],
    ['Riyadh', 'السويدي', 'Al Suwaidi', false, 2700, 1.1, 'South-West Riyadh'],
    ['Riyadh', 'الشفا', 'Al Shifa', false, 2600, 0.9, 'South Riyadh'],
    ['Riyadh', 'العزيزية', 'Al Aziziyah', false, 2500, 1.0, 'South Riyadh'],
    ['Riyadh', 'الروضة', 'Al Rawdah', false, 4800, 1.9, 'Central-East Riyadh'],
    ['Riyadh', 'الربوة', 'Al Rabwah', false, 4600, 1.7, 'Central-East Riyadh'],
    ['Riyadh', 'الملز', 'Al Malaz', false, 4900, 2.1, 'Central Riyadh Renewal'],
    ['Riyadh', 'السليمانية', 'Al Sulimaniyah', true, 6900, 2.8, 'Central Riyadh'],
    ['Riyadh', 'الورود', 'Al Wurud', true, 6500, 2.5, 'Central-North Riyadh'],
    ['Riyadh', 'المروج', 'Al Muruj', false, 5800, 2.3, 'Central-North Riyadh'],
    ['Riyadh', 'المصيف', 'Al Maseef', false, 5900, 2.4, 'Central-North Riyadh'],
    ['Riyadh', 'النزهة', 'Al Nuzha', false, 5700, 2.0, 'Central-North Riyadh'],
    ['Riyadh', 'الازدهار', 'Al Izdihar', false, 6000, 2.7, 'North-Central Riyadh'],
    ['Riyadh', 'الغدير', 'Al Ghadir', true, 7200, 3.6, 'KAFD Financial Corridor'],
    ['Riyadh', 'حطين الثغر', 'Hittin Thaghr', true, 9800, 6.2, 'Diriyah & KAFD'],
    ['Riyadh', 'الخزامى', 'Al Khuzama', false, 9500, 3.4, 'Diplomatic Quarter West'],
    ['Riyadh', 'عرقة', 'Irqah', true, 7300, 4.3, 'Diriyah & Wadi Hanifah'],
    ['Riyadh', 'المهدية', 'Al Mahdiyah', true, 3800, 4.5, 'West Riyadh Expansion'],
    ['Riyadh', 'بدر', 'Badr', false, 2300, 0.8, 'South Riyadh'],
    ['Riyadh', 'النسيم', 'Al Naseem', false, 3100, 1.2, 'East Riyadh'],
    ['Riyadh', 'الفيحاء', 'Al Fayha', false, 3600, 1.5, 'East Riyadh'],
    ['Riyadh', 'السلي', 'Al Sulai', true, 2200, 1.9, 'Industrial Logistics'],
    ['Riyadh', 'الجزيرة', 'Al Jazeera', false, 3700, 1.6, 'East Riyadh'],
    ['Riyadh', 'إشبيليا', 'Ishbiliyah', true, 4700, 2.5, 'East Riyadh Growth'],
    ['Riyadh', 'الخليج', 'Al Khaleej', false, 4300, 1.9, 'East Riyadh'],
    ['Riyadh', 'الحمراء', 'Al Hamra', false, 5100, 2.2, 'East-North Riyadh'],
    ['Riyadh', 'اليرموك', 'Al Yarmouk', true, 4800, 2.8, 'East-North Riyadh'],
    ['Riyadh', 'الفلاح', 'Al Falah', false, 5600, 2.7, 'North-East Corridor'],
    ['Riyadh', 'الوادي', 'Al Wadi', false, 5900, 2.9, 'North-Central Riyadh'],
    // Jeddah (32)
    ['Jeddah', 'أبحر الشمالية', 'North Obhur', true, 4600, 3.8, 'North Jeddah Waterfront'],
    ['Jeddah', 'أبحر الجنوبية', 'South Obhur', true, 4200, 3.1, 'North Jeddah Waterfront'],
    ['Jeddah', 'الشاطئ', 'Al Shati', true, 8400, 4.2, 'Jeddah Corniche'],
    ['Jeddah', 'الحمراء', 'Al Hamra Jeddah', false, 5900, 2.6, 'Jeddah Central Waterfront'],
    ['Jeddah', 'الروضة', 'Al Rawdah Jeddah', false, 5600, 2.4, 'Central Jeddah'],
    ['Jeddah', 'الزهراء', 'Al Zahra', false, 5400, 2.5, 'North-Central Jeddah'],
    ['Jeddah', 'النهضة', 'Al Nahdah', true, 5200, 2.7, 'North-Central Jeddah'],
    ['Jeddah', 'المحمدية', 'Al Muhammadiyah', true, 6300, 3.5, 'North Jeddah Waterfront'],
    ['Jeddah', 'البساتين', 'Al Basateen', true, 6100, 3.4, 'North Jeddah'],
    ['Jeddah', 'المرجان', 'Al Murjan', true, 6900, 3.9, 'North Jeddah Waterfront'],
    ['Jeddah', 'السلامة', 'Al Salamah', false, 4900, 1.9, 'Central Jeddah'],
    ['Jeddah', 'الفيصلية', 'Al Faisaliyah', false, 4300, 1.4, 'Central Jeddah'],
    ['Jeddah', 'الصفا', 'Al Safa', false, 3900, 1.6, 'Central-East Jeddah'],
    ['Jeddah', 'المروة', 'Al Marwah', true, 4100, 2.1, 'Airport Corridor'],
    ['Jeddah', 'الحمدانية', 'Al Hamdaniyah', true, 2900, 2.8, 'North-East Jeddah'],
    ['Jeddah', 'الصواري', 'Al Sawari', true, 3200, 3.3, 'North Obhur Expansion'],
    ['Jeddah', 'الياقوت', 'Al Yaqout', true, 3400, 3.6, 'North Obhur Expansion'],
    ['Jeddah', 'الزمرد', 'Al Zumurrud', true, 3100, 3.2, 'North Obhur Expansion'],
    ['Jeddah', 'الأصالة', 'Al Asalah', true, 3300, 3.0, 'North Jeddah Airport'],
    ['Jeddah', 'بريمان', 'Briman', false, 2400, 1.3, 'East Jeddah'],
    ['Jeddah', 'السامر', 'Al Samer', false, 2800, 1.2, 'East Jeddah'],
    ['Jeddah', 'المنار', 'Al Manar', false, 2900, 1.5, 'East Jeddah'],
    ['Jeddah', 'الأجواد', 'Al Ajwad', false, 2600, 1.1, 'East Jeddah'],
    ['Jeddah', 'النسيم', 'Al Naseem Jeddah', false, 3400, 1.4, 'Central-East Jeddah'],
    ['Jeddah', 'السليمانية', 'Al Sulimaniyah Jeddah', false, 3500, 1.5, 'Central Jeddah'],
    ['Jeddah', 'الخالدية', 'Al Khalidiyah', false, 6400, 2.9, 'Jeddah Central'],
    ['Jeddah', 'الأندلس', 'Al Andalus', false, 6200, 3.1, 'Jeddah Central'],
    ['Jeddah', 'مشرفة', 'Mushrifah', false, 3800, 1.6, 'Central Jeddah'],
    ['Jeddah', 'بني مالك', 'Bani Malik', false, 3200, 1.2, 'Central Jeddah'],
    ['Jeddah', 'الوزيرية', 'Al Waziriyah', false, 2100, 0.9, 'South Jeddah'],
    ['Jeddah', 'السنابل', 'Al Sanabil', false, 2300, 1.0, 'South Jeddah'],
    ['Jeddah', 'طيبة', 'Taibah Jeddah', true, 2700, 2.2, 'North-East Jeddah'],
    // Dammam & Al Khobar & Dhahran (30)
    ['Dammam', 'الشاطئ الغربي', 'Al Shati West', true, 4100, 2.4, 'Dammam Corniche'],
    ['Dammam', 'الشاطئ الشرقي', 'Al Shati East', true, 4300, 2.6, 'Dammam Corniche'],
    ['Dammam', 'الفيصلية', 'Al Faisaliyah Dammam', true, 3200, 2.1, 'West Dammam Growth'],
    ['Dammam', 'الضاحية', 'Al Dhahiyah', true, 2200, 3.0, 'West Dammam Expansion'],
    ['Dammam', 'النور', 'Al Noor', false, 2600, 1.5, 'West Dammam'],
    ['Dammam', 'أحد', 'Uhud', false, 2700, 1.6, 'West Dammam'],
    ['Dammam', 'بدر', 'Badr Dammam', false, 2500, 1.4, 'West Dammam'],
    ['Dammam', 'المنار', 'Al Manar Dammam', true, 3100, 2.2, 'West Dammam Growth'],
    ['Dammam', 'الفاخرية', 'Al Fakhriyah', true, 3300, 2.3, 'South-West Dammam'],
    ['Dammam', 'الفردوس', 'Al Firdaws', false, 2900, 1.8, 'Central Dammam'],
    ['Dammam', 'الجامعيين', 'Al Jamaiyeen', false, 3400, 1.7, 'Central Dammam'],
    ['Dammam', 'الروضة', 'Al Rawdah Dammam', false, 3300, 1.5, 'Central Dammam'],
    ['Dammam', 'المزروعية', 'Al Mazruiyah', false, 3500, 1.4, 'Central Dammam'],
    ['Dammam', 'الريان', 'Al Rayyan Dammam', false, 3400, 1.6, 'Central Dammam'],
    ['Dammam', 'الندى', 'Al Nada', true, 3600, 2.0, 'South Dammam'],
    ['Dammam', 'طيبة', 'Taibah Dammam', true, 2800, 2.1, 'West Dammam Growth'],
    ['Dammam', 'العنود', 'Al Anoud', false, 2700, 1.1, 'North-Central Dammam'],
    ['Dammam', 'الخليج', 'Al Khaleej Dammam', false, 2800, 1.2, 'Central Dammam'],
    ['Al Khobar', 'العزيزية', 'Al Aziziyah Khobar', true, 2900, 3.4, 'Half Moon Bay Corridor'],
    ['Al Khobar', 'الحزام الذهبي', 'Al Hizam Al Dhahabi', false, 5900, 2.9, 'Khobar Prime'],
    ['Al Khobar', 'الحزام الأخضر', 'Al Hizam Al Akhdar', false, 5400, 2.7, 'Khobar Prime'],
    ['Al Khobar', 'العليا', 'Al Olaya Khobar', true, 4800, 3.1, 'Khobar Commercial'],
    ['Al Khobar', 'العقربية', 'Al Aqrabiyah', false, 3800, 1.8, 'Central Khobar'],
    ['Al Khobar', 'الراكة الجنوبية', 'Al Rakah South', true, 4400, 2.9, 'Khobar-Dammam Spine'],
    ['Al Khobar', 'الكورنيش', 'Al Khobar Corniche', true, 6700, 3.8, 'Eastern Waterfront'],
    ['Al Khobar', 'الخزامى', 'Al Khuzama Khobar', true, 3300, 3.2, 'South Khobar Growth'],
    ['Al Khobar', 'التحلية', 'Al Tahliyah', true, 3100, 3.0, 'South Khobar Growth'],
    ['Al Khobar', 'الشراع', 'Al Shiraa', true, 2800, 3.3, 'Aziziyah Waterfront'],
    ['Dhahran', 'الدوحة', 'Al Doha', false, 4700, 2.1, 'Dhahran Residential'],
    ['Dhahran', 'الدانة', 'Al Danah', false, 4500, 2.2, 'Dhahran Innovation'],
    // Makkah, Madinah, Taif, Abha, Tabuk, Buraidah (45)
    ['Makkah', 'العزيزية', 'Al Aziziyah Makkah', true, 6800, 4.4, 'Haram Ring Corridor'],
    ['Makkah', 'الشوقية', 'Al Shawqiyah', true, 4200, 2.9, 'West Makkah'],
    ['Makkah', 'بطحاء قريش', 'Batha Quraish', true, 3900, 2.7, 'South Makkah'],
    ['Makkah', 'النسيم', 'Al Naseem Makkah', true, 4500, 3.1, 'Haram East Axis'],
    ['Makkah', 'العوالي', 'Al Awali', true, 4800, 3.5, 'Makkah Residential'],
    ['Makkah', 'الزاهر', 'Al Zaher', false, 3600, 1.9, 'Central Makkah'],
    ['Makkah', 'النزهة', 'Al Nuzha Makkah', false, 3700, 1.8, 'Central Makkah'],
    ['Makkah', 'الشرائع', 'Al Sharai', false, 2400, 1.6, 'East Makkah'],
    ['Makkah', 'ولي العهد', 'Wali Al Ahd', true, 2200, 2.8, 'South Makkah Expansion'],
    ['Makkah', 'الرصيفة', 'Al Rusayfah', false, 4300, 2.5, 'Haram Rail Axis'],
    ['Makkah', 'المسفلة', 'Al Misfalah', false, 9500, 5.2, 'Central Haram Zone'],
    ['Makkah', 'أجياد', 'Ajyad', false, 14500, 6.0, 'Central Haram Zone'],
    ['Madinah', 'العزيزية', 'Al Aziziyah Madinah', true, 3300, 2.5, 'West Madinah'],
    ['Madinah', 'العتب', 'Al Atb', false, 2600, 1.6, 'Madinah Urban'],
    ['Madinah', 'قباء', 'Quba', false, 4600, 3.2, 'Quba Boulevard Axis'],
    ['Madinah', 'العوالي', 'Al Awali Madinah', false, 4100, 2.9, 'South-East Madinah'],
    ['Madinah', 'شوران', 'Shuran', true, 2900, 3.1, 'South Madinah Growth'],
    ['Madinah', 'المطار', 'Al Matar Madinah', false, 3200, 2.3, 'Airport Axis'],
    ['Madinah', 'الخالدية', 'Al Khalidiyah Madinah', false, 3700, 2.1, 'Central Madinah'],
    ['Madinah', 'الدفاع', 'Al Difaa', true, 2700, 2.4, 'West Madinah'],
    ['Madinah', 'السلام', 'Al Salam Madinah', false, 3100, 2.0, 'West Madinah'],
    ['Madinah', 'الرانوناء', 'Al Ranuna', true, 2500, 2.6, 'South Madinah Growth'],
    ['Taif', 'شهار', 'Shihar', false, 2600, 1.8, 'Central Taif'],
    ['Taif', 'الوسام', 'Al Wissam', true, 2300, 2.3, 'South Taif Highlands'],
    ['Taif', 'الهدا', 'Al Hada', false, 3400, 2.9, 'Highland Tourism'],
    ['Taif', 'الشفا', 'Al Shifa Taif', false, 3100, 2.7, 'Highland Tourism'],
    ['Taif', 'الحوية', 'Al Hawiyah', false, 1900, 1.5, 'New Taif Airport Axis'],
    ['Taif', 'الريان', 'Al Rayyan Taif', false, 2200, 1.7, 'Taif Urban'],
    ['Abha', 'المحالة', 'Al Mahalah', true, 2700, 3.1, 'Abha-Khamis Spine'],
    ['Abha', 'المنسك', 'Al Mansak', false, 2900, 2.4, 'Central Abha'],
    ['Abha', 'المروج', 'Al Muruj Abha', false, 2600, 2.2, 'Central Abha'],
    ['Abha', 'السودة', 'Al Soudah', false, 3800, 4.9, 'Soudah Peaks Giga-Project'],
    ['Abha', 'الموظفين', 'Al Muwazzafin', false, 2800, 2.3, 'Central Abha'],
    ['Abha', 'النزهة', 'Al Nuzha Abha', false, 2400, 1.9, 'Abha Urban'],
    ['Tabuk', 'المروج', 'Al Muruj Tabuk', false, 2100, 2.7, 'NEOM Gateway'],
    ['Tabuk', 'المصيف', 'Al Maseef Tabuk', false, 1900, 2.5, 'NEOM Gateway'],
    ['Tabuk', 'الورود', 'Al Wurud Tabuk', false, 2200, 2.6, 'NEOM Gateway'],
    ['Tabuk', 'الراجحي', 'Al Rajhi Tabuk', false, 1800, 2.3, 'Tabuk Urban'],
    ['Tabuk', 'القدس', 'Al Quds Tabuk', false, 1700, 2.1, 'Tabuk Urban'],
    ['Tabuk', 'دمج', 'Damj', false, 1600, 2.0, 'Tabuk Urban'],
    ['Buraidah', 'الريان', 'Al Rayyan Buraidah', false, 1900, 1.7, 'Qassim Urban'],
    ['Buraidah', 'النهضة', 'Al Nahdah Buraidah', false, 1800, 1.6, 'Qassim Urban'],
    ['Buraidah', 'الفايزية', 'Al Fayziyah', false, 1700, 1.5, 'Qassim Urban'],
    ['Buraidah', 'الأفق', 'Al Ufuq', false, 2000, 1.9, 'North Buraidah'],
    ['Buraidah', 'الإسكان', 'Al Iskan Buraidah', false, 1850, 1.6, 'Qassim Urban'],
];

function cleanText(s = '') {
    return String(s || '')
        .toLowerCase()
        .replace(/[\u064B-\u065F]/g, '')
        .replace(/أ|إ|آ/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .replace(/^حي\s+/i, '')
        .replace(/\s+/g, ' ')
        .trim();
}

export const DISTRICTS = RAW_DISTRICTS.map(([city_en, district_ar, district_en, white_land_tax_zone, median_benchmark_sar_sqm, qoq_delta_pct, vision_2030_corridor]) => {
    const city = CITY_DEFS.find((c) => c.en === city_en) || CITY_DEFS[0];
    return {
        region_ar: city.region_ar,
        region_en: city.region_en,
        city_ar: city.ar,
        city_en: city.en,
        district_ar,
        district_en,
        white_land_tax_zone,
        median_benchmark_sar_sqm,
        qoq_delta_pct,
        vision_2030_corridor: vision_2030_corridor || city.corridor,
    };
});

export function normalizeCity(raw = '') {
    const key = cleanText(raw);
    if (!key) return null;
    return CITY_DEFS.find((c) => c.aliases.some((a) => cleanText(a) === key || key.includes(cleanText(a)))) || null;
}

export function normalizeDistrict(rawDistrict = '', rawCity = '') {
    const dKey = cleanText(rawDistrict);
    const cityObj = normalizeCity(rawCity);
    if (!dKey) return null;
    const pool = cityObj ? DISTRICTS.filter((d) => d.city_en === cityObj.en) : DISTRICTS;
    return (
        pool.find((d) => cleanText(d.district_ar) === dKey || cleanText(d.district_en) === dKey) ||
        pool.find((d) => cleanText(d.district_ar).includes(dKey) || cleanText(d.district_en).includes(dKey)) ||
        null
    );
}

export function normalizePropertyType(raw = '') {
    const s = cleanText(raw);
    if (!s) return 'unknown';
    if (s.includes('ارض') || s.includes('land') || s.includes('plot')) return 'land';
    if (s.includes('فيلا') || s.includes('villa')) return 'villa';
    if (s.includes('شقه') || s.includes('شقة') || s.includes('apartment') || s.includes('flat')) return 'apartment';
    if (s.includes('عمار') || s.includes('building')) return 'building';
    if (s.includes('دور') || s.includes('floor')) return 'floor';
    if (s.includes('تجار') || s.includes('محل') || s.includes('مكتب') || s.includes('commercial')) return 'commercial';
    return 'unknown';
}

export function normalizeClassification(raw = '') {
    const s = cleanText(raw);
    if (s.includes('تجار') || s.includes('commercial')) return 'commercial';
    if (s.includes('زراع') || s.includes('agri')) return 'agricultural';
    if (s.includes('مختلط') || s.includes('mixed')) return 'mixed';
    return 'residential';
}
