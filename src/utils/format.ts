export const LEVEL_LABELS: Record<string, string> = {
  national: '国家级',
  local: '地方级',
  tianjin: '天津本地',
};

export const POLICY_STATUS_LABELS: Record<string, string> = {
  official: '正式文件',
  draft: '征求意见稿',
  not_effective: '尚未生效',
  repealed: '已废止',
};

export const TECH_DIRECTION_LABELS: Record<string, string> = {
  autonomous: '无人驾驶方向',
  assisted: '有人驾驶/智能座舱方向',
};

export const TECH_STAGE_LABELS: Record<string, string> = {
  rd: '研发阶段',
  pilot: '中试阶段',
  commercial_validation: '商业化验证',
  mass_production: '规模量产',
};

export const CHAIN_LAYER_LABELS: Record<string, string> = {
  upstream: '上游核心器件与基础支撑',
  midstream: '中游系统集成与算法方案',
  downstream: '下游整车与商业化运营',
  support: '测试认证、科研与配套生态',
};

export const TIANJIN_STATUS_LABELS: Record<string, string> = {
  strong: '本地优势',
  weak: '本地薄弱',
  missing: '本地缺失',
};

export const CREDIBILITY_LABELS: Record<string, string> = {
  high: '高可信度（官方/一手）',
  medium: '中可信度（权威媒体）',
  pending: '待核实',
};

export const SIGNAL_CLASS_LABELS: Record<string, string> = {
  confirmed_project: '已确定项目',
  public_expansion_plan: '公开扩张计划',
  ai_inferred_opportunity: 'AI推断潜在机会',
};

export const SYSTEM_STATUS_LABELS: Record<string, string> = {
  success: '更新正常',
  partial: '部分更新',
  failed: '更新失败（保留历史数据）',
  no_new_data: '无新增数据',
};

export const GRADE_LABELS: Record<string, string> = {
  S: 'S级 · 极高优先',
  A: 'A级 · 重点跟进',
  B: 'B级 · 持续跟踪',
  C: 'C级 · 观察储备',
  pending: '待评估',
};

export function isUnknownValue(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return (
      trimmed === '' ||
      trimmed === '未知' ||
      trimmed === '未公开' ||
      trimmed === 'N/A' ||
      trimmed.toLowerCase() === 'unknown'
    );
  }
  return false;
}

export function formatDateTime(input?: string | null): string {
  if (!input) return '未知';
  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    return input.replace('T', ' ').replace('Z', '').slice(0, 19);
  }
  try {
    const parts = new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(parsed);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
    const hour = get('hour') === '24' ? '00' : get('hour');
    return `${get('year')}-${get('month')}-${get('day')} ${hour}:${get('minute')}:${get('second')} 北京时间`;
  } catch {
    return input.replace('T', ' ').replace('Z', '').slice(0, 19);
  }
}

export function getBeijingDateString(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
    return `${get('year')}-${get('month')}-${get('day')}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function getBeijingIsoString(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
    const hour = get('hour') === '24' ? '00' : get('hour');
    return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}:${get('second')}+08:00`;
  } catch {
    return date.toISOString();
  }
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const escape = (cell: string | number | null | undefined) => {
    const str = cell === null || cell === undefined ? '' : String(cell);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = '\uFEFF' + [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const EVENT_STATUS_LABELS: Record<string, string> = {
  confirmed: '已确认日期',
  registration_open: '报名开放中',
  upcoming: '即将举办',
  to_be_announced: '日期待官宣',
  recurring_watch: '年度例行跟踪',
  registration_closed: '报名已截止',
  postponed: '已延期',
  cancelled: '已取消',
  ended: '已结束归档',
};

export const TIANJIN_MATCH_LEVEL_LABELS: Record<string, string> = {
  high: '高契合度',
  medium: '中契合度',
  low: '低契合度',
};

export function exportToMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function escapeIcsText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

function toIcsDate(isoDate: string): string {
  return isoDate.replace(/-/g, '').slice(0, 8);
}

function addOneDayIcs(isoDate: string): string {
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return toIcsDate(isoDate);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}

export function exportEventsToIcs(
  filename: string,
  events: Array<{
    id: string;
    name: string;
    start_date: string | null;
    end_date: string | null;
    date_display: string;
    city: string;
    venue: string;
    website?: string;
    ai_analysis?: { grade?: string; total_score?: number | null; attendance_mode?: string };
  }>
) {
  const dated = events.filter((e) => e.start_date);
  if (dated.length === 0) {
    alert('当前所选活动均未官宣确切日期，暂无法生成日历 (.ics) 文件。');
    return;
  }
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tianjin Binhai High-Tech Zone//Smart Mobility Radar//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];
  for (const ev of dated) {
    const start = toIcsDate(ev.start_date!);
    const end = addOneDayIcs(ev.end_date || ev.start_date!);
    const descParts = [
      `时间：${ev.date_display}`,
      `地点：${ev.city} ${ev.venue}`,
      ev.ai_analysis?.grade ? `招商评级：${ev.ai_analysis.grade} (${ev.ai_analysis.total_score ?? '待评估'}分)` : '',
      ev.ai_analysis?.attendance_mode ? `建议参会方式：${ev.ai_analysis.attendance_mode}` : '',
      ev.website ? `官网：${ev.website}` : '',
    ].filter(Boolean);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${ev.id}@smart-mobility-radar`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${start}`,
      `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${escapeIcsText(ev.name)}`,
      `LOCATION:${escapeIcsText(`${ev.city} ${ev.venue}`)}`,
      `DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`,
      ev.website ? `URL:${ev.website}` : '',
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.filter(Boolean).join('\r\n')], { type: 'text/calendar;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
