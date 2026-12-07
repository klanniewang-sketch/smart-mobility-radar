import React, { useMemo, useState } from 'react';
import { Download, ExternalLink, Sparkles, Filter, CheckCircle2, HelpCircle } from 'lucide-react';
import { useRadarData } from '../../hooks/useData';
import { GradeBadge } from '../Badges';
import { exportToCsv } from '../../utils/format';

type PresetId =
  | 'all'
  | 'next30_companies'
  | 'next90_summit'
  | 'speaker_execs'
  | 'post_funding_expansion'
  | 'multi_target_events'
  | 'multi_company_investors'
  | 'new_candidates';

const PRESETS: Array<{ id: PresetId; label: string; desc: string }> = [
  { id: 'all', label: '全部对接清单', desc: '展示所有已入库精准匹配企业与新发现待核实企业' },
  { id: 'next30_companies', label: '1. 未来30天参展重点企业', desc: '近期30天内有明确参展/参会动态的重点企业' },
  { id: 'next90_summit', label: '2. 未来90天同场集中接触', desc: '未来90天内可在一场重点峰会/展会集中拜访的企业' },
  { id: 'speaker_execs', label: '3. 高管公开演讲企业', desc: '已有公开演讲嘉宾/高管代表记录的企业' },
  { id: 'post_funding_expansion', label: '4. 融资后具扩张潜力参会企业', desc: '近期完成大额融资或IPO备案且有扩张信号的参会企业' },
  { id: 'multi_target_events', label: '5. 多家高价值标的集中活动', desc: '单场汇聚3家及以上入库目标企业的重点活动' },
  { id: 'multi_company_investors', label: '6. 可同时引荐多家企业的投资机构', desc: '关联2家及以上入库企业的投资机构/产业基金渠道' },
  { id: 'new_candidates', label: '7. 值得纳入研究的新发现企业', desc: '通过展会/峰会新发现、待核实入库的潜在招商企业' },
];

const BASELINE_DATE = new Date('2026-12-07T00:00:00Z');
function daysDiff(iso?: string | null): number | null {
  if (!iso) return null;
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  return Math.round((d.getTime() - BASELINE_DATE.getTime()) / (1000 * 60 * 60 * 24));
}

export const OutreachTab: React.FC = () => {
  const { data, openCompanyDetail, openEventDetail, openChannelDetail } = useRadarData();
  const [preset, setPreset] = useState<PresetId>('all');
  const [subSection, setSubSection] = useState<'matched' | 'candidates'>('matched');

  const matched = data.outreachList?.matched_companies ?? [];
  const candidates = data.outreachList?.candidate_companies ?? [];

  const eventMap = useMemo(() => {
    const m = new Map<string, (typeof data.events)[0]>();
    data.events.forEach((e) => m.set(e.id, e));
    data.archiveEvents.forEach((e) => m.set(e.id, e));
    return m;
  }, [data.events, data.archiveEvents]);

  const channelMap = useMemo(() => {
    const m = new Map<string, (typeof data.channels)[0]>();
    data.channels.forEach((c) => m.set(c.id, c));
    return m;
  }, [data.channels]);

  const filteredMatched = useMemo(() => {
    return matched.filter((m) => {
      if (preset === 'next30_companies') {
        return m.upcoming_event_ids.some((eid) => {
          const ev = eventMap.get(eid);
          const diff = daysDiff(ev?.start_date);
          return diff !== null && diff >= 0 && diff <= 30;
        });
      }
      if (preset === 'next90_summit') {
        return m.upcoming_event_ids.some((eid) => {
          const ev = eventMap.get(eid);
          const diff = daysDiff(ev?.start_date);
          return diff !== null && diff >= 0 && diff <= 90;
        });
      }
      if (preset === 'speaker_execs') {
        return (m.public_representatives || []).length > 0;
      }
      if (preset === 'post_funding_expansion') {
        return Boolean(m.funding_summary && m.funding_summary !== '未知' && m.expansion_signal);
      }
      return true;
    });
  }, [matched, preset, eventMap]);

  const multiTargetEvents = useMemo(
    () =>
      data.events
        .filter((e) => (e.ai_analysis?.target_company_ids?.length || 0) >= 3)
        .sort((a, b) => (b.ai_analysis?.target_company_ids?.length || 0) - (a.ai_analysis?.target_company_ids?.length || 0)),
    [data.events]
  );

  const multiCompanyInvestors = useMemo(
    () =>
      data.channels
        .filter(
          (c) =>
            (c.category.includes('投资') || c.category.includes('基金') || c.category.includes('券商')) &&
            (c.linked_company_ids?.length || 0) >= 2
        )
        .sort((a, b) => (b.linked_company_ids?.length || 0) - (a.linked_company_ids?.length || 0)),
    [data.channels]
  );

  const handleSelectPreset = (id: PresetId) => {
    setPreset(id);
    if (id === 'new_candidates') {
      setSubSection('candidates');
    } else if (id !== 'multi_target_events' && id !== 'multi_company_investors') {
      setSubSection('matched');
    }
  };

  const handleExportCsv = () => {
    if (subSection === 'candidates' || preset === 'new_candidates') {
      exportToCsv(
        'candidate-companies-outreach.csv',
        ['企业名称', '行业', '发现渠道', '来源活动', '初步价值判断', '待核实项', '信息来源'],
        candidates.map((c) => [
          c.name,
          c.industry,
          c.discovery_channel,
          c.source_event_name || '',
          c.preliminary_value,
          (c.verify_items || []).join('；'),
          c.source_url,
        ])
      );
    } else {
      exportToCsv(
        'matched-companies-outreach.csv',
        ['优先级', '企业名称', '角色', '赛道', '机会等级', '融资概况', '扩张信号', '即将参加活动数', '公开代表/嘉宾', '切入角度'],
        filteredMatched.map((m) => [
          m.priority,
          m.company_name,
          m.role === 'chain_leader' ? '链主' : '配套',
          m.track,
          m.opp_grade,
          m.funding_summary,
          m.expansion_signal,
          m.upcoming_event_ids.length,
          (m.public_representatives || []).join('；'),
          m.outreach_angle,
        ])
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* 7 Quick Cross-Match Filter Presets */}
      <div className="terminal-card p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-brand-cyan">
            <Filter className="h-4 w-4" /> 7 大招商交叉筛查快捷视角（一键回答高频业务问题）
          </div>
          <button type="button" onClick={handleExportCsv} className="terminal-btn text-xs">
            <Download className="h-3.5 w-3.5" /> 导出当前清单 CSV
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectPreset(p.id)}
              title={p.desc}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                preset === p.id
                  ? 'border-brand-orange bg-brand-orange text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-brand-cyan dark:border-navy-700 dark:bg-navy-850 dark:text-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="text-[11px] text-slate-500">
          当前视角说明：{PRESETS.find((p) => p.id === preset)?.desc}
        </div>
      </div>

      {/* Special Preset View: Multi-Target Events */}
      {preset === 'multi_target_events' && (
        <div className="terminal-card p-4 space-y-3">
          <h3 className="text-sm font-bold text-brand-orange">
            多家高价值目标企业集中的重点活动（≥3家入库标的，共 {multiTargetEvents.length} 场）
          </h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {multiTargetEvents.map((ev) => (
              <div key={ev.id} className="terminal-panel p-3.5 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openEventDetail(ev.id)}
                    className="text-left font-bold text-brand-cyan hover:underline"
                  >
                    {ev.name}
                  </button>
                  <GradeBadge grade={ev.ai_analysis?.grade} />
                </div>
                <div className="text-[11px] text-slate-500">
                  {ev.date_display} · {ev.city} · 汇聚 {ev.ai_analysis?.target_company_ids?.length} 家目标企业
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(ev.ai_analysis?.target_company_ids || []).map((cid) => {
                    const comp = data.companies.find((c) => c.id === cid);
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => comp && openCompanyDetail(cid)}
                        className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 shadow-sm hover:text-brand-cyan dark:bg-navy-900 dark:text-slate-200"
                      >
                        {comp?.short_name || cid}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Special Preset View: Multi-Company Investor Channels */}
      {preset === 'multi_company_investors' && (
        <div className="terminal-card p-4 space-y-3">
          <h3 className="text-sm font-bold text-brand-orange">
            可同时引荐多家入库企业的投资机构 / 产业基金（共 {multiCompanyInvestors.length} 家）
          </h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {multiCompanyInvestors.map((ch) => (
              <div key={ch.id} className="terminal-panel p-3.5 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openChannelDetail(ch.id)}
                    className="text-left font-bold text-brand-cyan hover:underline"
                  >
                    {ch.name}
                  </button>
                  <span className="rounded bg-brand-orange/15 px-2 py-0.5 font-mono text-[11px] font-bold text-brand-orange">
                    关联 {ch.linked_company_ids.length} 企
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">{ch.tianjin_match_reason}</p>
                <div className="flex flex-wrap gap-1.5">
                  {ch.linked_company_ids.map((cid) => {
                    const comp = data.companies.find((c) => c.id === cid);
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => comp && openCompanyDetail(cid)}
                        className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 shadow-sm hover:text-brand-cyan dark:bg-navy-900 dark:text-slate-200"
                      >
                        {comp?.short_name || cid}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Standard Two-Section Switcher */}
      {preset !== 'multi_target_events' && preset !== 'multi_company_investors' && (
        <>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 text-xs dark:border-navy-700 dark:bg-navy-900">
            <button
              type="button"
              onClick={() => setSubSection('matched')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 font-medium ${
                subSection === 'matched' ? 'bg-brand-cyan text-white' : 'text-slate-500'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> 已入库精准匹配企业 ({filteredMatched.length})
            </button>
            <button
              type="button"
              onClick={() => setSubSection('candidates')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 font-medium ${
                subSection === 'candidates' ? 'bg-brand-orange text-white' : 'text-slate-500'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" /> 新发现待核实企业队列 ({candidates.length})
            </button>
          </div>

          {subSection === 'matched' ? (
            <div className="space-y-3">
              {filteredMatched.length === 0 ? (
                <div className="terminal-card p-10 text-center text-xs text-slate-500">
                  当前快捷视角下暂无匹配企业，请尝试切换其他筛查视角
                </div>
              ) : (
                filteredMatched.map((m) => (
                  <div key={m.company_id} className="terminal-card p-4 text-xs space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[11px] font-bold ${
                            m.priority === 'P0'
                              ? 'bg-brand-orange text-white'
                              : m.priority === 'P1'
                                ? 'bg-brand-cyan/20 text-brand-cyan'
                                : 'bg-slate-200 text-slate-700 dark:bg-navy-800 dark:text-slate-300'
                          }`}
                        >
                          {m.priority}
                        </span>
                        <button
                          type="button"
                          onClick={() => openCompanyDetail(m.company_id)}
                          className="text-sm font-bold text-brand-cyan hover:underline"
                        >
                          {m.company_name}
                        </button>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] dark:bg-navy-800">
                          {m.role === 'chain_leader' ? '链主企业' : '配套企业'} · {m.track}
                        </span>
                        <GradeBadge grade={m.opp_grade} />
                      </div>
                      <button
                        type="button"
                        onClick={() => openCompanyDetail(m.company_id)}
                        className="text-brand-cyan hover:underline"
                      >
                        企业完整档案 →
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <span className="text-slate-500">融资/资本概况：</span>
                        <span>{m.funding_summary}</span>
                      </div>
                      <div>
                        <span className="text-slate-500">扩张信号：</span>
                        <span>{m.expansion_signal}</span>
                      </div>
                    </div>

                    <div className="rounded-lg bg-brand-orange/5 p-2.5 text-slate-700 dark:text-slate-200">
                      <strong className="text-brand-orange">建议切入角度：</strong>
                      {m.outreach_angle}
                    </div>

                    <div className="flex flex-wrap gap-4 pt-1">
                      {m.upcoming_event_ids.length > 0 && (
                        <div>
                          <span className="text-slate-500 mr-1.5">拟参展/参会活动：</span>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {m.upcoming_event_ids.map((eid) => {
                              const ev = eventMap.get(eid);
                              return (
                                <button
                                  key={eid}
                                  type="button"
                                  onClick={() => openEventDetail(eid)}
                                  className="rounded border border-brand-cyan/30 bg-brand-cyan/10 px-2 py-0.5 text-[11px] text-brand-cyan hover:bg-brand-cyan/20"
                                >
                                  {ev?.name || eid}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {m.via_channel_ids.length > 0 && (
                        <div>
                          <span className="text-slate-500 mr-1.5">可借力引荐渠道：</span>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {m.via_channel_ids.map((chid) => {
                              const ch = channelMap.get(chid);
                              return (
                                <button
                                  key={chid}
                                  type="button"
                                  onClick={() => openChannelDetail(chid)}
                                  className="rounded border border-brand-orange/30 bg-brand-orange/10 px-2 py-0.5 text-[11px] text-brand-orange hover:bg-brand-orange/20"
                                >
                                  {ch?.name || chid}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {m.public_representatives?.length > 0 && (
                      <div className="text-[11px] text-slate-500">
                        公开参会/演讲代表：{m.public_representatives.join('；')}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {candidates.map((c) => (
                <div key={c.id} className="terminal-card p-4 text-xs space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold">{c.name}</span>
                        <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                          待核实入库
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {c.industry} · 发现渠道：{c.discovery_channel}
                      </div>
                    </div>
                    {c.source_url && (
                      <a
                        href={c.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-brand-cyan hover:underline"
                      >
                        来源 <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <p className="text-slate-600 dark:text-slate-300">{c.basic_info}</p>

                  <div className="rounded bg-brand-cyan/5 p-2.5">
                    <div className="flex items-center gap-1 font-semibold text-brand-cyan">
                      <Sparkles className="h-3 w-3" /> 初步招商价值研判
                    </div>
                    <p className="mt-1">{c.preliminary_value}</p>
                  </div>

                  {c.source_event_id && (
                    <button
                      type="button"
                      onClick={() => openEventDetail(c.source_event_id!)}
                      className="text-[11px] text-brand-cyan hover:underline"
                    >
                      关联来源活动：{c.source_event_name || c.source_event_id} →
                    </button>
                  )}

                  {c.verify_items?.length > 0 && (
                    <div className="terminal-panel p-2.5">
                      <div className="mb-1 font-semibold text-amber-700 dark:text-amber-300">入库前需人工核实：</div>
                      <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-slate-600 dark:text-slate-300">
                        {c.verify_items.map((v, i) => (
                          <li key={i}>{v}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
