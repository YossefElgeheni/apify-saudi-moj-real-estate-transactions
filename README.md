# Saudi MOJ Real Estate Transactions & Valuation (MCP)

**Dual-mode Batch + Multi-Tenant MCP Server Actor** for Saudi real estate open data (**`open.data.gov.sa` / Ministry of Justice / REGA** — *Saudi Open Data License v2.0*). Normalizes **150+ Saudi districts (Arabic ↔ English)** with **White Land Tax**, **Vision 2030 corridor** tags, median/P25/P75 SAR/sqm valuations, and asking-vs-sold comparisons.

## USE WHEN / DO NOT USE WHEN
- **USE WHEN:** You need normalized Saudi real estate benchmarks, MOJ/REGA CSV parsing, district SAR/sqm valuations, or live **`/mcp`** checks for AI agents and real estate CRM workflows.
- **DO NOT USE WHEN:** You need private owner contact numbers or gated brokerage listings.

## Transparent Pay-Per-Event Pricing
| Mode / Volume | Event | Price | Total |
| :--- | :--- | :--- | :--- |
| Free Trial | `transaction-record` | First **25 records** | **$0.00** |
| 1,000 Records | `transaction-record` | `$0.010` | **$10.00** |
| Live MCP Valuation | `district-valuation-report` | `$0.015` | **$0.015 / call** |
| Errors / Not Found | — | `$0.000` | **$0.00** |

*Volume discounts: **Bronze (`-10%`)**, **Silver (`-20%`)**, **Gold (`-30%`)**.*

## MCP Config (`mcp.json`)
```json
{
  "mcpServers": {
    "saudi-real-estate": {
      "url": "https://elgeheni--saudi-moj-real-estate-transactions.apify.actor/mcp",
      "headers": { "Authorization": "Bearer YOUR_APIFY_TOKEN" }
    }
  }
}
```
