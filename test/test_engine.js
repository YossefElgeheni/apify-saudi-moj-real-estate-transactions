import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DISTRICTS, normalizeCity, normalizeDistrict } from '../src/districts.js';
import {
    buildBenchmarkRecords,
    compareAskingVsSold,
    computeDistrictValuation,
    parseCsvRecords,
} from '../src/engine.js';
import { createRequestHandler } from '../src/server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

assert.ok(DISTRICTS.length >= 150, `Expected >=150 Saudi districts, got ${DISTRICTS.length}`);
assert.equal(normalizeCity('الرياض').en, 'Riyadh');
assert.equal(normalizeDistrict('الياسمين', 'Riyadh').district_en, 'Al Yasmin');
assert.equal(normalizeDistrict('Al Olaya', 'Riyadh').white_land_tax_zone, true);

const csvSample = `\uFEFFtransaction_id,transaction_date,city,district,property_type,classification,area_sqm,price_sar
TX-1,2026-08-10,الرياض,الياسمين,فيلا,سكني,300,1800000
TX-2,2026-08-12,الرياض,الياسمين,فيلا,سكني,400,2600000
TX-3,2026-08-15,Riyadh,Al Yasmin,villa,residential,350,2450000`;

const parsed = parseCsvRecords(csvSample, 'test-csv');
assert.equal(parsed.length, 3);
assert.equal(parsed[0].district_en, 'Al Yasmin');
assert.equal(parsed[0].price_per_sqm_sar, 6000);
assert.equal(parsed[0].quarter, '2026-Q3');

const valLive = computeDistrictValuation({ city: 'Riyadh', district: 'Al Yasmin', liveRecords: parsed });
assert.equal(valLive.data_mode, 'live_open_data');
assert.equal(valLive.median_price_per_sqm_sar, 6500);

const cmp = compareAskingVsSold({ city: 'Riyadh', district: 'Al Yasmin', askingPriceSar: 2800000, areaSqm: 350, liveRecords: parsed });
assert.equal(cmp.verdict, 'overpriced');

const bench = buildBenchmarkRecords({ cities: ['Riyadh'], maxRecords: 10 });
assert.equal(bench.length, 10);
assert.equal(bench[0].data_mode, 'official_benchmark_fallback');

const schemaRaw = fs.readFileSync(path.join(rootDir, '.actor', 'dataset_schema.json'), 'utf8');
const schema = JSON.parse(schemaRaw);
assert.equal(schema.fields.$schema, undefined, 'Must omit explicit $schema URI for Apify AJV compiler');
assert.ok(Buffer.byteLength(schemaRaw, 'utf8') < 64000);

// Server & MCP PPE test
const charges = [];
const server = http.createServer(createRequestHandler({
    charge: async (e) => { charges.push(e); return { eventChargeLimitReached: false }; },
}));
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
try {
    assert.equal((await fetch(`${base}/health`)).status, 200);
    const valRes = await (await fetch(`${base}/v1/valuation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Actor-Request-ID': 'r1' },
        body: JSON.stringify({ city: 'Riyadh', district: 'الياسمين' }),
    })).json();
    assert.equal(valRes.charged, true);
    assert.equal(charges.length, 1);

    const nfRes = await (await fetch(`${base}/v1/valuation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Actor-Request-ID': 'r2' },
        body: JSON.stringify({ city: 'Nowhere', district: 'MissingDistrictXYZ' }),
    })).json();
    assert.equal(nfRes.status, 'not_found');
    assert.equal(nfRes.charged, false);
    assert.equal(charges.length, 1, 'not_found must not bill');

    const mcpCall = await (await fetch(`${base}/mcp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Actor-Request-ID': 'r3' },
        body: JSON.stringify({
            jsonrpc: '2.0', id: 1, method: 'tools/call',
            params: { name: 'compare_asking_vs_sold', arguments: { city: 'Riyadh', district: 'Al Malqa', askingPriceSar: 2000000, areaSqm: 350 } },
        }),
    })).json();
    const out = JSON.parse(mcpCall.result.content[0].text);
    assert.equal(out.verdict, 'underpriced');
    assert.equal(out.charged, true);
    assert.equal(charges.length, 2);
} finally {
    await new Promise((r) => server.close(r));
}

console.log(`PASS: Saudi MOJ Real Estate tests passed (${DISTRICTS.length} districts, 0 errors).`);
