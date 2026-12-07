import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ExternalLink, Search, AlertCircle, FileText, Building2 } from 'lucide-react';
import { useRadarData } from '../hooks/useData';
import { CredibilityBadge } from '../components/Badges';

export const MarketCapitalPage: React.FC = () => {
  const { data, openCompanyDetail } = useRadarData();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<'market' | 'funding' | 'tianjin' | 'reports'>('market');
  const [fundingSearch, setFundingSearch] = useState(searchParams.get('q') || '');
  const [fundingTrack, setFundingTrack] = useState('all');
  const [reportType, setReportType] = useState<'weekly' | 'monthly'>('weekly');

  const fundingTracks = useMemo(
    () => Array.from(new Set(data.funding.map((f) => f.track).filter(Boolean))),
    [data.funding]
  );

  const filteredFunding = useMemo(() => {
    const q = fundingSearch.trim().toLowerCase();
    return data.funding.filter((f) => {
      if (fundingTrack !== 'all' && f.track !== fundingTrack) return false;
      if (
        q &&
        !f.company_name.toLowerCase().includes(q) &&
        !f.round.toLowerCase().includes(q) &&
        !f.region.toLowerCase().includes(q) &&
        !(f.investors || []).some((inv) => inv.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [data.funding, fundingTrack, fundingSearch]);

  const tj = data.market?.tianjin_special;
  const activeReports = reportType === 'weekly' ? data.weeklyReports : data.monthlyReports;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">市场与资本动态 · 天津高新区产业招商专题</h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          严格标注每项市场规模与销量数据的统计口径（不混用不同机构口径），并提供投融资台账与天津招商专题研报
        </p>
      </div>

      {/* Sub-tabs */}
      <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-1 text-xs dark:border-navy-700 dark:bg-navy-900">
        {(
          [
            ['market', '市场规模与销量交付'],
            ['funding', `投融资与 IPO 动态 (${data.funding.length})`],
            ['tianjin', '天津高新区招商专题'],
            ['reports', `周报 / 月报研判 (${data.weeklyReports.length + data.monthlyReports.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-md px-3.5 py-1.5 font-medium transition ${
              tab === key
                ? 'bg-brand-cyan text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: Market Size & Sales */}
      {tab === 'market' && (
        <div className="space-y-5">
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>统计口径严控原则：</strong>
              以下每张卡片均单独标注年份、单位、统计口径与原始出处，系统禁止将不同口径（如全球 vs 中国、出货量 vs 产值、渗透率 vs 保有量）强行合并绘图。
            </span>
          </div>

          <section>
            <h2 className="mb-3 text-sm font-bold">核心细分市场规模（公开权威口径）</h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {(data.market?.market_sizes || []).map((m, idx) => (
                <div key={m.id || idx} className="terminal-card flex flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-brand-cyan/15 px-2 py-0.5 text-[11px] font-medium text-brand-cyan">
                        {m.segment}
                      </span>
                      <span className="font-mono text-xs text-slate-400">{m.year}</span>
                    </div>
                    <div className="mt-2.5 flex items-baseline gap-2">
                      <span className="font-mono text-2xl font-bold text-slate-900 dark:text-white">
                        {m.value}
                      </span>
                      <span className="text-xs text-slate-500">{m.unit}</span>
                      {m.yoy_growth && (
                        <span className="ml-auto rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                          {m.yoy_growth}
                        </span>
                      )}
                    </div>
                    {m.metric && <div className="mt-1 text-xs font-medium">{m.metric}</div>}
                    <div className="mt-2 rounded bg-slate-100 px-2 py-1 text-[11px] text-slate-600 dark:bg-navy-850 dark:text-slate-300">
                      <strong>统计口径：</strong>
                      {m.caliber}
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] dark:border-navy-800">
                    <span className="truncate text-slate-500">{m.source_name}</span>
                    {m.source_url && (
                      <a
                        href={m.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-0.5 text-brand-cyan hover:underline"
                      >
                        出处 <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="terminal-card overflow-hidden">
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-navy-700 dark:bg-navy-850">
              <h2 className="text-sm font-bold">重点车企与核心零部件企业销量 / 交付量台账</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-navy-700 dark:text-slate-400">
                    <th className="p-3">企业</th>
                    <th className="p-3">类别</th>
                    <th className="p-3">指标</th>
                    <th className="p-3">数值</th>
                    <th className="p-3">同比</th>
                    <th className="p-3">统计口径</th>
                    <th className="p-3">来源</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-navy-800">
                  {(data.market?.sales_deliveries || []).map((s, idx) => {
                    const compName = s.company_name || s.company || '未知';
                    const hasProfile = s.company_id && data.companies.some((c) => c.id === s.company_id);
                    return (
                      <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-navy-900/50">
                        <td className="p-3 font-semibold whitespace-nowrap">
                          {hasProfile ? (
                            <button
                              type="button"
                              onClick={() => openCompanyDetail(s.company_id!)}
                              className="text-brand-cyan hover:underline"
                            >
                              {compName}
                            </button>
                          ) : (
                            compName
                          )}
                        </td>
                        <td className="p-3 whitespace-nowrap text-slate-500">{s.category || s.period || '—'}</td>
                        <td className="p-3">{s.metric}</td>
                        <td className="p-3 font-mono font-bold text-brand-cyan whitespace-nowrap">
                          {s.value} {s.unit || ''}
                        </td>
                        <td className="p-3 font-mono whitespace-nowrap">{s.yoy || '—'}</td>
                        <td className="p-3 text-slate-600 dark:text-slate-300">{s.caliber}</td>
                        <td className="p-3 whitespace-nowrap">
                          <a
                            href={s.source_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-brand-cyan hover:underline"
                          >
                            {s.source_name} <ExternalLink className="h-3 w-3" />
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Funding & IPO */}
      {tab === 'funding' && (
        <div className="space-y-4">
          <div className="terminal-card flex flex-wrap items-center gap-3 p-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={fundingSearch}
                onChange={(e) => setFundingSearch(e.target.value)}
                placeholder="搜索企业、轮次、投资方、区域..."
                className="terminal-input w-full pl-9 text-xs"
              />
            </div>
            <select
              value={fundingTrack}
              onChange={(e) => setFundingTrack(e.target.value)}
              className="terminal-input text-xs"
            >
              <option value="all">全部赛道</option>
              {fundingTracks.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="terminal-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-navy-700 dark:bg-navy-850 dark:text-slate-400">
                    <th className="p-3">日期</th>
                    <th className="p-3">企业</th>
                    <th className="p-3">赛道</th>
                    <th className="p-3">轮次 / 事件</th>
                    <th className="p-3">金额</th>
                    <th className="p-3">投资方</th>
                    <th className="p-3">政府基金</th>
                    <th className="p-3">可信度</th>
                    <th className="p-3">来源</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-navy-800">
                  {filteredFunding.map((f) => {
                    const hasProfile = data.companies.some((c) => c.id === f.company_id);
                    return (
                      <tr key={f.id} className="hover:bg-slate-50/70 dark:hover:bg-navy-900/50">
                        <td className="p-3 font-mono whitespace-nowrap text-slate-500">{f.date}</td>
                        <td className="p-3 font-semibold whitespace-nowrap">
                          {hasProfile ? (
                            <button
                              type="button"
                              onClick={() => openCompanyDetail(f.company_id)}
                              className="text-brand-cyan hover:underline"
                            >
                              {f.company_name}
                            </button>
                          ) : (
                            f.company_name
                          )}
                        </td>
                        <td className="p-3 whitespace-nowrap">{f.track}</td>
                        <td className="p-3 whitespace-nowrap font-medium">{f.round}</td>
                        <td className="p-3 whitespace-nowrap font-mono font-bold text-brand-orange">{f.amount}</td>
                        <td className="p-3 max-w-xs text-slate-600 dark:text-slate-300">
                          {(f.investors || []).join('、') || '未披露'}
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          {typeof f.gov_fund === 'boolean' ? (f.gov_fund ? '有国资/引导基金' : '未见披露') : f.gov_fund}
                        </td>
                        <td className="p-3">
                          <CredibilityBadge credibility={f.credibility} compact />
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <a
                            href={f.source_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-brand-cyan hover:underline"
                          >
                            {f.source_name} <ExternalLink className="h-3 w-3" />
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Tianjin Binhai High-Tech Zone Special */}
      {tab === 'tianjin' && tj && (
        <div className="space-y-5 text-xs">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="terminal-card p-5">
              <h2 className="mb-3 text-sm font-bold text-brand-cyan">一、天津及滨海高新区产业基础优势</h2>
              <div className="space-y-2.5">
                {(tj.local_foundation || []).map((item, idx) =>
                  typeof item === 'string' ? (
                    <div key={idx} className="terminal-panel p-3">
                      {item}
                    </div>
                  ) : (
                    <div key={idx} className="terminal-panel p-3">
                      <div className="font-semibold text-slate-900 dark:text-white">{item.pillar || item.title}</div>
                      <p className="mt-1 text-slate-600 dark:text-slate-300">{item.detail}</p>
                    </div>
                  )
                )}
              </div>
            </section>

            <section className="terminal-card p-5">
              <h2 className="mb-3 text-sm font-bold text-brand-orange">二、产业链关键短板与补链缺口</h2>
              <div className="space-y-2.5">
                {(tj.gap_analysis || []).map((item, idx) =>
                  typeof item === 'string' ? (
                    <div key={idx} className="terminal-panel p-3">
                      {item}
                    </div>
                  ) : (
                    <div key={idx} className="terminal-panel p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{item.segment}</span>
                        {(item.status || item.priority) && (
                          <span className="rounded bg-brand-orange/15 px-1.5 py-0.5 text-[10px] font-medium text-brand-orange">
                            {item.status || item.priority}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-slate-600 dark:text-slate-300">{item.gap_detail || item.gap}</p>
                    </div>
                  )
                )}
              </div>
            </section>
          </div>

          <section className="terminal-card p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-brand-orange">
              <Building2 className="h-4 w-4" /> 三、天津滨海高新区重点目标招商企业清单
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {(tj.target_list || []).map((t, idx) => (
                <div key={idx} className="terminal-panel flex flex-col justify-between p-3.5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold">{t.company_name}</span>
                      {t.priority && (
                        <span className="rounded bg-brand-orange px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {t.priority}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-[11px] text-brand-cyan">
                      {t.target_project || [t.track, t.project_type].filter(Boolean).join(' · ')}
                    </div>
                    <p className="mt-2 leading-relaxed text-slate-600 dark:text-slate-300">
                      {t.rationale || t.reason}
                    </p>
                  </div>
                  {t.company_id && data.companies.some((c) => c.id === t.company_id) && (
                    <button
                      type="button"
                      onClick={() => openCompanyDetail(t.company_id!)}
                      className="mt-3 text-left font-medium text-brand-cyan hover:underline"
                    >
                      查看企业完整档案 →
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          {tj.city_comparison?.length > 0 && 'dimension' in tj.city_comparison[0] && (
            <section className="terminal-card overflow-hidden">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-navy-700 dark:bg-navy-850">
                <h2 className="text-sm font-bold">四、天津与京/合/汉核心招商要素对标</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-navy-700 dark:text-slate-400">
                      <th className="p-3">对比维度</th>
                      <th className="p-3 text-brand-orange">天津滨海高新区</th>
                      <th className="p-3">北京</th>
                      <th className="p-3">合肥</th>
                      <th className="p-3">武汉</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-navy-800">
                    {tj.city_comparison.map((row, idx) => {
                      const r = row as { dimension: string; tianjin: string; beijing: string; hefei: string; wuhan: string };
                      return (
                        <tr key={idx}>
                          <td className="p-3 font-semibold whitespace-nowrap">{r.dimension}</td>
                          <td className="p-3 bg-brand-orange/5 font-medium">{r.tianjin}</td>
                          <td className="p-3 text-slate-600 dark:text-slate-300">{r.beijing}</td>
                          <td className="p-3 text-slate-600 dark:text-slate-300">{r.hefei}</td>
                          <td className="p-3 text-slate-600 dark:text-slate-300">{r.wuhan}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="terminal-card p-5">
            <h2 className="mb-3 text-sm font-bold text-brand-cyan">五、招商打法与政策工具组合建议</h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {(tj.strategies || []).map((s, idx) =>
                typeof s === 'string' ? (
                  <div key={idx} className="terminal-panel p-3.5">
                    {s}
                  </div>
                ) : (
                  <div key={idx} className="terminal-panel p-3.5">
                    <div className="font-semibold text-slate-900 dark:text-white">{s.title}</div>
                    <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">{s.detail}</p>
                  </div>
                )
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: Weekly & Monthly Reports Viewer */}
      {tab === 'reports' && (
        <div className="space-y-4">
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs dark:border-navy-700">
            <button
              type="button"
              onClick={() => setReportType('weekly')}
              className={`rounded-md px-3 py-1.5 font-medium ${
                reportType === 'weekly' ? 'bg-brand-cyan text-white' : 'text-slate-500'
              }`}
            >
              产业招商周报 ({data.weeklyReports.length})
            </button>
            <button
              type="button"
              onClick={() => setReportType('monthly')}
              className={`rounded-md px-3 py-1.5 font-medium ${
                reportType === 'monthly' ? 'bg-brand-cyan text-white' : 'text-slate-500'
              }`}
            >
              产业招商月报 ({data.monthlyReports.length})
            </button>
          </div>

          <div className="space-y-4">
            {activeReports.map((rep) => {
              const summaryText = rep.executive_summary || rep.summary || '';
              const trends = rep.industry_trends || rep.highlights || rep.key_trends || [];
              const actions = rep.tianjin_positioning_advice || rep.next_week_focus || rep.tianjin_actions || [];
              return (
                <article key={rep.id} className="terminal-card p-5 text-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-brand-cyan" />
                      <h3 className="text-base font-bold">{rep.title}</h3>
                    </div>
                    <span className="font-mono text-slate-400">
                      周期：{rep.period} · 发布：{rep.publish_date}
                    </span>
                  </div>
                  {summaryText && (
                    <p className="rounded-lg bg-slate-50 p-3 leading-relaxed dark:bg-navy-850">{summaryText}</p>
                  )}
                  {rep.key_metrics && (
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(rep.key_metrics).map(([k, v]) => (
                        <span
                          key={k}
                          className="rounded bg-brand-cyan/10 px-2.5 py-1 font-mono text-[11px] text-brand-cyan"
                        >
                          {k}: <strong>{v}</strong>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="terminal-panel p-3.5">
                      <div className="mb-1.5 font-semibold text-brand-cyan">
                        {reportType === 'weekly' ? '本周核心亮点' : '核心产业趋势'}
                      </div>
                      <ul className="list-disc space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                        {trends.map((t, i) => (
                          <li key={i}>{t}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-lg border border-brand-orange/30 bg-brand-orange/5 p-3.5">
                      <div className="mb-1.5 font-semibold text-brand-orange">
                        {reportType === 'weekly' ? '下周重点推进计划' : '天津滨海高新区定位与招商建议'}
                      </div>
                      <ul className="list-disc space-y-1 pl-4 text-slate-700 dark:text-slate-200">
                        {actions.map((a, i) => (
                          <li key={i}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
