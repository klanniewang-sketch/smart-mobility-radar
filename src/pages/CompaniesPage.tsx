import React, { useMemo, useState } from 'react';
import { Bookmark, Download, Scale, Search, Info, Network } from 'lucide-react';
import type * as echarts from 'echarts';
import { useRadarData } from '../hooks/useData';
import { CredibilityBadge, ValueOrUnknown } from '../components/Badges';
import { EChartBox } from '../components/EChartBox';
import { exportToCsv } from '../utils/format';

interface CompaniesPageProps {
  role: 'chain_leader' | 'supporting';
}

export const CompaniesPage: React.FC<CompaniesPageProps> = ({ role }) => {
  const {
    data,
    openCompanyDetail,
    bookmarkedCompanies,
    toggleCompanyBookmark,
    compareIds,
    toggleCompareCompany,
    setCompareOpen,
  } = useRadarData();

  const [search, setSearch] = useState('');
  const [track, setTrack] = useState('all');
  const [listing, setListing] = useState('all');
  const [hq, setHq] = useState('all');
  const [credibility, setCredibility] = useState('all');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);

  const roleCompanies = useMemo(() => data.companies.filter((c) => c.role === role), [data.companies, role]);

  const tracks = useMemo(() => Array.from(new Set(roleCompanies.map((c) => c.track).filter(Boolean))), [roleCompanies]);
  const listings = useMemo(
    () => Array.from(new Set(roleCompanies.map((c) => c.listing_status).filter(Boolean))),
    [roleCompanies]
  );
  const hqs = useMemo(
    () => Array.from(new Set(roleCompanies.map((c) => c.headquarters).filter(Boolean))),
    [roleCompanies]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return roleCompanies.filter((c) => {
      if (track !== 'all' && c.track !== track) return false;
      if (listing !== 'all' && c.listing_status !== listing) return false;
      if (hq !== 'all' && c.headquarters !== hq) return false;
      if (credibility !== 'all' && c.investment_research?.credibility !== credibility) return false;
      if (onlyBookmarked && !bookmarkedCompanies.includes(c.id)) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.short_name.toLowerCase().includes(q) &&
        !c.track.toLowerCase().includes(q) &&
        !(c.tech_profile?.core_tech || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [roleCompanies, track, listing, hq, credibility, onlyBookmarked, bookmarkedCompanies, search]);

  // Enterprise Relationship Network for Supporting Enterprises DB
  const relationGraphOption = useMemo<echarts.EChartsOption | null>(() => {
    if (role !== 'supporting') return null;
    const nodeMap = new Map<string, { id: string; name: string; category: number }>();
    const links: Array<{
      source: string;
      target: string;
      relation: string;
      confirmed: boolean;
      lineStyle: { color: string; type: 'solid' | 'dashed'; width: number };
    }> = [];

    for (const c of roleCompanies) {
      nodeMap.set(c.id, { id: c.id, name: c.short_name, category: 0 });
      for (const rel of c.relationships || []) {
        if (!nodeMap.has(rel.target_company_id)) {
          const targetObj = data.companies.find((x) => x.id === rel.target_company_id);
          nodeMap.set(rel.target_company_id, {
            id: rel.target_company_id,
            name: targetObj?.short_name || rel.target_name,
            category: targetObj?.role === 'chain_leader' ? 1 : 2,
          });
        }
        links.push({
          source: c.id,
          target: rel.target_company_id,
          relation: rel.type,
          confirmed: rel.confirmed,
          lineStyle: {
            color: rel.confirmed ? '#0EA5E9' : '#F59E0B',
            type: rel.confirmed ? 'solid' : 'dashed',
            width: rel.confirmed ? 2 : 1.5,
          },
        });
      }
    }

    return {
      tooltip: {
        formatter: (params: unknown) => {
          const p = params as {
            dataType?: string;
            data?: { name?: string; relation?: string; confirmed?: boolean };
          };
          if (p.dataType === 'edge' && p.data) {
            return `${p.data.relation}（${p.data.confirmed ? '已证实关系' : '待核实关系'}）`;
          }
          return p.data?.name || '';
        },
      },
      legend: {
        bottom: 0,
        textStyle: { color: '#94a3b8', fontSize: 11 },
      },
      series: [
        {
          type: 'graph',
          layout: 'force',
          roam: true,
          draggable: true,
          categories: [{ name: '配套企业' }, { name: '链主企业' }, { name: '外部客户/伙伴' }],
          force: { repulsion: 220, edgeLength: [75, 130] },
          label: { show: true, position: 'bottom', fontSize: 11, color: '#94a3b8' },
          data: Array.from(nodeMap.values()).map((n) => ({
            ...n,
            symbolSize: n.category === 1 ? 30 : 22,
            itemStyle: {
              color: n.category === 0 ? '#06B6D4' : n.category === 1 ? '#F97316' : '#64748B',
            },
          })),
          links,
        },
      ],
    };
  }, [role, roleCompanies, data.companies]);

  const handleExportCsv = () => {
    exportToCsv(
      role === 'chain_leader' ? 'chain-leaders.csv' : 'supporting-enterprises.csv',
      ['企业简称', '企业全称', '赛道', '总部', '上市状态', '股票代码', '营收(公开口径)', '天津匹配度', '可信度', '建议切入项目'],
      filtered.map((c) => [
        c.short_name,
        c.name,
        c.track,
        c.headquarters,
        c.listing_status,
        c.stock_code || '',
        c.financials?.revenue || '未知',
        c.investment_research?.tianjin_match_score ?? '待评估',
        c.investment_research?.credibility || '',
        (c.investment_research?.target_project_types || []).join(' / '),
      ])
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{role === 'chain_leader' ? '链主企业数据库' : '配套企业数据库'}</h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {role === 'chain_leader'
              ? '覆盖自动驾驶平台、整车、高阶智驾芯片与激光雷达等头部链主企业，支持横向对比与全维度档案查阅'
              : '聚焦核心传感器、域控、线控底盘、车路云与座舱配套企业，清晰标注已证实与待核实供应链关系'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {compareIds.length >= 2 && (
            <button onClick={() => setCompareOpen(true)} className="terminal-btn-primary">
              <Scale className="h-3.5 w-3.5" /> 立即对比 ({compareIds.length})
            </button>
          )}
          <button onClick={handleExportCsv} className="terminal-btn">
            <Download className="h-3.5 w-3.5" /> 导出 CSV ({filtered.length})
          </button>
        </div>
      </div>

      {/* Browser-only bookmark disclaimer */}
      <div className="flex items-start gap-2 rounded-lg border border-sky-500/25 bg-sky-500/5 px-3.5 py-2.5 text-[11px] text-slate-600 dark:text-slate-300">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-cyan" />
        <span>
          <strong>收藏与本地存储提示：</strong>
          企业收藏记录仅保存在当前浏览器的 <code className="font-mono">localStorage</code> 中，不会上传服务器；请勿在公开部署版本中记录涉密内部洽谈信息。
        </span>
      </div>

      {/* Filters */}
      <div className="terminal-card flex flex-wrap items-center gap-3 p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索企业名称、赛道、核心技术..."
            className="terminal-input w-full pl-9 text-xs"
          />
        </div>

        <select value={track} onChange={(e) => setTrack(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部赛道</option>
          {tracks.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select value={listing} onChange={(e) => setListing(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部上市状态</option>
          {listings.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>

        <select value={hq} onChange={(e) => setHq(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部总部区域</option>
          {hqs.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>

        <select value={credibility} onChange={(e) => setCredibility(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部可信度</option>
          <option value="high">高可信度</option>
          <option value="medium">中可信度</option>
          <option value="pending">待核实</option>
        </select>

        <button
          type="button"
          onClick={() => setOnlyBookmarked((v) => !v)}
          className={`terminal-btn text-xs ${
            onlyBookmarked ? 'border-brand-orange bg-brand-orange/10 text-brand-orange' : ''
          }`}
        >
          <Bookmark className={`h-3.5 w-3.5 ${onlyBookmarked ? 'fill-current' : ''}`} /> 仅看已收藏
        </button>
      </div>

      {/* Supporting Enterprise Relationship Network */}
      {role === 'supporting' && relationGraphOption && (
        <section className="terminal-card p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Network className="h-4 w-4 text-brand-cyan" />
              <h2 className="text-sm font-bold">配套企业供应链与生态关系网络</h2>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-5 bg-brand-cyan" /> 实线：已证实关系 (confirmed: true)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-5 border-t-2 border-dashed border-amber-500" /> 虚线：待核实关系 (confirmed: false)
              </span>
            </div>
          </div>
          <EChartBox
            option={relationGraphOption}
            height={340}
            onChartClick={(params) => {
              const d = params.data as { id?: string } | undefined;
              if (d?.id && data.companies.some((c) => c.id === d.id)) {
                openCompanyDetail(d.id);
              }
            }}
          />
        </section>
      )}

      {/* Company Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.length === 0 ? (
          <div className="terminal-card col-span-full p-10 text-center text-xs text-slate-500">
            暂无符合条件的企业记录
          </div>
        ) : (
          filtered.map((c) => {
            const isBookmarked = bookmarkedCompanies.includes(c.id);
            const isCompared = compareIds.includes(c.id);
            return (
              <div
                key={c.id}
                className="terminal-card flex flex-col justify-between p-4 transition hover:border-brand-cyan/60"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <button
                        type="button"
                        onClick={() => openCompanyDetail(c.id)}
                        className="text-left text-base font-bold text-slate-900 hover:text-brand-cyan dark:text-white"
                      >
                        {c.short_name}
                      </button>
                      <div className="text-[11px] text-slate-500">{c.name}</div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleCompanyBookmark(c.id)}
                        title={isBookmarked ? '取消收藏' : '收藏企业'}
                        className={`rounded p-1.5 transition ${
                          isBookmarked
                            ? 'text-brand-orange'
                            : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-navy-800'
                        }`}
                      >
                        <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCompareCompany(c.id)}
                        title={isCompared ? '移出对比' : '加入横向对比（最多3家）'}
                        className={`rounded p-1.5 transition ${
                          isCompared
                            ? 'bg-brand-cyan/15 text-brand-cyan'
                            : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-navy-800'
                        }`}
                      >
                        <Scale className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded bg-brand-cyan/15 px-2 py-0.5 font-medium text-brand-cyan">{c.track}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600 dark:bg-navy-800 dark:text-slate-300">
                      {c.headquarters}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600 dark:bg-navy-800 dark:text-slate-300">
                      {c.listing_status}
                    </span>
                    <CredibilityBadge credibility={c.investment_research?.credibility} compact />
                  </div>

                  <p className="mt-2.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                    {c.tech_profile?.core_tech}
                  </p>

                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-[11px] dark:bg-navy-850">
                    <div>
                      <div className="text-slate-400">公开营收</div>
                      <div className="mt-0.5 truncate font-medium">
                        <ValueOrUnknown value={c.financials?.revenue} />
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">天津匹配度</div>
                      <div className="mt-0.5 font-mono font-bold text-brand-orange">
                        {c.investment_research?.tianjin_match_score !== null &&
                        c.investment_research?.tianjin_match_score !== undefined
                          ? `${c.investment_research.tianjin_match_score} / 100`
                          : '待评估'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs dark:border-navy-800">
                  <span className="truncate text-[11px] text-slate-500">
                    切入：{c.investment_research?.target_project_types?.[0] || '综合对接'}
                  </span>
                  <button
                    type="button"
                    onClick={() => openCompanyDetail(c.id)}
                    className="shrink-0 font-medium text-brand-cyan hover:underline"
                  >
                    完整档案 →
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
