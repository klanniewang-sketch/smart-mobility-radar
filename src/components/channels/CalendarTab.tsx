import React, { useMemo, useState } from 'react';
import { Calendar as CalIcon, List, GanttChart, Download, CalendarPlus, Archive } from 'lucide-react';
import { useRadarData } from '../../hooks/useData';
import type { EventItem } from '../../types';
import { EventStatusBadge, GradeBadge } from '../Badges';
import { EVENT_STATUS_LABELS, exportEventsToIcs, exportToCsv } from '../../utils/format';

const ROLLING_MONTHS = [
  '2026-12',
  '2027-01',
  '2027-02',
  '2027-03',
  '2027-04',
  '2027-05',
  '2027-06',
  '2027-07',
  '2027-08',
  '2027-09',
  '2027-10',
  '2027-11',
  '2027-12',
];

export const CalendarTab: React.FC = () => {
  const { data, openEventDetail } = useRadarData();

  const [viewMode, setViewMode] = useState<'month' | 'timeline' | 'list'>('timeline');
  const [selectedMonth, setSelectedMonth] = useState('2027-01');
  const [regionGroup, setRegionGroup] = useState('all');
  const [city, setCity] = useState('all');
  const [eventType, setEventType] = useState('all');
  const [grade, setGrade] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [onlyWithTargetComp, setOnlyWithTargetComp] = useState(false);
  const [includeArchive, setIncludeArchive] = useState(false);
  const [sortBy, setSortBy] = useState<'date' | 'score' | 'companies'>('date');

  const sourceList = useMemo<EventItem[]>(() => {
    return includeArchive ? [...data.events, ...data.archiveEvents] : data.events;
  }, [data.events, data.archiveEvents, includeArchive]);

  const cities = useMemo(() => Array.from(new Set(sourceList.map((e) => e.city).filter(Boolean))), [sourceList]);
  const types = useMemo(() => Array.from(new Set(sourceList.map((e) => e.event_type).filter(Boolean))), [sourceList]);

  const filtered = useMemo(() => {
    const list = sourceList.filter((e) => {
      if (regionGroup !== 'all' && e.region_group !== regionGroup) return false;
      if (city !== 'all' && e.city !== city) return false;
      if (eventType !== 'all' && e.event_type !== eventType) return false;
      if (grade !== 'all' && e.ai_analysis?.grade !== grade) return false;
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (onlyWithTargetComp && !(e.ai_analysis?.target_company_ids?.length > 0)) return false;
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'score') return (b.ai_analysis?.total_score ?? -1) - (a.ai_analysis?.total_score ?? -1);
      if (sortBy === 'companies') {
        return (b.ai_analysis?.target_company_ids?.length ?? 0) - (a.ai_analysis?.target_company_ids?.length ?? 0);
      }
      const da = a.start_date || '9999-12-31';
      const db = b.start_date || '9999-12-31';
      return da.localeCompare(db);
    });
  }, [sourceList, regionGroup, city, eventType, grade, statusFilter, onlyWithTargetComp, sortBy]);

  // Month grid cells
  const monthGrid = useMemo(() => {
    const [yStr, mStr] = selectedMonth.split('-');
    const year = Number(yStr);
    const month = Number(mStr) - 1;
    const firstDay = new Date(Date.UTC(year, month, 1));
    const startWeekday = firstDay.getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

    const cells: Array<{ day: number | null; iso: string | null; events: EventItem[] }> = [];
    for (let i = 0; i < startWeekday; i++) cells.push({ day: null, iso: null, events: [] });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${selectedMonth}-${String(d).padStart(2, '0')}`;
      const dayEvents = filtered.filter((e) => {
        if (!e.start_date) return false;
        const end = e.end_date || e.start_date;
        return iso >= e.start_date.slice(0, 10) && iso <= end.slice(0, 10);
      });
      cells.push({ day: d, iso, events: dayEvents });
    }
    return cells;
  }, [selectedMonth, filtered]);

  const handleExportCsv = () => {
    exportToCsv(
      'smart-mobility-events-calendar.csv',
      ['活动名称', '时间显示', '开始日期', '城市', '类型', '状态', '招商等级', '总分', '暂定评分', '关联目标企业数', '官网'],
      filtered.map((e) => [
        e.name,
        e.date_display,
        e.start_date || '待官宣',
        `${e.country} ${e.city}`,
        e.event_type,
        EVENT_STATUS_LABELS[e.status] || e.status,
        e.ai_analysis?.grade || '',
        e.ai_analysis?.total_score ?? '待评估',
        e.ai_analysis?.is_provisional ? '是' : '否',
        e.ai_analysis?.target_company_ids?.length || 0,
        e.website,
      ])
    );
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="terminal-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs dark:border-navy-700">
          <button
            type="button"
            onClick={() => setViewMode('month')}
            className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 font-medium ${
              viewMode === 'month' ? 'bg-brand-cyan text-white' : 'text-slate-500'
            }`}
          >
            <CalIcon className="h-3.5 w-3.5" /> 月历视图
          </button>
          <button
            type="button"
            onClick={() => setViewMode('timeline')}
            className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 font-medium ${
              viewMode === 'timeline' ? 'bg-brand-cyan text-white' : 'text-slate-500'
            }`}
          >
            <GanttChart className="h-3.5 w-3.5" /> 12个月时间轴
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 font-medium ${
              viewMode === 'list' ? 'bg-brand-cyan text-white' : 'text-slate-500'
            }`}
          >
            <List className="h-3.5 w-3.5" /> 列表视图
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIncludeArchive((v) => !v)}
            className={`terminal-btn text-xs ${includeArchive ? 'border-brand-cyan text-brand-cyan' : ''}`}
          >
            <Archive className="h-3.5 w-3.5" /> {includeArchive ? '已含历史归档' : '显示历史归档'} ({data.archiveEvents.length})
          </button>
          <button
            type="button"
            onClick={() => exportEventsToIcs('smart-mobility-events.ics', filtered)}
            className="terminal-btn text-xs"
          >
            <CalendarPlus className="h-3.5 w-3.5" /> 导出 .ics 日历
          </button>
          <button type="button" onClick={handleExportCsv} className="terminal-btn text-xs">
            <Download className="h-3.5 w-3.5" /> 导出 CSV ({filtered.length})
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="terminal-card flex flex-wrap items-center gap-2.5 p-3.5 text-xs">
        <select value={regionGroup} onChange={(e) => setRegionGroup(e.target.value)} className="terminal-input text-xs">
          <option value="all">国内 + 国际</option>
          <option value="domestic">仅国内</option>
          <option value="international">仅国际</option>
        </select>

        <select value={city} onChange={(e) => setCity(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部城市</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select value={eventType} onChange={(e) => setEventType(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部活动类型</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select value={grade} onChange={(e) => setGrade(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部招商评级</option>
          <option value="S">S级</option>
          <option value="A">A级</option>
          <option value="B">B级</option>
          <option value="C">C级</option>
          <option value="pending">待评估</option>
        </select>

        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部状态</option>
          {Object.entries(EVENT_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>

        <select value={sortBy} onChange={(e) => setSortBy(e.target.value as 'date' | 'score' | 'companies')} className="terminal-input text-xs">
          <option value="date">按日期排序</option>
          <option value="score">按招商评分排序</option>
          <option value="companies">按关联目标企业数</option>
        </select>

        <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={onlyWithTargetComp}
            onChange={(e) => setOnlyWithTargetComp(e.target.checked)}
            className="accent-brand-cyan"
          />
          仅看有入库目标企业参与
        </label>
      </div>

      {/* VIEW 1: Month Grid */}
      {viewMode === 'month' && (
        <div className="terminal-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">月度招商活动日历（仅定位已官宣具体日期活动）</h3>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="terminal-input font-mono text-xs"
            >
              {ROLLING_MONTHS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto">
            <div className="min-w-[680px]">
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500">
                {['周日', '周一', '周二', '周三', '周四', '周五', '周六'].map((d) => (
                  <div key={d} className="py-1.5">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {monthGrid.map((cell, idx) => (
                  <div
                    key={idx}
                    className={`min-h-[84px] rounded-lg border p-1.5 text-[11px] ${
                      cell.day
                        ? 'border-slate-200 bg-slate-50/70 dark:border-navy-700 dark:bg-navy-850/60'
                        : 'border-transparent bg-transparent'
                    }`}
                  >
                    {cell.day && <div className="font-mono text-slate-400">{cell.day}</div>}
                    <div className="mt-1 space-y-1">
                      {cell.events.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => openEventDetail(ev.id)}
                          className={`block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium ${
                            ev.ai_analysis?.grade === 'S'
                              ? 'bg-brand-orange text-white'
                              : 'bg-brand-cyan/20 text-sky-700 dark:text-sky-300'
                          }`}
                          title={ev.name}
                        >
                          {ev.name}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: 12-Month Timeline */}
      {viewMode === 'timeline' && (
        <div className="space-y-3">
          {ROLLING_MONTHS.map((m) => {
            const monthEvents = filtered.filter((e) => e.start_date?.startsWith(m));
            if (monthEvents.length === 0) return null;
            return (
              <div key={m} className="terminal-card p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="font-mono text-sm font-bold text-brand-cyan">{m}</h3>
                  <span className="text-[11px] text-slate-400">{monthEvents.length} 场已定档活动</span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
                  {monthEvents.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => openEventDetail(ev.id)}
                      className="terminal-panel p-3 text-left transition hover:border-brand-cyan/60"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <GradeBadge grade={ev.ai_analysis?.grade} />
                          <EventStatusBadge status={ev.status} />
                        </div>
                        <span className="font-mono text-xs font-bold text-brand-orange">
                          {ev.ai_analysis?.total_score ?? '待评估'}分
                        </span>
                      </div>
                      <div className="mt-2 text-xs font-bold text-slate-900 dark:text-white">{ev.name}</div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {ev.date_display} · {ev.city}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}

          {/* Unscheduled / TBA / Recurring watch bucket */}
          {filtered.some((e) => !e.start_date) && (
            <div className="terminal-card border-amber-500/30 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-sm font-bold text-amber-600 dark:text-amber-400">
                  日期待官宣 / 年度例行跟踪（绝不臆造具体日期）
                </h3>
                <span className="text-[11px] text-slate-400">
                  {filtered.filter((e) => !e.start_date).length} 场
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
                {filtered
                  .filter((e) => !e.start_date)
                  .map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => openEventDetail(ev.id)}
                      className="terminal-panel p-3 text-left transition hover:border-amber-500/60"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <GradeBadge grade={ev.ai_analysis?.grade} />
                          <EventStatusBadge status={ev.status} />
                        </div>
                        <span className="font-mono text-xs font-bold text-brand-orange">
                          {ev.ai_analysis?.total_score ?? '待评估'}分
                        </span>
                      </div>
                      <div className="mt-2 text-xs font-bold">{ev.name}</div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {ev.date_display} · {ev.city}
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: List */}
      {viewMode === 'list' && (
        <div className="terminal-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-navy-700 dark:bg-navy-850 dark:text-slate-400">
                  <th className="p-3">评级</th>
                  <th className="p-3">活动名称</th>
                  <th className="p-3">时间</th>
                  <th className="p-3">城市</th>
                  <th className="p-3">状态</th>
                  <th className="p-3">目标企业数</th>
                  <th className="p-3">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-navy-800">
                {filtered.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70 dark:hover:bg-navy-900/50">
                    <td className="p-3 whitespace-nowrap">
                      <GradeBadge grade={ev.ai_analysis?.grade} />
                    </td>
                    <td className="p-3 font-semibold">
                      <button
                        type="button"
                        onClick={() => openEventDetail(ev.id)}
                        className="text-left hover:text-brand-cyan hover:underline"
                      >
                        {ev.name}
                      </button>
                    </td>
                    <td className="p-3 whitespace-nowrap font-mono text-slate-500">{ev.date_display}</td>
                    <td className="p-3 whitespace-nowrap">{ev.city}</td>
                    <td className="p-3 whitespace-nowrap">
                      <EventStatusBadge status={ev.status} />
                    </td>
                    <td className="p-3 font-mono font-bold text-brand-cyan">
                      {ev.ai_analysis?.target_company_ids?.length || 0} 家
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEventDetail(ev.id)}
                        className="text-brand-cyan hover:underline"
                      >
                        详情 →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
