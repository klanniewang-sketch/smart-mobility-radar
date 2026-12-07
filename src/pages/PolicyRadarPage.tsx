import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, ExternalLink, Search, X, ScrollText } from 'lucide-react';
import { useRadarData } from '../hooks/useData';
import type { PolicyItem } from '../types';
import { CredibilityBadge, PolicyStatusBadge } from '../components/Badges';
import { LEVEL_LABELS, POLICY_STATUS_LABELS, exportToCsv } from '../utils/format';

export const PolicyRadarPage: React.FC = () => {
  const { data } = useRadarData();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [level, setLevel] = useState('all');
  const [status, setStatus] = useState('all');
  const [region, setRegion] = useState('all');
  const [selected, setSelected] = useState<PolicyItem | null>(null);

  const regions = useMemo(() => {
    const set = new Set<string>();
    data.policies.forEach((p) => p.region && set.add(p.region));
    return Array.from(set);
  }, [data.policies]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.policies.filter((p) => {
      if (level !== 'all' && p.level !== level) return false;
      if (status !== 'all' && p.status !== status) return false;
      if (region !== 'all' && p.region !== region) return false;
      if (
        q &&
        !p.title.toLowerCase().includes(q) &&
        !p.issuer.toLowerCase().includes(q) &&
        !p.region.toLowerCase().includes(q) &&
        !(p.investment_impact || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data.policies, level, status, region, search]);

  const handleExportCsv = () => {
    exportToCsv(
      'smart-mobility-policies.csv',
      ['ID', '政策标题', '发文单位', '层级', '区域', '发布日期', '生效日期', '状态', '可信度', '对招商影响', '官方原文链接'],
      filtered.map((p) => [
        p.id,
        p.title,
        p.issuer,
        LEVEL_LABELS[p.level] || p.level,
        p.region,
        p.publish_date,
        p.effective_date,
        POLICY_STATUS_LABELS[p.status] || p.status,
        p.credibility,
        p.investment_impact,
        p.source_url,
      ])
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">政策法规雷达</h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            追踪国家部委、重点竞争城市与天津本地政策，严格区分正式文件、征求意见稿、尚未生效与已废止状态
          </p>
        </div>
        <button onClick={handleExportCsv} className="terminal-btn">
          <Download className="h-3.5 w-3.5" /> 导出 CSV ({filtered.length})
        </button>
      </div>

      {/* Filters */}
      <div className="terminal-card flex flex-wrap items-center gap-3 p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索政策标题、发文机构、关键词..."
            className="terminal-input w-full pl-9 text-xs"
          />
        </div>

        <select value={level} onChange={(e) => setLevel(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部层级</option>
          <option value="national">国家级</option>
          <option value="local">地方级</option>
          <option value="tianjin">天津本地</option>
        </select>

        <select value={region} onChange={(e) => setRegion(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部区域</option>
          {regions.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        <select value={status} onChange={(e) => setStatus(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部效力状态</option>
          <option value="official">正式文件</option>
          <option value="draft">征求意见稿</option>
          <option value="not_effective">尚未生效</option>
          <option value="repealed">已废止</option>
        </select>
      </div>

      {/* Policy List */}
      <div className="grid grid-cols-1 gap-3">
        {filtered.length === 0 ? (
          <div className="terminal-card p-10 text-center text-xs text-slate-500">暂无符合筛选条件的政策文件</div>
        ) : (
          filtered.map((p) => (
            <div
              key={p.id}
              onClick={() => setSelected(p)}
              className="terminal-card cursor-pointer p-4 transition hover:border-brand-cyan/60"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-brand-cyan/15 px-2 py-0.5 text-[11px] font-medium text-brand-cyan">
                      {LEVEL_LABELS[p.level] || p.level}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-navy-800 dark:text-slate-300">
                      {p.region}
                    </span>
                    <PolicyStatusBadge status={p.status} />
                    <CredibilityBadge credibility={p.credibility} compact />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{p.title}</h3>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    发文单位：{p.issuer} · 发布：{p.publish_date} · 生效：{p.effective_date || '见原文'}
                  </div>
                </div>
                <a
                  href={p.source_url}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="terminal-btn shrink-0 text-[11px]"
                >
                  官方原文 <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <strong className="text-slate-800 dark:text-slate-100">招商影响研判：</strong>
                {p.investment_impact}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap gap-1.5">
                  {(p.chain_segments || []).map((seg) => (
                    <span
                      key={seg}
                      className="rounded bg-slate-100 px-2 py-0.5 text-slate-600 dark:bg-navy-800 dark:text-slate-300"
                    >
                      {seg}
                    </span>
                  ))}
                </div>
                <span className="text-brand-cyan font-medium">点击查看完整 AI 解读 →</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Policy Detail Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-2xl flex-col overflow-hidden border-l border-slate-200 bg-white shadow-2xl dark:border-navy-700 dark:bg-navy-950">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4 dark:border-navy-700 dark:bg-navy-900">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <ScrollText className="h-4 w-4 text-brand-cyan" />
                  <PolicyStatusBadge status={selected.status} />
                  <CredibilityBadge credibility={selected.credibility} />
                </div>
                <h2 className="mt-2 text-base font-bold">{selected.title}</h2>
                <div className="mt-1 text-xs text-slate-500">
                  {selected.issuer} · {selected.region} · 发布 {selected.publish_date} / 生效 {selected.effective_date}
                </div>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 dark:hover:bg-navy-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs leading-relaxed">
              <div className="terminal-panel p-3.5">
                <div className="mb-1.5 font-semibold text-brand-cyan">核心条款摘要</div>
                <ul className="list-disc space-y-1 pl-4">
                  {(selected.core_clauses || []).map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="terminal-panel p-3">
                  <div className="font-semibold text-slate-500 dark:text-slate-400">适用企业对象</div>
                  <div className="mt-1">{(selected.target_enterprises || []).join('、') || '见原文'}</div>
                </div>
                <div className="terminal-panel p-3">
                  <div className="font-semibold text-slate-500 dark:text-slate-400">申报门槛 / 资格条件</div>
                  <div className="mt-1">{selected.eligibility}</div>
                </div>
              </div>

              <div className="terminal-panel p-3.5">
                <div className="font-semibold text-slate-500 dark:text-slate-400">扶持措施与补贴细节</div>
                <p className="mt-1">{selected.support_details}</p>
              </div>

              <div className="terminal-panel p-3.5">
                <div className="font-semibold text-brand-cyan">对产业链与招商格局的影响</div>
                <p className="mt-1">{selected.investment_impact}</p>
              </div>

              <div className="rounded-lg border border-brand-orange/30 bg-brand-orange/5 p-3.5">
                <div className="font-semibold text-brand-orange">天津滨海高新区借鉴价值</div>
                <p className="mt-1">{selected.tianjin_reference_value}</p>
              </div>

              <div className="terminal-panel p-3.5">
                <div className="mb-1.5 font-semibold text-emerald-600 dark:text-emerald-400">建议招商动作</div>
                <ol className="list-decimal space-y-1 pl-4">
                  {(selected.recommended_actions || []).map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ol>
              </div>

              <div className="pt-2">
                <a
                  href={selected.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="terminal-btn-primary inline-flex"
                >
                  查看官方政策原文 <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
