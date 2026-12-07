import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Cpu, ExternalLink, Search, ChevronDown, ChevronUp } from 'lucide-react';
import { useRadarData } from '../hooks/useData';
import { CredibilityBadge } from '../components/Badges';
import { TECH_STAGE_LABELS } from '../utils/format';

const MeterBar: React.FC<{ label: string; score: number; color: string }> = ({ label, score, color }) => {
  const pct = Math.max(0, Math.min(100, score <= 10 ? score * 10 : score));
  const display = score <= 10 ? `${score}/10` : `${score}/100`;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11px]">
        <span className="text-slate-500 dark:text-slate-400">{label}</span>
        <span className="font-mono font-semibold">{display}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-navy-800">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

export const TechRadarPage: React.FC = () => {
  const { data } = useRadarData();
  const [searchParams] = useSearchParams();
  const [direction, setDirection] = useState<'all' | 'autonomous' | 'assisted'>('all');
  const [stage, setStage] = useState('all');
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.techItems.filter((t) => {
      if (direction !== 'all' && t.direction !== direction) return false;
      if (stage !== 'all' && t.stage !== stage) return false;
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !t.category.toLowerCase().includes(q) &&
        !t.summary.toLowerCase().includes(q) &&
        !(t.key_players || []).some((p) => p.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [data.techItems, direction, stage, search]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">产业技术雷达</h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          围绕「无人驾驶方向」与「有人驾驶/智能座舱方向」，提供 8 问结构化技术研判与三维度独立评分
        </p>
      </div>

      {/* Tabs & Filters */}
      <div className="terminal-card flex flex-wrap items-center gap-3 p-4">
        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs dark:border-navy-700">
          {(
            [
              ['all', '全部技术方向'],
              ['autonomous', '无人驾驶方向'],
              ['assisted', '有人驾驶方向'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setDirection(val)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                direction === val
                  ? 'bg-brand-cyan text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <select value={stage} onChange={(e) => setStage(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部成熟阶段</option>
          <option value="rd">研发阶段</option>
          <option value="pilot">中试阶段</option>
          <option value="commercial_validation">商业化验证</option>
          <option value="mass_production">规模量产</option>
        </select>

        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="检索技术关键词、路线、代表企业..."
            className="terminal-input w-full pl-9 text-xs"
          />
        </div>
      </div>

      {/* Tech Cards */}
      <div className="grid grid-cols-1 gap-4">
        {filtered.length === 0 ? (
          <div className="terminal-card p-10 text-center text-xs text-slate-500">暂无符合条件的技术情报</div>
        ) : (
          filtered.map((t) => {
            const isExpanded = expandedId === t.id;
            return (
              <div key={t.id} className="terminal-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded bg-brand-cyan/15 px-2 py-0.5 text-[11px] font-medium text-brand-cyan">
                        <Cpu className="h-3 w-3" />
                        {t.direction === 'autonomous' ? '无人驾驶方向' : '有人驾驶方向'}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700 dark:bg-navy-800 dark:text-slate-300">
                        {t.category}
                      </span>
                      <span className="rounded bg-brand-teal/15 px-2 py-0.5 text-[11px] font-medium text-brand-teal">
                        {TECH_STAGE_LABELS[t.stage] || t.stage}
                      </span>
                      <CredibilityBadge credibility={t.credibility} compact />
                    </div>
                    <h3 className="text-base font-bold">{t.title}</h3>
                    <div className="text-[11px] text-slate-500">
                      事件日期：{t.event_date} · 来源：{t.source_name}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {t.source_url && (
                      <a href={t.source_url} target="_blank" rel="noreferrer" className="terminal-btn text-[11px]">
                        原文 <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : t.id)}
                      className="terminal-btn-primary text-[11px]"
                    >
                      {isExpanded ? (
                        <>
                          收起 8 问分析 <ChevronUp className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        <>
                          展开 8 问结构化分析 <ChevronDown className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-700 dark:text-slate-200">{t.summary}</p>

                {/* 3 Independent Dimension Meters */}
                <div className="mt-4 grid grid-cols-1 gap-4 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-navy-700/70 dark:bg-navy-850/60 sm:grid-cols-3">
                  <MeterBar label="技术成熟度" score={t.scores?.maturity ?? 0} color="bg-brand-cyan" />
                  <MeterBar label="商业化进展" score={t.scores?.commercialization ?? 0} color="bg-brand-teal" />
                  <MeterBar label="产业招商价值" score={t.scores?.investment_value ?? 0} color="bg-brand-orange" />
                </div>

                {/* 8-Question Structured Tech Analysis */}
                {isExpanded && (
                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
                    <div className="terminal-panel p-3">
                      <div className="font-semibold text-brand-cyan">1. 解决的核心痛点</div>
                      <p className="mt-1 text-slate-700 dark:text-slate-300">{t.problem_solved}</p>
                    </div>
                    <div className="terminal-panel p-3">
                      <div className="font-semibold text-brand-cyan">2. 当前商业化阶段</div>
                      <p className="mt-1 text-slate-700 dark:text-slate-300">
                        {TECH_STAGE_LABELS[t.stage] || t.stage}
                      </p>
                    </div>
                    <div className="terminal-panel p-3">
                      <div className="font-semibold text-brand-cyan">3. 核心技术壁垒</div>
                      <p className="mt-1 text-slate-700 dark:text-slate-300">{t.barriers}</p>
                    </div>
                    <div className="terminal-panel p-3">
                      <div className="font-semibold text-brand-cyan">4. 落地制约因素与瓶颈</div>
                      <p className="mt-1 text-slate-700 dark:text-slate-300">{t.constraints}</p>
                    </div>
                    <div className="terminal-panel p-3">
                      <div className="font-semibold text-brand-cyan">5. 代表企业与玩家</div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {(t.key_players || []).map((p) => (
                          <span
                            key={p}
                            className="rounded bg-white px-2 py-0.5 text-slate-700 shadow-sm dark:bg-navy-800 dark:text-slate-200"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="terminal-panel p-3">
                      <div className="font-semibold text-brand-cyan">6. 替代潜力与路线演进</div>
                      <p className="mt-1 text-slate-700 dark:text-slate-300">{t.substitution_potential}</p>
                    </div>
                    <div className="terminal-panel p-3">
                      <div className="font-semibold text-brand-cyan">7. 对下游整车与运营的影响</div>
                      <p className="mt-1 text-slate-700 dark:text-slate-300">{t.downstream_impact}</p>
                    </div>
                    <div className="rounded-lg border border-brand-orange/30 bg-brand-orange/5 p-3">
                      <div className="font-semibold text-brand-orange">8. 天津滨海高新区承接适配度</div>
                      <p className="mt-1 text-slate-700 dark:text-slate-200">{t.tianjin_fit}</p>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
