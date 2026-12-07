import React from 'react';
import {
  X,
  Bookmark,
  Scale,
  ExternalLink,
  Building2,
  Cpu,
  TrendingUp,
  Coins,
  MapPin,
  Target,
  Clock,
  FileText,
  CheckCircle2,
  HelpCircle,
  CalendarRange,
} from 'lucide-react';
import { useRadarData } from '../hooks/useData';
import { CredibilityBadge, ValueOrUnknown } from './Badges';

export const CompanyDetailDrawer: React.FC = () => {
  const {
    data,
    selectedCompanyId,
    closeCompanyDetail,
    bookmarkedCompanies,
    toggleCompanyBookmark,
    compareIds,
    toggleCompareCompany,
    openCompanyDetail,
    openEventDetail,
    openChannelDetail,
  } = useRadarData();

  if (!selectedCompanyId) return null;

  const company = data.companies.find((c) => c.id === selectedCompanyId);
  if (!company) return null;

  const isBookmarked = bookmarkedCompanies.includes(company.id);
  const isCompared = compareIds.includes(company.id);

  const linkedEvents = [...data.events, ...data.archiveEvents].filter(
    (e) =>
      (e.ai_analysis?.target_company_ids || []).includes(company.id) ||
      (e.resources?.exhibitors || []).some((x) => x.company_id === company.id) ||
      (e.resources?.speakers || []).some((x) => x.company_id === company.id)
  );
  const linkedChannels = data.channels.filter((ch) => (ch.linked_company_ids || []).includes(company.id));

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-sm">
      <div className="relative flex h-full w-full max-w-4xl flex-col overflow-hidden border-l border-slate-200 bg-white shadow-2xl dark:border-navy-700 dark:bg-navy-950">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-6 py-4 dark:border-navy-700 dark:bg-navy-900">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">{company.name}</h2>
              <span className="rounded bg-brand-cyan/15 px-2 py-0.5 text-xs font-medium text-brand-cyan">
                {company.role === 'chain_leader' ? '链主企业' : '配套企业'}
              </span>
              <span className="rounded bg-slate-200/80 px-2 py-0.5 text-xs text-slate-700 dark:bg-navy-800 dark:text-slate-300">
                {company.track}
              </span>
              {company.stock_code && (
                <span className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-xs text-slate-600 dark:border-navy-600 dark:text-slate-300">
                  {company.stock_code}
                </span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span>简称：{company.short_name}</span>
              {company.former_names?.length > 0 && <span>曾用名：{company.former_names.join(' / ')}</span>}
              <span>总部：{company.headquarters}</span>
              <span>上市状态：{company.listing_status}</span>
              {company.website && (
                <a
                  href={company.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-brand-cyan hover:underline"
                >
                  官网 <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => toggleCompanyBookmark(company.id)}
              className={`terminal-btn ${
                isBookmarked ? 'border-brand-orange text-brand-orange dark:border-brand-orange' : ''
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
              {isBookmarked ? '已收藏' : '收藏'}
            </button>
            <button
              onClick={() => toggleCompareCompany(company.id)}
              className={`terminal-btn ${
                isCompared ? 'border-brand-cyan text-brand-cyan dark:border-brand-cyan' : ''
              }`}
            >
              <Scale className="h-3.5 w-3.5" />
              {isCompared ? '已加入对比' : '加入对比'}
            </button>
            <button
              onClick={closeCompanyDetail}
              aria-label="关闭详情"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-navy-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6 text-sm">
          {/* 1. 基础信息 */}
          <section className="terminal-card p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-brand-cyan">
              <Building2 className="h-4 w-4" /> 一、基础信息
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              <div>
                <div className="text-slate-500 dark:text-slate-400">成立年份</div>
                <div className="mt-0.5 font-medium"><ValueOrUnknown value={company.founded_year} /></div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">注册地</div>
                <div className="mt-0.5 font-medium"><ValueOrUnknown value={company.registration_place} /></div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">核心高管 / 实控人</div>
                <div className="mt-0.5 font-medium"><ValueOrUnknown value={company.leadership} /></div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">企业性质</div>
                <div className="mt-0.5 font-medium"><ValueOrUnknown value={company.ownership_type} /></div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">产业链层级</div>
                <div className="mt-0.5 font-medium"><ValueOrUnknown value={company.chain_layer} /></div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">上市 / 代码</div>
                <div className="mt-0.5 font-medium">
                  {company.listing_status} {company.stock_code ? `(${company.stock_code})` : ''}
                </div>
              </div>
            </div>
          </section>

          {/* 2. 技术与产品 */}
          <section className="terminal-card p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-brand-cyan">
              <Cpu className="h-4 w-4" /> 二、技术与产品
            </h3>
            <div className="space-y-2.5 text-xs">
              <div>
                <span className="font-medium text-slate-500 dark:text-slate-400">核心技术：</span>
                <ValueOrUnknown value={company.tech_profile?.core_tech} />
              </div>
              <div>
                <span className="font-medium text-slate-500 dark:text-slate-400">技术路线：</span>
                <ValueOrUnknown value={company.tech_profile?.tech_route} />
              </div>
              <div>
                <span className="font-medium text-slate-500 dark:text-slate-400">主力产品：</span>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {company.tech_profile?.products?.length ? (
                    company.tech_profile.products.map((p) => (
                      <span
                        key={p}
                        className="rounded bg-slate-100 px-2 py-0.5 text-slate-700 dark:bg-navy-800 dark:text-slate-200"
                      >
                        {p}
                      </span>
                    ))
                  ) : (
                    <ValueOrUnknown value={null} />
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <span className="font-medium text-slate-500 dark:text-slate-400">专利与壁垒：</span>
                  <ValueOrUnknown value={company.tech_profile?.ip_barriers} />
                </div>
                <div>
                  <span className="font-medium text-slate-500 dark:text-slate-400">量产/商业化进展：</span>
                  <ValueOrUnknown value={company.tech_profile?.mass_production_status} />
                </div>
              </div>
              <div>
                <span className="font-medium text-slate-500 dark:text-slate-400">行业竞争力：</span>
                <ValueOrUnknown value={company.tech_profile?.competitiveness} />
              </div>
              {company.tech_profile?.competitors?.length > 0 && (
                <div>
                  <span className="font-medium text-slate-500 dark:text-slate-400">主要竞争对手：</span>
                  <span>{company.tech_profile.competitors.join('、')}</span>
                </div>
              )}
            </div>
          </section>

          {/* 3. 经营情况 */}
          <section className="terminal-card p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-brand-cyan">
                <TrendingUp className="h-4 w-4" /> 三、经营情况（严格标注口径与公开披露边界）
              </h3>
              {company.financials?.commercial_stage && (
                <span className="rounded bg-brand-teal/15 px-2 py-0.5 text-[11px] font-medium text-brand-teal">
                  商业化阶段：{company.financials.commercial_stage}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              <div className="terminal-panel p-2.5">
                <div className="text-slate-500 dark:text-slate-400">营业收入</div>
                <div className="mt-1 font-medium"><ValueOrUnknown value={company.financials?.revenue} /></div>
              </div>
              <div className="terminal-panel p-2.5">
                <div className="text-slate-500 dark:text-slate-400">营收增速</div>
                <div className="mt-1 font-medium"><ValueOrUnknown value={company.financials?.growth} /></div>
              </div>
              <div className="terminal-panel p-2.5">
                <div className="text-slate-500 dark:text-slate-400">盈利情况</div>
                <div className="mt-1 font-medium"><ValueOrUnknown value={company.financials?.profitability} /></div>
              </div>
              <div className="terminal-panel p-2.5">
                <div className="text-slate-500 dark:text-slate-400">员工规模</div>
                <div className="mt-1 font-medium"><ValueOrUnknown value={company.financials?.employees} /></div>
              </div>
              <div className="terminal-panel p-2.5">
                <div className="text-slate-500 dark:text-slate-400">产能与交付</div>
                <div className="mt-1 font-medium"><ValueOrUnknown value={company.financials?.capacity} /></div>
              </div>
              <div className="terminal-panel p-2.5">
                <div className="text-slate-500 dark:text-slate-400">资本开支 / 研发投入</div>
                <div className="mt-1 font-medium"><ValueOrUnknown value={company.financials?.capex} /></div>
              </div>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              <div>
                <span className="font-medium text-slate-500 dark:text-slate-400">核心客户与定点订单：</span>
                <ValueOrUnknown value={company.financials?.customers_orders} />
              </div>
              <div>
                <span className="font-medium text-slate-500 dark:text-slate-400">商业模式：</span>
                <ValueOrUnknown value={company.financials?.business_model} />
              </div>
              {company.financials?.data_notes && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-800 dark:text-amber-200">
                  <strong>数据口径与披露说明：</strong> {company.financials.data_notes}
                </div>
              )}
            </div>
          </section>

          {/* 4. 融资与资本 */}
          <section className="terminal-card p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-brand-cyan">
              <Coins className="h-4 w-4" /> 四、融资与资本
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400">估值 / 市值：</span>
                <ValueOrUnknown value={company.capital?.valuation} />
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">IPO 进展：</span>
                <ValueOrUnknown value={company.capital?.ipo_progress} />
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">产业资本背景：</span>
                <ValueOrUnknown value={company.capital?.industrial_capital} />
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">政府引导基金参与：</span>
                <ValueOrUnknown value={company.capital?.gov_fund_participation} />
              </div>
            </div>
            {company.capital?.rounds?.length > 0 && (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-navy-700 dark:text-slate-400">
                      <th className="py-1.5 pr-3">轮次</th>
                      <th className="py-1.5 pr-3">日期</th>
                      <th className="py-1.5 pr-3">金额</th>
                      <th className="py-1.5">投资方</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                    {company.capital.rounds.map((r, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 pr-3 font-medium">{r.round}</td>
                        <td className="py-1.5 pr-3 font-mono text-slate-500">{r.date}</td>
                        <td className="py-1.5 pr-3 font-medium text-brand-orange">{r.amount}</td>
                        <td className="py-1.5 text-slate-600 dark:text-slate-300">
                          {r.investors?.join('、') || '未披露'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 5. 区域布局与扩张 */}
          <section className="terminal-card p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-brand-cyan">
              <MapPin className="h-4 w-4" /> 五、区域布局与扩张动态
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400">研发基地：</span>
                <ValueOrUnknown value={company.expansion?.rd_bases} />
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">生产制造基地：</span>
                <ValueOrUnknown value={company.expansion?.prod_bases} />
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">已落地项目：</span>
                <ValueOrUnknown value={company.expansion?.landed_projects} />
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">近期扩张/产能规划：</span>
                <ValueOrUnknown value={company.expansion?.recent_expansion || company.expansion?.capacity_plans} />
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">新设子公司/招聘信号：</span>
                <ValueOrUnknown value={company.expansion?.new_subsidiaries || company.expansion?.hiring_signals} />
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">项目公告：</span>
                <ValueOrUnknown value={company.expansion?.project_announcements} />
              </div>
            </div>
          </section>

          {/* 6. 招商研究结论 */}
          <section className="terminal-card border-brand-orange/30 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-brand-orange">
                <Target className="h-4 w-4" /> 六、天津滨海高新区招商研究结论
              </h3>
              <div className="flex items-center gap-2">
                <CredibilityBadge credibility={company.investment_research?.credibility} />
                {company.investment_research?.tianjin_match_score !== null &&
                  company.investment_research?.tianjin_match_score !== undefined && (
                    <span className="rounded bg-brand-orange/15 px-2 py-0.5 font-mono text-xs font-bold text-brand-orange">
                      天津匹配度 {company.investment_research.tianjin_match_score}/100
                    </span>
                  )}
              </div>
            </div>
            <div className="space-y-2.5 text-xs">
              <div>
                <span className="font-medium text-slate-500 dark:text-slate-400">匹配理由：</span>
                <span>{company.investment_research?.tianjin_match_reason}</span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <span className="font-medium text-slate-500 dark:text-slate-400">核心资源诉求：</span>
                  <span>{company.investment_research?.key_resource_needs}</span>
                </div>
                <div>
                  <span className="font-medium text-slate-500 dark:text-slate-400">异地扩张需求：</span>
                  <span>{company.investment_research?.expansion_demand}</span>
                </div>
              </div>
              {company.investment_research?.target_project_types?.length > 0 && (
                <div>
                  <span className="font-medium text-slate-500 dark:text-slate-400">建议切入项目类型：</span>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {company.investment_research.target_project_types.map((t) => (
                      <span
                        key={t}
                        className="rounded bg-brand-orange/15 px-2 py-0.5 text-brand-orange font-medium"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <span className="font-medium text-slate-500 dark:text-slate-400">招商策略建议：</span>
                <span>{company.investment_research?.strategy}</span>
              </div>
              {company.investment_research?.verify_questions?.length > 0 && (
                <div className="terminal-panel p-3">
                  <div className="mb-1.5 font-semibold text-slate-700 dark:text-slate-200">首次拜访核实清单：</div>
                  <ul className="list-disc space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                    {company.investment_research.verify_questions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>

          {/* 关联企业关系 */}
          {company.relationships?.length > 0 && (
            <section className="terminal-card p-4">
              <h3 className="mb-3 text-sm font-semibold text-brand-cyan">关联企业关系图谱</h3>
              <div className="flex flex-wrap gap-2">
                {company.relationships.map((rel, idx) => {
                  const targetExists = data.companies.some((c) => c.id === rel.target_company_id);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => targetExists && openCompanyDetail(rel.target_company_id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                        rel.confirmed
                          ? 'border-brand-cyan/40 bg-brand-cyan/10 text-sky-700 dark:text-sky-300'
                          : 'border-dashed border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      } ${targetExists ? 'hover:opacity-80 cursor-pointer' : 'cursor-default'}`}
                    >
                      {rel.confirmed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-brand-cyan" />
                      ) : (
                        <HelpCircle className="h-3.5 w-3.5 text-amber-500" />
                      )}
                      <span className="font-medium">{rel.target_name}</span>
                      <span className="opacity-75">· {rel.type}</span>
                      <span className="text-[10px] opacity-70">({rel.confirmed ? '已证实' : '待核实'})</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 关联产业活动与招商渠道 */}
          {(linkedEvents.length > 0 || linkedChannels.length > 0) && (
            <section className="terminal-card p-4 space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-brand-cyan">
                <CalendarRange className="h-4 w-4" /> 关联产业活动与招商渠道
              </h3>
              {linkedEvents.length > 0 && (
                <div>
                  <div className="mb-1.5 text-xs font-medium text-slate-500">关联展会 / 峰会（点击打开活动档案）</div>
                  <div className="flex flex-wrap gap-2">
                    {linkedEvents.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => openEventDetail(ev.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-brand-cyan/35 bg-brand-cyan/10 px-2.5 py-1 text-xs text-brand-cyan hover:bg-brand-cyan/20"
                      >
                        <span className="font-medium">{ev.name}</span>
                        <span className="text-[10px] opacity-80">({ev.date_display})</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {linkedChannels.length > 0 && (
                <div>
                  <div className="mb-1.5 text-xs font-medium text-slate-500">关联长期招商渠道（点击打开机构详情）</div>
                  <div className="flex flex-wrap gap-2">
                    {linkedChannels.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => openChannelDetail(ch.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-brand-orange/35 bg-brand-orange/10 px-2.5 py-1 text-xs text-brand-orange hover:bg-brand-orange/20"
                      >
                        <span className="font-medium">{ch.name}</span>
                        <span className="text-[10px] opacity-80">· {ch.category}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* 7. 历史事件时间轴 */}
          <section className="terminal-card p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-brand-cyan">
              <Clock className="h-4 w-4" /> 七、历史事件时间轴
            </h3>
            {company.timeline?.length > 0 ? (
              <ol className="relative space-y-3 border-l border-slate-300 pl-4 dark:border-navy-700 text-xs">
                {company.timeline.map((ev, idx) => (
                  <li key={idx} className="relative">
                    <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-brand-cyan" />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-slate-500 dark:text-slate-400">{ev.date}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-navy-800 dark:text-slate-300">
                        {ev.category}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-700 dark:text-slate-200">{ev.event}</p>
                    {ev.source_url && (
                      <a
                        href={ev.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-brand-cyan hover:underline"
                      >
                        来源链接 <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-xs text-slate-500">暂无时间轴记录</p>
            )}
          </section>

          {/* 8. 原始信息来源 */}
          <section className="terminal-card p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-brand-cyan">
              <FileText className="h-4 w-4" /> 八、原始信息来源
            </h3>
            {company.sources?.length > 0 ? (
              <ul className="space-y-1.5 text-xs">
                {company.sources.map((s, idx) => (
                  <li key={idx} className="flex items-center justify-between gap-2">
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-brand-cyan hover:underline"
                    >
                      <ExternalLink className="h-3 w-3 shrink-0" />
                      <span>{s.title}</span>
                    </a>
                    {s.date && <span className="shrink-0 font-mono text-slate-400">{s.date}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">暂无来源列表</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
