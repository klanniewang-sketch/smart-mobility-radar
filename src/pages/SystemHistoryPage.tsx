import React from 'react';
import { Server, ShieldCheck, Coins, Clock, AlertTriangle, Activity } from 'lucide-react';
import { useRadarData } from '../hooks/useData';
import { SystemStatusBadge } from '../components/Badges';
import { formatDateTime } from '../utils/format';

export const SystemHistoryPage: React.FC = () => {
  const { data } = useRadarData();
  const status = data.status;

  const tokenPct = status?.token_usage?.budget_limit_cny
    ? Math.min(100, Math.round((status.token_usage.estimated_cost_cny / status.token_usage.budget_limit_cny) * 100))
    : 0;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">历史情报与系统管理</h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          监控每日自动更新任务、公开数据源健康状态、DeepSeek API 成本控制、历史快照与数据真实性规范
        </p>
      </div>

      {/* System Run Overview + Token Cost */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="terminal-card p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-bold text-sm">
              <Server className="h-4 w-4 text-brand-cyan" /> 采集与分析流水线状态
            </span>
            <SystemStatusBadge status={status?.status} />
          </div>
          <div className="space-y-1.5 text-slate-600 dark:text-slate-300">
            <div>最近运行时间：<span className="font-mono">{formatDateTime(status?.last_run_at)}</span></div>
            <div>最近成功时间：<span className="font-mono">{formatDateTime(status?.last_success_at)}</span></div>
            <div>异常降级机制：单源失败自动隔离；全链路失败保留历史有效数据不覆盖。</div>
          </div>
        </div>

        <div className="terminal-card p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-bold text-sm">
              <Coins className="h-4 w-4 text-brand-orange" /> DeepSeek API 成本监控
            </span>
            <span className="font-mono text-[11px] text-slate-400">{status?.token_usage?.model || 'deepseek-chat'}</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="terminal-panel p-2.5">
              <div className="text-slate-400">今日 Token 消耗</div>
              <div className="mt-1 font-mono text-lg font-bold">
                {(status?.token_usage?.daily_tokens ?? 0).toLocaleString()}
              </div>
            </div>
            <div className="terminal-panel p-2.5">
              <div className="text-slate-400">估算成本 / 日上限</div>
              <div className="mt-1 font-mono text-lg font-bold text-brand-orange">
                ¥{(status?.token_usage?.estimated_cost_cny ?? 0).toFixed(2)} / ¥{status?.token_usage?.budget_limit_cny ?? 10}
              </div>
            </div>
          </div>
          <div>
            <div className="mb-1 flex justify-between text-[11px] text-slate-500">
              <span>预算使用率</span>
              <span className="font-mono">{tokenPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-navy-800">
              <div
                className={`h-full rounded-full ${tokenPct > 85 ? 'bg-red-500' : 'bg-brand-cyan'}`}
                style={{ width: `${tokenPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="terminal-card border-amber-500/30 bg-amber-500/5 p-5 space-y-2.5 text-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4" /> 公开数据与信息安全提示
          </div>
          <p className="leading-relaxed text-slate-700 dark:text-slate-200">
            本系统默认通过 GitHub Pages 部署，面向公开合法渠道情报（政府官网、证监会/交易所公告、企业官方发布与权威媒体）。
          </p>
          <p className="leading-relaxed font-medium text-amber-800 dark:text-amber-200">
            严禁将未公开的内部招商洽谈纪要、敏感政策草案、企业保密报价或内部审批信息写入公开仓库或公开站点。
          </p>
        </div>
      </div>

      {/* Data Source Health Monitor */}
      <section className="terminal-card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-navy-700 dark:bg-navy-850">
          <Activity className="h-4 w-4 text-brand-cyan" />
          <h2 className="text-sm font-bold">公开数据源健康监控</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-navy-700 dark:text-slate-400">
                <th className="p-3">数据源名称</th>
                <th className="p-3">可信层级</th>
                <th className="p-3">运行状态</th>
                <th className="p-3">最近检查时间</th>
                <th className="p-3">抓取条数</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-navy-800">
              {(status?.sources_health || []).map((src, idx) => (
                <tr key={idx}>
                  <td className="p-3 font-medium">{src.name}</td>
                  <td className="p-3 font-mono text-slate-500">{src.tier || 'Tier 1'}</td>
                  <td className="p-3">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        src.status === 'ok' || src.status === 'healthy' || src.status === 'success'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : src.status === 'degraded' || src.status === 'partial'
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            : 'bg-red-500/15 text-red-600 dark:text-red-400'
                      }`}
                    >
                      {src.status}
                    </span>
                  </td>
                  <td className="p-3 font-mono text-slate-500">{formatDateTime(src.last_checked)}</td>
                  <td className="p-3 font-mono font-bold text-brand-cyan">{src.items_fetched}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Historical Archive Timeline & Logs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="terminal-card p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
            <Clock className="h-4 w-4 text-brand-cyan" /> 历史归档快照时间轴
          </h2>
          {data.historyIndex.length > 0 ? (
            <ol className="space-y-3 border-l border-slate-300 pl-4 dark:border-navy-700 text-xs">
              {data.historyIndex.map((h, idx) => (
                <li key={h.id || idx} className="relative">
                  <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-brand-cyan" />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold text-slate-500">{h.date}</span>
                    {h.status && <SystemStatusBadge status={h.status} />}
                    {(h.snapshot_note || h.type) && (
                      <span className="rounded bg-brand-cyan/15 px-1.5 py-0.5 text-[10px] font-medium text-brand-cyan">
                        {h.snapshot_note || h.type}
                      </span>
                    )}
                  </div>
                  {h.title && <div className="mt-1 font-medium">{h.title}</div>}
                  {h.summary && <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">{h.summary}</p>}
                  {h.counts && (
                    <div className="mt-1.5 flex flex-wrap gap-2 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                      <span>政策 {h.counts.policies ?? 0}</span>
                      <span>· 技术 {h.counts.tech_items ?? 0}</span>
                      <span>· 企业 {h.counts.companies ?? 0}</span>
                      <span>· 融资 {h.counts.funding ?? 0}</span>
                      <span>· 机会 {h.counts.opportunities ?? 0}</span>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-xs text-slate-500">暂无历史归档索引</p>
          )}
        </section>

        <section className="terminal-card p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
            <ShieldCheck className="h-4 w-4 text-brand-cyan" /> 方法论、真实性承诺与运行日志
          </h2>
          <div className="mb-4 space-y-2 rounded-lg bg-slate-50 p-3.5 text-xs text-slate-600 dark:bg-navy-850 dark:text-slate-300">
            <p>
              <strong>1. 严格区分事实与推演：</strong>
              所有招商机会均标注「已确定项目 / 公开扩张计划 / AI推断潜在机会」，避免将 AI 推理误当作已签约事实。
            </p>
            <p>
              <strong>2. 可信度与评分分离：</strong>
              数据来源可信度（高/中/待核实）与 100 分招商价值评分独立呈现；关键经营指标缺失时标注“未知”，绝不捏造数字。
            </p>
            <p>
              <strong>3. 6-Agent 审核流水线：</strong>
              每日通过采集清洗 → 政策研究 → 技术分析 → 招商研判 → 策略顾问 → 事实审校 6 个逻辑节点输出结构化 JSON 并校验落库。
            </p>
          </div>

          <div className="space-y-1.5 font-mono text-[11px]">
            {(status?.logs || []).map((log, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 rounded bg-slate-100/80 px-2.5 py-1.5 dark:bg-navy-900"
              >
                <span className="shrink-0 text-slate-400">{log.timestamp.slice(0, 19).replace('T', ' ')}</span>
                <span
                  className={`shrink-0 font-bold uppercase ${
                    log.level === 'error'
                      ? 'text-red-500'
                      : log.level === 'warn' || log.level === 'warning'
                        ? 'text-amber-500'
                        : 'text-brand-cyan'
                  }`}
                >
                  [{log.level}]
                </span>
                <span className="text-slate-700 dark:text-slate-300">{log.message}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
