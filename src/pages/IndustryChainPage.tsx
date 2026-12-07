import React, { useMemo, useState } from 'react';
import { Network, Layers, Building2 } from 'lucide-react';
import type * as echarts from 'echarts';
import { useRadarData } from '../hooks/useData';
import type { ChainNode } from '../types';
import { TianjinStatusBadge } from '../components/Badges';
import { EChartBox } from '../components/EChartBox';
import { CHAIN_LAYER_LABELS } from '../utils/format';

const LAYER_ORDER = ['upstream', 'midstream', 'downstream', 'support'] as const;

export const IndustryChainPage: React.FC = () => {
  const { data, openCompanyDetail } = useRadarData();
  const [viewMode, setViewMode] = useState<'canvas' | 'graph'>('canvas');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const nodes = data.chain?.nodes ?? [];
  const edges = data.chain?.edges ?? [];
  const comparison = data.chain?.tianjin_comparison ?? [];

  const activeNode: ChainNode | null = useMemo(() => {
    if (!nodes.length) return null;
    return nodes.find((n) => n.id === selectedNodeId) || nodes[0];
  }, [nodes, selectedNodeId]);

  const relatedCompanies = useMemo(() => {
    if (!activeNode) return [];
    const ids = new Set(activeNode.company_ids || []);
    return data.companies.filter((c) => ids.has(c.id) || (c.chain_nodes || []).includes(activeNode.id));
  }, [activeNode, data.companies]);

  const graphOption = useMemo<echarts.EChartsOption>(() => {
    const statusColor: Record<string, string> = {
      strong: '#10B981',
      weak: '#F97316',
      missing: '#EF4444',
    };
    const categories = LAYER_ORDER.map((l) => ({ name: CHAIN_LAYER_LABELS[l] || l }));
    const layerIdx: Record<string, number> = { upstream: 0, midstream: 1, downstream: 2, support: 3 };

    return {
      tooltip: {
        formatter: (params: unknown) => {
          const p = params as { dataType?: string; data?: { name?: string; description?: string; relation?: string } };
          if (p.dataType === 'node' && p.data) {
            return `<strong>${p.data.name}</strong><br/>${p.data.description || ''}`;
          }
          if (p.dataType === 'edge' && p.data) {
            return `关联关系：${p.data.relation || ''}`;
          }
          return '';
        },
      },
      legend: { bottom: 0, textStyle: { color: '#94a3b8', fontSize: 11 } },
      series: [
        {
          type: 'graph',
          layout: 'force',
          roam: true,
          draggable: true,
          categories,
          force: { repulsion: 260, edgeLength: [70, 120] },
          label: { show: true, position: 'bottom', fontSize: 11, color: '#94a3b8' },
          data: nodes.map((n) => ({
            id: n.id,
            name: n.name,
            description: n.description,
            category: layerIdx[n.layer] ?? 0,
            symbolSize: activeNode?.id === n.id ? 34 : 24,
            itemStyle: {
              color: statusColor[n.tianjin_status] || '#0EA5E9',
              borderColor: activeNode?.id === n.id ? '#ffffff' : 'transparent',
              borderWidth: 2,
            },
          })),
          links: edges.map((e) => ({
            source: e.source,
            target: e.target,
            relation: e.relation,
            lineStyle: {
              color: e.confirmed ? '#0EA5E9' : '#F59E0B',
              type: e.confirmed ? 'solid' : 'dashed',
              width: 1.5,
              opacity: 0.7,
            },
          })),
        },
      ],
    };
  }, [nodes, edges, activeNode]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">智慧出行产业链图谱</h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            覆盖上游器件、中游系统集成、下游整车运营与配套生态；点击任意环节查看天津本地强弱现状、证据与关联企业
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs dark:border-navy-700">
          <button
            type="button"
            onClick={() => setViewMode('canvas')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium ${
              viewMode === 'canvas' ? 'bg-brand-cyan text-white' : 'text-slate-500'
            }`}
          >
            <Layers className="h-3.5 w-3.5" /> 结构化分层视图
          </button>
          <button
            type="button"
            onClick={() => setViewMode('graph')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium ${
              viewMode === 'graph' ? 'bg-brand-cyan text-white' : 'text-slate-500'
            }`}
          >
            <Network className="h-3.5 w-3.5" /> 力导向网络图
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> 本地优势环节
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-brand-orange" /> 本地薄弱环节（补链重点）
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> 本地缺失环节（强链突破）
        </span>
      </div>

      {/* Main Chain + Detail Split */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8">
          {viewMode === 'canvas' ? (
            <div className="space-y-4">
              {LAYER_ORDER.map((layer) => {
                const layerNodes = nodes.filter((n) => n.layer === layer);
                if (!layerNodes.length) return null;
                return (
                  <div key={layer} className="terminal-card p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-sm font-bold text-brand-cyan">{CHAIN_LAYER_LABELS[layer] || layer}</h2>
                      <span className="font-mono text-[11px] text-slate-400">{layerNodes.length} 个核心环节</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                      {layerNodes.map((node) => {
                        const isSelected = activeNode?.id === node.id;
                        const statusRing: Record<string, string> = {
                          strong: 'border-l-emerald-500',
                          weak: 'border-l-brand-orange',
                          missing: 'border-l-red-500',
                        };
                        return (
                          <button
                            key={node.id}
                            type="button"
                            onClick={() => setSelectedNodeId(node.id)}
                            className={`rounded-lg border border-l-4 p-3 text-left transition ${
                              statusRing[node.tianjin_status] || 'border-l-brand-cyan'
                            } ${
                              isSelected
                                ? 'border-brand-cyan bg-brand-cyan/10 ring-1 ring-brand-cyan/40'
                                : 'border-slate-200 bg-slate-50/80 hover:border-brand-cyan/50 dark:border-navy-700 dark:bg-navy-850/70'
                            }`}
                          >
                            <div className="text-xs font-semibold">{node.name}</div>
                            <div className="mt-1.5 flex items-center justify-between">
                              <TianjinStatusBadge status={node.tianjin_status} />
                              <span className="font-mono text-[10px] text-slate-400">
                                {node.company_ids?.length || 0}企
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="terminal-card p-4">
              <EChartBox
                option={graphOption}
                height={540}
                onChartClick={(params) => {
                  const d = params.data as { id?: string } | undefined;
                  if (d?.id) setSelectedNodeId(d.id);
                }}
              />
            </div>
          )}
        </div>

        {/* Node Detail Panel */}
        <div className="xl:col-span-4">
          {activeNode ? (
            <div className="terminal-card sticky top-20 space-y-4 p-5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] text-brand-cyan">{CHAIN_LAYER_LABELS[activeNode.layer] || activeNode.layer}</div>
                  <h2 className="mt-0.5 text-base font-bold">{activeNode.name}</h2>
                </div>
                <TianjinStatusBadge status={activeNode.tianjin_status} />
              </div>

              <p className="leading-relaxed text-slate-600 dark:text-slate-300">{activeNode.description}</p>

              <div className="terminal-panel p-3.5">
                <div className="font-semibold text-brand-orange">天津本地现状与事实依据</div>
                <p className="mt-1 leading-relaxed text-slate-700 dark:text-slate-200">{activeNode.tianjin_evidence}</p>
              </div>

              <div>
                <div className="mb-1.5 font-semibold text-slate-500 dark:text-slate-400">全国核心产业集聚区</div>
                <div className="flex flex-wrap gap-1.5">
                  {(activeNode.national_clusters || []).map((c) => (
                    <span
                      key={c}
                      className="rounded bg-slate-100 px-2 py-0.5 text-slate-700 dark:bg-navy-800 dark:text-slate-200"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center gap-1.5 font-semibold text-slate-500 dark:text-slate-400">
                  <Building2 className="h-3.5 w-3.5 text-brand-cyan" /> 环节关联企业（点击打开企业档案）
                </div>
                {relatedCompanies.length > 0 ? (
                  <div className="space-y-2">
                    {relatedCompanies.map((comp) => (
                      <button
                        key={comp.id}
                        type="button"
                        onClick={() => openCompanyDetail(comp.id)}
                        className="flex w-full items-center justify-between rounded-lg border border-slate-200 p-2.5 text-left transition hover:border-brand-cyan dark:border-navy-700"
                      >
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">{comp.short_name}</div>
                          <div className="text-[11px] text-slate-500">
                            {comp.headquarters} · {comp.role === 'chain_leader' ? '链主' : '配套'}
                          </div>
                        </div>
                        <span className="font-mono text-xs font-bold text-brand-orange">
                          {comp.investment_research?.tianjin_match_score ?? '—'}分
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500">暂无已关联的监测企业</p>
                )}
              </div>
            </div>
          ) : (
            <div className="terminal-card p-6 text-center text-xs text-slate-500">正在加载产业链节点...</div>
          )}
        </div>
      </div>

      {/* Tianjin vs Peer Cities Comparison Table */}
      <section className="terminal-card overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-navy-700 dark:bg-navy-850">
          <h2 className="text-sm font-bold">天津滨海高新区 vs 全国主要竞品城市智慧出行产业对标</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50 text-slate-500 dark:border-navy-700 dark:bg-navy-900/50 dark:text-slate-400">
                <th className="p-3 font-semibold">城市 / 区域</th>
                <th className="p-3 font-semibold">核心产业优势</th>
                <th className="p-3 font-semibold">代表企业 / 平台</th>
                <th className="p-3 font-semibold">短板或对天津启示</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-navy-800">
              {comparison.map((row, idx) => {
                const isTj = String(row.city || '').includes('天津');
                const reps = Array.isArray(row.representative_entities)
                  ? row.representative_entities.join('、')
                  : Array.isArray(row.representative_companies)
                    ? row.representative_companies.join('、')
                    : row.representative_companies || row.key_clusters || '—';
                return (
                  <tr
                    key={idx}
                    className={isTj ? 'bg-brand-orange/5 font-medium dark:bg-brand-orange/10' : ''}
                  >
                    <td className="p-3 font-bold whitespace-nowrap">
                      <div>
                        {row.city}
                        {isTj && (
                          <span className="ml-1.5 rounded bg-brand-orange px-1.5 py-0.5 text-[10px] text-white">本区</span>
                        )}
                      </div>
                      {row.positioning && (
                        <div className="mt-0.5 text-[10px] font-normal text-brand-cyan">{row.positioning}</div>
                      )}
                    </td>
                    <td className="p-3 leading-relaxed">{row.core_strengths || row.strengths || '—'}</td>
                    <td className="p-3 leading-relaxed text-slate-600 dark:text-slate-300">{reps}</td>
                    <td className="p-3 leading-relaxed text-slate-600 dark:text-slate-300">
                      {row.key_gaps || row.tianjin_lesson || row.weaknesses || row.policies || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
