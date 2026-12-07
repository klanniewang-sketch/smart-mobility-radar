import React, { useState } from 'react';
import {
  Download,
  Printer,
  Sparkles,
  AlertTriangle,
  Building2,
  Landmark,
  Calendar,
  ClipboardCheck,
  Plane,
} from 'lucide-react';
import { useRadarData } from '../../hooks/useData';
import { GradeBadge } from '../Badges';
import { exportToMarkdown } from '../../utils/format';

export const AssistantTab: React.FC = () => {
  const { data, openCompanyDetail, openChannelDetail, openEventDetail } = useRadarData();
  const plans = data.actionPlans?.action_plans ?? [];
  const weekly = data.actionPlans?.weekly_channel_report;

  const [selectedEventId, setSelectedEventId] = useState<string>(plans[0]?.event_id || '');
  const activePlan = plans.find((p) => p.event_id === selectedEventId) || plans[0] || null;

  const targetTypesList = (val: string[] | string | undefined): string[] => {
    if (!val) return [];
    return Array.isArray(val) ? val : [val];
  };

  const formatRecommendAttend = (val: boolean | string | undefined): string => {
    if (typeof val === 'boolean') return val ? '强烈建议参会' : '暂不建议线下参会';
    return val || '待定';
  };

  const handleExportPlanMarkdown = () => {
    if (!activePlan) return;
    const typesArr = targetTypesList(activePlan.part1_value.target_company_types);
    const lines = [
      `# 招商参会行动指南：${activePlan.event_name}`,
      '',
      `> 生成时间：${activePlan.generated_at} | 招商评级：${activePlan.grade}${activePlan.is_provisional ? '（暂定评分）' : ''}`,
      `> 重要声明：本指南由 AI 基于公开信息生成，仅作为会前筹备建议，不代表已确认的官方会见预约。`,
      '',
      `## 一、活动价值研判`,
      `- **参会理由**：${activePlan.part1_value.why_attend}`,
      `- **行业地位**：${activePlan.part1_value.industry_status}`,
      `- **对天津滨海高新区意义**：${activePlan.part1_value.tianjin_significance}`,
      `- **目标企业类型**：${typesArr.join('、')}`,
      '',
      `## 二、重点企业对接清单`,
      ...(activePlan.part2_companies || []).map(
        (c, i) =>
          `### ${i + 1}. ${c.company_name}（${c.segment} · ${c.stage}）\n- 近期动态：${c.recent_dynamics}\n- 招商价值：${c.value}\n- 切入项目：${(c.project_types || []).join('、')}\n- 切入话术：${c.pitch_angle}\n- 必问核实问题：${(c.key_questions || []).join('；')}`
      ),
      '',
      `## 三、重点渠道对接清单`,
      ...(activePlan.part3_channels || []).map(
        (ch, i) => `${i + 1}. **${ch.name}**（${ch.category}）— 目标：${ch.cooperation_goal} | 官方联系：${ch.official_contact}`
      ),
      '',
      `## 四、活动参与计划`,
      `- 建议参会日期：${activePlan.part4_schedule.recommended_dates}`,
      `- 优先论坛：${(activePlan.part4_schedule.priority_forums || []).join('；')}`,
      `- 优先展位：${(activePlan.part4_schedule.priority_booths || []).join('；')}`,
      `- 建议提前预约企业：${(activePlan.part4_schedule.prebook_companies || []).join('、')}`,
      ...(activePlan.part4_schedule.agenda_plan || []).map((a) => `- ${a}`),
      '',
      `## 五、会前准备建议`,
      `- 需深度背调企业：${(activePlan.part5_prep.companies_to_research || []).join('、')}`,
      `- 天津高新区推介材料：${(activePlan.part5_prep.tianjin_materials || []).join('；')}`,
      `- 需核实政策：${(activePlan.part5_prep.policies_to_verify || []).join('；')}`,
      `- 协同部门：${(activePlan.part5_prep.departments_to_coordinate || []).join('、')}`,
      '',
      `## 六、招商行动结论`,
      `- 是否建议参会：${formatRecommendAttend(activePlan.part6_conclusion.recommend_attend)}（优先级：${activePlan.part6_conclusion.priority}）`,
      `- 核心目标：${(activePlan.part6_conclusion.primary_goals || []).join('；')}`,
      `- 预期成果：${(activePlan.part6_conclusion.expected_outcomes || []).join('；')}`,
      `- 需人工核实清单：${(activePlan.part6_conclusion.manual_verify_items || []).join('；')}`,
    ];
    exportToMarkdown(`action-plan-${activePlan.event_id}.md`, lines.join('\n'));
  };

  const handleExportWeeklyMarkdown = () => {
    if (!weekly) return;
    const lines = [
      `# ${weekly.title}`,
      '',
      `> 周期：${weekly.period} | 生成时间：${weekly.generated_at}`,
      '',
      `## 核心摘要`,
      weekly.summary,
      '',
      `## 新增重点活动`,
      ...(weekly.new_key_events || []).map((x) => `- ${x}`),
      '',
      `## 未来 30 天重点关注`,
      ...(weekly.next_30d_focus || []).map((x) => `- ${x}`),
      '',
      `## 即将截止报名`,
      ...(weekly.closing_soon || []).map((x) => `- ${x}`),
      '',
      `## 多活动串联出差建议`,
      ...(weekly.co_travel_suggestions || []).map(
        (t) => `- **${t.region}（${t.dates}）**：${t.event_names.join(' + ')} — ${t.rationale}`
      ),
      '',
      `## 筹备行动项`,
      ...(weekly.prep_actions || []).map((x, i) => `${i + 1}. ${x}`),
    ];
    exportToMarkdown(`weekly-channel-report-${weekly.period.slice(0, 10)}.md`, lines.join('\n'));
  };

  return (
    <div className="space-y-5">
      {/* Disclaimer */}
      <div className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          <strong>AI 参会决策免责与边界说明：</strong>
          以下《招商参会行动指南》基于公开活动与企业数据由 AI 辅助生成，所有建议拜访名单、演讲/展位参考及对接计划均<strong>不构成已确认的正式会见预约</strong>，出发前务必通过官方公开通道人工核实日程与参展名单。
        </span>
      </div>

      {/* Event Selector + Export */}
      <div className="terminal-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <Sparkles className="h-4 w-4 text-brand-orange" />
          <span className="text-sm font-bold">选择高价值活动生成 6 部分《招商参会行动指南》：</span>
          <select
            value={activePlan?.event_id || ''}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="terminal-input text-xs font-medium"
          >
            {plans.map((p) => (
              <option key={p.event_id} value={p.event_id}>
                [{p.grade}级] {p.event_name}
              </option>
            ))}
          </select>
        </div>

        <div className="no-print flex items-center gap-2">
          <button type="button" onClick={handleExportPlanMarkdown} disabled={!activePlan} className="terminal-btn">
            <Download className="h-3.5 w-3.5" /> 导出 Markdown
          </button>
          <button type="button" onClick={() => window.print()} className="terminal-btn-primary">
            <Printer className="h-3.5 w-3.5" /> 打印 / PDF
          </button>
        </div>
      </div>

      {/* 6-Part Action Guide */}
      {activePlan ? (
        <div className="space-y-4 text-xs">
          <div className="terminal-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <GradeBadge grade={activePlan.grade} />
                {activePlan.is_provisional && (
                  <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                    暂定评分指南
                  </span>
                )}
                <h2 className="text-base font-bold">{activePlan.event_name}</h2>
              </div>
              <button
                type="button"
                onClick={() => openEventDetail(activePlan.event_id)}
                className="text-brand-cyan hover:underline"
              >
                查看完整活动档案 →
              </button>
            </div>

            {/* Part 1 */}
            <div className="terminal-panel p-4 space-y-2">
              <h3 className="text-sm font-bold text-brand-cyan">一、活动价值研判</h3>
              <p><strong>为什么值得参加：</strong>{activePlan.part1_value.why_attend}</p>
              <p><strong>行业地位：</strong>{activePlan.part1_value.industry_status}</p>
              <p><strong>对天津滨海高新区意义：</strong>{activePlan.part1_value.tianjin_significance}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {targetTypesList(activePlan.part1_value.target_company_types).map((t, i) => (
                  <span key={i} className="rounded bg-brand-cyan/15 px-2 py-0.5 text-brand-cyan font-medium">
                    {t}
                  </span>
                ))}
              </div>
            </div>

            {/* Part 2 */}
            <div className="space-y-2.5">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-brand-orange">
                <Building2 className="h-4 w-4" /> 二、重点企业对接清单（{activePlan.part2_companies.length} 家）
              </h3>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {activePlan.part2_companies.map((c, idx) => {
                  const hasProfile = c.company_id && data.companies.some((x) => x.id === c.company_id);
                  return (
                    <div key={idx} className="terminal-panel p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        {hasProfile ? (
                          <button
                            type="button"
                            onClick={() => openCompanyDetail(c.company_id!)}
                            className="text-sm font-bold text-brand-cyan hover:underline"
                          >
                            {c.company_name}
                          </button>
                        ) : (
                          <span className="text-sm font-bold">{c.company_name}</span>
                        )}
                        <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] dark:bg-navy-800">
                          {c.segment} · {c.stage}
                        </span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300"><strong>近期动态：</strong>{c.recent_dynamics}</p>
                      <p><strong>切入话术：</strong>{c.pitch_angle}</p>
                      {(c.booth || c.confirmed_rep) && (
                        <div className="text-[11px] text-slate-500">
                          {c.booth ? `展位参考：${c.booth}` : ''} {c.confirmed_rep ? `· 公开代表：${c.confirmed_rep}` : ''}
                        </div>
                      )}
                      {c.key_questions?.length > 0 && (
                        <ul className="list-disc pl-4 text-[11px] text-amber-700 dark:text-amber-300">
                          {c.key_questions.map((q, qi) => (
                            <li key={qi}>{q}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Part 3 */}
            <div className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-brand-cyan">
                <Landmark className="h-4 w-4" /> 三、重点渠道机构对接清单
              </h3>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {activePlan.part3_channels.map((ch, idx) => (
                  <div key={idx} className="terminal-panel p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      {ch.channel_id && data.channels.some((x) => x.id === ch.channel_id) ? (
                        <button
                          type="button"
                          onClick={() => openChannelDetail(ch.channel_id!)}
                          className="font-bold text-brand-cyan hover:underline"
                        >
                          {ch.name}
                        </button>
                      ) : (
                        <span className="font-bold">{ch.name}</span>
                      )}
                      <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] dark:bg-navy-800">
                        {ch.category}
                      </span>
                    </div>
                    <p>{ch.cooperation_goal}</p>
                    <div className="text-[11px] text-slate-500">官方公开渠道：{ch.official_contact}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Part 4 & Part 5 */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <div className="terminal-panel p-4 space-y-2">
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-brand-cyan">
                  <Calendar className="h-4 w-4" /> 四、活动现场参与计划
                </h3>
                <div><strong>建议参会日期：</strong>{activePlan.part4_schedule.recommended_dates}</div>
                <div><strong>优先论坛：</strong>{(activePlan.part4_schedule.priority_forums || []).join('；')}</div>
                <div><strong>建议提前预约：</strong>{(activePlan.part4_schedule.prebook_companies || []).join('、')}</div>
                <div>
                  <strong>行程节奏建议：</strong>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                    {(activePlan.part4_schedule.agenda_plan || []).map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="terminal-panel p-4 space-y-2">
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-brand-cyan">
                  <ClipboardCheck className="h-4 w-4" /> 五、会前准备清单
                </h3>
                <div><strong>重点背调企业：</strong>{(activePlan.part5_prep.companies_to_research || []).join('、')}</div>
                <div><strong>天津高新区推介包：</strong>{(activePlan.part5_prep.tianjin_materials || []).join('；')}</div>
                <div><strong>协同部门：</strong>{(activePlan.part5_prep.departments_to_coordinate || []).join('、')}</div>
                <div>
                  <strong>核心访谈问题：</strong>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                    {(activePlan.part5_prep.core_questions || []).map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Part 6 */}
            <div className="rounded-lg border border-brand-orange/35 bg-brand-orange/5 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-brand-orange">六、招商行动结论与人工核实清单</h3>
                <span className="rounded bg-brand-orange px-2 py-0.5 text-[11px] font-bold text-white">
                  {formatRecommendAttend(activePlan.part6_conclusion.recommend_attend)} · {activePlan.part6_conclusion.priority}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div>
                  <div className="font-semibold">核心参会目标</div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {(activePlan.part6_conclusion.primary_goals || []).map((g, i) => (
                      <li key={i}>{g}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold">预期量化成果</div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {(activePlan.part6_conclusion.expected_outcomes || []).map((o, i) => (
                      <li key={i}>{o}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-amber-700 dark:text-amber-300">出发前必核实事项</div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {(activePlan.part6_conclusion.manual_verify_items || []).map((v, i) => (
                      <li key={i}>{v}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="terminal-card p-8 text-center text-xs text-slate-500">暂无活动行动指南</div>
      )}

      {/* Full Weekly Channel Report Viewer */}
      {weekly && (
        <section className="terminal-card p-5 text-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-navy-700">
            <div>
              <h2 className="text-base font-bold">{weekly.title}</h2>
              <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                报告周期：{weekly.period} · 生成时间：{weekly.generated_at}
              </div>
            </div>
            <button type="button" onClick={handleExportWeeklyMarkdown} className="terminal-btn no-print">
              <Download className="h-3.5 w-3.5" /> 导出周报 Markdown
            </button>
          </div>

          <p className="rounded-lg bg-slate-50 p-3.5 leading-relaxed dark:bg-navy-850">{weekly.summary}</p>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            <div className="terminal-panel p-3.5">
              <div className="mb-1.5 font-semibold text-brand-cyan">新增重点活动</div>
              <ul className="list-disc space-y-1 pl-4">
                {(weekly.new_key_events || []).map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            </div>
            <div className="terminal-panel p-3.5">
              <div className="mb-1.5 font-semibold text-brand-orange">未来 30 天重点关注</div>
              <ul className="list-disc space-y-1 pl-4">
                {(weekly.next_30d_focus || []).map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            </div>
            <div className="terminal-panel p-3.5">
              <div className="mb-1.5 font-semibold text-amber-600 dark:text-amber-400">即将截止报名与变更</div>
              <ul className="list-disc space-y-1 pl-4">
                {[...(weekly.closing_soon || []), ...(weekly.event_changes || [])].map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            </div>
          </div>

          {weekly.co_travel_suggestions?.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-brand-orange">
                <Plane className="h-4 w-4" /> 多活动串联出差组合方案
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {weekly.co_travel_suggestions.map((trip, i) => (
                  <div key={i} className="rounded-lg border border-brand-orange/30 bg-brand-orange/5 p-3">
                    <div className="flex items-center justify-between font-bold">
                      <span>{trip.region}</span>
                      <span className="font-mono text-brand-orange">{trip.dates}</span>
                    </div>
                    <div className="mt-1 font-medium">{trip.event_names.join(' + ')}</div>
                    <p className="mt-1 text-slate-600 dark:text-slate-300">{trip.rationale}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {weekly.priority_rankings?.length > 0 && (
            <div className="terminal-panel p-3.5 space-y-2">
              <div className="font-semibold text-brand-orange">年度重点活动优先级排行</div>
              <div className="space-y-1.5">
                {weekly.priority_rankings.map((item, idx) =>
                  typeof item === 'string' ? (
                    <div key={idx}>{item}</div>
                  ) : (
                    <div
                      key={item.event_id || idx}
                      className="flex flex-wrap items-center justify-between gap-2 rounded bg-white/70 px-2.5 py-1.5 dark:bg-navy-900/70"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-brand-orange">#{item.rank}</span>
                        <button
                          type="button"
                          onClick={() => openEventDetail(item.event_id)}
                          className="font-semibold text-brand-cyan hover:underline"
                        >
                          {item.event_name}
                        </button>
                        <GradeBadge grade={item.grade} />
                      </div>
                      <span className="font-mono text-[11px] font-bold text-brand-orange">{item.score}分</span>
                      <div className="w-full text-[11px] text-slate-500">{item.reason}</div>
                    </div>
                  )
                )}
              </div>
            </div>
          )}

          {weekly.prep_actions?.length > 0 && (
            <div className="terminal-panel p-3.5">
              <div className="mb-1.5 font-semibold text-brand-cyan">本周优先筹备动作</div>
              <ol className="list-decimal space-y-1 pl-4">
                {weekly.prep_actions.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ol>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
