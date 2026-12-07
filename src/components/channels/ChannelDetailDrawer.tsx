import React from 'react';
import { X, Bookmark, ExternalLink, Building2, Landmark, Calendar, Phone, Sparkles } from 'lucide-react';
import { useRadarData } from '../../hooks/useData';
import { MatchLevelBadge, ValueOrUnknown } from '../Badges';

export const ChannelDetailDrawer: React.FC = () => {
  const {
    data,
    selectedChannelId,
    closeChannelDetail,
    bookmarkedChannels,
    toggleChannelBookmark,
    openCompanyDetail,
  } = useRadarData();

  if (!selectedChannelId) return null;
  const channel = data.channels.find((c) => c.id === selectedChannelId);
  if (!channel) return null;

  const isBookmarked = bookmarkedChannels.includes(channel.id);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-sm">
      <div className="relative flex h-full w-full max-w-3xl flex-col overflow-hidden border-l border-slate-200 bg-white shadow-2xl dark:border-navy-700 dark:bg-navy-950">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-6 py-4 dark:border-navy-700 dark:bg-navy-900">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-brand-cyan/15 px-2 py-0.5 text-[11px] font-medium text-brand-cyan">
                {channel.category}
              </span>
              <span className="rounded bg-slate-200/80 px-2 py-0.5 text-[11px] text-slate-700 dark:bg-navy-800 dark:text-slate-300">
                {channel.region}
              </span>
              <MatchLevelBadge level={channel.tianjin_match_level} />
            </div>
            <h2 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">{channel.name}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span>更新时间：{channel.updated_at}</span>
              {channel.website && (
                <a
                  href={channel.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-brand-cyan hover:underline"
                >
                  机构官网 <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => toggleChannelBookmark(channel.id)}
              className={`terminal-btn ${isBookmarked ? 'border-brand-orange text-brand-orange' : ''}`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
              {isBookmarked ? '已收藏' : '收藏'}
            </button>
            <button
              onClick={closeChannelDetail}
              aria-label="关闭渠道详情"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 dark:hover:bg-navy-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs leading-relaxed">
          <section className="terminal-card p-4 space-y-2.5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-brand-cyan">
              <Landmark className="h-4 w-4" /> 一、机构背景与核心资源
            </h3>
            <p className="text-slate-700 dark:text-slate-200">{channel.background}</p>
            <div>
              <span className="font-semibold text-slate-500">核心业务方向：</span>
              <span>{channel.business_focus}</span>
            </div>
            <div>
              <div className="mb-1 font-semibold text-slate-500">核心招商杠杆资源</div>
              <div className="flex flex-wrap gap-1.5">
                {(channel.core_resources || []).map((r, i) => (
                  <span key={i} className="rounded bg-slate-100 px-2 py-0.5 dark:bg-navy-800">
                    {r}
                  </span>
                ))}
              </div>
            </div>
            {channel.public_leaders?.length > 0 && (
              <div>
                <span className="font-semibold text-slate-500">公开负责人 / 核心专家：</span>
                <span>{channel.public_leaders.join('、')}</span>
              </div>
            )}
          </section>

          <section className="terminal-card p-4 space-y-2.5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-brand-cyan">
              <Building2 className="h-4 w-4" /> 二、关联入库企业与生态成员
            </h3>
            {channel.linked_company_ids?.length > 0 && (
              <div>
                <div className="mb-1.5 font-semibold text-slate-500">已关联监测企业（点击打开企业档案）</div>
                <div className="flex flex-wrap gap-2">
                  {channel.linked_company_ids.map((cid) => {
                    const comp = data.companies.find((c) => c.id === cid);
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => comp && openCompanyDetail(cid)}
                        className="rounded-lg border border-brand-cyan/40 bg-brand-cyan/10 px-2.5 py-1 font-medium text-brand-cyan hover:bg-brand-cyan/20"
                      >
                        {comp?.short_name || cid}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {channel.member_or_portfolio_names?.length > 0 && (
              <div>
                <div className="mb-1 font-semibold text-slate-500">代表会员 / 被投 / 生态企业</div>
                <div className="text-slate-600 dark:text-slate-300">
                  {channel.member_or_portfolio_names.join('、')}
                </div>
              </div>
            )}
          </section>

          <section className="terminal-card p-4 space-y-2.5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-brand-cyan">
              <Calendar className="h-4 w-4" /> 三、常态化活动与近期动态
            </h3>
            {channel.regular_events?.length > 0 && (
              <div>
                <span className="font-semibold text-slate-500">常规主办/参与活动：</span>
                <span>{channel.regular_events.join('；')}</span>
              </div>
            )}
            {channel.historical_events?.length > 0 && (
              <div>
                <span className="font-semibold text-slate-500">历史重点活动：</span>
                <span>{channel.historical_events.join('；')}</span>
              </div>
            )}
            <div className="terminal-panel p-2.5">
              <span className="font-semibold text-slate-500">近期动态：</span>
              <span>{channel.recent_updates}</span>
            </div>
          </section>

          <section className="terminal-card border-brand-orange/30 p-4 space-y-2.5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-brand-orange">
              <Sparkles className="h-4 w-4" /> 四、天津滨海高新区合作模式与 AI 价值研判
            </h3>
            <div>
              <span className="font-semibold text-slate-500">天津契合理由：</span>
              <span>{channel.tianjin_match_reason}</span>
            </div>
            <div>
              <span className="font-semibold text-slate-500">AI 渠道价值分析：</span>
              <span>{channel.ai_value_analysis}</span>
            </div>
            {channel.cooperation_modes?.length > 0 && (
              <div>
                <div className="mb-1 font-semibold text-slate-500">建议合作切入模式</div>
                <div className="flex flex-wrap gap-1.5">
                  {channel.cooperation_modes.map((m, i) => (
                    <span
                      key={i}
                      className="rounded bg-brand-orange/15 px-2 py-0.5 font-medium text-brand-orange"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="terminal-card p-4 space-y-1.5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-brand-cyan">
              <Phone className="h-4 w-4" /> 五、公开官方联系渠道与信源
            </h3>
            <div>
              <span className="text-slate-500">官方公开联系方式：</span>
              <ValueOrUnknown value={channel.official_contact} />
            </div>
            {channel.source_url && (
              <div>
                <a
                  href={channel.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-brand-cyan hover:underline"
                >
                  查看公开信息源 <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
