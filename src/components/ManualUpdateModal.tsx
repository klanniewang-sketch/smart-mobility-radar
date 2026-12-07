import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Trash2,
  Play,
} from 'lucide-react';

const REPO_OWNER = 'klanniewang-sketch';
const REPO_NAME = 'smart-mobility-radar';
const WORKFLOW_FILE = 'daily-update-and-deploy.yml';
const ACTIONS_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}/actions/workflows/${WORKFLOW_FILE}`;
const TOKEN_CREATE_URL = 'https://github.com/settings/personal-access-tokens/new';
const STORAGE_KEY = 'smir_gh_actions_pat_v1';

type RunMode = 'daily' | 'weekly' | 'monthly' | 'dry_run';

interface WorkflowRunInfo {
  id: number;
  status: string;
  conclusion: string | null;
  html_url: string;
  created_at: string;
}

interface ManualUpdateModalProps {
  open: boolean;
  onClose: () => void;
  lastSuccessAt?: string;
}

export const ManualUpdateModal: React.FC<ManualUpdateModalProps> = ({
  open,
  onClose,
  lastSuccessAt,
}) => {
  const [mode, setMode] = useState<RunMode>('daily');
  const [token, setToken] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) || sessionStorage.getItem(STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [rememberLocal, setRememberLocal] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(STORAGE_KEY));
    } catch {
      return false;
    }
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [activeRun, setActiveRun] = useState<WorkflowRunInfo | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) {
        window.clearInterval(pollTimerRef.current);
      }
    };
  }, []);

  if (!open) return null;

  const stopPolling = () => {
    if (pollTimerRef.current) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const handleClearToken = () => {
    setToken('');
    setRememberLocal(false);
    try {
      localStorage.removeItem(STORAGE_KEY);
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  };

  const pollLatestRun = async (ghToken: string, triggeredAtMs: number) => {
    try {
      const res = await fetch(
        `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/actions/workflows/${WORKFLOW_FILE}/runs?event=workflow_dispatch&per_page=5`,
        {
          headers: {
            Authorization: `Bearer ${ghToken}`,
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
          },
        }
      );
      if (!res.ok) return;
      const payload = await res.json();
      const runs: WorkflowRunInfo[] = payload?.workflow_runs || [];
      const matched = runs.find((r) => new Date(r.created_at).getTime() >= triggeredAtMs - 15000);
      if (!matched) return;
      setActiveRun(matched);
      if (matched.status === 'completed') {
        stopPolling();
        if (matched.conclusion === 'success') {
          setStatusMsg('云端信息采集、DeepSeek 分析与网站部署已全部完成！请点击下方按钮刷新页面查看最新数据。');
        } else {
          setErrorMsg(`云端任务已结束，状态：${matched.conclusion || '未知'}。请点击查看运行日志。`);
        }
      } else {
        setStatusMsg(
          matched.status === 'queued'
            ? '云端更新任务已进入队列，正在等待分配运行节点...'
            : '云端正在联网采集信息并调用 DeepSeek API 进行分析与重新部署（约需 1～2 分钟）...'
        );
      }
    } catch {
      // ignore transient network polling errors
    }
  };

  const handleTriggerUpdate = async () => {
    const cleanToken = token.trim();
    if (!cleanToken) {
      setErrorMsg('请先填入仅限本仓库 Actions 权限的 GitHub Token，或点击下方按钮直接跳转 GitHub 页面触发。');
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    setActiveRun(null);
    setSubmitting(true);
    stopPolling();

    try {
      if (rememberLocal) {
        localStorage.setItem(STORAGE_KEY, cleanToken);
        sessionStorage.removeItem(STORAGE_KEY);
      } else {
        sessionStorage.setItem(STORAGE_KEY, cleanToken);
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }

    const triggeredAtMs = Date.now();
    try {
      const res = await fetch(
        `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/actions/workflows/${WORKFLOW_FILE}/dispatches`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cleanToken}`,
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

      if (res.status === 204 || res.ok) {
        setStatusMsg('已成功向云端发送更新指令！正在连接 GitHub Actions 获取实时运行进度...');
        window.setTimeout(() => pollLatestRun(cleanToken, triggeredAtMs), 3000);
        pollTimerRef.current = window.setInterval(
          () => pollLatestRun(cleanToken, triggeredAtMs),
          6000
        );
      } else {
        const errBody = await res.json().catch(() => ({}));
        if (res.status === 401 || res.status === 403) {
          setErrorMsg(
            `GitHub Token 鉴权失败（${res.status}）：请确认 Token 有效且已授予 ${REPO_NAME} 仓库的 Actions: Read and write 权限。`
          );
        } else {
          setErrorMsg(`触发失败（HTTP ${res.status}）：${errBody?.message || '请稍后重试'}`);
        }
      }
    } catch (e) {
      setErrorMsg(`网络请求异常：${e instanceof Error ? e.message : '无法连接 GitHub API'}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReloadPage = () => {
    window.location.reload();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="手动触发云端信息更新"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700/80 dark:bg-navy-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-brand-cyan" />
            <h2 className="text-base font-bold">手动触发云端信息更新</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              stopPolling();
              onClose();
            }}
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
                安全架构说明：DeepSeek API Key 仅存放在云端 GitHub Secrets
              </p>
              <p className="text-slate-600 dark:text-slate-400">
                系统当前默认为每周一 06:15 自动更新。点击更新会触发 GitHub Actions 云端流水线，由云端安全调用您已配置的
                <code className="mx-1 rounded bg-slate-200/70 px-1 py-0.5 font-mono text-[11px] dark:bg-slate-800">
                  DEEPSEEK_API_KEY
                </code>
                完成联网采集、AI 研判并自动重新发布网站。
              </p>
              {lastSuccessAt && (
                <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  当前数据更新时间：{lastSuccessAt}
                </p>
              )}
            </div>
          </div>

          {/* Mode Selector */}
          <div>
            <label className="mb-1.5 block font-semibold text-slate-700 dark:text-slate-200">
              选择更新模式
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'daily', label: '最新情报更新 (daily)', desc: '采集最新公开信息并调用 DeepSeek 分析' },
                  { id: 'weekly', label: '完整更新 + 周报 (weekly)', desc: '更新情报并生成本周招商专题分析报告' },
                  { id: 'monthly', label: '月度趋势复盘 (monthly)', desc: '生成月度产业趋势与招商复盘报告' },
                  { id: 'dry_run', label: '仅校验发布 (dry_run)', desc: '不调用 DeepSeek API（0 费用）' },
                ] as { id: RunMode; label: string; desc: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    mode === item.id
                      ? 'border-brand-cyan bg-brand-cyan/10 text-slate-900 dark:text-white'
                      : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-300'
                  }`}
                >
                  <div className="font-semibold">{item.label}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {item.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Direct Trigger via GitHub Fine-grained PAT */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="gh-actions-pat"
                className="font-semibold text-slate-700 dark:text-slate-200"
              >
                方式一：页面内一键触发（需一次性填入 GitHub Actions 触发令牌）
              </label>
              <a
                href={TOKEN_CREATE_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-cyan hover:underline"
              >
                生成细粒度 Token <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <p className="mb-2 text-[11px] text-slate-500 dark:text-slate-400">
              生成时仅勾选本仓库（{REPO_NAME}）的 <strong>Actions: Read and write</strong> 权限即可；令牌仅存在您的浏览器本地，不会上传到任何第三方服务器。
            </p>
            <div className="flex gap-2">
              <input
                id="gh-actions-pat"
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="github_pat_..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-brand-cyan dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {token && (
                <button
                  type="button"
                  onClick={handleClearToken}
                  title="清除本地保存的 Token"
                  className="rounded-lg border border-slate-300 px-2.5 text-slate-500 transition hover:border-red-400 hover:text-red-500 dark:border-slate-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <label className="mt-2 flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={rememberLocal}
                onChange={(e) => setRememberLocal(e.target.checked)}
                className="rounded border-slate-300 text-brand-cyan focus:ring-brand-cyan"
              />
              记住在当前浏览器（仅限个人常用电脑，下次点击即可一键更新）
            </label>

            <button
              type="button"
              onClick={handleTriggerUpdate}
              disabled={submitting}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand-cyan px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  正在触发云端更新...
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  立即调用云端 DeepSeek 更新（{mode}）
                </>
              )}
            </button>
          </div>

          {/* Live Status / Error Feedback */}
          {statusMsg && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-700 dark:text-emerald-300">
              <div className="flex items-start gap-2">
                {activeRun?.status === 'completed' && activeRun.conclusion === 'success' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" />
                )}
                <div className="flex-1 space-y-1.5">
                  <p>{statusMsg}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {activeRun?.html_url && (
                      <a
                        href={activeRun.html_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium underline"
                      >
                        查看云端运行日志 <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {activeRun?.status === 'completed' && activeRun.conclusion === 'success' && (
                      <button
                        type="button"
                        onClick={handleReloadPage}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                      >
                        <RefreshCw className="h-3 w-3" /> 刷新页面加载最新数据
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-red-700 dark:text-red-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="flex-1">
                <p>{errorMsg}</p>
                {activeRun?.html_url && (
                  <a
                    href={activeRun.html_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 font-medium underline"
                  >
                    查看失败日志 <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Way 2: Direct Link to GitHub Actions */}
          <div className="flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              方式二：免填 Token，直接去 GitHub 点 Run workflow
            </span>
            <a
              href={ACTIONS_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-brand-cyan hover:text-brand-cyan dark:border-slate-700 dark:text-slate-200"
            >
              打开 GitHub Actions <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
