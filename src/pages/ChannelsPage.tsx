import React from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  LayoutGrid,
  CalendarRange,
  Database,
  Landmark,
  Users,
  Sparkles,
} from 'lucide-react';
import { OverviewTab } from '../components/channels/OverviewTab';
import { CalendarTab } from '../components/channels/CalendarTab';
import { EventsDbTab } from '../components/channels/EventsDbTab';
import { ChannelsDbTab } from '../components/channels/ChannelsDbTab';
import { OutreachTab } from '../components/channels/OutreachTab';
import { AssistantTab } from '../components/channels/AssistantTab';

const TABS = [
  { id: 'overview', label: '招商渠道总览', icon: LayoutGrid },
  { id: 'calendar', label: '未来一年活动日历', icon: CalendarRange },
  { id: 'events', label: '产业活动数据库', icon: Database },
  { id: 'channels', label: '长期招商渠道库', icon: Landmark },
  { id: 'outreach', label: '潜在企业对接清单', icon: Users },
  { id: 'assistant', label: 'AI 活动决策助手', icon: Sparkles },
] as const;

type TabId = (typeof TABS)[number]['id'];

export const ChannelsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') as TabId | null;
  const activeTab: TabId = TABS.some((t) => t.id === rawTab) ? (rawTab as TabId) : 'overview';

  const handleSwitchTab = (tab: string) => {
    setSearchParams({ tab });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">招商渠道 · 产业活动日历与生态渠道资源中心</h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          滚动追踪未来 12 个月国内外智慧出行重点展会/峰会与长期渠道机构，联动企业库生成可落地参会行动指南
        </p>
      </div>

      {/* Sub-tab navigation */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-navy-700 dark:bg-navy-900">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => handleSwitchTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
              activeTab === id
                ? 'bg-brand-cyan text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-navy-800 dark:hover:text-white'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Active Tab Content */}
      {activeTab === 'overview' && <OverviewTab onSwitchTab={handleSwitchTab} />}
      {activeTab === 'calendar' && <CalendarTab />}
      {activeTab === 'events' && <EventsDbTab />}
      {activeTab === 'channels' && <ChannelsDbTab />}
      {activeTab === 'outreach' && <OutreachTab />}
      {activeTab === 'assistant' && <AssistantTab />}
    </div>
  );
};
