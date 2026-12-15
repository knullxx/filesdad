import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, "..");

const sourceWorker = path.join(root, "node_modules", "pdfjs-dist", "build", "pdf.worker.min.mjs");
const targetDir = path.join(root, "public", "workers");
const targetWorker = path.join(targetDir, "pdf.worker.min.mjs");

if (!fs.existsSync(sourceWorker)) {
  throw new Error(`PDF.js worker not found at ${sourceWorker}. Run npm install first.`);
}

fs.mkdirSync(targetDir, { recursive: true });
fs.copyFileSync(sourceWorker, targetWorker);
const stat = fs.statSync(targetWorker);
console.log(`Synced PDF.js worker to ${targetWorker} (${stat.size} bytes)`);
