import React from 'react';
import {
  CREDIBILITY_LABELS,
  EVENT_STATUS_LABELS,
  GRADE_LABELS,
  POLICY_STATUS_LABELS,
  SIGNAL_CLASS_LABELS,
  SYSTEM_STATUS_LABELS,
  TIANJIN_MATCH_LEVEL_LABELS,
  TIANJIN_STATUS_LABELS,
  isUnknownValue,
} from '../utils/format';

export const SystemStatusBadge: React.FC<{ status?: string }> = ({ status = 'unknown' }) => {
  const styles: Record<string, string> = {
    success: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
    partial: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
    failed: 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30',
    no_new_data: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30',
  };
  const dot: Record<string, string> = {
    success: 'bg-emerald-500',
    partial: 'bg-amber-500',
    failed: 'bg-red-500',
    no_new_data: 'bg-slate-400',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        styles[status] || styles.no_new_data
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot[status] || dot.no_new_data}`} />
      {SYSTEM_STATUS_LABELS[status] || status}
    </span>
  );
};

export const CredibilityBadge: React.FC<{ credibility?: string; compact?: boolean }> = ({
  credibility = 'pending',
  compact = false,
}) => {
  const styles: Record<string, string> = {
    high: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    medium: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
    pending: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  };
  const shortLabel: Record<string, string> = {
    high: '高可信',
    medium: '中可信',
    pending: '待核实',
  };
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${
        styles[credibility] || styles.pending
      }`}
    >
      {compact ? shortLabel[credibility] || credibility : CREDIBILITY_LABELS[credibility] || credibility}
    </span>
  );
};

export const GradeBadge: React.FC<{ grade?: string }> = ({ grade = 'pending' }) => {
  const styles: Record<string, string> = {
    S: 'bg-orange-500 text-white border-orange-500 shadow-sm shadow-orange-500/20',
    A: 'bg-orange-500/20 text-orange-600 dark:text-orange-300 border-orange-500/40',
    B: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    C: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30',
    pending: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  };
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${
        styles[grade] || styles.pending
      }`}
    >
      {GRADE_LABELS[grade] || grade}
    </span>
  );
};

export const SignalBadge: React.FC<{ classification?: string }> = ({ classification = '' }) => {
  const styles: Record<string, string> = {
    confirmed_project: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    public_expansion_plan: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    ai_inferred_opportunity: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30',
  };
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${
        styles[classification] || 'bg-slate-500/15 text-slate-500 border-slate-500/30'
      }`}
    >
      {SIGNAL_CLASS_LABELS[classification] || classification}
    </span>
  );
};

export const PolicyStatusBadge: React.FC<{ status?: string }> = ({ status = 'official' }) => {
  const styles: Record<string, string> = {
    official: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    draft: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    not_effective: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    repealed: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
  };
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${
        styles[status] || styles.official
      }`}
    >
      {POLICY_STATUS_LABELS[status] || status}
    </span>
  );
};

export const TianjinStatusBadge: React.FC<{ status?: string }> = ({ status = 'weak' }) => {
  const styles: Record<string, string> = {
    strong: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    weak: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30',
    missing: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
  };
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${
        styles[status] || styles.weak
      }`}
    >
      {TIANJIN_STATUS_LABELS[status] || status}
    </span>
  );
};

export const ValueOrUnknown: React.FC<{ value?: string | number | null; className?: string }> = ({
  value,
  className = '',
}) => {
  if (isUnknownValue(value)) {
    return (
      <span className="inline-flex items-center rounded bg-slate-200/80 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-navy-800 dark:text-slate-400">
        未知（公开信息未披露）
      </span>
    );
  }
  return <span className={className}>{String(value)}</span>;
};

export const EventStatusBadge: React.FC<{ status?: string }> = ({ status = 'to_be_announced' }) => {
  const styles: Record<string, string> = {
    confirmed: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    registration_open: 'bg-brand-orange/15 text-brand-orange border-brand-orange/40',
    upcoming: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    to_be_announced: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    recurring_watch: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
    registration_closed: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30',
    postponed: 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40',
    cancelled: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
    ended: 'bg-slate-500/15 text-slate-500 dark:text-slate-400 border-slate-500/30',
  };
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${
        styles[status] || styles.to_be_announced
      }`}
    >
      {EVENT_STATUS_LABELS[status] || status}
    </span>
  );
};

export const MatchLevelBadge: React.FC<{ level?: string }> = ({ level = 'medium' }) => {
  const styles: Record<string, string> = {
    high: 'bg-brand-orange/15 text-brand-orange border-brand-orange/40',
    medium: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    low: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30',
  };
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${
        styles[level] || styles.medium
      }`}
    >
      {TIANJIN_MATCH_LEVEL_LABELS[level] || level}
    </span>
  );
};
