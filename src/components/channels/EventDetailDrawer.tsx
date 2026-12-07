import React, { useMemo, useState } from 'react';
import {
  X,
  Bookmark,
  CalendarPlus,
  ExternalLink,
  Calendar,
  MapPin,
  Users,
  Ticket,
  Target,
  SlidersHorizontal,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';
import { useRadarData } from '../../hooks/useData';
import type { EventScoreBreakdown } from '../../types';
import { CredibilityBadge, EventStatusBadge, GradeBadge, ValueOrUnknown } from '../Badges';
import { exportEventsToIcs } from '../../utils/format';

const EVENT_WEIGHT_META: Record<keyof EventScoreBreakdown, { label: string; defaultMax: number }> = {
  tianjin_match: { label: '天津高新区产业契合度', defaultMax: 25 },
  target_companies: { label: '目标招商企业集聚度', defaultMax: 25 },
  executive_access: { label: '高管/决策层触达机会', defaultMax: 20 },
  matchmaking_value: { label: '官方对接与路演价值', defaultMax: 15 },
  industry_influence: { label: '行业影响力与规格', defaultMax: 10 },
  cost_convenience: { label: '差旅成本与参会便利度', defaultMax: 5 },
};

const WEIGHT_KEYS = Object.keys(EVENT_WEIGHT_META) as Array<keyof EventScoreBreakdown>;

export const EventDetailDrawer: React.FC = () => {
  const {
    data,
    selectedEventId,
    closeEventDetail,
    bookmarkedEvents,
    toggleEventBookmark,
    openCompanyDetail,
    openChannelDetail,
  } = useRadarData();

  const [showSim, setShowSim] = useState(false);
  const [weights, setWeights] = useState<Record<keyof EventScoreBreakdown, number>>({
    tianjin_match: 25,
    target_companies: 25,
    executive_access: 20,
    matchmaking_value: 15,
    industry_influence: 10,
    cost_convenience: 5,
  });

  const event = useMemo(() => {
    if (!selectedEventId) return null;
    return (
      data.events.find((e) => e.id === selectedEventId) ||
      data.archiveEvents.find((e) => e.id === selectedEventId) ||
      null
    );
  }, [selectedEventId, data.events, data.archiveEvents]);

  if (!event) return null;

  const isBookmarked = bookmarkedEvents.includes(event.id);
  const isCustomWeight = WEIGHT_KEYS.some((k) => weights[k] !== EVENT_WEIGHT_META[k].defaultMax);

  const simulatedScore = (() => {
    if (!isCustomWeight) return event.ai_analysis?.total_score ?? null;
    const totalW = WEIGHT_KEYS.reduce((s, k) => s + weights[k], 0);
    if (totalW <= 0) return 0;
    let sum = 0;
    for (const k of WEIGHT_KEYS) {
      const val = event.ai_analysis?.score_breakdown?.[k];
      if (val === null || val === undefined) return null;
      sum += Math.max(0, Math.min(1, val / EVENT_WEIGHT_META[k].defaultMax)) * weights[k];
    }
    return Math.round((sum / totalW) * 100);
  })();

  const handleResetWeights = () =>
    setWeights({
      tianjin_match: 25,
      target_companies: 25,
      executive_access: 20,
      matchmaking_value: 15,
      industry_influence: 10,
      cost_convenience: 5,
    });

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-sm">
      <div className="relative flex h-full w-full max-w-4xl flex-col overflow-hidden border-l border-slate-200 bg-white shadow-2xl dark:border-navy-700 dark:bg-navy-950">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-6 py-4 dark:border-navy-700 dark:bg-navy-900">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <GradeBadge grade={event.ai_analysis?.grade} />
              <EventStatusBadge status={event.status} />
              {event.ai_analysis?.is_provisional && (
                <span className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  暂定评分（部分日程待官宣）
                </span>
              )}
              <CredibilityBadge credibility={event.ai_analysis?.credibility} compact />
            </div>
            <h2 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">{event.name}</h2>
            {event.english_name && <div className="text-xs text-slate-500">{event.english_name}</div>}
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-brand-cyan" /> {event.date_display}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-brand-orange" /> {event.country} · {event.city} · {event.venue}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => toggleEventBookmark(event.id)}
              className={`terminal-btn ${isBookmarked ? 'border-brand-orange text-brand-orange' : ''}`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
              {isBookmarked ? '已收藏' : '收藏'}
            </button>
            <button
              onClick={() => exportEventsToIcs(`${event.id}.ics`, [event])}
              className="terminal-btn"
              title="导出为 .ics 日历文件"
            >
              <CalendarPlus className="h-3.5 w-3.5" /> 导出 .ics
            </button>
            <button
              onClick={closeEventDetail}
              aria-label="关闭活动详情"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 dark:hover:bg-navy-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
          {event.status_change_note && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-amber-800 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <strong>状态变更提示：</strong>
                {event.status_change_note}
              </span>
            </div>
          )}

          {/* 1. 基础信息 */}
          <section className="terminal-card p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-brand-cyan">
              <Calendar className="h-4 w-4" /> 一、基础信息
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <div className="text-slate-500">活动类型</div>
                <div className="mt-0.5 font-medium">{event.event_type}</div>
              </div>
              <div>
                <div className="text-slate-500">所属产业</div>
                <div className="mt-0.5 font-medium">{event.industry}</div>
              </div>
              <div>
                <div className="text-slate-500">最近核验时间</div>
                <div className="mt-0.5 font-mono">{event.last_verified_at || '—'}</div>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <div className="text-slate-500">覆盖技术方向</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {(event.tech_directions || []).map((d) => (
                    <span
                      key={d}
                      className="rounded bg-brand-cyan/10 px-2 py-0.5 text-brand-cyan font-medium"
                    >
                      {d}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-slate-500">主办单位</div>
                <div className="mt-0.5">{(event.organizers || []).join('、') || '未知'}</div>
              </div>
              <div>
                <div className="text-slate-500">协办 / 支持单位</div>
                <div className="mt-0.5">
                  {[...(event.co_organizers || []), ...(event.supporting_units || [])].join('、') || '见官网'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">官方链接</div>
                <div className="mt-0.5 flex flex-wrap gap-2">
                  {event.website && (
                    <a
                      href={event.website}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-brand-cyan hover:underline"
                    >
                      活动官网 <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {event.announcement_url && (
                    <a
                      href={event.announcement_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-brand-cyan hover:underline"
                    >
                      官方公告 <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* 2. 参会与报名信息 */}
          <section className="terminal-card p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-brand-cyan">
                <Ticket className="h-4 w-4" /> 二、参会与报名信息（仅公开官方渠道）
              </h3>
              {event.registration?.url && (
                <a
                  href={event.registration.url}
                  target="_blank"
                  rel="noreferrer"
                  className="terminal-btn-primary text-[11px]"
                >
                  官方报名入口 <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <div className="text-slate-500">报名时间 / 截止</div>
                <div className="mt-0.5 font-mono">
                  {event.registration?.start_date || '待公布'} ~ {event.registration?.deadline || '待公布'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">参会费用</div>
                <div className="mt-0.5"><ValueOrUnknown value={event.registration?.fee} /></div>
              </div>
              <div>
                <div className="text-slate-500">报名方式</div>
                <div className="mt-0.5"><ValueOrUnknown value={event.registration?.method} /></div>
              </div>
              <div>
                <div className="text-slate-500">专业观众通道</div>
                <div className="mt-0.5"><ValueOrUnknown value={event.registration?.pro_visitor_channel} /></div>
              </div>
              <div>
                <div className="text-slate-500">配套对接 / 路演 / 1v1</div>
                <div className="mt-0.5 flex flex-wrap gap-1.5">
                  {event.registration?.matchmaking_session && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-600 dark:text-emerald-400">
                      供需对接会
                    </span>
                  )}
                  {event.registration?.roadshow_session && (
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-sky-600 dark:text-sky-400">
                      项目路演
                    </span>
                  )}
                  {event.registration?.one_on_one_booking && (
                    <span className="rounded bg-brand-orange/15 px-1.5 py-0.5 text-brand-orange">
                      1对1预约
                    </span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-slate-500">公开官方联系渠道</div>
                <div className="mt-0.5"><ValueOrUnknown value={event.registration?.official_contact} /></div>
              </div>
            </div>
          </section>

          {/* 3. 活动资源信息 */}
          <section className="terminal-card p-4 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-brand-cyan">
              <Users className="h-4 w-4" /> 三、活动资源信息（严格标注届次与来源，不将往届误作本届已确认）
            </h3>

            {event.resources?.exhibitors?.length > 0 && (
              <div>
                <div className="mb-1.5 font-semibold text-slate-600 dark:text-slate-300">参展企业名单</div>
                <div className="flex flex-wrap gap-2">
                  {event.resources.exhibitors.map((ex, i) => {
                    const clickable = ex.company_id && data.companies.some((c) => c.id === ex.company_id);
                    return (
                      <div
                        key={i}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 dark:border-navy-700 dark:bg-navy-850"
                      >
                        {clickable ? (
                          <button
                            type="button"
                            onClick={() => openCompanyDetail(ex.company_id!)}
                            className="font-semibold text-brand-cyan hover:underline"
                          >
                            {ex.name}
                          </button>
                        ) : (
                          <span className="font-medium">{ex.name}</span>
                        )}
                        {ex.booth && <span className="font-mono text-[10px] text-slate-500">展位:{ex.booth}</span>}
                        {ex.edition && (
                          <span className="rounded bg-amber-500/15 px-1 py-0.5 text-[10px] text-amber-700 dark:text-amber-300">
                            {ex.edition}
                          </span>
                        )}
                        {ex.source_url && (
                          <a href={ex.source_url} target="_blank" rel="noreferrer" className="text-slate-400 hover:text-brand-cyan">
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {event.resources?.speakers?.length > 0 && (
              <div>
                <div className="mb-1.5 font-semibold text-slate-600 dark:text-slate-300">公开演讲嘉宾</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {event.resources.speakers.map((sp, i) => {
                    const clickable = sp.company_id && data.companies.some((c) => c.id === sp.company_id);
                    return (
                      <div key={i} className="terminal-panel flex items-center justify-between gap-2 p-2.5">
                        <div>
                          <span className="font-semibold">{sp.name}</span>
                          {sp.title && <span className="ml-1.5 text-slate-500">{sp.title}</span>}
                          <div className="mt-0.5 text-[11px]">
                            {clickable ? (
                              <button
                                type="button"
                                onClick={() => openCompanyDetail(sp.company_id!)}
                                className="text-brand-cyan hover:underline"
                              >
                                {sp.company}
                              </button>
                            ) : (
                              <span>{sp.company}</span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {sp.edition && (
                            <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] dark:bg-navy-800">
                              {sp.edition}
                            </span>
                          )}
                          {sp.source_url && (
                            <a href={sp.source_url} target="_blank" rel="noreferrer" className="text-brand-cyan">
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {event.resources?.key_forums?.length > 0 && (
              <div>
                <div className="mb-1 font-semibold text-slate-600 dark:text-slate-300">重点论坛与专题</div>
                <div className="flex flex-wrap gap-1.5">
                  {event.resources.key_forums.map((f, i) => (
                    <span key={i} className="rounded bg-slate-100 px-2 py-0.5 dark:bg-navy-800">
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {event.resources?.historical_scale && (
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-[11px] dark:border-navy-700 dark:bg-navy-850">
                <strong>往届参考规模（{event.resources.historical_scale_edition || '历史届次'}）：</strong>
                {event.resources.historical_scale}
                {event.resources.historical_exhibitors?.length ? (
                  <div className="mt-1 text-slate-500">
                    往届代表企业：{event.resources.historical_exhibitors.join('、')}
                  </div>
                ) : null}
              </div>
            )}
          </section>

          {/* 4. AI 招商价值分析 & 100分权重模拟器 */}
          <section className="terminal-card border-brand-orange/30 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-brand-orange">
                <Target className="h-4 w-4" /> 四、AI 招商价值分析与 100 分评估模型
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSim((v) => !v)}
                  className="terminal-btn text-[11px]"
                >
                  <SlidersHorizontal className="h-3 w-3" /> {showSim ? '隐藏权重调节' : '调节评分权重'}
                </button>
                <span className="rounded bg-brand-orange/15 px-2.5 py-1 font-mono text-sm font-bold text-brand-orange">
                  {isCustomWeight ? '模拟分 ' : ''}
                  {simulatedScore !== null ? `${simulatedScore}/100` : '待评估'}
                </span>
              </div>
            </div>

            {showSim && (
              <div className="rounded-lg border border-brand-orange/30 bg-brand-orange/5 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-brand-orange">自定义权重（自动归一化至 100 分）</span>
                  <button onClick={handleResetWeights} className="terminal-btn text-[10px]">
                    <RotateCcw className="h-3 w-3" /> 恢复默认 (25/25/20/15/10/5)
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {WEIGHT_KEYS.map((k) => (
                    <div key={k} className="rounded bg-white/80 p-2 dark:bg-navy-900/80">
                      <div className="flex justify-between text-[10px]">
                        <span>{EVENT_WEIGHT_META[k].label}</span>
                        <span className="font-mono font-bold text-brand-cyan">{weights[k]}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={50}
                        value={weights[k]}
                        onChange={(e) => setWeights((prev) => ({ ...prev, [k]: Number(e.target.value) }))}
                        className="mt-1 w-full accent-brand-cyan"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {WEIGHT_KEYS.map((k) => {
                const score = event.ai_analysis?.score_breakdown?.[k];
                const rationale = event.ai_analysis?.score_rationale?.[k];
                return (
                  <div key={k} className="terminal-panel p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">{EVENT_WEIGHT_META[k].label}</span>
                      <span className="font-mono font-bold text-brand-cyan">
                        {score ?? '—'}/{EVENT_WEIGHT_META[k].defaultMax}
                      </span>
                    </div>
                    {rationale && <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">{rationale}</p>}
                  </div>
                );
              })}
            </div>

            {event.ai_analysis?.missing_evidence?.length > 0 && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-800 dark:text-amber-200">
                <strong>待补充证据项：</strong>
                {event.ai_analysis.missing_evidence.join('；')}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <span className="font-semibold text-slate-500">天津契合度研判：</span>
                <span>{event.ai_analysis?.tianjin_match}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-500">建议参会模式：</span>
                <span className="font-medium text-brand-orange">{event.ai_analysis?.attendance_mode}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-500">高管接触机会：</span>
                <span>{event.ai_analysis?.executive_participation}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-500">对接场景机会：</span>
                <span>{event.ai_analysis?.meeting_opportunities}</span>
              </div>
            </div>

            {/* Linked target companies & channels */}
            <div className="flex flex-wrap gap-4 pt-1">
              {event.ai_analysis?.target_company_ids?.length > 0 && (
                <div>
                  <div className="mb-1 font-semibold text-slate-500">关联入库目标企业（点击看档案）</div>
                  <div className="flex flex-wrap gap-1.5">
                    {event.ai_analysis.target_company_ids.map((cid) => {
                      const comp = data.companies.find((c) => c.id === cid);
                      return (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => comp && openCompanyDetail(cid)}
                          className="rounded bg-brand-cyan/15 px-2 py-0.5 font-medium text-brand-cyan hover:bg-brand-cyan/25"
                        >
                          {comp?.short_name || cid}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {event.ai_analysis?.partner_channel_ids?.length > 0 && (
                <div>
                  <div className="mb-1 font-semibold text-slate-500">关联渠道机构（点击看详情）</div>
                  <div className="flex flex-wrap gap-1.5">
                    {event.ai_analysis.partner_channel_ids.map((chid) => {
                      const ch = data.channels.find((c) => c.id === chid);
                      return (
                        <button
                          key={chid}
                          type="button"
                          onClick={() => ch && openChannelDetail(chid)}
                          className="rounded bg-brand-orange/15 px-2 py-0.5 font-medium text-brand-orange hover:bg-brand-orange/25"
                        >
                          {ch?.name || chid}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {event.ai_analysis?.next_steps?.length > 0 && (
              <div className="terminal-panel p-3">
                <div className="mb-1 font-semibold text-brand-cyan">下一步招商动作建议</div>
                <ol className="list-decimal space-y-1 pl-4">
                  {event.ai_analysis.next_steps.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
