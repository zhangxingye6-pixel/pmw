# Agent-Reach ↔ 产品检索 Skill 编排契约

## 目标

让 Agent-Reach 只做“有限、可追溯的证据获取”，让 `3d-print-product-selection` 只做“过滤、授权、TikTok实体重复、评分和落表”。两边之间不传网页全文、不传自由格式总结，只传带来源的候选证据对象。

## 四阶段流转

```text
1. 意图编译
   用户需求 → 约束、允许来源、查询词、预算、停止条件
        ↓
2. 有限发现
   Agent-Reach 按 Query Plan 搜索，返回候选卡片和证据片段
        ↓
3. 证据补全
   只对去重后的候选打开模型详情页、授权页、作者系列页和TikTok匹配页
        ↓
4. Skill筛选评分
   硬排除 → V2评分 → 人工审核 → XLSX/TSV → PMS
```

## Query Plan（禁止自由搜索）

每次运行先生成一份 `query_plan.json`，必须包含：

```json
{
  "run_id": "s20260820-001",
  "theme": "日常家居摆件",
  "target_market": ["US", "UK", "EU", "JP"],
  "channel": "TikTok",
  "mode": "broad discovery",
  "historical_data": "不带历史数据",
  "allowed_model_sites": ["MakerWorld", "Printables", "Thingiverse", "MyMiniFactory"],
  "planned_site_count": 4,
  "queries": [
    {"site": "MakerWorld", "q": "modern useful home decor organizer", "max_results": 8},
    {"site": "Printables", "q": "modern desk decor practical", "max_results": 8}
  ],
  "caps": {
    "max_sites": 4,
    "max_queries": 8,
    "max_results_per_query": 8,
    "max_discovery_rows": 32,
    "max_license_deep_checks": 12,
    "max_tiktok_checks": 8,
    "max_series_checks": 8
  },
  "stop_conditions": [
    "每个可访问站点至少保留2条候选",
    "去重后达到目标数量的4倍，或达到max_discovery_rows",
    "连续2个查询没有新候选则停止该站点"
  ]
}
```

模型站和市场/社交站必须分开：先发现模型，再对最多 `max_tiktok_checks` 条候选做 TikTok Shop 检查。不能对所有搜索结果逐条做 TikTok 审计。

## Agent-Reach 原始输出

Agent-Reach 每行只返回以下字段，网页正文放在 `evidence_excerpt`，限制为短片段：

```json
{
  "source_site": "MakerWorld",
  "source_type": "model_site",
  "title": "可见标题",
  "url": "https://...",
  "canonical_url": "https://...",
  "thumbnail_url": "https://...",
  "creator_url": "https://...",
  "license_text": null,
  "license_url": null,
  "price_text": null,
  "evidence_excerpt": "页面可见的短证据片段",
  "evidence_urls": ["https://..."],
  "retrieved_at": "2026-08-20T12:00:00+08:00",
  "query_id": "MakerWorld-q01"
}
```

Agent-Reach 不得填写推荐度、重复指数、商业授权结论或打印成本结论；这些属于产品检索 skill 的职责。

## Skill 规范化输入

规范化后每行必须带：`唯一标识`、`批次`、`来源网站`、`URL`、`流程状态=待核`、`来源/证据`。缺少标题或 canonical URL 的行直接丢弃并计入 `invalid_count`，不要让它进入候选池。

## Token和请求预算

- 先做 4 个站点 × 2 个查询，而不是全网搜索；
- 发现上限 32 行，去重后目标5个通常只需补到20行；
- 授权详情页最多12条；
- TikTok实体检查最多8条；
- 作者系列最多8条；
- 网页只保留标题、摘要、授权短文本和URL，不把整页HTML交给模型；
- 每站连续2次无新候选立即停止；
- 429/登录墙/区域阻塞只记录 blocker，不重跑已完成查询。

## 状态机

```text
queued
→ plan_ready
→ discovery_running
→ discovery_done
→ license_check
→ tiktok_check
→ scoring
→ pending_review
→ exported
```

任何环节失败都保留已完成的行和 blocker，不回退成“重新全网搜索”。

