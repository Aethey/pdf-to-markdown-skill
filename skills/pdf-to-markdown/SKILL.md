---
name: pdf-to-markdown
description: Convert an uploaded or local PDF into a Markdown file with local native-text extraction and automatic OCR fallback for scanned pages, without placing the PDF body in model context. Use when a user attaches a PDF and asks to convert, parse, extract, or save it as Markdown, or wants Markdown prepared for later analysis. This skill performs conversion only; do not summarize or analyze the generated Markdown unless the user also asks.
---

# PDF to Markdown

Convert the user's PDF locally and write the complete result directly to a `.md` file. Use native text whenever available and OCR only for pages that require it.

## Convert

1. Resolve the exact local path of the uploaded or referenced PDF.
2. Choose an output path in the current workspace unless the user specifies one. Preserve the PDF base name and replace `.pdf` with `.md`.
3. Run:

   ```bash
   node <skill-directory>/scripts/convert.mjs <input.pdf> --output <output.md>
   ```

   Quote every path. Do not read the PDF with a model-facing file tool before conversion. Do not redirect or print the generated Markdown to the terminal.
4. Read only the compact JSON status emitted by the script. Do not open the generated Markdown unless the user asks to inspect, summarize, search, or analyze it.
5. Return the Markdown file and explain the result in the user's language:
   - `native_text_high_confidence`: say the PDF has a complete native text layer, so the text was extracted directly and accuracy should be high.
   - `mixed_ocr_review`: say native-text pages were extracted directly, while the listed image/scanned pages used OCR and should be checked carefully.
   - `image_ocr_review`: say the PDF is scanned or image-based, OCR was used, and names, dates, amounts, symbols, and tables should be checked carefully.
   - `encoding_review`: say a text layer exists but encoding problems were detected, so the result needs review.

Never promise perfect accuracy. Distinguish high-confidence direct extraction from OCR-derived content.

## Runtime handling

Let the scripts prepare their pinned local parser and OCR dependencies automatically when first required. Do not instruct the user to install Node.js, npm, Python, Rust, PaddleOCR, or `pdf-inspector` manually.

Prefer an available `node` executable. If it is unavailable, locate the host application's bundled Node runtime through the available workspace dependency resolver. The converter locates Python automatically for OCR; when the host provides a bundled Python runtime, expose it through `PDF_TO_MD_PYTHON` before running the converter.

If sandbox or network policy blocks automatic dependency or model preparation, rerun the conversion with the required approval instead of handing setup commands to the user.

## Output rules

- Write Markdown to disk; never emit the Markdown body to stdout or stderr.
- Emit only compact metadata: status, assessment, paths, PDF type, page count, character count, OCR pages, review pages, and OCR confidence.
- Keep processing local. Do not call an LLM, hosted OCR service, analytics service, or document API.
- Never overwrite an existing output path unless the user authorizes replacement and `--force` is passed.
- Use `pdf-inspector` for native-text pages and PaddleOCR only for scanned or image-only pages.
