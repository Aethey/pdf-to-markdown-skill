#!/usr/bin/env python3

import argparse
import json
import os
import tempfile
from pathlib import Path

os.environ.setdefault("PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK", "True")
os.environ.setdefault("FLAGS_log_level", "3")

from paddleocr import PaddleOCR
from pypdf import PdfReader, PdfWriter


def parse_args():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True)
    parser.add_argument("--pages", required=True)
    parser.add_argument("--report", required=True)
    return parser.parse_args()


def normalize_result(result):
    payload = result.json
    if callable(payload):
        payload = payload()
    if not isinstance(payload, dict):
        return {}, [], []
    data = payload.get("res", payload)
    texts = [str(text).strip() for text in data.get("rec_texts", []) if str(text).strip()]
    scores = [float(score) for score in data.get("rec_scores", [])]
    return data, texts, scores


def markdown_from_lines(lines):
    if not lines:
        return "<!-- OCR produced no readable text on this page. -->"
    return "  \n".join(lines)


def main():
    args = parse_args()
    requested_pages = [int(value) for value in args.pages.split(",") if value.strip()]
    reader = PdfReader(args.input)

    for page in requested_pages:
        if page < 1 or page > len(reader.pages):
            raise ValueError(f"OCR page {page} is outside the PDF page range")

    ocr = PaddleOCR(
        ocr_version="PP-OCRv6",
        use_doc_orientation_classify=True,
        use_doc_unwarping=False,
        use_textline_orientation=True,
        device="cpu",
    )

    pages = []
    all_scores = []
    with tempfile.TemporaryDirectory(prefix="pdf-to-md-pages-") as temp_dir:
        temp_path = Path(temp_dir)
        for page_number in requested_pages:
            single_page_pdf = temp_path / f"page-{page_number}.pdf"
            writer = PdfWriter()
            writer.add_page(reader.pages[page_number - 1])
            with single_page_pdf.open("wb") as handle:
                writer.write(handle)

            page_lines = []
            page_scores = []
            for result in ocr.predict(str(single_page_pdf)):
                _, texts, scores = normalize_result(result)
                page_lines.extend(texts)
                page_scores.extend(scores)

            all_scores.extend(page_scores)
            pages.append(
                {
                    "page": page_number,
                    "markdown": markdown_from_lines(page_lines),
                    "confidence": (
                        sum(page_scores) / len(page_scores) if page_scores else None
                    ),
                }
            )

    report = {
        "pages": pages,
        "averageConfidence": (
            sum(all_scores) / len(all_scores) if all_scores else None
        ),
    }
    report_path = Path(args.report)
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()

