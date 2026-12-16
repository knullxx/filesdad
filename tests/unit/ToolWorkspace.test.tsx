import fs from "node:fs";
import path from "node:path";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToolWorkspace, type ProcessContext } from "@/components/tools/ToolWorkspace";
import { ObjectUrlRegistry } from "@/lib/files/objectUrlRegistry";

const fixturesDir = path.resolve(__dirname, "../fixtures/generated");

function makeFile(filename: string, mime = "application/pdf"): File {
  const buf = fs.readFileSync(path.join(fixturesDir, filename));
  return new File([buf], filename, { type: mime });
}

describe("ToolWorkspace foundation", () => {
  let urlCounter = 0;

  beforeEach(() => {
    urlCounter = 0;
    vi.spyOn(URL, "createObjectURL").mockImplementation(() => `blob:test-${++urlCounter}`);
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates magic bytes, rejects corrupted/empty files, and accepts valid PDF", async () => {
    const user = userEvent.setup();
    const onProcess = vi.fn(async ({ files, registerUrl }: ProcessContext) => {
      const blob = new Blob([await files[0]!.file.arrayBuffer()], { type: "application/pdf" });
      return {
        artifacts: [
          {
            id: "out-1",
            filename: "out.pdf",
            blob,
            downloadUrl: registerUrl(blob),
          },
        ],
      };
    });

    render(
      <ToolWorkspace
        title="Test PDF Tool"
        description="Foundation test"
        acceptAttribute=".pdf,application/pdf"
        allowedKinds={["pdf"]}
        actionLabel="Run Tool"
        onProcess={onProcess}
      />,
    );

    const input = screen.getByLabelText("Select files to process") as HTMLInputElement;

    await user.upload(input, makeFile("corrupted-header.pdf"));
    expect(await screen.findByRole("alert")).toHaveTextContent(/valid PDF file signature/i);

    await user.upload(input, makeFile("empty.pdf"));
    expect(await screen.findByRole("alert")).toHaveTextContent(/empty \(0 bytes\)/i);

    await user.upload(input, makeFile("valid-single.pdf"));
    expect(await screen.findByText("valid-single.pdf")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Run Tool" }));
    expect(await screen.findByText("Processing complete")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /download/i })).toHaveAttribute("download", "out.pdf");
  });

  it("supports deterministic cancellation within 500ms and revokes ObjectURLs on reset/unmount", async () => {
    const user = userEvent.setup();
    const registry = new ObjectUrlRegistry();

    const onProcess = vi.fn(
      ({ signal, registerUrl, onProgress }: ProcessContext) =>
        new Promise<{ artifacts: { id: string; filename: string; blob: Blob; downloadUrl: string }[] }>(
          (resolve, reject) => {
            onProgress(25, "Working...");
            const blob = new Blob(["temp"], { type: "application/pdf" });
            const url = registerUrl(blob);

            signal.addEventListener("abort", () => {
              const err = new Error("Aborted");
              err.name = "AbortError";
              reject(err);
            });

            // Never resolves unless aborted during cancellation test
            setTimeout(() => {
              resolve({
                artifacts: [{ id: "1", filename: "done.pdf", blob, downloadUrl: url }],
              });
            }, 5000);
          },
        ),
    );

    const { unmount } = render(
      <ToolWorkspace
        title="Cancellable PDF Tool"
        description="Cancel test"
        acceptAttribute=".pdf"
        allowedKinds={["pdf"]}
        actionLabel="Start Process"
        urlRegistry={registry}
        onProcess={onProcess}
      />,
    );

    const input = screen.getByLabelText("Select files to process") as HTMLInputElement;
    await user.upload(input, makeFile("valid-single.pdf"));
    const startButton = await screen.findByRole("button", { name: "Start Process" });
    await user.click(startButton);

    const cancelButton = await screen.findByRole("button", { name: /cancel/i });
    const startedCancel = performance.now();
    await user.click(cancelButton);

    await waitFor(() => {
      expect(screen.getByText(/Processing cancelled/i)).toBeInTheDocument();
    });
    expect(performance.now() - startedCancel).toBeLessThan(500);
    expect(registry.getStats().active).toBe(0);
    expect(registry.getStats().revoked).toBe(registry.getStats().created);

    await user.click(screen.getByRole("button", { name: /reset/i }));
    expect(screen.queryByText("valid-single.pdf")).not.toBeInTheDocument();
    unmount();
    expect(registry.getStats().active).toBe(0);
  });
});
