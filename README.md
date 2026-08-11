# PDF to Markdown Skill

[English](#english) | [简体中文](#简体中文) | [日本語](#日本語)

---

## English

A local, token-efficient agent Skill that converts PDF files into Markdown. It extracts native PDF text directly and automatically applies OCR only to scanned or image-only pages.

### Why this Skill

Asking an AI model to read an entire PDF can consume a large amount of context. This Skill keeps the conversion pipeline local:

```text
PDF → native text detection → selective OCR → Markdown file
                                      ↓
                         compact quality report to AI
```

The generated Markdown is written directly to disk. The AI receives only compact metadata unless you explicitly ask it to read, search, summarize, or analyze the document.

### Features

- Converts uploaded or local PDFs to Markdown.
- Uses [`pdf-inspector`](https://github.com/firecrawl/pdf-inspector) for native text extraction.
- Uses [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) only for pages that need OCR.
- Handles text-based, scanned, image-based, and mixed PDFs.
- Reports which pages were OCR-processed and need careful review.
- Runs locally without an LLM, hosted OCR service, or document API.
- Prepares its pinned parser and OCR dependencies automatically when first needed.
- Never overwrites an existing Markdown file without explicit authorization.

### Install

In Codex, ask the built-in Skill installer to install this repository:

```text
Use $skill-installer to install the pdf-to-markdown Skill from:
https://github.com/Aethey/pdf-to-markdown/tree/main/skills/pdf-to-markdown
```

The Skill becomes available on the next turn. Users do not need to clone `pdf-inspector` or manually configure the OCR pipeline. The first conversion may request network or sandbox approval while the local runtime is prepared.

### Use

Attach a PDF or provide its local path, then invoke the Skill:

```text
$pdf-to-markdown Convert this PDF to Markdown.
Do not read or summarize the document body. Return only the output path and quality report.
```

In the ChatGPT desktop app, select the Skill with `@pdf-to-markdown` instead.

### Accuracy Report

| Result | Meaning |
| --- | --- |
| Native text, high confidence | The PDF contains a complete text layer and was extracted directly. |
| Mixed PDF, review OCR pages | Native-text pages were extracted directly; listed pages used OCR. |
| Scanned/image PDF, review required | OCR was used throughout; check names, dates, amounts, symbols, and tables. |
| Encoding review | A text layer exists, but encoding problems were detected. |

No PDF conversion tool can promise perfect accuracy. OCR quality depends on scan resolution, rotation, handwriting, typography, language, and table complexity.

### Token Usage and Privacy

Local PDF parsing and OCR do not consume model tokens. Skill selection, instructions, and the compact result report use a small amount of context. Reading or summarizing the generated Markdown consumes tokens normally.

For the lowest token usage, include:

```text
Only convert the PDF. Do not open, read, or summarize the generated Markdown.
```

The converter itself does not send PDF content to an LLM, hosted OCR provider, analytics service, or document API. File attachment and workspace handling are still governed by the host application and the user's environment.

---

## 简体中文

这是一个在本地运行、节省上下文 Token 的 PDF 转 Markdown Skill。它优先直接提取 PDF 的原生文字层，只对扫描页或纯图片页自动使用 OCR。

### 为什么使用这个 Skill

直接让 AI 阅读整份 PDF 可能占用大量上下文。这个 Skill 将转换过程放在本地完成：

```text
PDF → 检测原生文字层 → 必要页面使用 OCR → 保存 Markdown
                                              ↓
                                  仅向 AI 返回简短质量报告
```

生成的 Markdown 会直接写入本地文件。除非用户明确要求阅读、搜索、总结或分析，否则 AI 不会加载正文。

### 功能

- 将上传的 PDF 或本地 PDF 转换为 Markdown。
- 使用 `pdf-inspector` 提取原生文字。
- 只对需要识别的页面使用 PaddleOCR。
- 支持文字型、扫描型、图片型和混合型 PDF。
- 告诉用户哪些页面使用了 OCR、需要重点检查。
- 不调用 LLM、云端 OCR 或文档 API 处理正文。
- 首次需要时自动准备固定版本的解析和 OCR 运行环境。
- 未经用户授权不会覆盖已有 Markdown 文件。

### 安装

在 Codex 中输入：

```text
使用 $skill-installer 安装这个 pdf-to-markdown Skill：
https://github.com/Aethey/pdf-to-markdown/tree/main/skills/pdf-to-markdown
```

安装完成后，从下一轮对话开始即可使用。用户不需要手动下载 `pdf-inspector`，也不需要自己配置 OCR。首次转换准备本地运行环境时，可能需要允许网络访问或沙盒权限。

### 使用

上传 PDF 或提供本地文件路径，然后输入：

```text
$pdf-to-markdown 把这个 PDF 转换成 Markdown。
不要读取或总结正文，只返回输出路径和质量报告。
```

在 ChatGPT 桌面版中使用 `@pdf-to-markdown` 选择该 Skill。

### 准确度说明

| 转换结果 | 含义 |
| --- | --- |
| 原生文字，高可信度 | PDF 有完整文字层，内容为直接提取。 |
| 混合 PDF，需要检查 OCR 页面 | 文字页直接提取，列出的扫描页使用 OCR。 |
| 扫描件或图片 PDF，需要检查 | 整份或大部分内容来自 OCR，应检查姓名、日期、金额、符号和表格。 |
| 编码异常，需要检查 | PDF 存在文字层，但检测到了字体或编码问题。 |

任何 PDF 转换工具都无法保证百分之百准确。OCR 结果会受到扫描清晰度、旋转、手写内容、字体、语言和表格复杂度影响。

### Token 与隐私

本地 PDF 解析和 OCR 本身不消耗模型 Token。Skill 调用、执行指令和简短报告只占用少量上下文；如果要求 AI 阅读或总结生成的 Markdown，则会正常消耗 Token。

最节省 Token 的提示词：

```text
只转换 PDF，不要打开、读取或总结生成的 Markdown。
```

转换程序本身不会把 PDF 正文发送给 LLM、云端 OCR、统计服务或文档 API。文件上传和工作区的处理方式仍取决于用户使用的宿主应用及其环境。

---

## 日本語

PDFをMarkdownへ変換する、ローカル実行型でトークン効率の高いエージェントSkillです。PDF内のテキストレイヤーを優先して直接抽出し、スキャン画像のみのページにだけOCRを自動適用します。

### このSkillを使う理由

AIにPDF全体を直接読ませると、多くのコンテキストを消費する場合があります。このSkillでは変換処理をローカルで実行します。

```text
PDF → テキストレイヤー判定 → 必要なページのみOCR → Markdown保存
                                                   ↓
                                      AIには短い品質レポートのみ返却
```

生成されたMarkdownはローカルファイルへ直接保存されます。ユーザーが明示的に検索、要約、分析を依頼しない限り、AIは本文を読み込みません。

### 主な機能

- アップロード済み、またはローカルにあるPDFをMarkdownへ変換。
- `pdf-inspector`でPDFのテキストレイヤーを直接抽出。
- OCRが必要なページにだけPaddleOCRを使用。
- テキストPDF、スキャンPDF、画像PDF、混在PDFに対応。
- OCRを使用したページと、確認が必要なページを報告。
- LLM、クラウドOCR、外部ドキュメントAPIを使わずローカルで処理。
- 初回実行時に必要な解析・OCR環境を自動準備。
- 明示的な許可なしに既存のMarkdownファイルを上書きしない。

### インストール

Codexで次のように依頼します。

```text
$skill-installer を使って、次の場所から pdf-to-markdown Skillをインストールしてください：
https://github.com/Aethey/pdf-to-markdown/tree/main/skills/pdf-to-markdown
```

インストール後、次のターンから利用できます。ユーザーが`pdf-inspector`を手動でダウンロードしたり、OCR環境を自分で設定したりする必要はありません。初回変換時のローカル環境準備では、ネットワークまたはサンドボックスの許可を求められる場合があります。

### 使い方

PDFを添付するかローカルパスを指定して、次のように入力します。

```text
$pdf-to-markdown このPDFをMarkdownに変換してください。
本文の読み込みや要約は行わず、出力先と品質レポートだけを返してください。
```

ChatGPTデスクトップアプリでは、`@pdf-to-markdown`でSkillを選択します。

### 精度レポート

| 変換結果 | 意味 |
| --- | --- |
| ネイティブテキスト・高信頼度 | 完全なテキストレイヤーがあり、内容を直接抽出しました。 |
| 混在PDF・OCRページを要確認 | テキストページは直接抽出し、表示されたページにOCRを使用しました。 |
| スキャン／画像PDF・要確認 | OCRを使用したため、氏名、日付、金額、記号、表を確認してください。 |
| エンコード異常・要確認 | テキストレイヤーはありますが、文字コードの問題を検出しました。 |

PDF変換で完全な精度を保証することはできません。OCR精度は、解像度、傾き、手書き文字、書体、言語、表の複雑さなどに影響されます。

### トークン使用量とプライバシー

ローカルでのPDF解析とOCR自体は、モデルのトークンを消費しません。Skillの選択、実行指示、短い品質レポートには少量のコンテキストを使用します。生成されたMarkdownの読み込みや要約を依頼した場合は、通常どおりトークンを消費します。

トークン消費を最小限にするには、次の指示を追加してください。

```text
PDFの変換だけを行い、生成したMarkdownを開いたり、読んだり、要約したりしないでください。
```

変換プログラム自体がPDF本文をLLM、クラウドOCR、分析サービス、外部ドキュメントAPIへ送信することはありません。ファイル添付やワークスペースの取り扱いは、利用するホストアプリケーションとユーザー環境の設定に従います。

---

## Repository Structure / 仓库结构 / リポジトリ構成

```text
pdf-to-markdown/
├── README.md
└── skills/
    └── pdf-to-markdown/
        ├── SKILL.md
        ├── agents/
        │   └── openai.yaml
        ├── scripts/
        │   ├── convert.mjs
        │   └── ocr_pages.py
        ├── package.json
        └── package-lock.json
```

