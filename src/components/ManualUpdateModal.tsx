import React, { useEffect, useState } from 'react';
import {
  X,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Play,
  Sparkles,
  Cloud,
} from 'lucide-react';

export const REPO_OWNER = 'klanniewang-sketch';
export const REPO_NAME = 'smart-mobility-radar';
export const WORKFLOW_FILE = 'daily-update-and-deploy.yml';
export const ACTIONS_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}/actions/workflows/${WORKFLOW_FILE}`;
export const TOKEN_CREATE_URL = 'https://github.com/settings/personal-access-tokens/new';

export const GH_TOKEN_STORAGE_KEY = 'smir_gh_actions_pat_v1';
export const DS_KEY_STORAGE_KEY = 'smir_local_deepseek_key_v1';
export const UPDATE_PREFS_STORAGE_KEY = 'smir_auto_update_prefs_v1';
export const LOCAL_BRIEF_CACHE_KEY = 'smir_local_daily_brief_v1';

export type RunMode = 'daily' | 'weekly' | 'monthly' | 'dry_run';
export type UpdateChannel = 'cloud' | 'direct_deepseek';

export interface UpdatePrefs {
  channel: UpdateChannel;
  mode: RunMode;
}

export interface WorkflowRunInfo {
  id: number;
  status: string;
  conclusion: string | null;
  html_url: string;
  created_at: string;
}

export function loadSavedGhToken(): string {
  try {
    return localStorage.getItem(GH_TOKEN_STORAGE_KEY) || sessionStorage.getItem(GH_TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function loadSavedDeepSeekKey(): string {
  try {
    return localStorage.getItem(DS_KEY_STORAGE_KEY) || sessionStorage.getItem(DS_KEY_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function loadUpdatePrefs(): UpdatePrefs {
  try {
    const raw = localStorage.getItem(UPDATE_PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        channel: parsed.channel === 'direct_deepseek' ? 'direct_deepseek' : 'cloud',
        mode: ['daily', 'weekly', 'monthly', 'dry_run'].includes(parsed.mode) ? parsed.mode : 'daily',
      };
    }
  } catch {
    // ignore
  }
  const hasGh = Boolean(loadSavedGhToken());
  const hasDs = Boolean(loadSavedDeepSeekKey());
  return {
    channel: !hasGh && hasDs ? 'direct_deepseek' : 'cloud',
    mode: 'daily',
  };
}

export function saveUpdatePrefs(prefs: UpdatePrefs) {
  try {
    localStorage.setItem(UPDATE_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

interface ManualUpdateModalProps {
  open: boolean;
  onClose: () => void;
  lastSuccessAt?: string;
  onSaveAndRun: (channel: UpdateChannel, mode: RunMode) => void;
}

export const ManualUpdateModal: React.FC<ManualUpdateModalProps> = ({
  open,
  onClose,
  lastSuccessAt,
  onSaveAndRun,
}) => {
  const [channel, setChannel] = useState<UpdateChannel>(() => loadUpdatePrefs().channel);
  const [mode, setMode] = useState<RunMode>(() => loadUpdatePrefs().mode);
  const [ghToken, setGhToken] = useState<string>(() => loadSavedGhToken());
  const [dsKey, setDsKey] = useState<string>(() => loadSavedDeepSeekKey());
  const [rememberLocal, setRememberLocal] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(GH_TOKEN_STORAGE_KEY) || localStorage.getItem(DS_KEY_STORAGE_KEY));
    } catch {
      return true;
    }
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedTip, setSavedTip] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      const prefs = loadUpdatePrefs();
      setChannel(prefs.channel);
      setMode(prefs.mode);
      setGhToken(loadSavedGhToken());
      setDsKey(loadSavedDeepSeekKey());
      setErrorMsg(null);
      setSavedTip(null);
    }
  }, [open]);

  if (!open) return null;

  const persistCredentials = () => {
    const cleanGh = ghToken.trim();
    const cleanDs = dsKey.trim();
    try {
      if (cleanGh) {
        if (rememberLocal) {
          localStorage.setItem(GH_TOKEN_STORAGE_KEY, cleanGh);
          sessionStorage.removeItem(GH_TOKEN_STORAGE_KEY);
        } else {
          sessionStorage.setItem(GH_TOKEN_STORAGE_KEY, cleanGh);
          localStorage.removeItem(GH_TOKEN_STORAGE_KEY);
        }
      } else {
        localStorage.removeItem(GH_TOKEN_STORAGE_KEY);
        sessionStorage.removeItem(GH_TOKEN_STORAGE_KEY);
      }

      if (cleanDs) {
        if (rememberLocal) {
          localStorage.setItem(DS_KEY_STORAGE_KEY, cleanDs);
          sessionStorage.removeItem(DS_KEY_STORAGE_KEY);
        } else {
          sessionStorage.setItem(DS_KEY_STORAGE_KEY, cleanDs);
          localStorage.removeItem(DS_KEY_STORAGE_KEY);
        }
      } else {
        localStorage.removeItem(DS_KEY_STORAGE_KEY);
        sessionStorage.removeItem(DS_KEY_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
    saveUpdatePrefs({ channel, mode });
  };

  const handleSaveAndTrigger = () => {
    setErrorMsg(null);
    setSavedTip(null);
    if (channel === 'cloud' && !ghToken.trim()) {
      setErrorMsg('请先填写 GitHub 细粒度 Token（仅需一次，保存后点击主页按钮即可自动更新，无需再跳转 GitHub）。');
      return;
    }
    if (channel === 'direct_deepseek' && !dsKey.trim()) {
      setErrorMsg('请先填写您的 DeepSeek API Key（仅存本机浏览器，不写入代码库）。');
      return;
    }
    persistCredentials();
    onClose();
    onSaveAndRun(channel, mode);
  };

  const handleSaveOnly = () => {
    persistCredentials();
    setErrorMsg(null);
    setSavedTip('设置已保存到当前浏览器！以后直接点击主页右上角「更新最新信息」即可自动执行。');
  };

  const handleClearAll = () => {
    setGhToken('');
    setDsKey('');
    try {
      localStorage.removeItem(GH_TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(GH_TOKEN_STORAGE_KEY);
      localStorage.removeItem(DS_KEY_STORAGE_KEY);
      sessionStorage.removeItem(DS_KEY_STORAGE_KEY);
      localStorage.removeItem(LOCAL_BRIEF_CACHE_KEY);
    } catch {
      // ignore
    }
    setSavedTip('已清除当前浏览器中保存的所有令牌与本地简报缓存。');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="主页一键自动更新设置"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700/80 dark:bg-navy-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-brand-cyan" />
            <h2 className="text-base font-bold">主页一键自动更新设置</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="关闭弹窗"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 px-5 py-4 text-xs">
          {/* Security Notice */}
          <div className="flex items-start gap-2.5 rounded-xl border border-brand-cyan/30 bg-brand-cyan/5 p-3 text-slate-700 dark:text-slate-300">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-cyan" />
            <div className="space-y-1">
              <p className="font-medium text-slate-900 dark:text-slate-100">
                一次配置，后续点击主页按钮即自动更新（无需再跳转 GitHub）
              </p>
              <p className="text-slate-600 dark:text-slate-400">
                由于本站托管在公开 GitHub Pages 上，无法将密钥直接写在网页源码里。您只需在下方<strong>一次性</strong>配置任一方式（仅保存在当前浏览器本地），以后每次点主页 <strong>「更新最新信息」</strong> 都会直接在页面内自动完成更新并刷新时间。
              </p>
              {lastSuccessAt && (
                <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  当前线上数据更新时间：{lastSuccessAt}
                </p>
              )}
            </div>
          </div>

          {/* Channel Selector */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setChannel('cloud')}
              className={`rounded-xl border p-3 text-left transition ${
                channel === 'cloud'
                  ? 'border-brand-cyan bg-brand-cyan/10 text-slate-900 dark:text-white'
                  : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-300'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                <Cloud className="h-3.5 w-3.5 text-brand-cyan" />
                方式一：云端全量更新（推荐）
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                原地触发 GitHub Actions 联网采集 + DeepSeek 分析 + 永久发布，完成后自动刷新页面。
              </div>
            </button>
            <button
              type="button"
              onClick={() => setChannel('direct_deepseek')}
              className={`rounded-xl border p-3 text-left transition ${
                channel === 'direct_deepseek'
                  ? 'border-brand-orange bg-brand-orange/10 text-slate-900 dark:text-white'
                  : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-300'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                <Sparkles className="h-3.5 w-3.5 text-brand-orange" />
                方式二：浏览器直连秒更简报
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                免 GitHub Token，直接调用您的 DeepSeek API Key，约 5 秒刷新本机「每日AI简报」与时间。
              </div>
            </button>
          </div>

          {channel === 'cloud' ? (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="flex items-center justify-between">
                <label htmlFor="gh-actions-pat" className="font-semibold text-slate-700 dark:text-slate-200">
                  GitHub 细粒度触发令牌（只需配置一次）
                </label>
                <a
                  href={TOKEN_CREATE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-cyan hover:underline"
                >
                  去生成 Token <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                创建时仅选择仓库 <strong>{REPO_NAME}</strong>，权限仅勾选 <strong>Actions: Read and write</strong>（无需给代码读写权限）。
              </p>
              <input
                id="gh-actions-pat"
                type="password"
                value={ghToken}
                onChange={(e) => setGhToken(e.target.value)}
                placeholder="github_pat_..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-brand-cyan dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <div>
                <div className="mb-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">默认更新模式</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'daily', label: '日常情报 + 简报 (daily)' },
                      { id: 'weekly', label: '全量更新 + 周报 (weekly)' },
                      { id: 'monthly', label: '月度趋势复盘 (monthly)' },
                      { id: 'dry_run', label: '仅校验发布 (dry_run)' },
                    ] as { id: RunMode; label: string }[]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setMode(item.id)}
                      className={`rounded-lg border px-2 py-1.5 text-[11px] transition ${
                        mode === item.id
                          ? 'border-brand-cyan bg-brand-cyan/15 font-semibold text-brand-cyan'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
              <label htmlFor="local-ds-key" className="block font-semibold text-slate-700 dark:text-slate-200">
                DeepSeek API Key（仅存当前浏览器本地）
              </label>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                请求将直接从您的浏览器发往官方接口 <code>api.deepseek.com</code>，生成最新日期的「每日AI产业招商简报」，绝不经过任何第三方服务器。
              </p>
              <input
                id="local-ds-key"
                type="password"
                value={dsKey}
                onChange={(e) => setDsKey(e.target.value)}
                placeholder="sk-..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-brand-orange dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          )}

          <div className="flex items-center justify-between">
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={rememberLocal}
                onChange={(e) => setRememberLocal(e.target.checked)}
                className="rounded border-slate-300 text-brand-cyan focus:ring-brand-cyan"
              />
              记住在当前浏览器（仅限个人常用电脑）
            </label>
            {(ghToken || dsKey) && (
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-red-500"
              >
                <Trash2 className="h-3 w-3" /> 清除本地密钥
              </button>
            )}
          </div>

          {savedTip && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{savedTip}</span>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-2.5 text-red-700 dark:text-red-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveOnly}
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:border-brand-cyan dark:border-slate-700 dark:text-slate-200"
            >
              仅保存设置
            </button>
            <button
              type="button"
              onClick={handleSaveAndTrigger}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-cyan px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-sky-500"
            >
              <Play className="h-3.5 w-3.5" />
              保存并立即自动更新
            </button>
          </div>

          {/* Fallback link */}
          <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-[11px] dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400">
              备用入口（如需手动查看运行日志）：
            </span>
            <a
              href={ACTIONS_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-slate-600 hover:text-brand-cyan dark:text-slate-300"
            >
              GitHub Actions <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
