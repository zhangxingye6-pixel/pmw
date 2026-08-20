#!/usr/bin/env node
// 将 Agent-Reach 的受限 JSON 结果转换成产品检索 skill 可消费的候选卡片。
// 用法：node normalize_agent_reach_results.js raw.json normalized.json
const fs = require('fs');
const crypto = require('crypto');

const [,, input, output] = process.argv;
if (!input || !output) { console.error('usage: node normalize_agent_reach_results.js raw.json normalized.json'); process.exit(2); }
const raw = JSON.parse(fs.readFileSync(input, 'utf8'));
const rows = Array.isArray(raw) ? raw : (raw.rows || raw.results || []);
const seen = new Set(); const normalized = []; let invalid = 0; let duplicate = 0;
function canonical(url) { try { const u = new URL(url); u.hash=''; ['utm_source','utm_medium','utm_campaign','ref','share'].forEach(k=>u.searchParams.delete(k)); return u.toString().replace(/\/$/,''); } catch { return ''; } }
for (const row of rows) {
  const url = canonical(row.canonical_url || row.url);
  const title = String(row.title || row.name || '').trim();
  if (!url || !title) { invalid++; continue; }
  if (seen.has(url)) { duplicate++; continue; }
  seen.add(url);
  const id = crypto.createHash('sha1').update(url).digest('hex').slice(0,16);
  const evidence = [row.evidence_excerpt, ...(row.evidence_urls || [])].filter(Boolean).join(' | ');
  normalized.push({
    '唯一标识': id,
    '批次': row.run_id || 'agent-reach',
    '来源网站': row.source_site || new URL(url).hostname,
    '网站类型': row.source_type || 'model_site',
    '访问状态': row.access_status || '已读取摘要',
    '许可层级': row.license_text ? 'C-manual license verification' : '待核',
    '许可路径': row.license_url || '',
    '模型/产品名': title,
    'URL': url,
    '流程状态': '待核',
    '价格': row.price_text || '待核',
    '来源/证据': evidence || `Agent-Reach query=${row.query_id || 'unknown'} retrieved=${row.retrieved_at || 'unknown'}`,
    '_creator_url': row.creator_url || '',
    '_thumbnail_url': row.thumbnail_url || ''
  });
}
fs.writeFileSync(output, JSON.stringify({rows: normalized, stats:{input_count:rows.length, normalized_count:normalized.length, invalid_count:invalid, duplicate_count:duplicate}}, null, 2));
console.log(JSON.stringify({input_count:rows.length, normalized_count:normalized.length, invalid_count:invalid, duplicate_count:duplicate}));
