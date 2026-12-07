import React from 'react';
import { X, Scale } from 'lucide-react';
import { useRadarData } from '../hooks/useData';
import { CredibilityBadge, ValueOrUnknown } from './Badges';

export const CompanyCompareModal: React.FC = () => {
  const { data, compareIds, isCompareOpen, setCompareOpen, toggleCompareCompany, clearCompare } = useRadarData();

  if (!isCompareOpen) return null;

  const selected = compareIds
    .map((id) => data.companies.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const rows: Array<{ label: string; render: (c: (typeof selected)[0]) => React.ReactNode }> = [
    { label: '企业角色', render: (c) => (c.role === 'chain_leader' ? '链主企业' : '配套企业') },
    { label: '细分赛道', render: (c) => c.track },
    { label: '总部所在地', render: (c) => c.headquarters },
    { label: '上市状态', render: (c) => `${c.listing_status}${c.stock_code ? ` (${c.stock_code})` : ''}` },
    { label: '核心技术路线', render: (c) => <ValueOrUnknown value={c.tech_profile?.tech_route} /> },
    { label: '量产商业化进展', render: (c) => <ValueOrUnknown value={c.tech_profile?.mass_production_status} /> },
    { label: '营业收入', render: (c) => <ValueOrUnknown value={c.financials?.revenue} /> },
    { label: '盈利状态', render: (c) => <ValueOrUnknown value={c.financials?.profitability} /> },
    { label: '估值 / 市值', render: (c) => <ValueOrUnknown value={c.capital?.valuation} /> },
    { label: '近期扩张规划', render: (c) => <ValueOrUnknown value={c.expansion?.recent_expansion} /> },
    {
      label: '天津匹配度',
      render: (c) =>
        c.investment_research?.tianjin_match_score !== null &&
        c.investment_research?.tianjin_match_score !== undefined ? (
          <span className="font-mono font-bold text-brand-orange">
            {c.investment_research.tianjin_match_score} / 100
          </span>
        ) : (
          <ValueOrUnknown value={null} />
        ),
    },
    { label: '可信度', render: (c) => <CredibilityBadge credibility={c.investment_research?.credibility} compact /> },
    {
      label: '切入项目类型',
      render: (c) => c.investment_research?.target_project_types?.join('、') || '—',
    },
    { label: '招商策略建议', render: (c) => c.investment_research?.strategy || '—' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-navy-700 dark:bg-navy-950">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-navy-700 dark:bg-navy-900">
          <div className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-brand-cyan" />
            <h2 className="text-base font-bold">企业横向对比分析（{selected.length}/3）</h2>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={clearCompare} className="terminal-btn text-xs">
              清空对比
            </button>
            <button
              onClick={() => setCompareOpen(false)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 dark:hover:bg-navy-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-5">
          {selected.length < 2 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              请在链主企业或配套企业列表中至少选择 2 家企业（最多 3 家）进行横向对比。
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-navy-700">
                  <th className="w-36 bg-slate-50 p-3 font-semibold text-slate-600 dark:bg-navy-900 dark:text-slate-300">
                    对比维度
                  </th>
                  {selected.map((c) => (
                    <th key={c.id} className="min-w-[220px] bg-slate-50 p-3 dark:bg-navy-900">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">{c.short_name}</span>
                        <button
                          onClick={() => toggleCompareCompany(c.id)}
                          className="text-slate-400 hover:text-red-500"
                          title="移出对比"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-0.5 text-[11px] font-normal text-slate-500">{c.name}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-navy-800">
                {rows.map((row) => (
                  <tr key={row.label} className="align-top hover:bg-slate-50/70 dark:hover:bg-navy-900/50">
                    <td className="p-3 font-medium text-slate-500 dark:text-slate-400">{row.label}</td>
                    {selected.map((c) => (
                      <td key={c.id} className="p-3 text-slate-800 dark:text-slate-200 leading-relaxed">
                        {row.render(c)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
