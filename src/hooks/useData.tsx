import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type {
  ActionPlansData,
  AllRadarData,
  ChainData,
  ChannelInstitution,
  Company,
  DailyBrief,
  EventItem,
  FundingEvent,
  HistoryIndexEntry,
  MarketData,
  Opportunity,
  OutreachListData,
  PeriodicReport,
  PolicyItem,
  SystemStatus,
  TechItem,
} from '../types';
import { useLocalStorage } from './useLocalStorage';

interface DataContextValue {
  data: AllRadarData;
  loading: boolean;
  errors: Record<string, string>;
  reload: () => Promise<void>;
  bookmarkedCompanies: string[];
  toggleCompanyBookmark: (id: string) => void;
  bookmarkedOpportunities: string[];
  toggleOpportunityBookmark: (id: string) => void;
  bookmarkedEvents: string[];
  toggleEventBookmark: (id: string) => void;
  bookmarkedChannels: string[];
  toggleChannelBookmark: (id: string) => void;
  selectedCompanyId: string | null;
  openCompanyDetail: (id: string) => void;
  closeCompanyDetail: () => void;
  selectedEventId: string | null;
  openEventDetail: (id: string) => void;
  closeEventDetail: () => void;
  selectedChannelId: string | null;
  openChannelDetail: (id: string) => void;
  closeChannelDetail: () => void;
  compareIds: string[];
  toggleCompareCompany: (id: string) => void;
  clearCompare: () => void;
  isCompareOpen: boolean;
  setCompareOpen: (open: boolean) => void;
}

const emptyData: AllRadarData = {
  status: null,
  dailyBrief: null,
  policies: [],
  techItems: [],
  chain: null,
  companies: [],
  funding: [],
  market: null,
  opportunities: [],
  weeklyReports: [],
  monthlyReports: [],
  historyIndex: [],
  events: [],
  channels: [],
  outreachList: null,
  actionPlans: null,
  archiveEvents: [],
};

const DataContext = createContext<DataContextValue | null>(null);

async function fetchJson<T>(path: string): Promise<T> {
  const sep = path.includes('?') ? '&' : '?';
  const res = await fetch(`${path}${sep}_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} (${path})`);
  }
  return (await res.json()) as T;
}

function unwrapArray<T>(raw: unknown, fallbackKeys: string[] = ['items', 'data', 'records', 'reports', 'entries']): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (raw && typeof raw === 'object') {
    for (const key of fallbackKeys) {
      const candidate = (raw as Record<string, unknown>)[key];
      if (Array.isArray(candidate)) return candidate as T[];
    }
  }
  return [];
}

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<AllRadarData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [bookmarkedCompanies, setBookmarkedCompanies] = useLocalStorage<string[]>('smr_bookmarked_companies', []);
  const [bookmarkedOpportunities, setBookmarkedOpportunities] = useLocalStorage<string[]>(
    'smr_bookmarked_opportunities',
    []
  );
  const [bookmarkedEvents, setBookmarkedEvents] = useLocalStorage<string[]>('smr_bookmarked_events', []);
  const [bookmarkedChannels, setBookmarkedChannels] = useLocalStorage<string[]>('smr_bookmarked_channels', []);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [isCompareOpen, setCompareOpen] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const nextErrors: Record<string, string> = {};

    const tasks = [
      ['status', './data/status/system_status.json'],
      ['dailyBrief', './data/reports/daily_brief.json'],
      ['policies', './data/policies/policies.json'],
      ['techItems', './data/technology/tech_items.json'],
      ['chain', './data/chain.json'],
      ['companies', './data/companies/companies.json'],
      ['funding', './data/funding/funding.json'],
      ['market', './data/market/market_data.json'],
      ['opportunities', './data/opportunities/opportunities.json'],
      ['weeklyReports', './data/reports/weekly_reports.json'],
      ['monthlyReports', './data/reports/monthly_reports.json'],
      ['historyIndex', './data/archive/history_index.json'],
      ['events', './data/events/events.json'],
      ['channels', './data/channels/channels.json'],
      ['outreachList', './data/event-companies/outreach_list.json'],
      ['actionPlans', './data/event-recommendations/action_plans.json'],
      ['archiveEvents', './data/event-archive/archive_events.json'],
    ] as const;

    const results = await Promise.allSettled(tasks.map(([, path]) => fetchJson<unknown>(path)));
    const rawMap: Record<string, unknown> = {};

    results.forEach((result, idx) => {
      const key = tasks[idx][0];
      if (result.status === 'fulfilled') {
        rawMap[key] = result.value;
      } else {
        nextErrors[key] = result.reason instanceof Error ? result.reason.message : String(result.reason);
      }
    });

    setData({
      status: (rawMap.status as SystemStatus) ?? null,
      dailyBrief: (rawMap.dailyBrief as DailyBrief) ?? null,
      policies: unwrapArray<PolicyItem>(rawMap.policies, ['policies', 'items', 'data']),
      techItems: unwrapArray<TechItem>(rawMap.techItems, ['tech_items', 'items', 'data']),
      chain: (rawMap.chain as ChainData) ?? null,
      companies: unwrapArray<Company>(rawMap.companies, ['companies', 'items', 'data']),
      funding: unwrapArray<FundingEvent>(rawMap.funding, ['funding', 'events', 'items', 'data']),
      market: (rawMap.market as MarketData) ?? null,
      opportunities: unwrapArray<Opportunity>(rawMap.opportunities, ['opportunities', 'items', 'data']),
      weeklyReports: unwrapArray<PeriodicReport>(rawMap.weeklyReports, ['reports', 'weekly_reports', 'items']),
      monthlyReports: unwrapArray<PeriodicReport>(rawMap.monthlyReports, ['reports', 'monthly_reports', 'items']),
      historyIndex: unwrapArray<HistoryIndexEntry>(rawMap.historyIndex, ['entries', 'history', 'items', 'archives']),
      events: unwrapArray<EventItem>(rawMap.events, ['events', 'items', 'data']),
      channels: unwrapArray<ChannelInstitution>(rawMap.channels, ['channels', 'items', 'data']),
      outreachList: (rawMap.outreachList as OutreachListData) ?? null,
      actionPlans: (rawMap.actionPlans as ActionPlansData) ?? null,
      archiveEvents: unwrapArray<EventItem>(rawMap.archiveEvents, ['events', 'archive_events', 'items', 'data']),
    });
    setErrors(nextErrors);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const toggleCompanyBookmark = useCallback(
    (id: string) => {
      setBookmarkedCompanies((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    },
    [setBookmarkedCompanies]
  );

  const toggleOpportunityBookmark = useCallback(
    (id: string) => {
      setBookmarkedOpportunities((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    },
    [setBookmarkedOpportunities]
  );

  const toggleEventBookmark = useCallback(
    (id: string) => {
      setBookmarkedEvents((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    },
    [setBookmarkedEvents]
  );

  const toggleChannelBookmark = useCallback(
    (id: string) => {
      setBookmarkedChannels((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    },
    [setBookmarkedChannels]
  );

  const toggleCompareCompany = useCallback((id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }, []);

  const clearCompare = useCallback(() => {
    setCompareIds([]);
    setCompareOpen(false);
  }, []);

  return (
    <DataContext.Provider
      value={{
        data,
        loading,
        errors,
        reload: loadAll,
        bookmarkedCompanies,
        toggleCompanyBookmark,
        bookmarkedOpportunities,
        toggleOpportunityBookmark,
        bookmarkedEvents,
        toggleEventBookmark,
        bookmarkedChannels,
        toggleChannelBookmark,
        selectedCompanyId,
        openCompanyDetail: (id: string) => setSelectedCompanyId(id),
        closeCompanyDetail: () => setSelectedCompanyId(null),
        selectedEventId,
        openEventDetail: (id: string) => setSelectedEventId(id),
        closeEventDetail: () => setSelectedEventId(null),
        selectedChannelId,
        openChannelDetail: (id: string) => setSelectedChannelId(id),
        closeChannelDetail: () => setSelectedChannelId(null),
        compareIds,
        toggleCompareCompany,
        clearCompare,
        isCompareOpen,
        setCompareOpen,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export function useRadarData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useRadarData must be used within DataProvider');
  return ctx;
}
