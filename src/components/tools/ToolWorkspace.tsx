"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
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
          setErrorMessage(
            err instanceof Error ? err.message : "File validation failed.",
          );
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

  return (
    <div className="space-y-8">
      <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-7">
        <div className="mb-5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">{description}</p>
        </div>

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
          className={`rounded-lg border-2 border-dashed p-6 text-center transition-colors sm:p-8 ${
            isDragging
              ? "border-blue-600 bg-blue-50/70"
              : "border-slate-300 bg-slate-50/70 hover:border-slate-400"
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
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700">
              <Upload className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-medium text-slate-900">
              Drag and drop {multiple ? "files" : "a file"} here, or browse from your device
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Max {formatBytes(deviceProfile.maxSingleFileBytes, 0)} per file
              {multiple ? ` · Up to ${effectiveMaxFiles} files` : ""} ·{" "}
              {deviceProfile.isConstrained ? "Mobile memory guardrails active" : "Desktop limits active"}
            </p>

            <button
              type="button"
              disabled={isProcessing}
              onClick={() => inputRef.current?.click()}
              className="mt-4 inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Browse files
            </button>
          </div>
        </div>

        {/* Warning / Error / Cancel Banners */}
        {warningMessage && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>{warningMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            data-testid="workspace-error"
            className="mt-4 flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {status === "cancelled" && !errorMessage && (
          <div
            role="status"
            className="mt-4 flex items-center justify-between rounded-md border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-700"
          >
            <span>Processing cancelled. Your files remain loaded if you want to try again.</span>
          </div>
        )}

        {/* Selected File List */}
        {files.length > 0 && (
          <div className="mt-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 uppercase">
              <span>
                Selected ({files.length} {files.length === 1 ? "file" : "files"})
              </span>
              <span className="font-mono">
                {formatBytes(files.reduce((sum, item) => sum + item.file.size, 0))} total
              </span>
            </div>

            <ul className="divide-y divide-slate-200 rounded-md border border-slate-200 bg-white">
              {files.map((item, idx) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    {item.previewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        className="h-9 w-9 shrink-0 rounded border border-slate-200 object-cover"
                      />
                    ) : (
                      <FileText className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium text-slate-800">{item.file.name}</span>
                        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] uppercase text-slate-600">
                          {item.detectedKind}
                        </span>
                      </div>
                      {renderFileMeta && (
                        <div className="mt-0.5 text-xs text-slate-500">{renderFileMeta(item)}</div>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="mr-1.5 font-mono text-xs text-slate-500">
                      {formatBytes(item.file.size)}
                    </span>

                    {enableReorder && files.length > 1 && (
                      <>
                        <button
                          type="button"
                          disabled={isProcessing || idx === 0}
                          onClick={() => handleMoveFile(idx, -1)}
                          aria-label={`Move ${item.file.name} up`}
                          className="rounded p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <ArrowUp className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={isProcessing || idx === files.length - 1}
                          onClick={() => handleMoveFile(idx, 1)}
                          aria-label={`Move ${item.file.name} down`}
                          className="rounded p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-30"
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
                      className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Tool-Specific Settings Slot */}
        {files.length > 0 && renderSettings && (
          <div className="mt-5 rounded-md border border-slate-200 bg-slate-50/70 p-4">
            {renderSettings({ files, disabled: isProcessing })}
          </div>
        )}

        {/* Progress Indicator */}
        {isProcessing && (
          <div className="mt-5 space-y-2" aria-live="polite">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span className="flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-700" aria-hidden="true" />
                {progressLabel || "Processing..."}
              </span>
              <span className="font-mono">{progressPercent}%</span>
            </div>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progressPercent}
              className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
            >
              <div
                className="h-full bg-blue-700 transition-all duration-150"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Primary Action Controls */}
        {files.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {!isProcessing ? (
              <button
                type="button"
                disabled={actionDisabled}
                onClick={() => void handleRun()}
                className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {actionLabel}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center gap-2 rounded-md border border-red-300 bg-white px-4 py-2.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                Cancel
              </button>
            )}

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset
            </button>
          </div>
        )}

        {/* Result & Download Area */}
        {status === "completed" && outcome && (
          <div className="mt-6 rounded-md border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-semibold text-emerald-950">Processing complete</h2>
                {outcome.notice && (
                  <p className="mt-1 text-xs text-emerald-900">{outcome.notice}</p>
                )}
              </div>
            </div>

            {renderResultSummary && (
              <div className="mt-3">{renderResultSummary({ files, outcome })}</div>
            )}

            <ul className="mt-4 space-y-2">
              {outcome.artifacts.map((artifact) => {
                const safeDownloadName = sanitizeFilename(artifact.filename);
                return (
                  <li
                    key={artifact.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-200 bg-white px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {safeDownloadName}
                      </p>
                      <p className="font-mono text-xs text-slate-500">
                        {formatBytes(artifact.blob.size)}
                        {artifact.summaryLabel ? ` · ${artifact.summaryLabel}` : ""}
                      </p>
                    </div>

                    <a
                      href={artifact.downloadUrl}
                      download={safeDownloadName}
                      className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Download
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Privacy Notice */}
        <div className="mt-6 flex items-start gap-2.5 border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-600">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <p>{privacyNote}</p>
        </div>
      </section>

      {/* Instructions */}
      {instructions.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-slate-900">How to use {title}</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
            {instructions.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
      )}

      {/* Technical Details, Supported Formats & Limitations */}
      {(overviewParagraph || supportedFormats || limitations.length > 0) && (
        <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-slate-900">
            Supported Formats, Privacy &amp; Limitations
          </h2>
          {overviewParagraph && (
            <p className="text-sm leading-relaxed text-slate-700">{overviewParagraph}</p>
          )}
          {supportedFormats && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5 text-sm">
                <h3 className="text-xs font-semibold tracking-wider text-slate-600 uppercase">
                  Accepted Inputs
                </h3>
                <p className="mt-1 text-slate-800">{supportedFormats.inputs}</p>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5 text-sm">
                <h3 className="text-xs font-semibold tracking-wider text-slate-600 uppercase">
                  Generated Output
                </h3>
                <p className="mt-1 text-slate-800">{supportedFormats.outputs}</p>
              </div>
            </div>
          )}
          {limitations.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Known Limitations</h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
                {limitations.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* FAQ */}
      {faqs.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-slate-900">Frequently Asked Questions</h2>
          <dl className="mt-4 divide-y divide-slate-200">
            {faqs.map((faq) => (
              <div key={faq.question} className="py-3.5 first:pt-0 last:pb-0">
                <dt className="text-sm font-semibold text-slate-900">{faq.question}</dt>
                <dd className="mt-1.5 text-sm leading-relaxed text-slate-600">{faq.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* Related Tools */}
      {relatedTools.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-slate-900">Related PDF Tools</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {relatedTools.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5 transition-colors hover:border-blue-300 hover:bg-blue-50/40"
              >
                <p className="text-sm font-semibold text-slate-900">{tool.name}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{tool.description}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
