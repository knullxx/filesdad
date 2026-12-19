"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Lock,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { formatBytes } from "@/lib/files/formatBytes";
import { ObjectUrlRegistry } from "@/lib/files/objectUrlRegistry";
import { sanitizeFilename } from "@/lib/files/sanitizeFilename";
import {
  DESKTOP_LIMITS,
  detectDeviceProfile,
  validateBatchLimits,
  type DeviceProfile,
} from "@/lib/pdf/limits";
import { validateFileHeader, type SupportedFileKind } from "@/lib/validation/magicBytes";

export interface SelectedWorkspaceFile {
  readonly id: string;
  readonly file: File;
  readonly detectedKind: SupportedFileKind;
  readonly previewUrl?: string;
}

export interface WorkspaceOutputArtifact {
  readonly id: string;
  readonly filename: string;
  readonly blob: Blob;
  readonly downloadUrl: string;
  readonly summaryLabel?: string;
}

export interface WorkspaceFaqItem {
  readonly question: string;
  readonly answer: string;
}

export interface RelatedToolLink {
  readonly name: string;
  readonly href: string;
  readonly description: string;
}

export interface ProcessContext {
  readonly files: readonly SelectedWorkspaceFile[];
  readonly signal: AbortSignal;
  readonly onProgress: (percent: number, label?: string) => void;
  readonly registerUrl: (blob: Blob) => string;
}

export interface ProcessOutcome {
  readonly artifacts: readonly WorkspaceOutputArtifact[];
  readonly notice?: string;
}

export type WorkspaceStatus = "idle" | "ready" | "processing" | "completed" | "cancelled" | "error";

export interface ToolWorkspaceProps {
  readonly title: string;
  readonly description: string;
  readonly acceptAttribute: string;
  readonly allowedKinds: readonly SupportedFileKind[];
  readonly multiple?: boolean;
  readonly enableReorder?: boolean;
  readonly enableImagePreviews?: boolean;
  readonly maxFiles?: number;
  readonly actionLabel: string;
  readonly actionDisabled?: boolean;
  readonly resultHeading?: string;
  readonly resetLabel?: string;
  readonly privacyNote?: string;
  readonly overviewParagraph?: string;
  readonly supportedFormats?: {
    readonly inputs: string;
    readonly outputs: string;
  };
  readonly limitations?: readonly string[];
  readonly instructions?: readonly string[];
  readonly faqs?: readonly WorkspaceFaqItem[];
  readonly relatedTools?: readonly RelatedToolLink[];
  readonly urlRegistry?: ObjectUrlRegistry;
  readonly validateExtraOnUpload?: (files: readonly SelectedWorkspaceFile[]) => Promise<void>;
  readonly renderFileMeta?: (file: SelectedWorkspaceFile) => ReactNode;
  readonly renderSettings?: (context: {
    readonly files: readonly SelectedWorkspaceFile[];
    readonly disabled: boolean;
  }) => ReactNode;
  readonly renderResultSummary?: (context: {
    readonly files: readonly SelectedWorkspaceFile[];
    readonly outcome: ProcessOutcome;
  }) => ReactNode;
  readonly onFilesChanged?: (files: readonly SelectedWorkspaceFile[]) => void;
  readonly onProcess: (context: ProcessContext) => Promise<ProcessOutcome>;
}

let fileUidCounter = 0;
function nextFileId(): string {
  fileUidCounter += 1;
  return `wf-${Date.now()}-${fileUidCounter}`;
}

export function ToolWorkspace({
  title,
  description,
  acceptAttribute,
  allowedKinds,
  multiple = false,
  enableReorder = false,
  enableImagePreviews = false,
  maxFiles,
  actionLabel,
  actionDisabled = false,
  resultHeading = "Processing complete",
  resetLabel = "Reset",
  privacyNote = "Files are validated and processed locally inside your browser. No files are uploaded to or retained by a server.",
  overviewParagraph,
  supportedFormats,
  limitations = [],
  instructions = [],
  faqs = [],
  relatedTools = [],
  urlRegistry,
  validateExtraOnUpload,
  renderFileMeta,
  renderSettings,
  renderResultSummary,
  onFilesChanged,
  onProcess,
}: ToolWorkspaceProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const ownedRegistryRef = useRef<ObjectUrlRegistry | null>(null);
  if (!ownedRegistryRef.current) {
    ownedRegistryRef.current = urlRegistry ?? new ObjectUrlRegistry();
  }
  const registry = ownedRegistryRef.current;

  const [deviceProfile, setDeviceProfile] = useState<DeviceProfile>(DESKTOP_LIMITS);
  const [files, setFiles] = useState<SelectedWorkspaceFile[]>([]);
  const [status, setStatus] = useState<WorkspaceStatus>("idle");
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [progressLabel, setProgressLabel] = useState<string>("");
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<ProcessOutcome | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  useEffect(() => {
    setDeviceProfile(detectDeviceProfile());
  }, []);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      registry.revokeAll();
    };
  }, [registry]);

  const effectiveMaxFiles = useMemo(() => {
    if (!multiple) return 1;
    return maxFiles ?? deviceProfile.maxBatchFiles;
  }, [multiple, maxFiles, deviceProfile.maxBatchFiles]);

  const revokeOutcomeUrls = useCallback(
    (targetOutcome: ProcessOutcome | null) => {
      if (!targetOutcome) return;
      for (const artifact of targetOutcome.artifacts) {
        registry.revoke(artifact.downloadUrl);
      }
    },
    [registry],
  );

  const handleReset = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    registry.revokeAll();
    setFiles([]);
    setOutcome(null);
    setProgressPercent(0);
    setProgressLabel("");
    setWarningMessage(null);
    setErrorMessage(null);
    setStatus("idle");
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    onFilesChanged?.([]);
  }, [registry, onFilesChanged]);

  const ingestFileList = useCallback(
    async (incoming: FileList | readonly File[]) => {
      const candidateFiles = Array.from(incoming);
      if (candidateFiles.length === 0) return;

      setErrorMessage(null);
      setWarningMessage(null);
      revokeOutcomeUrls(outcome);
      setOutcome(null);

      const combinedRaw = multiple
        ? [...files.map((item) => item.file), ...candidateFiles]
        : [candidateFiles[0]!];

      const limitCheck = validateBatchLimits(combinedRaw, deviceProfile, {
        maxFilesOverride: effectiveMaxFiles,
      });

      if (!limitCheck.allowed) {
        setErrorMessage(limitCheck.error ?? "File selection exceeds allowed limits.");
        if (files.length === 0) {
          setStatus("error");
        }
        return;
      }

      const validatedEntries: SelectedWorkspaceFile[] = [];
      for (const rawFile of candidateFiles) {
        const headerCheck = await validateFileHeader(rawFile, allowedKinds);
        if (!headerCheck.valid || !headerCheck.detectedKind) {
          for (const created of validatedEntries) {
            if (created.previewUrl) registry.revoke(created.previewUrl);
          }
          setErrorMessage(headerCheck.reason ?? `Invalid file format for "${rawFile.name}".`);
          if (files.length === 0) {
            setStatus("error");
          }
          return;
        }
        const previewUrl =
          enableImagePreviews && headerCheck.detectedKind !== "pdf"
            ? registry.create(rawFile)
            : undefined;
        validatedEntries.push({
          id: nextFileId(),
          file: rawFile,
          detectedKind: headerCheck.detectedKind,
          previewUrl,
        });
      }

      if (validateExtraOnUpload) {
        try {
          await validateExtraOnUpload(validatedEntries);
        } catch (err) {
          for (const created of validatedEntries) {
            if (created.previewUrl) registry.revoke(created.previewUrl);
          }
          setErrorMessage(err instanceof Error ? err.message : "File validation failed.");
          if (files.length === 0) {
            setStatus("error");
          }
          return;
        }
      }

      if (!multiple) {
        for (const existing of files) {
          if (existing.previewUrl) {
            registry.revoke(existing.previewUrl);
          }
        }
      }

      const nextFiles = multiple ? [...files, ...validatedEntries] : validatedEntries;
      setFiles(nextFiles);
      setWarningMessage(limitCheck.warning ?? null);
      setStatus("ready");
      setProgressPercent(0);
      setProgressLabel("");
      onFilesChanged?.(nextFiles);
    },
    [
      allowedKinds,
      deviceProfile,
      effectiveMaxFiles,
      enableImagePreviews,
      files,
      multiple,
      onFilesChanged,
      outcome,
      registry,
      revokeOutcomeUrls,
      validateExtraOnUpload,
    ],
  );

  const handleRemoveFile = useCallback(
    (id: string) => {
      const target = files.find((item) => item.id === id);
      if (target?.previewUrl) {
        registry.revoke(target.previewUrl);
      }
      revokeOutcomeUrls(outcome);
      setOutcome(null);

      const remaining = files.filter((item) => item.id !== id);
      setFiles(remaining);
      setErrorMessage(null);
      if (remaining.length === 0) {
        setWarningMessage(null);
        setStatus("idle");
      } else {
        const limitCheck = validateBatchLimits(
          remaining.map((item) => item.file),
          deviceProfile,
          { maxFilesOverride: effectiveMaxFiles },
        );
        setWarningMessage(limitCheck.warning ?? null);
        setStatus("ready");
      }
      onFilesChanged?.(remaining);
    },
    [deviceProfile, effectiveMaxFiles, files, onFilesChanged, outcome, registry, revokeOutcomeUrls],
  );

  const handleMoveFile = useCallback(
    (index: number, direction: -1 | 1) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= files.length) return;
      const reordered = [...files];
      const [moved] = reordered.splice(index, 1);
      if (!moved) return;
      reordered.splice(targetIndex, 0, moved);
      revokeOutcomeUrls(outcome);
      setOutcome(null);
      setFiles(reordered);
      if (status === "completed") {
        setStatus("ready");
      }
      onFilesChanged?.(reordered);
    },
    [files, onFilesChanged, outcome, revokeOutcomeUrls, status],
  );

  const handleCancel = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setProgressPercent(0);
    setProgressLabel("Cancelled");
    setStatus(files.length > 0 ? "cancelled" : "idle");
  }, [files.length]);

  const handleRun = useCallback(async () => {
    if (files.length === 0 || status === "processing") return;

    revokeOutcomeUrls(outcome);
    setOutcome(null);
    setErrorMessage(null);
    setProgressPercent(0);
    setProgressLabel("Starting local processing...");
    setStatus("processing");

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const sessionUrls: string[] = [];
    const registerUrl = (blob: Blob) => {
      const url = registry.create(blob);
      sessionUrls.push(url);
      return url;
    };

    try {
      const result = await onProcess({
        files,
        signal: controller.signal,
        onProgress: (percent, label) => {
          if (controller.signal.aborted) return;
          const clamped = Math.max(0, Math.min(100, Math.round(percent)));
          setProgressPercent(clamped);
          if (label !== undefined) {
            setProgressLabel(label);
          }
        },
        registerUrl,
      });

      if (controller.signal.aborted) {
        for (const url of sessionUrls) {
          registry.revoke(url);
        }
        return;
      }

      setOutcome(result);
      setProgressPercent(100);
      setProgressLabel("Done");
      setStatus("completed");
    } catch (err) {
      for (const url of sessionUrls) {
        registry.revoke(url);
      }
      if (controller.signal.aborted || (err instanceof Error && err.name === "AbortError")) {
        setStatus("cancelled");
        setProgressLabel("Cancelled");
        setProgressPercent(0);
        return;
      }
      const message =
        err instanceof Error && err.message
          ? err.message
          : "An unexpected error occurred while processing your file.";
      setErrorMessage(message);
      setStatus("error");
      setProgressPercent(0);
      setProgressLabel("");
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  }, [files, onProcess, outcome, registry, revokeOutcomeUrls, status]);

  const isProcessing = status === "processing";
  const formatBadges = allowedKinds.map((k) => `.${k.toUpperCase()}`);

  return (
    <div className="space-y-8">
      {/* Primary Application Workspace Card */}
      <section className="surface-elevated animate-enter overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        {/* Workspace Header */}
        <div className="workspace-header-atmosphere border-b border-[var(--border-subtle)] px-5 py-5 sm:px-7 sm:py-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <h1 className="text-2xl font-bold tracking-[-0.025em] text-[var(--ink-primary)] sm:text-[1.75rem]">
                {title}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-muted)] sm:text-[15px]">
                {description}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {formatBadges.map((ext) => (
                <span
                  key={ext}
                  className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--ink-muted)]"
                >
                  {ext}
                </span>
              ))}
              <span className="inline-flex items-center gap-1.5 rounded border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--status-success-ink)]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Local only
              </span>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-7">
          {/* Dropzone */}
          <div
            onDragOver={(event) => {
              event.preventDefault();
              if (!isProcessing) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setIsDragging(false);
              if (!isProcessing && event.dataTransfer.files.length > 0) {
                void ingestFileList(event.dataTransfer.files);
              }
            }}
            className={`rounded-lg border border-dashed p-6 text-center transition-all duration-200 sm:p-9 ${
              isDragging
                ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                : "border-[var(--border-strong)] bg-[var(--bg-subtle)] hover:border-[var(--accent-border)] hover:bg-[var(--bg-surface)]"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept={acceptAttribute}
              multiple={multiple}
              disabled={isProcessing}
              aria-label="Select files to process"
              className="sr-only"
              onChange={(event) => {
                if (event.target.files && event.target.files.length > 0) {
                  void ingestFileList(event.target.files);
                }
                event.target.value = "";
              }}
            />

            <div className="mx-auto flex max-w-md flex-col items-center">
              <div
                className={`mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl border transition-all duration-200 ${
                  isDragging
                    ? "scale-105 border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--accent-border)] bg-gradient-to-br from-blue-500/12 via-indigo-500/12 to-violet-500/15 text-[var(--accent)]"
                }`}
              >
                <Upload className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold text-[var(--ink-primary)] sm:text-base">
                {files.length > 0 && multiple
                  ? "Drop additional files here, or browse to add more"
                  : `Drag and drop ${multiple ? "files" : "a file"} here, or browse from your device`}
              </p>
              <p className="mt-1.5 text-xs text-[var(--ink-muted)] tabular-nums">
                Max {formatBytes(deviceProfile.maxSingleFileBytes, 0)} per file
                {multiple ? ` · Up to ${effectiveMaxFiles} files` : ""} ·{" "}
                {deviceProfile.isConstrained
                  ? "Mobile memory guardrails active"
                  : "Desktop limits active"}
              </p>

              <button
                type="button"
                disabled={isProcessing}
                onClick={() => inputRef.current?.click()}
                className="btn-brand-gradient mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              >
                Browse files
              </button>
            </div>
          </div>

          {/* Warning / Error / Cancel Banners */}
          {warningMessage && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2.5 rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-3 text-sm text-[var(--status-warning-ink)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{warningMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              data-testid="workspace-error"
              className="mt-4 flex items-start gap-2.5 rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm text-[var(--status-danger-ink)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {status === "cancelled" && !errorMessage && (
            <div
              role="status"
              className="mt-4 flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3 text-sm text-[var(--ink-secondary)]"
            >
              <span>Processing cancelled. Your files remain loaded if you want to try again.</span>
            </div>
          )}

          {/* Selected File Queue */}
          {files.length > 0 && (
            <div className="mt-6 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                <span>
                  Selected ({files.length} {files.length === 1 ? "file" : "files"})
                </span>
                <span className="font-mono tabular-nums">
                  {formatBytes(files.reduce((sum, item) => sum + item.file.size, 0))} total
                </span>
              </div>

              <ul className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                {files.map((item, idx) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-[var(--bg-subtle)]"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      {item.previewUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.previewUrl}
                          alt={item.file.name}
                          className="h-10 w-10 shrink-0 rounded-md border border-[var(--border-subtle)] object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-muted)]">
                          <FileText className="h-4 w-4" aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-medium text-[var(--ink-primary)]">
                            {item.file.name}
                          </span>
                          <span className="shrink-0 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink-muted)] uppercase">
                            {item.detectedKind}
                          </span>
                        </div>
                        {renderFileMeta && (
                          <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
                            {renderFileMeta(item)}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <span className="mr-2 font-mono text-xs text-[var(--ink-muted)] tabular-nums">
                        {formatBytes(item.file.size)}
                      </span>

                      {enableReorder && files.length > 1 && (
                        <>
                          <button
                            type="button"
                            disabled={isProcessing || idx === 0}
                            onClick={() => handleMoveFile(idx, -1)}
                            aria-label={`Move ${item.file.name} up`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            <ArrowUp className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={isProcessing || idx === files.length - 1}
                            onClick={() => handleMoveFile(idx, 1)}
                            aria-label={`Move ${item.file.name} down`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            <ArrowDown className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => handleRemoveFile(item.id)}
                        aria-label={`Remove ${item.file.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] transition-colors hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger-ink)] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Tool-Specific Settings Tray */}
          {files.length > 0 && renderSettings && (
            <div className="mt-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 sm:p-5">
              {renderSettings({ files, disabled: isProcessing })}
            </div>
          )}

          {/* Progress Indicator */}
          {isProcessing && (
            <div
              className="mt-5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] p-4"
              aria-live="polite"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[var(--ink-primary)]">
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" aria-hidden="true" />
                  {progressLabel || "Processing..."}
                </span>
                <span className="font-mono font-semibold tabular-nums">{progressPercent}%</span>
              </div>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPercent}
                className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-hover)]"
              >
                <div
                  className="animate-progress-bar h-full rounded-full transition-all duration-150"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}

          {/* Primary Action Controls */}
          {files.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {!isProcessing ? (
                <button
                  type="button"
                  disabled={actionDisabled}
                  onClick={() => void handleRun()}
                  className="btn-brand-gradient inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {actionLabel}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-md border border-[var(--status-danger-border)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--status-danger-ink)] transition-colors hover:bg-[var(--status-danger-bg)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  Cancel
                </button>
              )}

              <button
                type="button"
                disabled={isProcessing}
                onClick={handleReset}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {resetLabel}
              </button>
            </div>
          )}

          {/* Result & Download Area */}
          {status === "completed" && outcome && (
            <div className="mt-6 rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-success-ink)]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-semibold text-[var(--status-success-ink)]">
                    {resultHeading}
                  </h2>
                  {outcome.notice && (
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {outcome.notice}
                    </p>
                  )}
                </div>
              </div>

              {renderResultSummary && (
                <div className="mt-3.5">{renderResultSummary({ files, outcome })}</div>
              )}

              {outcome.artifacts.length > 0 && (
                <ul className="mt-4 space-y-2">
                  {outcome.artifacts.map((artifact) => {
                    const safeDownloadName = sanitizeFilename(artifact.filename);
                    return (
                      <li
                        key={artifact.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                            {safeDownloadName}
                          </p>
                          <p className="font-mono text-xs text-[var(--ink-muted)] tabular-nums">
                            {formatBytes(artifact.blob.size)}
                            {artifact.summaryLabel ? ` · ${artifact.summaryLabel}` : ""}
                          </p>
                        </div>

                        <a
                          href={artifact.downloadUrl}
                          download={safeDownloadName}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-[var(--btn-primary-bg)] px-3.5 py-2 text-xs font-medium text-[var(--btn-primary-text)] transition-colors hover:bg-[var(--btn-primary-hover)]"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          Download
                        </a>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {/* Privacy Footer Bar */}
          <div className="mt-6 flex items-start gap-2.5 border-t border-[var(--border-subtle)] pt-4 text-xs leading-relaxed text-[var(--ink-muted)]">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-success-ink)]"
              aria-hidden="true"
            />
            <p>{privacyNote}</p>
          </div>
        </div>
      </section>

      {/* Instructions + Supported Formats Grid */}
      {(instructions.length > 0 || overviewParagraph || supportedFormats || limitations.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-12">
          {instructions.length > 0 && (
            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 lg:col-span-5">
              <h2 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
                How to use {title}
              </h2>
              <ol className="mt-4 space-y-3">
                {instructions.map((step, index) => (
                  <li key={step} className="flex gap-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] font-mono text-xs font-semibold text-[var(--ink-muted)]">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {(overviewParagraph || supportedFormats || limitations.length > 0) && (
            <section
              className={`space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 ${
                instructions.length > 0 ? "lg:col-span-7" : "lg:col-span-12"
              }`}
            >
              <h2 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
                Supported Formats, Privacy &amp; Limitations
              </h2>
              {overviewParagraph && (
                <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {overviewParagraph}
                </p>
              )}
              {supportedFormats && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-sm">
                    <h3 className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                      Accepted Inputs
                    </h3>
                    <p className="mt-1 text-[var(--ink-primary)]">{supportedFormats.inputs}</p>
                  </div>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-sm">
                    <h3 className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                      Generated Output
                    </h3>
                    <p className="mt-1 text-[var(--ink-primary)]">{supportedFormats.outputs}</p>
                  </div>
                </div>
              )}
              {limitations.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-[var(--ink-primary)]">Known Limitations</h3>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                    {limitations.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* FAQ */}
      {faqs.length > 0 && (
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <h2 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
            Frequently Asked Questions
          </h2>
          <dl className="mt-4 divide-y divide-[var(--border-subtle)]">
            {faqs.map((faq) => (
              <div key={faq.question} className="py-4 first:pt-0 last:pb-0">
                <dt className="text-sm font-semibold text-[var(--ink-primary)]">{faq.question}</dt>
                <dd className="mt-1.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                  {faq.answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* Related Tools */}
      {relatedTools.length > 0 && (
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
              {allowedKinds.includes("pdf") ? "Related PDF Tools" : "Related Image Tools"}
            </h2>
            <Link
              href={allowedKinds.includes("pdf") ? "/pdf-tools/" : "/image-tools/"}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              {allowedKinds.includes("pdf") ? "Browse all PDF tools" : "Browse all Image tools"}
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {relatedTools.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="group flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">{tool.name}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                    {tool.description}
                  </p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)]">
                  Open tool
                  <ArrowRight
                    className="h-3 w-3 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
