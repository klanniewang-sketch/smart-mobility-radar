import React, { useMemo } from 'react';
import {
  CalendarCheck,
  Clock,
  CalendarRange,
  AlertCircle,
  Flame,
  Building2,
  Landmark,
  Sparkles,
  RefreshCw,
  MapPin,
  Plane,
} from 'lucide-react';
import type * as echarts from 'echarts';
import { useRadarData } from '../../hooks/useData';
import { EChartBox } from '../EChartBox';
import { EventStatusBadge, GradeBadge, MatchLevelBadge } from '../Badges';

const BASELINE_DATE = new Date('2026-12-07T00:00:00Z');

function daysFromBaseline(isoDate?: string | null): number | null {
  if (!isoDate) return null;
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  return Math.round((d.getTime() - BASELINE_DATE.getTime()) / (1000 * 60 * 60 * 24));
}

interface OverviewTabProps {
  onSwitchTab: (tab: string) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({ onSwitchTab }) => {
  const { data, openEventDetail, openChannelDetail, openCompanyDetail } = useRadarData();

  const events = data.events;
  const channels = data.channels;
  const outreach = data.outreachList;
  const weekly = data.actionPlans?.weekly_channel_report;

  const stats = useMemo(() => {
    const confirmed12m = events.filter(
      (e) => e.start_date && ['confirmed', 'registration_open', 'upcoming'].includes(e.status)
    );
    const next30 = events.filter((e) => {
      const diff = daysFromBaseline(e.start_date);
      return diff !== null && diff >= 0 && diff <= 30;
    });
    const next90 = events.filter((e) => {
      const diff = daysFromBaseline(e.start_date);
      return diff !== null && diff >= 0 && diff <= 90;
    });
    const closingSoon = events.filter((e) => {
      const diff = daysFromBaseline(e.registration?.deadline);
      return diff !== null && diff >= 0 && diff <= 45;
    });
    const highValue = events.filter((e) => ['S', 'A'].includes(e.ai_analysis?.grade || ''));
    const identifiedCompanies =
      (outreach?.matched_companies?.length ?? 0) + (outreach?.candidate_companies?.length ?? 0);
    const recentNew = events.filter((e) => {
      const diff = daysFromBaseline(e.publish_date || e.last_verified_at);
      return diff !== null && Math.abs(diff) <= 30;
    });
    const latestUpdate =
      events
        .map((e) => e.last_verified_at)
        .filter(Boolean)
        .sort()
        .pop() ||
      weekly?.generated_at?.slice(0, 10) ||
      '2026-12-07';

    return {
      confirmed12mCount: confirmed12m.length,
      next30,
      next90Count: next90.length,
      closingSoon,
      highValue,
      identifiedCompanies,
      channelsCount: channels.length,
      recentNewCount: recentNew.length || events.length,
      latestUpdate,
    };
  }, [events, channels, outreach, weekly]);

  const regionChartOption = useMemo<echarts.EChartsOption>(() => {
    const counts: Record<string, number> = {};
    for (const e of events) {
      const label = e.region_group === 'international' ? `海外·${e.city}` : e.city || '待定';
      counts[label] = (counts[label] || 0) + 1;
    }
    const entries = Object.entries(counts).sort((a, b) => a[1] - b[1]);
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { top: 14, left: 86, right: 20, bottom: 20 },
      xAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: { lineStyle: { color: 'rgba(148,163,184,0.15)' } },
        axisLabel: { color: '#94a3b8', fontSize: 11 },
      },
      yAxis: {
        type: 'category',
        data: entries.map(([k]) => k),
        axisLabel: { color: '#94a3b8', fontSize: 11 },
      },
      series: [
        {
          name: '监测活动数',
          type: 'bar',
          barMaxWidth: 16,
          data: entries.map(([k, v]) => ({
            value: v,
            itemStyle: {
              color: k.includes('天津') ? '#F97316' : k.startsWith('海外') ? '#8B5CF6' : '#0EA5E9',
              borderRadius: [0, 4, 4, 0],
            },
          })),
        },
      ],
    };
  }, [events]);

  const changedEvents = useMemo(
    () =>
      [...events, ...data.archiveEvents].filter(
        (e) => e.status === 'postponed' || e.status === 'cancelled' || Boolean(e.status_change_note)
      ),
    [events, data.archiveEvents]
  );

  const kpis = [
    { label: '未来12月已确认活动', value: stats.confirmed12mCount, icon: CalendarCheck, accent: 'text-emerald-500', tab: 'calendar' },
    { label: '未来30天活动', value: stats.next30.length, icon: Clock, accent: 'text-brand-cyan', tab: 'calendar' },
    { label: '未来90天活动', value: stats.next90Count, icon: CalendarRange, accent: 'text-sky-500', tab: 'calendar' },
    { label: '即将截止报名', value: stats.closingSoon.length, icon: AlertCircle, accent: 'text-amber-500', tab: 'events' },
    { label: 'S/A 级高价值活动', value: stats.highValue.length, icon: Flame, accent: 'text-brand-orange', highlight: true, tab: 'events' },
    { label: '已识别潜在企业', value: stats.identifiedCompanies, icon: Building2, accent: 'text-brand-teal', tab: 'outreach' },
    { label: '长期渠道机构', value: stats.channelsCount, icon: Landmark, accent: 'text-indigo-400', tab: 'channels' },
    { label: '近期新增监测活动', value: stats.recentNewCount, icon: Sparkles, accent: 'text-brand-cyan', tab: 'events' },
    { label: '最近核验更新', value: stats.latestUpdate.slice(5, 10), icon: RefreshCw, accent: 'text-slate-400', tab: 'assistant' },
  ];

  return (
    <div className="space-y-5">
      {/* 9 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <button
              key={k.label}
              type="button"
              onClick={() => onSwitchTab(k.tab)}
              className={`terminal-card flex flex-col justify-between p-3 text-left transition hover:border-brand-cyan/60 ${
                k.highlight ? 'border-brand-orange/40 bg-brand-orange/5' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">{k.label}</span>
                <Icon className={`h-3.5 w-3.5 shrink-0 ${k.accent}`} />
              </div>
              <div className={`mt-2 font-mono text-xl font-bold ${k.highlight ? 'text-brand-orange' : ''}`}>
                {k.value}
              </div>
            </button>
          );
        })}
      </div>

      {/* AI Recommended High-Value Events + Weekly Channel Report */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="terminal-card p-4 lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-brand-orange">
              <Flame className="h-4 w-4" /> AI 重点推荐高价值招商活动（S/A级）
            </h2>
            <button type="button" onClick={() => onSwitchTab('events')} className="text-xs text-brand-cyan hover:underline">
              查看全部 →
            </button>
          </div>
          <div className="space-y-2.5">
            {stats.highValue
              .slice()
              .sort((a, b) => (b.ai_analysis?.total_score ?? 0) - (a.ai_analysis?.total_score ?? 0))
              .slice(0, 5)
              .map((ev) => (
                <div
                  key={ev.id}
                  onClick={() => openEventDetail(ev.id)}
                  className="terminal-panel cursor-pointer p-3 transition hover:border-brand-cyan/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <GradeBadge grade={ev.ai_analysis?.grade} />
                      <EventStatusBadge status={ev.status} />
                      {ev.ai_analysis?.is_provisional && (
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-600 dark:text-amber-300">
                          暂定评分
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-xs font-bold text-brand-orange">
                      {ev.ai_analysis?.total_score ?? '待评估'} 分
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs font-bold text-slate-900 dark:text-white">{ev.name}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                    <span>{ev.date_display}</span>
                    <span>
                      <MapPin className="inline h-3 w-3" /> {ev.city}
                    </span>
                    <span className="text-brand-cyan">
                      关联入库企业 {ev.ai_analysis?.target_company_ids?.length || 0} 家
                    </span>
                  </div>
                </div>
              ))}
          </div>
        </section>

        {/* Weekly Channel Report Card */}
        <section className="terminal-card p-4 lg:col-span-5 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-brand-cyan">
              <Sparkles className="h-4 w-4" /> 每周招商活动及渠道周报
            </h2>
            <button type="button" onClick={() => onSwitchTab('assistant')} className="text-xs text-brand-cyan hover:underline">
              完整周报 →
            </button>
          </div>
          {weekly ? (
            <>
              <div className="font-semibold text-slate-900 dark:text-white">{weekly.title}</div>
              <div className="text-[11px] font-mono text-slate-400">周期：{weekly.period}</div>
              <p className="rounded-lg bg-slate-50 p-3 leading-relaxed text-slate-600 dark:bg-navy-850 dark:text-slate-300">
                {weekly.summary}
              </p>
              {weekly.co_travel_suggestions?.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 font-semibold text-brand-orange">
                    <Plane className="h-3.5 w-3.5" /> 多活动串联出差建议（降本增效）
                  </div>
                  {weekly.co_travel_suggestions.map((trip, i) => (
                    <div key={i} className="rounded-lg border border-brand-orange/30 bg-brand-orange/5 p-2.5">
                      <div className="flex items-center justify-between font-semibold">
                        <span>{trip.region}</span>
                        <span className="font-mono text-[10px] text-brand-orange">{trip.dates}</span>
                      </div>
                      <div className="mt-1 text-[11px] font-medium text-slate-800 dark:text-slate-100">
                        {trip.event_names.join(' + ')}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">{trip.rationale}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="py-8 text-center text-slate-500">正在加载每周渠道周报...</div>
          )}
        </section>
      </div>

      {/* Middle Row: Next 30d + Closing Soon + Region Distribution Chart */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="terminal-card p-4 lg:col-span-4 space-y-2.5 text-xs">
          <h3 className="text-sm font-bold">未来 30 天活动预告</h3>
          {stats.next30.length > 0 ? (
            stats.next30.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => openEventDetail(ev.id)}
                className="terminal-panel block w-full p-2.5 text-left hover:border-brand-cyan/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{ev.name}</span>
                  <GradeBadge grade={ev.ai_analysis?.grade} />
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {ev.date_display} · {ev.city}
                </div>
              </button>
            ))
          ) : (
            <p className="py-4 text-slate-500">未来 30 天内暂无已排期重点活动，建议提前筹备 90 天内 S/A 级展会。</p>
          )}

          <div className="pt-2 border-t border-slate-200 dark:border-navy-700">
            <h4 className="mb-2 text-xs font-bold text-amber-600 dark:text-amber-400">即将截止报名提醒</h4>
            {stats.closingSoon.length > 0 ? (
              stats.closingSoon.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => openEventDetail(ev.id)}
                  className="mb-1.5 flex w-full items-center justify-between rounded bg-amber-500/10 px-2.5 py-1.5 text-left text-[11px] hover:bg-amber-500/20"
                >
                  <span className="truncate font-medium">{ev.name}</span>
                  <span className="shrink-0 font-mono text-amber-700 dark:text-amber-300">
                    截止 {ev.registration?.deadline}
                  </span>
                </button>
              ))
            ) : (
              <p className="text-[11px] text-slate-500">当前无 45 天内即将截止报名活动。</p>
            )}
          </div>
        </section>

        <section className="terminal-card p-4 lg:col-span-5">
          <h3 className="text-sm font-bold">未来 12 个月活动地域分布</h3>
          <p className="mb-2 text-[11px] text-slate-500">橙色为天津本地，紫色为国际重点展会</p>
          <EChartBox option={regionChartOption} height={260} />
        </section>

        <section className="terminal-card p-4 lg:col-span-3 space-y-2.5 text-xs">
          <h3 className="text-sm font-bold text-amber-600 dark:text-amber-400">活动状态变更 / 延期提醒</h3>
          {changedEvents.length > 0 ? (
            changedEvents.slice(0, 5).map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => openEventDetail(ev.id)}
                className="terminal-panel block w-full p-2.5 text-left hover:border-amber-500/50"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate font-semibold">{ev.name}</span>
                  <EventStatusBadge status={ev.status} />
                </div>
                {ev.status_change_note && (
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{ev.status_change_note}</p>
                )}
              </button>
            ))
          ) : (
            <p className="py-4 text-slate-500">当前所有重点监测活动无异常取消或延期变更。</p>
          )}
        </section>
      </div>

      {/* Bottom Row: High-value Channels + Recently Identified Potential Companies */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 text-xs">
        <section className="terminal-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">高价值长期招商渠道机构</h3>
            <button type="button" onClick={() => onSwitchTab('channels')} className="text-brand-cyan hover:underline">
              全部机构 ({channels.length}) →
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {channels
              .filter((c) => c.tianjin_match_level === 'high')
              .slice(0, 6)
              .map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => openChannelDetail(ch.id)}
                  className="terminal-panel p-2.5 text-left hover:border-brand-cyan/50"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate font-semibold">{ch.name}</span>
                    <MatchLevelBadge level={ch.tianjin_match_level} />
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    {ch.category} · {ch.region}
                  </div>
                </button>
              ))}
          </div>
        </section>

        <section className="terminal-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">近期识别重点参会 / 潜在企业</h3>
            <button type="button" onClick={() => onSwitchTab('outreach')} className="text-brand-cyan hover:underline">
              进入对接清单 →
            </button>
          </div>
          <div className="space-y-2">
            {(outreach?.matched_companies || []).slice(0, 4).map((m) => (
              <div key={m.company_id} className="terminal-panel flex items-center justify-between gap-2 p-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-brand-orange px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                      {m.priority}
                    </span>
                    <button
                      type="button"
                      onClick={() => openCompanyDetail(m.company_id)}
                      className="truncate font-semibold text-brand-cyan hover:underline"
                    >
                      {m.company_name}
                    </button>
                    <span className="text-[10px] text-slate-500">{m.track}</span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">{m.outreach_angle}</p>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-slate-400">
                  {m.upcoming_event_ids.length}场活动
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
