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
  return input.replace('T', ' ').replace('Z', ' UTC').slice(0, 19);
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

export function exportToMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
