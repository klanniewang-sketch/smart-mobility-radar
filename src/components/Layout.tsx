import React, { useMemo, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ScrollText,
  Cpu,
  Network,
  Building2,
  Factory,
  TrendingUp,
  CalendarRange,
  Target,
  Server,
  Search,
  Sun,
  Moon,
  Menu,
  X,
  Radar,
  Scale,
  RefreshCw,
} from 'lucide-react';
import { useRadarData } from '../hooks/useData';
import { useTheme } from '../hooks/useLocalStorage';
import { SystemStatusBadge } from './Badges';
import { CompanyDetailDrawer } from './CompanyDetailDrawer';
import { CompanyCompareModal } from './CompanyCompareModal';
import { EventDetailDrawer } from './channels/EventDetailDrawer';
import { ChannelDetailDrawer } from './channels/ChannelDetailDrawer';

const NAV_ITEMS = [
  { to: '/', label: '综合驾驶舱', icon: LayoutDashboard, end: true },
  { to: '/policies', label: '政策法规雷达', icon: ScrollText },
  { to: '/tech', label: '产业技术雷达', icon: Cpu },
  { to: '/chain', label: '产业链图谱', icon: Network },
  { to: '/chain-leaders', label: '链主企业库', icon: Building2 },
  { to: '/supporting', label: '配套企业库', icon: Factory },
  { to: '/market', label: '市场与资本动态', icon: TrendingUp },
  { to: '/channels', label: '招商渠道', icon: CalendarRange },
  { to: '/opportunities', label: 'AI 招商机会中心', icon: Target },
  { to: '/system', label: '历史情报与系统', icon: Server },
];

interface SearchHit {
  type: 'policy' | 'tech' | 'company' | 'funding' | 'opportunity' | 'event' | 'channel';
  typeLabel: string;
  id: string;
  title: string;
  subtitle: string;
  route: string;
}

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    data,
    loading,
    reload,
    openCompanyDetail,
    openEventDetail,
    openChannelDetail,
    compareIds,
    setCompareOpen,
  } = useRadarData();
  const { theme, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const navigate = useNavigate();

  const searchHits = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const hits: SearchHit[] = [];

    for (const c of data.companies) {
      if (
        c.name.toLowerCase().includes(q) ||
        c.short_name.toLowerCase().includes(q) ||
        c.track.toLowerCase().includes(q) ||
        c.headquarters.toLowerCase().includes(q)
      ) {
        hits.push({
          type: 'company',
          typeLabel: c.role === 'chain_leader' ? '链主企业' : '配套企业',
          id: c.id,
          title: `${c.short_name} (${c.name})`,
          subtitle: `${c.track} · ${c.headquarters}`,
          route: c.role === 'chain_leader' ? '/chain-leaders' : '/supporting',
        });
      }
    }

    for (const o of data.opportunities) {
      if (
        o.company_name.toLowerCase().includes(q) ||
        o.trigger_event.toLowerCase().includes(q) ||
        o.track.toLowerCase().includes(q)
      ) {
        hits.push({
          type: 'opportunity',
          typeLabel: `招商机会 (${o.grade})`,
          id: o.id,
          title: `${o.company_name} · ${o.trigger_event.slice(0, 42)}`,
          subtitle: `${o.track} · ${o.event_date}`,
          route: `/opportunities?q=${encodeURIComponent(o.company_name)}`,
        });
      }
    }

    for (const p of data.policies) {
      if (
        p.title.toLowerCase().includes(q) ||
        p.issuer.toLowerCase().includes(q) ||
        p.region.toLowerCase().includes(q)
      ) {
        hits.push({
          type: 'policy',
          typeLabel: '政策法规',
          id: p.id,
          title: p.title,
          subtitle: `${p.issuer} · ${p.publish_date}`,
          route: `/policies?q=${encodeURIComponent(p.title.slice(0, 12))}`,
        });
      }
    }

    for (const t of data.techItems) {
      if (
        t.title.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.summary.toLowerCase().includes(q)
      ) {
        hits.push({
          type: 'tech',
          typeLabel: '技术情报',
          id: t.id,
          title: t.title,
          subtitle: `${t.category} · ${t.event_date}`,
          route: `/tech?q=${encodeURIComponent(t.title.slice(0, 12))}`,
        });
      }
    }

    for (const f of data.funding) {
      if (
        f.company_name.toLowerCase().includes(q) ||
        f.round.toLowerCase().includes(q) ||
        f.track.toLowerCase().includes(q)
      ) {
        hits.push({
          type: 'funding',
          typeLabel: '投融资',
          id: f.id,
          title: `${f.company_name} · ${f.round} (${f.amount})`,
          subtitle: `${f.track} · ${f.date}`,
          route: `/market?q=${encodeURIComponent(f.company_name)}`,
        });
      }
    }

    for (const ev of data.events) {
      if (
        ev.name.toLowerCase().includes(q) ||
        (ev.english_name || '').toLowerCase().includes(q) ||
        ev.city.toLowerCase().includes(q) ||
        ev.event_type.toLowerCase().includes(q)
      ) {
        hits.push({
          type: 'event',
          typeLabel: `产业活动 (${ev.ai_analysis?.grade || '-'})`,
          id: ev.id,
          title: ev.name,
          subtitle: `${ev.date_display} · ${ev.city}`,
          route: '/channels?tab=events',
        });
      }
    }

    for (const ch of data.channels) {
      if (
        ch.name.toLowerCase().includes(q) ||
        ch.category.toLowerCase().includes(q) ||
        ch.region.toLowerCase().includes(q) ||
        ch.business_focus.toLowerCase().includes(q)
      ) {
        hits.push({
          type: 'channel',
          typeLabel: `渠道机构 · ${ch.category}`,
          id: ch.id,
          title: ch.name,
          subtitle: `${ch.region} · ${ch.business_focus.slice(0, 32)}`,
          route: '/channels?tab=channels',
        });
      }
    }

    return hits.slice(0, 14);
  }, [query, data]);

  const handleSelectHit = (hit: SearchHit) => {
    setSearchFocused(false);
    setQuery('');
    if (hit.type === 'company') {
      navigate(hit.route);
      openCompanyDetail(hit.id);
    } else if (hit.type === 'event') {
      navigate(hit.route);
      openEventDetail(hit.id);
    } else if (hit.type === 'channel') {
      navigate(hit.route);
      openChannelDetail(hit.id);
    } else {
      navigate(hit.route);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-navy-950 dark:text-slate-100">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-navy-900 text-slate-100 transition-transform duration-200 dark:border-navy-700 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between border-b border-navy-700/80 px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-cyan/15 text-brand-cyan ring-1 ring-brand-cyan/30">
              <Radar className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">智慧出行招商雷达</div>
              <div className="text-[10px] text-sky-300/80">天津滨海高新区产业情报终端</div>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded p-1 text-slate-400 hover:bg-navy-800 lg:hidden"
            aria-label="关闭导航"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium transition ${
                  isActive
                    ? 'bg-brand-cyan/20 text-sky-300 ring-1 ring-brand-cyan/35'
                    : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
              {to === '/opportunities' && data.status?.counts?.high_priority_opportunities ? (
                <span className="ml-auto rounded-full bg-brand-orange px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                  {data.status.counts.high_priority_opportunities}
                </span>
              ) : null}
            </NavLink>
          ))}
        </nav>

        {/* Sidebar Footer */}
        <div className="border-t border-navy-700/80 p-3 text-[11px] text-slate-400">
          <div className="flex items-center justify-between">
            <span>系统更新状态</span>
            <SystemStatusBadge status={data.status?.status} />
          </div>
          <div className="mt-1.5 font-mono text-[10px] text-slate-500">
            最近成功：{data.status?.last_success_at?.slice(0, 16).replace('T', ' ') || '加载中...'}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-navy-700 dark:bg-navy-900/90 lg:px-6">
          <button
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800 lg:hidden"
            aria-label="打开菜单"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Global Search */}
          <div className="relative flex-1 max-w-xl">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              placeholder="全局检索：企业、政策、技术、投融资、展会活动、招商渠道、机会..."
              className="terminal-input w-full pl-9 pr-4 py-2 text-xs"
            />
            {searchFocused && query.trim() && (
              <div className="absolute left-0 right-0 top-full mt-1.5 max-h-96 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl dark:border-navy-700 dark:bg-navy-900">
                {searchHits.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500">未找到匹配结果</div>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-navy-800">
                    {searchHits.map((hit) => (
                      <li key={`${hit.type}-${hit.id}`}>
                        <button
                          type="button"
                          onMouseDown={() => handleSelectHit(hit)}
                          className="flex w-full items-start justify-between gap-3 px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-navy-800"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-medium text-slate-900 dark:text-white">
                              {hit.title}
                            </div>
                            <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {hit.subtitle}
                            </div>
                          </div>
                          <span className="shrink-0 rounded bg-brand-cyan/15 px-1.5 py-0.5 text-[10px] font-medium text-brand-cyan">
                            {hit.typeLabel}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2">
            {compareIds.length > 0 && (
              <button
                onClick={() => setCompareOpen(true)}
                className="terminal-btn-primary text-xs"
                title="查看企业对比"
              >
                <Scale className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">企业对比</span> ({compareIds.length})
              </button>
            )}

            <button
              onClick={reload}
              disabled={loading}
              title="重新拉取最新数据"
              className="terminal-btn p-2"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              onClick={toggleTheme}
              title={theme === 'dark' ? '切换为浅色模式' : '切换为深色模式'}
              className="terminal-btn p-2"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-navy-800" />}
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>

      {/* Global Drawers & Modals */}
      <CompanyDetailDrawer />
      <CompanyCompareModal />
      <EventDetailDrawer />
      <ChannelDetailDrawer />
    </div>
  );
};
