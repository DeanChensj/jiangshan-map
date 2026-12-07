#!/usr/bin/env node
/**
 * Post-deploy search engine URL submission for Jiangshan Atlas (江山时序).
 * Submits URLs from sitemap.xml to IndexNow (Bing / ChatGPT Search / Yandex)
 * and optionally Baidu Ziyuan API when BAIDU_PUSH_TOKEN is configured.
 *
 * Usage:
 *   node scripts/push_search_engines.js [--dry-run] [--indexnow-only] [--baidu-only]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const HOST = 'deanchen.me';
const BASE_URL = 'https://deanchen.me/jiangshan-map';
const INDEXNOW_KEY = '8f4c2a91e6b34d70a5c81f29d3e76b04';
const KEY_LOCATION = `${BASE_URL}/${INDEXNOW_KEY}.txt`;
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
const INDEXNOW_BATCH_SIZE = 10000;
const BAIDU_BATCH_SIZE = 100;
const REQUEST_TIMEOUT_MS = 15000;

function extractSitemapUrls(xmlContent) {
  const seen = new Set();
  const urls = [];
  const locRe = /<loc>([^<]+)<\/loc>/gi;
  let m;
  while ((m = locRe.exec(xmlContent)) !== null) {
    const url = m[1].trim();
    if (!url.startsWith(`${BASE_URL}/`)) continue;
    if (seen.has(url)) continue;
    seen.add(url);
    urls.push(url);
  }
  return urls;
}

function verifyIndexNowKeyFile(rootDir = ROOT) {
  const keyPath = path.join(rootDir, `${INDEXNOW_KEY}.txt`);
  if (!fs.existsSync(keyPath)) {
    throw new Error(`Missing IndexNow key file: ${keyPath}`);
  }
  const actual = fs.readFileSync(keyPath, 'utf8').trim();
  if (actual !== INDEXNOW_KEY) {
    throw new Error(`IndexNow key file mismatch: expected "${INDEXNOW_KEY}", got "${actual}"`);
  }
  return keyPath;
}

function buildIndexNowPayload(urlList) {
  return {
    host: HOST,
    key: INDEXNOW_KEY,
    keyLocation: KEY_LOCATION,
    urlList,
  };
}

function buildBaiduEndpoint(site, token) {
  const parsed = new URL(String(site || '').trim());
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Invalid Baidu site protocol: ${parsed.protocol}`);
  }
  const cleanPath = parsed.pathname === '/' ? '' : parsed.pathname;
  const normalizedSite = `${parsed.protocol}//${parsed.host}${cleanPath}`;
  return `http://data.zz.baidu.com/urls?site=${normalizedSite}&token=${encodeURIComponent(String(token || '').trim())}`;
}

function chunkArray(items, size) {
  const chunks = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

async function submitIndexNow(urls, { dryRun = false } = {}) {
  const batches = chunkArray(urls, INDEXNOW_BATCH_SIZE);
  for (let i = 0; i < batches.length; i++) {
    const payload = buildIndexNowPayload(batches[i]);
    if (dryRun) {
      console.log(
        `[dry-run] IndexNow batch ${i + 1}/${batches.length}: ${batches[i].length} URLs -> ${INDEXNOW_ENDPOINT} (keyLocation=${KEY_LOCATION})`
      );
      continue;
    }
    const res = await fetch(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const text = await res.text();
    if (res.status !== 200 && res.status !== 202) {
      throw new Error(`IndexNow HTTP ${res.status}: ${text || res.statusText}`);
    }
    console.log(
      `IndexNow batch ${i + 1}/${batches.length}: HTTP ${res.status} (${batches[i].length} URLs)`
    );
  }
}

async function submitBaidu(urls, { dryRun = false } = {}) {
  const token = String(process.env.BAIDU_PUSH_TOKEN || '').trim();
  const site = String(process.env.BAIDU_PUSH_SITE || `https://${HOST}`).trim();
  if (!token) {
    console.log('Baidu push skipped: BAIDU_PUSH_TOKEN is not set.');
    return;
  }
  const endpoint = buildBaiduEndpoint(site, token);
  const batches = chunkArray(urls, BAIDU_BATCH_SIZE);
  for (let i = 0; i < batches.length; i++) {
    if (dryRun) {
      console.log(
        `[dry-run] Baidu batch ${i + 1}/${batches.length}: ${batches[i].length} URLs -> site=${site}`
      );
      continue;
    }
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      body: batches[i].join('\n'),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const text = await res.text();
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch (_) {}
    if (!res.ok) {
      throw new Error(`Baidu HTTP ${res.status}: ${text || res.statusText}`);
    }
    const success = parsed && typeof parsed.success === 'number' ? parsed.success : batches[i].length;
    const remain = parsed && typeof parsed.remain === 'number' ? parsed.remain : 'unknown';
    console.log(
      `Baidu batch ${i + 1}/${batches.length}: success=${success}, remain=${remain}`
    );
    if (remain === 0) {
      console.log('Baidu daily quota reached (remain=0); stopping further Baidu batches.');
      break;
    }
  }
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has('--dry-run');
  const indexNowOnly = args.has('--indexnow-only');
  const baiduOnly = args.has('--baidu-only');

  verifyIndexNowKeyFile(ROOT);
  const sitemapPath = path.join(ROOT, 'sitemap.xml');
  const urls = extractSitemapUrls(fs.readFileSync(sitemapPath, 'utf8'));
  if (urls.length === 0) {
    throw new Error('No Jiangshan Atlas URLs found in sitemap.xml');
  }
  console.log(`Loaded ${urls.length} URLs from sitemap.xml`);

  const errors = [];
  if (!baiduOnly) {
    try {
      await submitIndexNow(urls, { dryRun });
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      errors.push(`IndexNow: ${msg}`);
      console.error(`IndexNow submission failed: ${msg}`);
    }
  }
  if (!indexNowOnly) {
    try {
      await submitBaidu(urls, { dryRun });
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      errors.push(`Baidu: ${msg}`);
      console.error(`Baidu submission failed: ${msg}`);
    }
  }
  if (errors.length > 0) {
    throw new Error(errors.join('; '));
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(`Search engine submission failed: ${err && err.message ? err.message : err}`);
    process.exit(1);
  });
}

module.exports = {
  HOST,
  BASE_URL,
  INDEXNOW_KEY,
  KEY_LOCATION,
  extractSitemapUrls,
  verifyIndexNowKeyFile,
  buildIndexNowPayload,
  buildBaiduEndpoint,
};
