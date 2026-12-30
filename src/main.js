import crypto from 'node:crypto';
import { Actor, log } from 'apify';
import { ImpitHttpClient } from '@crawlee/impit-client';
import {
    buildBenchmarkRecords,
    compareAskingVsSold,
    fetchLiveOpenDataResources,
} from './engine.js';
import { normalizeCity, normalizeDistrict } from './districts.js';
import { startStandbyServer } from './server.js';

const BATCH_EVENT_NAME = 'transaction-record';
const FREE_TIER_CAP = 25;

await Actor.init();

try {
    const metaOrigin = Actor.configuration?.metaOrigin ?? process.env.APIFY_META_ORIGIN;

    if (metaOrigin === 'STANDBY') {
        const port =
            Actor.configuration?.standbyPort ||
            Actor.configuration?.containerPort ||
            Number(process.env.ACTOR_WEB_SERVER_PORT || process.env.APIFY_CONTAINER_PORT) ||
            4321;
        await startStandbyServer({
            port,
            log,
            charge: ({ eventName, count, requestId, idempotencyKey }) =>
                Actor.charge({ eventName, count, requestId, idempotencyKey }),
        });
    } else {
        const startedAt = new Date().toISOString();
        const runId = Actor.configuration?.actorRunId || process.env.ACTOR_RUN_ID || process.env.APIFY_ACTOR_RUN_ID || crypto.randomUUID();

        let input = {};
        try {
            input = (await Actor.getInput()) ?? {};
        } catch {
            input = {};
        }

        const {
            cities = [],
            districts = [],
            propertyTypes = [],
            quarter = '',
            resourceUrls = [],
            minPriceSar = null,
            maxPriceSar = null,
            askingPriceSar = null,
            areaSqm = null,
            maxRecords = 50,
        } = input;

        const isAtHome = Boolean(Actor.configuration?.isAtHome ?? Actor.isAtHome?.());
        const isPaying = Boolean(Actor.configuration?.userIsPaying ?? (process.env.APIFY_USER_IS_PAYING === 'true'));
        const limit = Math.min(maxRecords || 50, isAtHome && !isPaying ? FREE_TIER_CAP : Number.MAX_SAFE_INTEGER);

        let records = [];
        let dataMode = 'official_benchmark_fallback';

        if (Array.isArray(resourceUrls) && resourceUrls.length > 0) {
            log.info(`Fetching ${resourceUrls.length} live open data resource(s)...`);
            const live = await fetchLiveOpenDataResources(resourceUrls, new ImpitHttpClient());
            if (live.length > 0) {
                records = live;
                dataMode = 'live_open_data';
            }
        }

        if (records.length === 0) {
            records = buildBenchmarkRecords({ cities, districts, quarter: quarter || '2026-Q3', maxRecords: limit });
        } else {
            if (cities.length > 0) {
                const want = new Set(cities.map((c) => normalizeCity(c)?.en || String(c).toLowerCase()));
                records = records.filter((r) => want.has(r.city_en) || want.has(r.city_ar));
            }
            if (districts.length > 0) {
                const want = districts.map((d) => normalizeDistrict(d)?.district_en || String(d).toLowerCase());
                records = records.filter((r) => want.some((w) => r.district_en.toLowerCase() === w || r.district_ar.includes(w)));
            }
            if (propertyTypes.length > 0) {
                const want = new Set(propertyTypes.map((t) => String(t).toLowerCase()));
                records = records.filter((r) => want.has(r.property_type));
            }
            if (quarter) records = records.filter((r) => r.quarter === quarter);
            if (typeof minPriceSar === 'number') records = records.filter((r) => (r.price_sar ?? 0) >= minPriceSar);
            if (typeof maxPriceSar === 'number') records = records.filter((r) => (r.price_sar ?? Number.MAX_SAFE_INTEGER) <= maxPriceSar);
            records = records.slice(0, limit);
        }

        let pushed = 0;
        let charged = 0;
        for (const item of records) {
            item.charged = false;
            if (typeof Actor.charge === 'function' && ['verified', 'partial', 'benchmark'].includes(item.status)) {
                try {
                    const res = await Actor.charge({
                        eventName: BATCH_EVENT_NAME,
                        count: 1,
                        idempotencyKey: `${runId}:${item.transaction_id}`,
                    });
                    item.charged = true;
                    charged += 1;
                    await Actor.pushData(item);
                    pushed += 1;
                    if (res?.eventChargeLimitReached) break;
                    continue;
                } catch {
                    // Local run or PPE inactive
                }
            }
            await Actor.pushData(item);
            pushed += 1;
        }

        let valuationComparison = null;
        if (askingPriceSar && areaSqm && districts.length > 0) {
            valuationComparison = compareAskingVsSold({
                city: cities[0] || '',
                district: districts[0],
                askingPriceSar,
                areaSqm,
                liveRecords: dataMode === 'live_open_data' ? records : [],
            });
        }

        await Actor.setValue('RUN_SUMMARY', {
            version: '1.0.0',
            startedAt,
            finishedAt: new Date().toISOString(),
            status: pushed > 0 ? 'completed' : 'not_found',
            dataMode,
            sourceLicense: 'Saudi Open Data License v2.0',
            freeTierCapApplied: isAtHome && !isPaying,
            pushed,
            charged,
            valuationComparison,
        });
        log.info(`Finished Saudi MOJ Real Estate Actor. Mode: ${dataMode}, Pushed: ${pushed}, Charged: ${charged}.`);
    }
} catch (err) {
    log.exception(err, 'Fatal Actor runtime error');
    await Actor.fail(err?.message || 'Fatal Actor runtime error');
} finally {
    await Actor.exit();
}
