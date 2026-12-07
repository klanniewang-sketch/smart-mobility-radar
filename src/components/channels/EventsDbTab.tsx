import React, { useMemo, useState } from 'react';
import { Bookmark, CalendarPlus, Download, Search, Info } from 'lucide-react';
import { useRadarData } from '../../hooks/useData';
import { CredibilityBadge, EventStatusBadge, GradeBadge } from '../Badges';
import { EVENT_STATUS_LABELS, exportEventsToIcs, exportToCsv } from '../../utils/format';

export const EventsDbTab: React.FC = () => {
  const { data, openEventDetail, bookmarkedEvents, toggleEventBookmark } = useRadarData();
  const [search, setSearch] = useState('');
  const [regionGroup, setRegionGroup] = useState('all');
  const [grade, setGrade] = useState('all');
  const [status, setStatus] = useState('all');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.events.filter((e) => {
      if (regionGroup !== 'all' && e.region_group !== regionGroup) return false;
      if (grade !== 'all' && e.ai_analysis?.grade !== grade) return false;
      if (status !== 'all' && e.status !== status) return false;
      if (onlyBookmarked && !bookmarkedEvents.includes(e.id)) return false;
      if (
        q &&
        !e.name.toLowerCase().includes(q) &&
        !(e.english_name || '').toLowerCase().includes(q) &&
        !e.city.toLowerCase().includes(q) &&
        !(e.tech_directions || []).some((d) => d.toLowerCase().includes(q)) &&
        !(e.organizers || []).some((o) => o.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [data.events, search, regionGroup, grade, status, onlyBookmarked, bookmarkedEvents]);

  const handleExportCsv = () => {
    exportToCsv(
      'smart-mobility-events-db.csv',
      ['ID', '活动名称', '时间', '国家/城市', '类型', '状态', '评级', '总分', '可信度', '关联目标企业数', '官网'],
      filtered.map((e) => [
        e.id,
        e.name,
        e.date_display,
        `${e.country}·${e.city}`,
        e.event_type,
        EVENT_STATUS_LABELS[e.status] || e.status,
        e.ai_analysis?.grade || '',
        e.ai_analysis?.total_score ?? '待评估',
        e.ai_analysis?.credibility || '',
        e.ai_analysis?.target_company_ids?.length || 0,
        e.website,
      ])
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-lg border border-sky-500/25 bg-sky-500/5 px-3.5 py-2 text-[11px] text-slate-600 dark:text-slate-300">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-cyan" />
        <span>
          <strong>收藏提示：</strong>活动收藏保存在当前浏览器 <code className="font-mono">localStorage</code>，不跨设备同步，请勿记录未公开内部出差审批或涉密洽谈计划。
        </span>
      </div>

      {/* Filters */}
      <div className="terminal-card flex flex-wrap items-center gap-2.5 p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="检索活动名称、城市、主办方、技术方向..."
            className="terminal-input w-full pl-9 text-xs"
          />
        </div>
        <select value={regionGroup} onChange={(e) => setRegionGroup(e.target.value)} className="terminal-input text-xs">
          <option value="all">国内 + 国际</option>
          <option value="domestic">国内活动</option>
          <option value="international">国际展会</option>
        </select>
        <select value={grade} onChange={(e) => setGrade(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部评级</option>
          <option value="S">S级</option>
          <option value="A">A级</option>
          <option value="B">B级</option>
          <option value="C">C级</option>
          <option value="pending">待评估</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部状态</option>
          {Object.entries(EVENT_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setOnlyBookmarked((v) => !v)}
          className={`terminal-btn text-xs ${onlyBookmarked ? 'border-brand-orange text-brand-orange' : ''}`}
        >
          <Bookmark className={`h-3.5 w-3.5 ${onlyBookmarked ? 'fill-current' : ''}`} /> 仅看已收藏
        </button>
        <button type="button" onClick={handleExportCsv} className="terminal-btn text-xs">
          <Download className="h-3.5 w-3.5" /> 导出 CSV ({filtered.length})
        </button>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.length === 0 ? (
          <div className="terminal-card col-span-full p-10 text-center text-xs text-slate-500">
            暂无符合条件的产业活动
          </div>
        ) : (
          filtered.map((ev) => {
            const isBookmarked = bookmarkedEvents.includes(ev.id);
            return (
              <div
                key={ev.id}
                className="terminal-card flex flex-col justify-between p-4 transition hover:border-brand-cyan/60"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <GradeBadge grade={ev.ai_analysis?.grade} />
                      <EventStatusBadge status={ev.status} />
                      {ev.ai_analysis?.is_provisional && (
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-600 dark:text-amber-300">
                          暂定评分
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleEventBookmark(ev.id)}
                        className={`rounded p-1 ${isBookmarked ? 'text-brand-orange' : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-navy-800'}`}
                        title="收藏活动"
                      >
                        <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => exportEventsToIcs(`${ev.id}.ics`, [ev])}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-brand-cyan dark:hover:bg-navy-800"
                        title="导出 .ics"
                      >
                        <CalendarPlus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEventDetail(ev.id)}
                    className="mt-2 block text-left text-sm font-bold text-slate-900 hover:text-brand-cyan dark:text-white"
                  >
                    {ev.name}
                  </button>

                  <div className="mt-1.5 text-[11px] text-slate-500">
                    {ev.date_display} · {ev.country} · {ev.city} · {ev.event_type}
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <CredibilityBadge credibility={ev.ai_analysis?.credibility} compact />
                    {(ev.tech_directions || []).slice(0, 3).map((d) => (
                      <span
                        key={d}
                        className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-navy-800 dark:text-slate-300"
                      >
                        {d}
                      </span>
                    ))}
                  </div>

                  <p className="mt-2.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                    {ev.ai_analysis?.tianjin_match}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs dark:border-navy-800">
                  <div className="flex items-center gap-3 font-mono text-[11px]">
                    <span className="font-bold text-brand-orange">{ev.ai_analysis?.total_score ?? '待评估'}分</span>
                    <span className="text-slate-500">
                      目标企业 {ev.ai_analysis?.target_company_ids?.length || 0} 家
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEventDetail(ev.id)}
                    className="font-medium text-brand-cyan hover:underline"
                  >
                    活动档案 →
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
