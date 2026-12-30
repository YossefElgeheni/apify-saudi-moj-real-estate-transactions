import http from 'node:http';
import crypto from 'node:crypto';
import {
    buildBenchmarkRecords,
    compareAskingVsSold,
    computeDistrictValuation,
} from './engine.js';

const REPORT_EVENT_NAME = 'district-valuation-report';

const MCP_TOOLS = [
    {
        name: 'get_district_valuation',
        description: 'Return median/P25/P75 SAR/sqm valuation, QoQ delta, White Land Tax zone, and Vision 2030 corridor for any of 150+ Saudi districts (AR or EN).',
        inputSchema: {
            type: 'object',
            required: ['district'],
            properties: {
                city: { type: 'string', description: 'Saudi city (Arabic or English).' },
                district: { type: 'string', description: 'Saudi district (Arabic or English).' },
            },
        },
    },
    {
        name: 'compare_asking_vs_sold',
        description: 'Compare a listing askingPriceSar & areaSqm against the Saudi district median SAR/sqm and return underpriced/fair_market/overpriced verdict.',
        inputSchema: {
            type: 'object',
            required: ['district', 'askingPriceSar', 'areaSqm'],
            properties: {
                city: { type: 'string' },
                district: { type: 'string' },
                askingPriceSar: { type: 'number' },
                areaSqm: { type: 'number' },
            },
        },
    },
    {
        name: 'search_sold_transactions',
        description: 'Search normalized Saudi district real estate benchmarks or live records by city and district.',
        inputSchema: {
            type: 'object',
            properties: {
                cities: { type: 'array', items: { type: 'string' } },
                districts: { type: 'array', items: { type: 'string' } },
                maxRecords: { type: 'integer', default: 10 },
            },
        },
    },
];

function sendJson(res, statusCode, payload) {
    if (res.writableEnded) return;
    const body = JSON.stringify(payload);
    res.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(body),
    });
    res.end(body);
}

function readJson(req) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => {
            const raw = Buffer.concat(chunks).toString('utf8').trim();
            if (!raw) return resolve({});
            try { resolve(JSON.parse(raw)); } catch { reject(new Error('Invalid JSON')); }
        });
        req.on('error', reject);
    });
}

function getRequestId(req) {
    const h = req.headers['x-actor-request-id'];
    return typeof h === 'string' && h.trim() ? h.trim() : crypto.randomUUID();
}

export function createRequestHandler(deps = {}) {
    const charge = deps.charge || (async () => ({ eventChargeLimitReached: false }));

    async function maybeCharge(requestId, key, status) {
        if (!['verified', 'benchmark', 'partial'].includes(status)) return false;
        try {
            await charge({ eventName: REPORT_EVENT_NAME, count: 1, requestId, idempotencyKey: `${requestId}:${key}` });
            return true;
        } catch {
            return false;
        }
    }

    return async (req, res) => {
        const pathname = new URL(req.url || '/', 'http://localhost').pathname;
        const method = (req.method || 'GET').toUpperCase();

        if (method === 'GET' && pathname === '/' && req.headers['x-apify-container-server-readiness-probe']) {
            return sendJson(res, 200, { status: 'ready' });
        }
        if (method === 'GET' && (pathname === '/' || pathname === '/health')) {
            return sendJson(res, 200, { status: 'ok', service: 'saudi-moj-real-estate-transactions', version: '1.0.0', mcpPath: '/mcp' });
        }

        const requestId = getRequestId(req);

        if (method === 'POST' && pathname === '/v1/valuation') {
            let body;
            try { body = await readJson(req); } catch (e) { return sendJson(res, 400, { status: 'invalid_input', charged: false, error: e.message }); }
            const data = computeDistrictValuation({ city: body.city, district: body.district });
            const charged = await maybeCharge(requestId, `val:${data.city_en}:${data.district_en}`, data.status);
            return sendJson(res, 200, { ...data, charged });
        }

        if (method === 'POST' && pathname === '/v1/compare') {
            let body;
            try { body = await readJson(req); } catch (e) { return sendJson(res, 400, { status: 'invalid_input', charged: false, error: e.message }); }
            const data = compareAskingVsSold(body);
            const charged = await maybeCharge(requestId, `cmp:${data.city_en}:${data.district_en}:${body.askingPriceSar}`, data.status);
            return sendJson(res, 200, { ...data, charged });
        }

        if (method === 'POST' && pathname === '/mcp') {
            let rpc;
            try { rpc = await readJson(req); } catch (e) { return sendJson(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: e.message } }); }
            const { id = null, method: rpcMethod, params = {} } = rpc || {};

            if (rpcMethod === 'notifications/initialized') { res.writeHead(202); res.end(); return; }
            if (rpcMethod === 'initialize') {
                return sendJson(res, 200, {
                    jsonrpc: '2.0', id,
                    result: { protocolVersion: '2025-03-26', capabilities: { tools: {} }, serverInfo: { name: 'elgeheni-saudi-moj-real-estate', version: '1.0.0' } },
                });
            }
            if (rpcMethod === 'tools/list') return sendJson(res, 200, { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } });
            if (rpcMethod === 'tools/call') {
                const args = params?.arguments || {};
                let payload;
                if (params?.name === 'get_district_valuation') {
                    const data = computeDistrictValuation({ city: args.city, district: args.district });
                    payload = { ...data, charged: await maybeCharge(requestId, `val:${data.city_en}:${data.district_en}`, data.status) };
                } else if (params?.name === 'compare_asking_vs_sold') {
                    const data = compareAskingVsSold(args);
                    payload = { ...data, charged: await maybeCharge(requestId, `cmp:${data.city_en}:${data.district_en}:${args.askingPriceSar}`, data.status) };
                } else if (params?.name === 'search_sold_transactions') {
                    const rows = buildBenchmarkRecords({ cities: args.cities || [], districts: args.districts || [], maxRecords: Math.min(25, args.maxRecords || 10) });
                    const charged = rows.length > 0 ? await maybeCharge(requestId, `search:${rows.length}:${(args.cities || []).join(',')}`, 'benchmark') : false;
                    payload = { count: rows.length, charged, records: rows };
                } else {
                    return sendJson(res, 200, { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${params?.name}` } });
                }
                return sendJson(res, 200, {
                    jsonrpc: '2.0', id,
                    result: { content: [{ type: 'text', text: JSON.stringify(payload) }], isError: payload.status === 'invalid_input' },
                });
            }
            return sendJson(res, 200, { jsonrpc: '2.0', id, error: { code: -32601, message: `Unsupported method: ${rpcMethod}` } });
        }

        return sendJson(res, 404, { error: 'Not found', endpoints: ['/health', '/v1/valuation', '/v1/compare', '/mcp'] });
    };
}

export async function startStandbyServer({ port, charge, log }) {
    const server = http.createServer(createRequestHandler({ charge }));
    server.on('error', (err) => { log?.error?.(`Fatal server error: ${err.message}`); process.exit(1); });
    await new Promise((r) => server.listen(port, r));
    log?.info?.(`Saudi MOJ Real Estate Server Actor listening on port ${port} (/mcp)`);
    await new Promise((r) => {
        const stop = () => server.close(() => r());
        process.once('SIGTERM', stop);
        process.once('SIGINT', stop);
    });
}
