import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  ScrollText,
  Building2,
  Coins,
  MapPin,
  Target,
  Flame,
  Cpu,
  Download,
  Printer,
  ExternalLink,
  AlertTriangle,
  Sparkles,
  CheckSquare,
  RefreshCw,
  Settings,
  Loader2,
  CheckCircle2,
  X,
} from 'lucide-react';
import type * as echarts from 'echarts';
import { useRadarData } from '../hooks/useData';
import type { DailyBrief } from '../types';
import { EChartBox } from '../components/EChartBox';
import { CredibilityBadge, SystemStatusBadge } from '../components/Badges';
import {
  ManualUpdateModal,
  REPO_OWNER,
  REPO_NAME,
  WORKFLOW_FILE,
  LOCAL_BRIEF_CACHE_KEY,
  loadSavedGhToken,
  loadSavedDeepSeekKey,
  loadUpdatePrefs,
  type RunMode,
  type UpdateChannel,
  type WorkflowRunInfo,
} from '../components/ManualUpdateModal';
import {
  exportToMarkdown,
  formatDateTime,
  getBeijingDateString,
  getBeijingIsoString,
} from '../utils/format';

interface CachedLocalBrief {
  brief: DailyBrief;
  savedAt: string;
}

function readLocalBrief(): CachedLocalBrief | null {
  try {
    const raw = localStorage.getItem(LOCAL_BRIEF_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedLocalBrief;
    if (parsed && parsed.brief && parsed.brief.date) return parsed;
  } catch {
    // ignore
  }
  return null;
}

export const DashboardPage: React.FC = () => {
  const { data, loading, errors, reload, openCompanyDetail } = useRadarData();
  const [range, setRange] = useState<'days7' | 'days30' | 'days90'>('days30');
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [localBriefCache, setLocalBriefCache] = useState<CachedLocalBrief | null>(() => readLocalBrief());
  const [updateState, setUpdateState] = useState<'idle' | 'running' | 'success' | 'error'>('idle');
  const [updateBannerMsg, setUpdateBannerMsg] = useState<string | null>(null);
  const [activeRunUrl, setActiveRunUrl] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const pollTimerRef = useRef<number | null>(null);
  const elapsedTimerRef = useRef<number | null>(null);
  const navigate = useNavigate();

  const stopTimers = () => {
    if (pollTimerRef.current) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (elapsedTimerRef.current) {
      window.clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopTimers();
  }, []);

  // Automatically drop stale local brief cache if a newer cloud brief is deployed
  useEffect(() => {
    if (localBriefCache && data.dailyBrief?.generated_at) {
      const cloudTime = new Date(data.dailyBrief.generated_at).getTime();
      const localTime = new Date(localBriefCache.brief.generated_at || localBriefCache.savedAt).getTime();
      if (!Number.isNaN(cloudTime) && !Number.isNaN(localTime) && cloudTime >= localTime) {
        try {
          localStorage.removeItem(LOCAL_BRIEF_CACHE_KEY);
        } catch {
          // ignore
        }
        setLocalBriefCache(null);
      }
    }
  }, [data.dailyBrief, localBriefCache]);

  const effectiveBrief = useMemo<{ brief: DailyBrief | null; isLocalOverride: boolean }>(() => {
    if (localBriefCache && data.dailyBrief?.generated_at) {
      const cloudTime = new Date(data.dailyBrief.generated_at).getTime();
      const localTime = new Date(localBriefCache.brief.generated_at || localBriefCache.savedAt).getTime();
      if (!Number.isNaN(localTime) && (Number.isNaN(cloudTime) || localTime > cloudTime)) {
        return { brief: localBriefCache.brief, isLocalOverride: true };
      }
    } else if (localBriefCache) {
      return { brief: localBriefCache.brief, isLocalOverride: true };
    }
    return { brief: data.dailyBrief, isLocalOverride: false };
  }, [data.dailyBrief, localBriefCache]);

  const activeBrief = effectiveBrief.brief;

  const runCloudAutoUpdate = async (mode: RunMode) => {
    const ghToken = loadSavedGhToken();
    if (!ghToken) {
      setUpdateModalOpen(true);
      return;
    }
    stopTimers();
    setUpdateState('running');
    setActiveRunUrl(null);
    setElapsedSec(0);
    setUpdateBannerMsg(`正在直接触发云端更新（${mode}），完成后将自动刷新页面数据...`);
    const startedAt = Date.now();
    elapsedTimerRef.current = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);

    try {
      const res = await fetch(
        `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/actions/workflows/${WORKFLOW_FILE}/dispatches`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${ghToken}`,
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            ref: 'main',
            inputs: { mode },
          }),
        }
      );

      if (!(res.status === 204 || res.ok)) {
        stopTimers();
        setUpdateState('error');
        if (res.status === 401 || res.status === 403) {
          setUpdateBannerMsg(`GitHub 令牌无效或权限不足（HTTP ${res.status}），请点击右侧设置图标重新配置。`);
        } else {
          const errBody = await res.json().catch(() => ({}));
          setUpdateBannerMsg(`触发云端更新失败（HTTP ${res.status}）：${errBody?.message || '请稍后重试'}`);
        }
        return;
      }

      setUpdateBannerMsg('已向云端发送更新指令，正在等待 GitHub Actions 开始执行（约 1～2 分钟）...');

      const pollRun = async () => {
        try {
          const listRes = await fetch(
            `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/actions/workflows/${WORKFLOW_FILE}/runs?event=workflow_dispatch&per_page=5`,
            {
              headers: {
                Authorization: `Bearer ${ghToken}`,
                Accept: 'application/vnd.github+json',
                'X-GitHub-Api-Version': '2022-11-28',
              },
            }
          );
          if (!listRes.ok) return;
          const payload = await listRes.json();
          const runs: WorkflowRunInfo[] = payload?.workflow_runs || [];
          const matched = runs.find((r) => new Date(r.created_at).getTime() >= startedAt - 15000);
          if (!matched) return;
          setActiveRunUrl(matched.html_url);

          if (matched.status === 'completed') {
            stopTimers();
            if (matched.conclusion === 'success') {
              setUpdateBannerMsg('云端更新与发布已完成！正在自动同步最新数据...');
              // Wait briefly for GitHub Pages CDN propagation, then reload JSONs cleanly
              window.setTimeout(async () => {
                await reload();
                setUpdateState('success');
                setUpdateBannerMsg('已自动更新到最新数据与简报日期！');
              }, 3500);
            } else {
              setUpdateState('error');
              setUpdateBannerMsg(`云端任务结束但未成功（${matched.conclusion || 'unknown'}），点击右侧查看日志。`);
            }
          } else {
            setUpdateBannerMsg(
              matched.status === 'queued'
                ? '云端更新任务排队中，即将启动采集与 DeepSeek 分析...'
                : '云端正在联网采集、调用 DeepSeek 更新简报并重新部署网站...'
            );
          }
        } catch {
          // ignore transient network errors
        }
      };

      window.setTimeout(pollRun, 3000);
      pollTimerRef.current = window.setInterval(pollRun, 5000);
    } catch (e) {
      stopTimers();
      setUpdateState('error');
      setUpdateBannerMsg(`网络连接异常：${e instanceof Error ? e.message : '无法连接 GitHub API'}`);
    }
  };

  const runDirectDeepSeekUpdate = async () => {
    const dsKey = loadSavedDeepSeekKey();
    if (!dsKey) {
      setUpdateModalOpen(true);
      return;
    }
    stopTimers();
    setUpdateState('running');
    setActiveRunUrl(null);
    setElapsedSec(0);
    setUpdateBannerMsg('正在拉取最新库内数据并调用 DeepSeek API 实时刷新今日 AI 简报...');
    const startedAt = Date.now();
    elapsedTimerRef.current = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);

    try {
      await reload();
      const bjtDate = getBeijingDateString();
      const bjtIso = getBeijingIsoString();
      const baseBrief = data.dailyBrief;
      const topOpps = data.opportunities
        .slice(0, 5)
        .map((o) => ({ company: o.company_name, grade: o.grade, trigger: o.trigger_event, date: o.event_date }));
      const recentPolicies = data.policies
        .slice(0, 5)
        .map((p) => ({ title: p.title, level: p.level, date: p.publish_date }));

      const res = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${dsKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'deepseek-chat',
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                '你是天津滨海高新区智慧出行产业招商首席研究员。请严格依据提供的真实数据库快照，生成最新日期的结构化JSON招商简报。严禁编造数据、融资或日期。必须包含字段：executive_summary (string), policy_highlight (string), tech_highlight (string), capital_highlight (string), opportunity_highlight (string), tianjin_recommendations (string[])。',
            },
            {
              role: 'user',
              content: JSON.stringify({
                report_date_bjt: bjtDate,
                counts: data.status?.counts,
                top_opportunities: topOpps,
                recent_policies: recentPolicies,
                previous_summary: baseBrief?.executive_summary || '',
              }),
            },
          ],
          temperature: 0.3,
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`DeepSeek API HTTP ${res.status}: ${errText.slice(0, 120)}`);
      }
      const payload = await res.json();
      const contentStr = payload?.choices?.[0]?.message?.content || '{}';
      const parsed = JSON.parse(contentStr) as {
        executive_summary?: string;
        policy_highlight?: string;
        tech_highlight?: string;
        capital_highlight?: string;
        opportunity_highlight?: string;
        tianjin_recommendations?: string[];
      };

      const nextBrief: DailyBrief = {
        ...(baseBrief || { date: bjtDate }),
        date: bjtDate,
        generated_at: bjtIso,
        title: `天津滨海高新区智慧出行产业招商每日AI简报（${bjtDate}）`,
        executive_summary: parsed.executive_summary || baseBrief?.executive_summary || '',
        section_highlights: {
          policy: parsed.policy_highlight || baseBrief?.section_highlights?.policy,
          technology: parsed.tech_highlight || baseBrief?.section_highlights?.technology,
          capital: parsed.capital_highlight || baseBrief?.section_highlights?.capital,
          opportunities: parsed.opportunity_highlight || baseBrief?.section_highlights?.opportunities,
        },
        tianjin_recommendations:
          Array.isArray(parsed.tianjin_recommendations) && parsed.tianjin_recommendations.length > 0
            ? parsed.tianjin_recommendations
            : (baseBrief?.tianjin_recommendations ?? []),
        priority_actions: baseBrief?.priority_actions ?? [],
      };

      const cached: CachedLocalBrief = { brief: nextBrief, savedAt: bjtIso };
      setLocalBriefCache(cached);
      try {
        localStorage.setItem(LOCAL_BRIEF_CACHE_KEY, JSON.stringify(cached));
      } catch {
        // ignore storage errors
      }
      stopTimers();
      setUpdateState('success');
      setUpdateBannerMsg(`已实时调用 DeepSeek 刷新今日简报（${bjtDate}），无需跳转 GitHub！`);
    } catch (e) {
      stopTimers();
      setUpdateState('error');
      setUpdateBannerMsg(`直连 DeepSeek 刷新失败：${e instanceof Error ? e.message : '请检查 API Key'}`);
    }
  };

  const triggerUpdateByChannel = (channel: UpdateChannel, mode: RunMode) => {
    if (channel === 'direct_deepseek') {
      void runDirectDeepSeekUpdate();
    } else {
      void runCloudAutoUpdate(mode);
    }
  };

  const handleOneClickUpdate = () => {
    if (updateState === 'running') return;
    const prefs = loadUpdatePrefs();
    const hasGh = Boolean(loadSavedGhToken());
    const hasDs = Boolean(loadSavedDeepSeekKey());

    if (prefs.channel === 'cloud' && hasGh) {
      void runCloudAutoUpdate(prefs.mode);
    } else if (prefs.channel === 'direct_deepseek' && hasDs) {
      void runDirectDeepSeekUpdate();
    } else if (hasGh) {
      void runCloudAutoUpdate(prefs.mode);
    } else if (hasDs) {
      void runDirectDeepSeekUpdate();
    } else {
      // First-time setup only
      setUpdateModalOpen(true);
    }
  };

  const counts = data.status?.counts;
  const kpiCards = [
    {
      label: '今日采集情报',
      value: counts?.today_intel ?? data.policies.length + data.techItems.length + data.funding.length,
      icon: Activity,
      accent: 'text-brand-cyan',
      to: '/system',
    },
    {
      label: '重点政策文件',
      value: counts?.today_policies ?? data.policies.length,
      icon: ScrollText,
      accent: 'text-sky-500',
      to: '/policies',
    },
    {
      label: '监测企业总数',
      value: counts?.monitored_companies ?? data.companies.length,
      icon: Building2,
      accent: 'text-brand-teal',
      to: '/chain-leaders',
    },
    {
      label: '核心技术情报',
      value: counts?.tech_items ?? data.techItems.length,
      icon: Cpu,
      accent: 'text-indigo-500 dark:text-indigo-400',
      to: '/tech',
    },
    {
      label: '投融资/IPO动态',
      value: counts?.new_funding ?? data.funding.length,
      icon: Coins,
      accent: 'text-emerald-500',
      to: '/market',
    },
    {
      label: '扩产/落子信号',
      value: counts?.new_expansion ?? data.opportunities.filter((o) => o.signal_classification !== 'ai_inferred_opportunity').length,
      icon: MapPin,
      accent: 'text-sky-500',
      to: '/opportunities',
    },
    {
      label: '招商机会线索',
      value: counts?.new_opportunities ?? data.opportunities.length,
      icon: Target,
      accent: 'text-brand-orange',
      to: '/opportunities',
    },
    {
      label: 'S/A 级高优机会',
      value:
        counts?.high_priority_opportunities ??
        data.opportunities.filter((o) => o.grade === 'S' || o.grade === 'A').length,
      icon: Flame,
      accent: 'text-brand-orange',
      highlight: true,
      to: '/opportunities?grade=S',
    },
  ];

  // Trend chart: strictly media/intel attention index (never mixed with real GDP/market growth)
  const trendOption = useMemo<echarts.EChartsOption>(() => {
    const series = data.market?.trend_series?.[range] ?? [];
    const hasSegmented = series.some((d) => d.autonomous_attention !== undefined);
    return {
      tooltip: { trigger: 'axis' },
      legend: { bottom: 0, textStyle: { color: '#94a3b8', fontSize: 11 } },
      grid: { top: 24, left: 40, right: 20, bottom: 38 },
      xAxis: {
        type: 'category',
        data: series.map((d) => d.date),
        axisLabel: { color: '#94a3b8', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        max: hasSegmented ? 100 : undefined,
        splitLine: { lineStyle: { color: 'rgba(148,163,184,0.15)' } },
        axisLabel: { color: '#94a3b8', fontSize: 11 },
      },
      series: hasSegmented
        ? [
            {
              name: '无人驾驶关注度指数',
              type: 'line',
              smooth: true,
              data: series.map((d) => d.autonomous_attention ?? 0),
              itemStyle: { color: '#0EA5E9' },
              areaStyle: { color: 'rgba(14,165,233,0.10)' },
            },
            {
              name: '有人驾驶/座舱关注度',
              type: 'line',
              smooth: true,
              data: series.map((d) => d.assisted_attention ?? 0),
              itemStyle: { color: '#06B6D4' },
            },
            {
              name: '车路云 V2X 关注度',
              type: 'line',
              smooth: true,
              data: series.map((d) => d.v2x_attention ?? 0),
              itemStyle: { color: '#8B5CF6' },
            },
            {
              name: '政策法规关注度',
              type: 'line',
              smooth: true,
              data: series.map((d) => d.policy_attention ?? 0),
              itemStyle: { color: '#F97316' },
            },
          ]
        : [
            {
              name: '媒体/舆情关注度指数（非真实产值增速）',
              type: 'line',
              smooth: true,
              data: series.map((d) => d.media_attention ?? 0),
              itemStyle: { color: '#0EA5E9' },
              areaStyle: { color: 'rgba(14,165,233,0.12)' },
            },
          ],
    };
  }, [data.market, range]);

  // Funding trend by quarter/month
  const fundingTrendOption = useMemo<echarts.EChartsOption>(() => {
    const byPeriod: Record<string, number> = {};
    for (const f of data.funding) {
      const ym = (f.date || '').slice(0, 7) || '未知';
      byPeriod[ym] = (byPeriod[ym] || 0) + 1;
    }
    const keys = Object.keys(byPeriod).sort();
    return {
      tooltip: { trigger: 'axis' },
      grid: { top: 20, left: 36, right: 16, bottom: 32 },
      xAxis: { type: 'category', data: keys, axisLabel: { color: '#94a3b8', fontSize: 11 } },
      yAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: { lineStyle: { color: 'rgba(148,163,184,0.15)' } },
        axisLabel: { color: '#94a3b8', fontSize: 11 },
      },
      series: [
        {
          name: '投融资/IPO事件数',
          type: 'bar',
          barMaxWidth: 26,
          data: keys.map((k) => byPeriod[k]),
          itemStyle: { color: '#06B6D4', borderRadius: [4, 4, 0, 0] },
        },
      ],
    };
  }, [data.funding]);

  // Regional distribution bar chart
  const regionalOption = useMemo<echarts.EChartsOption>(() => {
    const dist = data.market?.regional_distribution ?? [];
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { top: 16, left: 72, right: 24, bottom: 24 },
      xAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: 'rgba(148,163,184,0.15)' } },
        axisLabel: { color: '#94a3b8', fontSize: 11 },
      },
      yAxis: {
        type: 'category',
        data: dist.map((r) => r.region),
        axisLabel: { color: '#94a3b8', fontSize: 11 },
      },
      series: [
        {
          name: '监测重点企业数',
          type: 'bar',
          barMaxWidth: 16,
          data: dist.map((r) => ({
            value: r.companies_count,
            itemStyle: {
              color: r.region.includes('天津') ? '#F97316' : '#0EA5E9',
              borderRadius: [0, 4, 4, 0],
            },
          })),
        },
      ],
    };
  }, [data.market]);

  // Tech route attention chart
  const techRouteOption = useMemo<echarts.EChartsOption>(() => {
    const byCat: Record<string, { count: number; avgVal: number }> = {};
    for (const t of data.techItems) {
      const cat = t.category || '其他';
      if (!byCat[cat]) byCat[cat] = { count: 0, avgVal: 0 };
      byCat[cat].count += 1;
      byCat[cat].avgVal += t.scores?.investment_value ?? 0;
    }
    const cats = Object.keys(byCat);
    return {
      tooltip: { trigger: 'axis' },
      grid: { top: 20, left: 36, right: 16, bottom: 52 },
      xAxis: {
        type: 'category',
        data: cats,
        axisLabel: { color: '#94a3b8', fontSize: 10, rotate: 22 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: 'rgba(148,163,184,0.15)' } },
        axisLabel: { color: '#94a3b8', fontSize: 11 },
      },
      series: [
        {
          name: '技术情报条数',
          type: 'bar',
          barMaxWidth: 22,
          data: cats.map((c) => byCat[c].count),
          itemStyle: { color: '#0EA5E9', borderRadius: [4, 4, 0, 0] },
        },
      ],
    };
  }, [data.techItems]);

  // Opportunity Grade Distribution
  const gradeOption = useMemo<echarts.EChartsOption>(() => {
    const grades = ['S', 'A', 'B', 'C', 'pending'];
    const labels: Record<string, string> = {
      S: 'S级 极高优先',
      A: 'A级 重点跟进',
      B: 'B级 持续跟踪',
      C: 'C级 观察储备',
      pending: '待评估',
    };
    const colors: Record<string, string> = {
      S: '#F97316',
      A: '#FB923C',
      B: '#0EA5E9',
      C: '#64748B',
      pending: '#EAB308',
    };
    const pieData = grades
      .map((g) => ({
        name: labels[g],
        value: data.opportunities.filter((o) => o.grade === g).length,
        itemStyle: { color: colors[g] },
      }))
      .filter((d) => d.value > 0);

    return {
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      legend: { bottom: 0, textStyle: { color: '#94a3b8', fontSize: 11 } },
      series: [
        {
          type: 'pie',
          radius: ['44%', '70%'],
          center: ['50%', '44%'],
          label: { show: false },
          data: pieData,
        },
      ],
    };
  }, [data.opportunities]);

  const briefSummary = activeBrief?.executive_summary || activeBrief?.summary || '';
  const topIntelList = activeBrief?.top5_intel || activeBrief?.top_intel || [];
  const policyHighlights = activeBrief?.policy_highlights?.length
    ? activeBrief.policy_highlights
    : activeBrief?.section_highlights?.policy
      ? [activeBrief.section_highlights.policy]
      : [];
  const techHighlights = activeBrief?.tech_highlights?.length
    ? activeBrief.tech_highlights
    : activeBrief?.section_highlights?.technology
      ? [activeBrief.section_highlights.technology]
      : [];
  const capitalHighlights = activeBrief?.capital_highlights?.length
    ? activeBrief.capital_highlights
    : activeBrief?.section_highlights?.capital
      ? [activeBrief.section_highlights.capital]
      : [];
  const oppHighlights = activeBrief?.opportunity_highlights?.length
    ? activeBrief.opportunity_highlights
    : activeBrief?.section_highlights?.opportunities
      ? [activeBrief.section_highlights.opportunities]
      : [];

  const handleExportBriefMarkdown = () => {
    const brief = activeBrief;
    if (!brief) return;
    const lines = [
      `# ${brief.title || `智慧出行产业招商每日AI简报（${brief.date}）`}`,
      '',
      `> 天津滨海高新区智慧出行产业招商雷达系统生成`,
      '',
      `## 今日核心研判`,
      briefSummary,
      '',
      `## Top 5 重点情报`,
      ...topIntelList.map(
        (item, idx) =>
          `${idx + 1}. **[${item.category}] ${item.title}**\n   - ${item.summary}${
            item.impact_on_tianjin ? `\n   - 天津影响：${item.impact_on_tianjin}` : ''
          }\n   - 来源：${item.source_name} (${item.source_url})`
      ),
      '',
      `## 政策亮点`,
      ...policyHighlights.map((x) => `- ${x}`),
      '',
      `## 技术动态`,
      ...techHighlights.map((x) => `- ${x}`),
      '',
      `## 资本与扩产`,
      ...capitalHighlights.map((x) => `- ${x}`),
      '',
      `## 招商机会提示`,
      ...oppHighlights.map((x) => `- ${x}`),
      '',
      `## 天津滨海高新区招商建议`,
      ...(brief.tianjin_recommendations || []).map((x) => `- ${x}`),
      '',
      `## 优先行动项`,
      ...(brief.priority_actions || []).map((x, i) =>
        typeof x === 'string'
          ? `${i + 1}. ${x}`
          : `${i + 1}. [${x.priority}] ${x.action}${x.owner_role ? `（牵头：${x.owner_role}）` : ''}${
              x.target_company ? ` · 标的：${x.target_company}` : ''
            }`
      ),
    ];
    exportToMarkdown(`smart-mobility-daily-brief-${brief.date}.md`, lines.join('\n'));
  };

  const handleTopIntelClick = (item: (typeof topIntelList)[0]) => {
    const relType = item.related_type || item.target_type;
    const relId = item.related_id || item.target_id;
    if (relType === 'company' && relId) {
      openCompanyDetail(relId);
    } else if (relType === 'policy') {
      navigate('/policies');
    } else if (relType === 'tech') {
      navigate('/tech');
    } else if (relType === 'opportunity') {
      navigate('/opportunities');
    } else if (relType === 'funding') {
      navigate('/market');
    }
  };

  const errorKeys = Object.keys(errors);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">综合驾驶舱 · 智慧出行产业情报总览</h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            聚焦智能网联汽车、自动驾驶与核心零部件赛道，服务天津滨海高新区精准产业招商
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SystemStatusBadge status={data.status?.status} />
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
            最近更新：{formatDateTime(data.status?.last_success_at || data.status?.last_run_at)}
          </span>
          <div className="inline-flex items-center overflow-hidden rounded-lg shadow-sm">
            <button
              type="button"
              onClick={handleOneClickUpdate}
              disabled={updateState === 'running'}
              className="inline-flex items-center gap-1.5 bg-brand-cyan px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:opacity-75"
            >
              {updateState === 'running' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              {updateState === 'running' ? `自动更新中 (${elapsedSec}s)` : '更新最新信息'}
            </button>
            <button
              type="button"
              onClick={() => setUpdateModalOpen(true)}
              title="更新模式与令牌设置"
              aria-label="更新设置"
              className="border-l border-white/25 bg-brand-cyan px-2 py-1.5 text-white transition hover:bg-sky-500"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Inline Live Auto-Update Status Strip */}
      {updateState !== 'idle' && updateBannerMsg && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            updateState === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : updateState === 'error'
                ? 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
                : 'border-brand-cyan/30 bg-brand-cyan/10 text-slate-800 dark:text-slate-100'
          }`}
        >
          <div className="flex items-center gap-2">
            {updateState === 'running' && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand-cyan" />}
            {updateState === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            {updateState === 'error' && <AlertTriangle className="h-4 w-4 shrink-0" />}
            <span>{updateBannerMsg}</span>
          </div>
          <div className="flex items-center gap-2.5">
            {activeRunUrl && (
              <a
                href={activeRunUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium underline"
              >
                查看运行日志 <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {updateState !== 'running' && (
              <button
                type="button"
                onClick={() => {
                  setUpdateState('idle');
                  setUpdateBannerMsg(null);
                }}
                aria-label="关闭提示"
                className="rounded p-0.5 opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      <ManualUpdateModal
        open={updateModalOpen}
        onClose={() => setUpdateModalOpen(false)}
        lastSuccessAt={formatDateTime(data.status?.last_success_at || data.status?.last_run_at)}
        onSaveAndRun={triggerUpdateByChannel}
      />

      {errorKeys.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            部分数据文件暂未加载成功（{errorKeys.join(', ')}）。系统已自动降级展示可用模块，请确认 `data/` 已同步至 `public/data/`。
          </div>
        </div>
      )}

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => navigate(card.to)}
              className={`terminal-card flex flex-col justify-between p-3.5 text-left transition hover:border-brand-cyan/60 ${
                card.highlight ? 'border-brand-orange/40 bg-brand-orange/5 dark:bg-brand-orange/10' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{card.label}</span>
                <Icon className={`h-4 w-4 ${card.accent}`} />
              </div>
              <div className={`mt-2 font-mono text-2xl font-bold ${card.highlight ? 'text-brand-orange' : ''}`}>
                {loading ? '—' : card.value}
              </div>
            </button>
          );
        })}
      </div>

      {/* Daily AI Industry Brief */}
      <section className="terminal-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-5 py-3.5 dark:border-navy-700 dark:bg-navy-850/80">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-4 w-4 text-brand-orange" />
            <h2 className="text-sm font-bold">
              每日 AI 产业招商简报 {activeBrief?.date ? `· ${activeBrief.date}` : ''}
            </h2>
            {activeBrief?.generated_at && (
              <span className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-navy-700/80 dark:text-slate-300">
                生成于 {formatDateTime(activeBrief.generated_at)}
              </span>
            )}
            {effectiveBrief.isLocalOverride && (
              <span className="rounded bg-brand-orange/15 px-1.5 py-0.5 text-[10px] font-medium text-brand-orange">
                浏览器实时刷新
              </span>
            )}
          </div>
          <div className="no-print flex items-center gap-2">
            <button onClick={() => void reload()} title="强制重新拉取最新数据" className="terminal-btn">
              <RefreshCw className="h-3.5 w-3.5" /> 刷新数据
            </button>
            <button onClick={handleExportBriefMarkdown} disabled={!activeBrief} className="terminal-btn">
              <Download className="h-3.5 w-3.5" /> 导出 Markdown
            </button>
            <button onClick={() => window.print()} className="terminal-btn-primary">
              <Printer className="h-3.5 w-3.5" /> 打印 / PDF
            </button>
          </div>
        </div>

        {activeBrief ? (
          <div className="space-y-5 p-5">
            <p className="rounded-lg border border-brand-cyan/25 bg-brand-cyan/5 p-3.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
              {briefSummary}
            </p>

            {/* Top 5 Intel */}
            <div>
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Top 5 重点情报（点击跳转详情或核查原文）
              </h3>
              <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-5">
                {topIntelList.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="terminal-panel flex flex-col justify-between p-3 transition hover:border-brand-cyan/50"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="rounded bg-brand-cyan/15 px-1.5 py-0.5 text-[10px] font-medium text-brand-cyan">
                          #{idx + 1} {item.category}
                        </span>
                        {item.credibility && <CredibilityBadge credibility={item.credibility} compact />}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTopIntelClick(item)}
                        className="mt-2 block text-left text-xs font-semibold leading-snug text-slate-900 hover:text-brand-cyan dark:text-white"
                      >
                        {item.title}
                      </button>
                      <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                        {item.summary}
                      </p>
                      {item.impact_on_tianjin && (
                        <p className="mt-1.5 line-clamp-2 text-[10px] leading-relaxed text-brand-orange">
                          天津影响：{item.impact_on_tianjin}
                        </p>
                      )}
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t border-slate-200/70 pt-2 text-[10px] dark:border-navy-700/70">
                      <span className="truncate text-slate-500">{item.source_name}</span>
                      {item.source_url && (
                        <a
                          href={item.source_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex shrink-0 items-center gap-0.5 text-brand-cyan hover:underline"
                        >
                          原文 <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 4 Highlight Pillars */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4 text-xs">
              <div className="terminal-panel p-3.5">
                <div className="mb-2 font-semibold text-sky-600 dark:text-sky-400">政策要闻</div>
                <ul className="list-disc space-y-1.5 pl-4 text-slate-600 dark:text-slate-300">
                  {policyHighlights.map((x, i) => (
                    <li key={i}>{x}</li>
                  ))}
                </ul>
              </div>
              <div className="terminal-panel p-3.5">
                <div className="mb-2 font-semibold text-brand-teal">技术突破</div>
                <ul className="list-disc space-y-1.5 pl-4 text-slate-600 dark:text-slate-300">
                  {techHighlights.map((x, i) => (
                    <li key={i}>{x}</li>
                  ))}
                </ul>
              </div>
              <div className="terminal-panel p-3.5">
                <div className="mb-2 font-semibold text-emerald-600 dark:text-emerald-400">资本与产能</div>
                <ul className="list-disc space-y-1.5 pl-4 text-slate-600 dark:text-slate-300">
                  {capitalHighlights.map((x, i) => (
                    <li key={i}>{x}</li>
                  ))}
                </ul>
              </div>
              <div className="terminal-panel p-3.5">
                <div className="mb-2 font-semibold text-brand-orange">机会线索</div>
                <ul className="list-disc space-y-1.5 pl-4 text-slate-600 dark:text-slate-300">
                  {oppHighlights.map((x, i) => (
                    <li key={i}>{x}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Tianjin Recommendations & Priority Actions */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 text-xs">
              <div className="rounded-lg border border-brand-orange/30 bg-brand-orange/5 p-3.5">
                <div className="mb-2 font-semibold text-brand-orange">天津滨海高新区招商针对性建议</div>
                <ul className="list-disc space-y-1.5 pl-4 text-slate-700 dark:text-slate-200">
                  {(activeBrief.tianjin_recommendations || []).map((x, i) => (
                    <li key={i}>{x}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg border border-brand-cyan/30 bg-brand-cyan/5 p-3.5">
                <div className="mb-2 flex items-center gap-1.5 font-semibold text-brand-cyan">
                  <CheckSquare className="h-3.5 w-3.5" /> 今日优先行动清单
                </div>
                <ol className="space-y-2 text-slate-700 dark:text-slate-200">
                  {(activeBrief.priority_actions || []).map((item, i) =>
                    typeof item === 'string' ? (
                      <li key={i} className="flex items-start gap-2">
                        <span className="font-mono font-bold text-brand-cyan">{i + 1}.</span>
                        <span>{item}</span>
                      </li>
                    ) : (
                      <li key={i} className="rounded-md bg-white/70 p-2 dark:bg-navy-900/70">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                              item.priority === 'P0'
                                ? 'bg-brand-orange text-white'
                                : 'bg-brand-cyan/15 text-brand-cyan'
                            }`}
                          >
                            {item.priority}
                          </span>
                          {item.target_company && (
                            <span className="font-semibold text-slate-900 dark:text-white">{item.target_company}</span>
                          )}
                          {item.owner_role && (
                            <span className="ml-auto text-[10px] text-slate-500">牵头：{item.owner_role}</span>
                          )}
                        </div>
                        <p className="mt-1 leading-relaxed">{item.action}</p>
                      </li>
                    )
                  )}
                </ol>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-slate-500">正在加载每日简报...</div>
        )}
      </section>

      {/* ECharts Visualizations */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Attention Trend vs Real Growth Warning */}
        <div className="terminal-card p-4 lg:col-span-8">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">赛道情报关注度与事件趋势</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                口径说明：展示公开报道/政策/融资事件热度，与真实市场产值增速严格区分（真实产值见“市场与资本动态”）
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs dark:border-navy-700">
              {(
                [
                  ['days7', '近7日'],
                  ['days30', '近30日'],
                  ['days90', '近90日'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRange(key)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                    range === key
                      ? 'bg-brand-cyan text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <EChartBox option={trendOption} height={270} />
        </div>

        {/* Opportunity Grade Distribution */}
        <div className="terminal-card p-4 lg:col-span-4">
          <h3 className="text-sm font-bold">招商机会等级分布</h3>
          <p className="mb-2 text-[11px] text-slate-500 dark:text-slate-400">
            按 100 分招商评估体系分级（与可信度独立展示）
          </p>
          <EChartBox option={gradeOption} height={270} />
        </div>

        {/* Regional Distribution */}
        <div className="terminal-card p-4 lg:col-span-4">
          <h3 className="text-sm font-bold">重点区域产业分布</h3>
          <p className="mb-2 text-[11px] text-slate-500 dark:text-slate-400">橙色高亮为天津本地监测规模</p>
          <EChartBox option={regionalOption} height={250} />
        </div>

        {/* Funding Trend */}
        <div className="terminal-card p-4 lg:col-span-4">
          <h3 className="text-sm font-bold">投融资与 IPO 事件节奏</h3>
          <p className="mb-2 text-[11px] text-slate-500 dark:text-slate-400">按公开披露月份统计（仅计入可核实事件）</p>
          <EChartBox option={fundingTrendOption} height={250} />
        </div>

        {/* Tech Route Attention */}
        <div className="terminal-card p-4 lg:col-span-4">
          <h3 className="text-sm font-bold">技术路线情报分布</h3>
          <p className="mb-2 text-[11px] text-slate-500 dark:text-slate-400">覆盖无人驾驶与有人驾驶/座舱关键方向</p>
          <EChartBox option={techRouteOption} height={250} />
        </div>
      </div>
    </div>
  );
};
