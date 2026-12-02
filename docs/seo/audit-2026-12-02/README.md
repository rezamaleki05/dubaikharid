# Audit evidence — 2 December 2026

Aggregate evidence only; no credentials or account emails. Read the parent SEO-FULL-AUDIT-2026-12-02.md for interpretation, dates and limits.

- GSC comparison CSV columns use current then previous periods. Homepage-specific query tables are distinct from sitewide tables. Zero-impression positions are undefined despite the UI rendering0.
- GSC daily dates follow the report timezone, not a verified Dubai timezone. Deployment timestamps explicitly use Dubai offset+04:00.
- GA CSVs preserve complete visible aggregate row labels rather than inferring missing dimensions. Source-filtered active users are not additive between sources/pages.
- Public page word counts are rough triage, not quality scores. Incoming counts include navigation and only the bounded SSR graph.
- Lighthouse is lab data; milliseconds are numeric in its CSV. INP/field CWV are unavailable. The trace summary and two filmstrip frames identify the catalog loading shift.
- Preview has intentionally noindex headers, disallow-all robots and an empty sitemap. Do not compare those rules to Production indexability.
- Source SHA256 hashes identify raw captures kept outside Git; hashes are provenance aids, not substitutes for authenticated source access.
