import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  SlidersHorizontal,
  RotateCcw,
  CheckSquare,
} from 'lucide-react';
import { useRadarData } from '../hooks/useData';
import type { Opportunity, ScoreBreakdown } from '../types';
import { CredibilityBadge, GradeBadge, SignalBadge } from '../components/Badges';
import { SIGNAL_CLASS_LABELS, exportToCsv } from '../utils/format';

const DEFAULT_WEIGHTS: Record<keyof ScoreBreakdown, { label: string; defaultMax: number }> = {
  industry_match: { label: '产业方向匹配度', defaultMax: 25 },
  expansion_signal: { label: '扩张与落子信号强度', defaultMax: 25 },
  tech_value: { label: '技术壁垒与产业价值', defaultMax: 20 },
  financial_capital: { label: '资金实力与资本背书', defaultMax: 15 },
  local_fit: { label: '天津高新区承接适配度', defaultMax: 10 },
  feasibility: { label: '近期可触达与推进可行性', defaultMax: 5 },
};

const WEIGHT_KEYS = Object.keys(DEFAULT_WEIGHTS) as Array<keyof ScoreBreakdown>;

function computeWeightedScore(opp: Opportunity, weights: Record<keyof ScoreBreakdown, number>): number | null {
  if (opp.grade === 'pending' || opp.total_score === null) return null;
  const totalWeight = WEIGHT_KEYS.reduce((acc, k) => acc + weights[k], 0);
  if (totalWeight <= 0) return 0;

  let weighted = 0;
  for (const k of WEIGHT_KEYS) {
    const raw = opp.score_breakdown?.[k];
    const baseMax = DEFAULT_WEIGHTS[k].defaultMax;
    if (raw === null || raw === undefined) return null;
    const ratio = Math.max(0, Math.min(1, raw / baseMax));
    weighted += ratio * weights[k];
  }
  return Math.round((weighted / totalWeight) * 100);
}

function gradeFromScore(score: number | null, originalGrade: string): string {
  if (score === null) return 'pending';
  if (score >= 85) return 'S';
  if (score >= 75) return 'A';
  if (score >= 60) return 'B';
  if (score > 0) return 'C';
  return originalGrade;
}

export const OpportunitiesPage: React.FC = () => {
  const { data, bookmarkedOpportunities, toggleOpportunityBookmark, openCompanyDetail } = useRadarData();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [gradeFilter, setGradeFilter] = useState(searchParams.get('grade') || 'all');
  const [signalFilter, setSignalFilter] = useState('all');
  const [projectType, setProjectType] = useState('all');
  const [trackFilter, setTrackFilter] = useState('all');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [showSimulator, setShowSimulator] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [weights, setWeights] = useState<Record<keyof ScoreBreakdown, number>>({
    industry_match: 25,
    expansion_signal: 25,
    tech_value: 20,
    financial_capital: 15,
    local_fit: 10,
    feasibility: 5,
  });

  const isCustomWeight = WEIGHT_KEYS.some((k) => weights[k] !== DEFAULT_WEIGHTS[k].defaultMax);

  const tracks = useMemo(
    () => Array.from(new Set(data.opportunities.map((o) => o.track).filter(Boolean))),
    [data.opportunities]
  );
  const projectTypes = useMemo(() => {
    const set = new Set<string>();
    data.opportunities.forEach((o) => (o.project_types || []).forEach((pt) => set.add(pt)));
    return Array.from(set);
  }, [data.opportunities]);

  const enriched = useMemo(() => {
    return data.opportunities
      .map((o) => {
        const simulatedScore = isCustomWeight ? computeWeightedScore(o, weights) : o.total_score;
        const simulatedGrade = isCustomWeight ? gradeFromScore(simulatedScore, o.grade) : o.grade;
        return { ...o, simulatedScore, simulatedGrade };
      })
      .sort((a, b) => (b.simulatedScore ?? -1) - (a.simulatedScore ?? -1));
  }, [data.opportunities, weights, isCustomWeight]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((o) => {
      if (gradeFilter !== 'all' && o.simulatedGrade !== gradeFilter) return false;
      if (signalFilter !== 'all' && o.signal_classification !== signalFilter) return false;
      if (trackFilter !== 'all' && o.track !== trackFilter) return false;
      if (projectType !== 'all' && !(o.project_types || []).includes(projectType)) return false;
      if (onlyBookmarked && !bookmarkedOpportunities.includes(o.id)) return false;
      if (
        q &&
        !o.company_name.toLowerCase().includes(q) &&
        !o.trigger_event.toLowerCase().includes(q) &&
        !o.track.toLowerCase().includes(q) &&
        !o.analysis.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [enriched, gradeFilter, signalFilter, trackFilter, projectType, onlyBookmarked, bookmarkedOpportunities, search]);

  const handleResetWeights = () => {
    setWeights({
      industry_match: 25,
      expansion_signal: 25,
      tech_value: 20,
      financial_capital: 15,
      local_fit: 10,
      feasibility: 5,
    });
  };

  const handleExportCsv = () => {
    exportToCsv(
      'smart-mobility-opportunities.csv',
      ['机会ID', '企业', '赛道', '等级', '总分', '可信度', '信号分类', '触发事件', '建议切入项目', '天津意义', '来源'],
      filtered.map((o) => [
        o.id,
        o.company_name,
        o.track,
        o.simulatedGrade,
        o.simulatedScore ?? '待评估',
        o.credibility,
        SIGNAL_CLASS_LABELS[o.signal_classification] || o.signal_classification,
        o.trigger_event,
        (o.project_types || []).join(' / '),
        o.tianjin_significance,
        o.source_url,
      ])
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">AI 招商机会中心</h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            严格区分「已确定项目 / 公开扩张计划 / AI推断潜在机会」，可信度与 100 分招商评分独立展示，支持动态调权模拟
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSimulator((v) => !v)}
            className={`terminal-btn ${showSimulator || isCustomWeight ? 'border-brand-orange text-brand-orange' : ''}`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {isCustomWeight ? '权重模拟已启用' : '100分权重模拟器'}
          </button>
          <button onClick={handleExportCsv} className="terminal-btn">
            <Download className="h-3.5 w-3.5" /> 导出 CSV ({filtered.length})
          </button>
        </div>
      </div>

      {/* Configurable 100-Point Weight Simulator */}
      {showSimulator && (
        <div className="terminal-card border-brand-orange/40 p-4 text-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-brand-orange">100 分招商评分权重模拟器（实时重排机会优先级）</h2>
              <p className="text-[11px] text-slate-500">
                默认权重：产业匹配 25 / 扩张信号 25 / 技术价值 20 / 资本实力 15 / 本地适配 10 / 可行性 5（系统自动归一化至 100 分）
              </p>
            </div>
            <button onClick={handleResetWeights} className="terminal-btn text-[11px]">
              <RotateCcw className="h-3 w-3" /> 恢复默认权重
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {WEIGHT_KEYS.map((k) => (
              <div key={k} className="terminal-panel p-2.5">
                <div className="mb-1 flex items-center justify-between">
                  <span>{DEFAULT_WEIGHTS[k].label}</span>
                  <span className="font-mono font-bold text-brand-cyan">{weights[k]}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={weights[k]}
                  onChange={(e) => setWeights((prev) => ({ ...prev, [k]: Number(e.target.value) }))}
                  className="w-full accent-brand-cyan"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="terminal-card flex flex-wrap items-center gap-3 p-4">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索企业、触发事件、分析关键词..."
          className="terminal-input flex-1 min-w-[200px] text-xs"
        />

        <select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部机会等级</option>
          <option value="S">S级 · 极高优先</option>
          <option value="A">A级 · 重点跟进</option>
          <option value="B">B级 · 持续跟踪</option>
          <option value="C">C级 · 观察储备</option>
          <option value="pending">待评估</option>
        </select>

        <select value={signalFilter} onChange={(e) => setSignalFilter(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部信号分类</option>
          <option value="confirmed_project">已确定项目</option>
          <option value="public_expansion_plan">公开扩张计划</option>
          <option value="ai_inferred_opportunity">AI推断潜在机会</option>
        </select>

        <select value={projectType} onChange={(e) => setProjectType(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部切入项目类型</option>
          {projectTypes.map((pt) => (
            <option key={pt} value={pt}>
              {pt}
            </option>
          ))}
        </select>

        <select value={trackFilter} onChange={(e) => setTrackFilter(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部赛道</option>
          {tracks.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setOnlyBookmarked((v) => !v)}
          className={`terminal-btn text-xs ${
            onlyBookmarked ? 'border-brand-orange bg-brand-orange/10 text-brand-orange' : ''
          }`}
        >
          <Bookmark className={`h-3.5 w-3.5 ${onlyBookmarked ? 'fill-current' : ''}`} /> 已收藏
        </button>
      </div>

      {/* Opportunity Cards */}
      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="terminal-card p-10 text-center text-xs text-slate-500">暂无符合条件的招商机会</div>
        ) : (
          filtered.map((opp) => {
            const isExpanded = expandedId === opp.id;
            const isBookmarked = bookmarkedOpportunities.includes(opp.id);
            const hasCompany = data.companies.some((c) => c.id === opp.company_id);

            return (
              <div key={opp.id} className="terminal-card p-5">
                {/* Top Header */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <GradeBadge grade={opp.simulatedGrade} />
                      <SignalBadge classification={opp.signal_classification} />
                      <CredibilityBadge credibility={opp.credibility} />
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-navy-800 dark:text-slate-300">
                        {opp.track}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold">
                        {hasCompany ? (
                          <button
                            type="button"
                            onClick={() => openCompanyDetail(opp.company_id)}
                            className="hover:text-brand-cyan hover:underline"
                          >
                            {opp.company_name}
                          </button>
                        ) : (
                          opp.company_name
                        )}
                      </h3>
                      <span className="text-xs text-slate-500">· {opp.trigger_type} · {opp.event_date}</span>
                    </div>
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-100">
                      触发事件：{opp.trigger_event}
                    </p>
                  </div>

                  {/* Score Box + Actions */}
                  <div className="flex items-center gap-2.5">
                    <div className="rounded-lg border border-brand-orange/30 bg-brand-orange/10 px-3 py-1.5 text-center">
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {isCustomWeight ? '模拟得分' : '招商总分'}
                      </div>
                      <div className="font-mono text-xl font-bold text-brand-orange">
                        {opp.simulatedScore !== null ? opp.simulatedScore : '待评估'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleOpportunityBookmark(opp.id)}
                      className={`terminal-btn p-2 ${isBookmarked ? 'border-brand-orange text-brand-orange' : ''}`}
                      title={isBookmarked ? '取消收藏' : '收藏机会'}
                    >
                      <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>

                {/* Analysis & Project Types */}
                <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{opp.analysis}</p>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="text-slate-500">建议切入项目：</span>
                  {(opp.project_types || []).map((pt) => (
                    <span key={pt} className="rounded bg-brand-orange/15 px-2 py-0.5 font-medium text-brand-orange">
                      {pt}
                    </span>
                  ))}
                  {opp.source_url && (
                    <a
                      href={opp.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-auto inline-flex items-center gap-1 text-brand-cyan hover:underline"
                    >
                      来源：{opp.source_name} <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                {/* 6-Dimension Score Breakdown */}
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6 text-[11px]">
                  {WEIGHT_KEYS.map((k) => {
                    const scoreVal = opp.score_breakdown?.[k];
                    const maxVal = DEFAULT_WEIGHTS[k].defaultMax;
                    return (
                      <div
                        key={k}
                        title={opp.score_rationale?.[k] || ''}
                        className="terminal-panel p-2"
                      >
                        <div className="truncate text-slate-500 dark:text-slate-400">{DEFAULT_WEIGHTS[k].label}</div>
                        <div className="mt-0.5 font-mono font-bold text-brand-cyan">
                          {scoreVal !== null && scoreVal !== undefined ? `${scoreVal}/${maxVal}` : '缺数据'}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Expandable 9-Question Investment Strategy */}
                <div className="mt-4 border-t border-slate-100 pt-3 dark:border-navy-800">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : opp.id)}
                    className="terminal-btn-primary text-xs"
                  >
                    {isExpanded ? (
                      <>
                        收起 9 问招商研判与核实清单 <ChevronUp className="h-3.5 w-3.5" />
                      </>
                    ) : (
                      <>
                        展开 9 问招商策略 + 评分依据 + 核实清单 <ChevronDown className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>

                  {isExpanded && (
                    <div className="mt-4 space-y-4 text-xs">
                      {/* Score Rationale */}
                      <div className="terminal-panel p-3.5">
                        <div className="mb-2 font-semibold text-brand-cyan">各维度打分依据</div>
                        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                          {WEIGHT_KEYS.map((k) => (
                            <div key={k}>
                              <span className="font-medium text-slate-500">{DEFAULT_WEIGHTS[k].label}：</span>
                              <span>{opp.score_rationale?.[k] || '—'}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* 9-Question Investment Strategy */}
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                        <div className="terminal-panel p-3">
                          <div className="font-semibold text-brand-orange">1. 为什么值得招</div>
                          <p className="mt-1">{opp.strategy_9q?.why_attract}</p>
                        </div>
                        <div className="terminal-panel p-3">
                          <div className="font-semibold text-brand-orange">2. 企业核心诉求</div>
                          <p className="mt-1">{opp.strategy_9q?.needs}</p>
                        </div>
                        <div className="terminal-panel p-3">
                          <div className="font-semibold text-brand-orange">3. 天津高新区能提供什么</div>
                          <p className="mt-1">{opp.strategy_9q?.tianjin_offerings}</p>
                        </div>
                        <div className="terminal-panel p-3">
                          <div className="font-semibold text-brand-cyan">4. 最佳切入项目</div>
                          <p className="mt-1">{opp.strategy_9q?.entry_project}</p>
                        </div>
                        <div className="terminal-panel p-3">
                          <div className="font-semibold text-brand-cyan">5. 本地产业链协同点</div>
                          <p className="mt-1">{opp.strategy_9q?.local_synergy}</p>
                        </div>
                        <div className="terminal-panel p-3">
                          <div className="font-semibold text-brand-cyan">6. 产业基金配套需求</div>
                          <p className="mt-1">{opp.strategy_9q?.fund_needed}</p>
                        </div>
                        <div className="terminal-panel p-3">
                          <div className="font-semibold text-brand-cyan">7. 应用场景开放需求</div>
                          <p className="mt-1">{opp.strategy_9q?.scenario_needed}</p>
                        </div>
                        <div className="terminal-panel p-3">
                          <div className="font-semibold text-brand-cyan">8. 竞品城市对比分析</div>
                          <p className="mt-1">{opp.strategy_9q?.city_comparison}</p>
                        </div>
                        <div className="rounded-lg border border-brand-orange/30 bg-brand-orange/5 p-3">
                          <div className="font-semibold text-brand-orange">9. 下一步推进建议</div>
                          <p className="mt-1">{opp.strategy_9q?.next_steps}</p>
                        </div>
                      </div>

                      {/* Verify Checklist */}
                      {opp.verify_items?.length > 0 && (
                        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3.5">
                          <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-300">
                            <CheckSquare className="h-3.5 w-3.5" /> 对接前必核实事项清单
                          </div>
                          <ul className="list-disc space-y-1 pl-4 text-slate-700 dark:text-slate-200">
                            {opp.verify_items.map((v, i) => (
                              <li key={i}>{v}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
