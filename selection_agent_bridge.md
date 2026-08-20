# 选品 Agent 接口契约

PMS 负责收集任务和显示状态；真实选品 Agent 负责浏览模型网站、核验授权、TikTok Shop重复、评分和输出表格。

## 任务接口

不要把一个自然语言任务直接交给两个环节。先由编排层生成 [selection_retrieval_contract.md](/D:/Program/3dPrint Projects/api/home_decor_product_workflow/selection_retrieval_contract.md) 定义的 `query_plan.json`，Agent-Reach 只能执行计划内的站点、查询数和结果上限。

```http
POST /api/selection-runs
Content-Type: application/json
```

任务 JSON 包含：

```json
{
  "theme": "日常家居摆件",
  "market": "欧美、日本、英国 / TikTok",
  "quantity": 5,
  "mode": "broad discovery",
  "history": "不带历史数据",
  "license": "需要商业使用授权",
  "price": "≤ 50 RMB",
  "printer": "Bambu Lab P1S + AMS / PLA",
  "print": "单件≤6小时，适合FDM",
  "proxyConfirmed": true,
  "sourcePlanConfirmed": true,
  "notes": "优先实用性，排除定制品和明显IP"
}
```

提交后，编排器应按 skill 顺序处理：主题/历史/代理前置确认 → 生成有限 Query Plan → Agent-Reach 发现 → URL规范化/去重 → 定制品和IP硬排除 → 许可层级 → 仅对短名单做 TikTok Shop重复检查 → 系列检查 → V2评分 → 输出本地 XLSX/TSV。Agent-Reach 的网页摘要不能直接当作商业授权或推荐结论。

## 结果接口

PMS 的“导入Agent结果JSON”接受数组，或 `{ "rows": [] }` / `{ "results": [] }`。每行至少应包含：

```json
{
  "name": "模型名称",
  "source": "来源网站",
  "status": "待核",
  "license": "A-confirmed commercial",
  "url": "https://...",
  "recommendation": "比较推荐"
}
```

完整交付仍应保留 skill 要求的完整字段，例如 `唯一标识`、`流程状态`、`同系列URL`、`重复指数`、`爆品核心吸引点`、`推荐分`、`打印成本与失败率` 和 `来源/证据`。

Agent-Reach 原始结果可用 `scripts/normalize_agent_reach_results.js` 转换：

```powershell
node scripts/normalize_agent_reach_results.js raw_agent_reach.json normalized_candidates.json
```

## 重要边界

当前 PMS 已完成任务队列、API落盘和结果导入显示；真实跨站检索仍需要由 Codex/Agent执行，不能把本地占位分析当作真实市场结果。真实运行时必须按 skill 的历史数据选择、代理确认、三站覆盖、授权证据和 Excel交付规则执行。PMS 后续接入时应显示 `query_plan`、每阶段计数、blocker、token/请求预算和最终覆盖率，而不是只显示一段 Agent 总结。
