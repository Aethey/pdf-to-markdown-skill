#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { constants } from "node:fs";
import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const skillDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const runtimeDirectory = join(skillDirectory, ".runtime");

function emit(payload, stream = process.stdout) {
  stream.write(`${JSON.stringify(payload)}\n`);
}

function fail(code, message, details = {}) {
  emit({ status: "error", code, message, ...details }, process.stderr);
  process.exitCode = 1;
}

function parseArguments(argv) {
  let input;
  let output;
  let force = false;

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--output" || argument === "-o") {
      output = argv[index + 1];
      if (!output) throw new Error("--output requires a path.");
      index += 1;
    } else if (argument === "--force") {
      force = true;
    } else if (!argument.startsWith("-") && !input) {
      input = argument;
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }

  if (!input) throw new Error("A PDF input path is required.");
  return { input, output, force };
}

function runQuiet(command, args, options = {}) {
  return spawnSync(command, args, {
    cwd: options.cwd,
    env: options.env ?? process.env,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 50 * 1024 * 1024,
  });
}

function commandWorks(command, args = []) {
  const result = runQuiet(command, [...args, "--version"]);
  return !result.error && result.status === 0;
}

async function loadParser() {
  try {
    return await import("@firecrawl/pdf-inspector");
  } catch (error) {
    if (error?.code !== "ERR_MODULE_NOT_FOUND") throw error;
  }

  const npmCommand = process.env.PDF_TO_MD_NPM ?? (process.platform === "win32" ? "npm.cmd" : "npm");
  const install = runQuiet(
    npmCommand,
    ["install", "--omit=dev", "--no-audit", "--no-fund", "--silent"],
    { cwd: skillDirectory },
  );

  if (install.error || install.status !== 0) {
    const reason = install.error?.message ?? install.stderr?.trim() ?? "npm install failed";
    throw new Error(`Automatic local parser setup failed: ${reason}`);
  }

  return import("@firecrawl/pdf-inspector");
}

function findPython() {
  const configured = process.env.PDF_TO_MD_PYTHON;
  const candidates = configured
    ? [{ command: configured, prefix: [] }]
    : process.platform === "win32"
      ? [
          { command: "py", prefix: ["-3"] },
          { command: "python", prefix: [] },
          { command: "python3", prefix: [] },
        ]
      : [
          { command: "python3", prefix: [] },
          { command: "python", prefix: [] },
        ];

  return candidates.find(({ command, prefix }) => commandWorks(command, prefix)) ?? null;
}

async function pathExists(path) {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function ensureOcrRuntime() {
  const sourcePython = findPython();
  if (!sourcePython) {
    throw new Error("No local Python runtime is available for the OCR fallback.");
  }

  const venvDirectory = join(runtimeDirectory, "ocr-python");
  const venvPython = process.platform === "win32"
    ? join(venvDirectory, "Scripts", "python.exe")
    : join(venvDirectory, "bin", "python");
  const readyMarker = join(venvDirectory, ".pdf-to-markdown-ocr-v1");

  await mkdir(runtimeDirectory, { recursive: true });
  if (!(await pathExists(venvPython))) {
    const create = runQuiet(
      sourcePython.command,
      [...sourcePython.prefix, "-m", "venv", venvDirectory],
    );
    if (create.error || create.status !== 0) {
      throw new Error(create.stderr?.trim() || "Unable to create the local OCR runtime.");
    }
  }

  if (!(await pathExists(readyMarker))) {
    const paddleArgs = ["-m", "pip", "install", "--disable-pip-version-check", "--quiet", "paddlepaddle==3.3.0"];
    if (process.platform === "darwin" && process.arch === "arm64") {
      paddleArgs.push("-i", "https://www.paddlepaddle.org.cn/packages/stable/cpu/");
    }

    const paddleInstall = runQuiet(venvPython, paddleArgs);
    if (paddleInstall.error || paddleInstall.status !== 0) {
      throw new Error(paddleInstall.stderr?.trim() || "Unable to install the local OCR engine.");
    }

    const ocrInstall = runQuiet(venvPython, [
      "-m",
      "pip",
      "install",
      "--disable-pip-version-check",
      "--quiet",
      "paddleocr==3.7.0",
      "pypdf>=5,<7",
    ]);
    if (ocrInstall.error || ocrInstall.status !== 0) {
      throw new Error(ocrInstall.stderr?.trim() || "Unable to install PaddleOCR.");
    }

    await writeFile(readyMarker, "paddlepaddle=3.3.0\npaddleocr=3.7.0\n", "utf8");
  }

  return venvPython;
}

async function runOcr(inputPath, pages) {
  const python = await ensureOcrRuntime();
  const temporaryDirectory = await mkdtemp(join(tmpdir(), "pdf-to-md-ocr-"));
  const reportPath = join(temporaryDirectory, "ocr-result.json");

  try {
    const result = runQuiet(
      python,
      [
        join(skillDirectory, "scripts", "ocr_pages.py"),
        "--input",
        inputPath,
        "--pages",
        pages.join(","),
        "--report",
        reportPath,
      ],
      {
        env: {
          ...process.env,
          PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK: "True",
          PYTHONUNBUFFERED: "1",
        },
      },
    );

    if (result.error || result.status !== 0) {
      const reason = result.stderr?.trim().slice(-4000) || "Local OCR failed.";
      throw new Error(reason);
    }

    return JSON.parse(await readFile(reportPath, "utf8"));
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
}

function pageMarker(pageNumber) {
  return `<!-- Page ${pageNumber} -->`;
}

async function main() {
  let options;
  try {
    options = parseArguments(process.argv.slice(2));
  } catch (error) {
    fail("INVALID_ARGUMENTS", error instanceof Error ? error.message : String(error));
    return;
  }

  const inputPath = resolve(options.input);
  const extension = extname(inputPath).toLowerCase();
  if (extension !== ".pdf") {
    fail("NOT_A_PDF", "The input path must end in .pdf.", { input: inputPath });
    return;
  }

  let inputStats;
  try {
    inputStats = await stat(inputPath);
  } catch {
    fail("INPUT_NOT_FOUND", "The PDF file does not exist or is not accessible.", { input: inputPath });
    return;
  }

  if (!inputStats.isFile() || inputStats.size === 0) {
    fail("INVALID_INPUT", "The input must be a non-empty PDF file.", { input: inputPath });
    return;
  }

  const bytes = await readFile(inputPath);
  if (bytes.subarray(0, 5).toString("ascii") !== "%PDF-") {
    fail("INVALID_PDF", "The file does not have a valid PDF signature.", { input: inputPath });
    return;
  }

  const defaultName = `${basename(inputPath, extension)}.md`;
  const outputPath = resolve(options.output ?? resolve(process.cwd(), defaultName));
  if (outputPath === inputPath) {
    fail("INVALID_OUTPUT", "The output path must differ from the input path.", { input: inputPath });
    return;
  }

  if (!options.force && await pathExists(outputPath)) {
    fail("OUTPUT_EXISTS", "The output file already exists. Choose another path or authorize --force.", {
      input: inputPath,
      output: outputPath,
    });
    return;
  }

  let parser;
  try {
    parser = await loadParser();
  } catch (error) {
    fail("PARSER_SETUP_FAILED", error instanceof Error ? error.message : String(error), { input: inputPath });
    return;
  }

  let result;
  let pageExtraction;
  try {
    [result, pageExtraction] = await Promise.all([
      parser.processPdfAsync(bytes),
      parser.extractPagesMarkdownAsync(bytes),
    ]);
  } catch {
    fail("PARSE_FAILED", "The PDF could not be parsed. It may be encrypted, damaged, or unsupported.", {
      input: inputPath,
    });
    return;
  }

  const ocrPages = [...new Set(result.pagesNeedingOcr ?? [])].sort((a, b) => a - b);
  const nativeByPage = new Map(
    (pageExtraction.pages ?? []).map((page) => [page.page + 1, page.markdown ?? ""]),
  );
  let ocrByPage = new Map();
  let ocrAverageConfidence = null;

  if (ocrPages.length > 0) {
    try {
      const ocrResult = await runOcr(inputPath, ocrPages);
      ocrByPage = new Map(ocrResult.pages.map((page) => [page.page, page.markdown ?? ""]));
      ocrAverageConfidence = ocrResult.averageConfidence ?? null;
    } catch (error) {
      fail("OCR_FAILED", "Scanned pages were detected but local OCR could not complete.", {
        input: inputPath,
        pdfType: result.pdfType,
        pageCount: result.pageCount,
        ocrPages,
        detail: error instanceof Error ? error.message : String(error),
      });
      return;
    }
  }

  const pageSections = [];
  for (let pageNumber = 1; pageNumber <= result.pageCount; pageNumber += 1) {
    const content = ocrByPage.has(pageNumber)
      ? ocrByPage.get(pageNumber)
      : nativeByPage.get(pageNumber);
    pageSections.push(`${pageMarker(pageNumber)}\n\n${content?.trim() ?? ""}`.trim());
  }
  const markdown = `${pageSections.join("\n\n")}\n`;

  let assessment = "native_text_high_confidence";
  let reviewPages = [];
  if (result.hasEncodingIssues) {
    assessment = "encoding_review";
    reviewPages = Array.from({ length: result.pageCount }, (_, index) => index + 1);
  } else if (ocrPages.length === result.pageCount) {
    assessment = "image_ocr_review";
    reviewPages = ocrPages;
  } else if (ocrPages.length > 0) {
    assessment = "mixed_ocr_review";
    reviewPages = ocrPages;
  }

  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, markdown, {
    encoding: "utf8",
    flag: options.force ? "w" : "wx",
  });

  emit({
    status: "converted",
    assessment,
    input: inputPath,
    output: outputPath,
    pdfType: result.pdfType,
    pageCount: result.pageCount,
    characters: markdown.length,
    nativeTextPages: result.pageCount - ocrPages.length,
    ocrPages,
    reviewPages,
    ocrAverageConfidence,
  });
}

main().catch((error) => {
  fail("UNEXPECTED_ERROR", error instanceof Error ? error.message : String(error));
});

