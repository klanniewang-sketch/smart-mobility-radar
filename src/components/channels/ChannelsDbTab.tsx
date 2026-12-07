import React, { useMemo, useState } from 'react';
import { Bookmark, Download, Search, Info, ExternalLink } from 'lucide-react';
import { useRadarData } from '../../hooks/useData';
import { MatchLevelBadge } from '../Badges';
import { exportToCsv } from '../../utils/format';

export const ChannelsDbTab: React.FC = () => {
  const { data, openChannelDetail, bookmarkedChannels, toggleChannelBookmark } = useRadarData();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [region, setRegion] = useState('all');
  const [matchLevel, setMatchLevel] = useState('all');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);

  const categories = useMemo(
    () => Array.from(new Set(data.channels.map((c) => c.category).filter(Boolean))),
    [data.channels]
  );
  const regions = useMemo(
    () => Array.from(new Set(data.channels.map((c) => c.region).filter(Boolean))),
    [data.channels]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.channels.filter((c) => {
      if (category !== 'all' && c.category !== category) return false;
      if (region !== 'all' && c.region !== region) return false;
      if (matchLevel !== 'all' && c.tianjin_match_level !== matchLevel) return false;
      if (onlyBookmarked && !bookmarkedChannels.includes(c.id)) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.category.toLowerCase().includes(q) &&
        !c.region.toLowerCase().includes(q) &&
        !c.business_focus.toLowerCase().includes(q) &&
        !(c.member_or_portfolio_names || []).some((m) => m.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [data.channels, search, category, region, matchLevel, onlyBookmarked, bookmarkedChannels]);

  const handleExportCsv = () => {
    exportToCsv(
      'smart-mobility-channels-db.csv',
      ['ID', '机构名称', '机构类别', '所在区域', '天津契合度', '关联入库企业数', '合作模式', '公开官方联系', '官网'],
      filtered.map((c) => [
        c.id,
        c.name,
        c.category,
        c.region,
        c.tianjin_match_level,
        c.linked_company_ids?.length || 0,
        (c.cooperation_modes || []).join(' / '),
        c.official_contact,
        c.website,
      ])
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-lg border border-sky-500/25 bg-sky-500/5 px-3.5 py-2 text-[11px] text-slate-600 dark:text-slate-300">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-cyan" />
        <span>
          <strong>公开合规与收藏提示：</strong>本渠道库仅收录行业协会、产业联盟、基金、科研院所、园区与生态平台的<strong>公开官方联系渠道</strong>（不存储私人手机号）。收藏仅存于当前浏览器本地。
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
            placeholder="搜索机构名称、资源、被投/会员企业..."
            className="terminal-input w-full pl-9 text-xs"
          />
        </div>

        <select value={category} onChange={(e) => setCategory(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部机构类别</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select value={region} onChange={(e) => setRegion(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部区域</option>
          {regions.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        <select value={matchLevel} onChange={(e) => setMatchLevel(e.target.value)} className="terminal-input text-xs">
          <option value="all">全部天津契合度</option>
          <option value="high">高契合度</option>
          <option value="medium">中契合度</option>
          <option value="low">低契合度</option>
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

      {/* Channels Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.length === 0 ? (
          <div className="terminal-card col-span-full p-10 text-center text-xs text-slate-500">
            暂无符合条件的渠道机构
          </div>
        ) : (
          filtered.map((ch) => {
            const isBookmarked = bookmarkedChannels.includes(ch.id);
            return (
              <div
                key={ch.id}
                className="terminal-card flex flex-col justify-between p-4 transition hover:border-brand-cyan/60"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-brand-cyan/15 px-2 py-0.5 text-[11px] font-medium text-brand-cyan">
                        {ch.category}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-navy-800 dark:text-slate-300">
                        {ch.region}
                      </span>
                      <MatchLevelBadge level={ch.tianjin_match_level} />
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleChannelBookmark(ch.id)}
                      className={`rounded p-1 ${isBookmarked ? 'text-brand-orange' : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-navy-800'}`}
                      title="收藏渠道机构"
                    >
                      <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => openChannelDetail(ch.id)}
                    className="mt-2 block text-left text-base font-bold text-slate-900 hover:text-brand-cyan dark:text-white"
                  >
                    {ch.name}
                  </button>

                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                    {ch.business_focus}
                  </p>

                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {(ch.cooperation_modes || []).slice(0, 3).map((m, i) => (
                      <span
                        key={i}
                        className="rounded bg-brand-orange/10 px-1.5 py-0.5 text-[10px] text-brand-orange"
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs dark:border-navy-800">
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span>关联企业 {ch.linked_company_ids?.length || 0} 家</span>
                    {ch.website && (
                      <a
                        href={ch.website}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 text-brand-cyan hover:underline"
                      >
                        官网 <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openChannelDetail(ch.id)}
                    className="font-medium text-brand-cyan hover:underline"
                  >
                    渠道详情 →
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
