# EAW - ActivityWatch Export Tool

A configurable ActivityWatch data export tool with pipeline processing and
multiple output formats.

## Features

- Pipeline Architecture: Modular steps where each step can be independently
  configured.
- Multiple Output Formats: Supports Markdown, JSON, and Plain Text.
- Flexible Configuration: YAML-based configuration with support for local and
  global settings.
- Intelligent Filtering: Application filtering, title cleaning, and
  noise/thrashing reduction.
- Data Aggregation: Automatically merges consecutive events and generates
  application usage summaries.

## Installation

```bash
# Clone the repository
git clone <repo-url>
cd eaw

# Install globally using Deno
deno task bundle
deno task install

# Create global configuration directory (optional)
mkdir -p ~/.config/eaw
cp configs/default.yaml ~/.config/eaw/
```

## Usage

```bash
# Run with default settings (reports for today)
eaw

# Run with a specific configuration profile
eaw -c custom

# Run for a specific date
eaw -d 2026-01-23

# Export to a file
eaw > report.md
```

## Configuration

### Search Priority

1. `configs/{name}.yaml`: Local directory configuration.
2. `~/.config/eaw/{name}.yaml`: Global configuration for a specific profile.
3. `~/.config/eaw/default.yaml`: Global default configuration (used when no -c
   is provided).
4. Built-in hardcoded defaults.

### Example Configuration

```yaml
# Hour when the day starts (e.g., 4 AM)
dayStartHour: 4

steps:
  # Application filtering
  filterApps:
    enabled: true
    excludedApps:
      - Finder
      - System Settings

  # Title cleaning
  cleanTitles:
    enabled: true
    rules:
      - pattern: " - Google Chrome$"
        replace: ""
      - pattern: " @ .+$"
        replace: ""
        app: Telegram

  # Merge consecutive events
  mergeEvents:
    enabled: true
    maxTitleLength: 150

  # Noise filtering (short duration events)
  filterNoise:
    enabled: true
    minDurationSeconds: 30

  # Output format
  output:
    format: plain # Options: markdown, json, plain
    showSummary: true
    showTimeline: true

  # Gemini AI summarization
  gemini:
    enabled: true
    model: "gemini-2.0-flash-exp"
    apiKeyEnv: "GEMINI_API_KEY"
    systemPrompt: "Please summarize my daily activity logs..."

  # GitHub upload with PR support
  github:
    enabled: true
    owner: "your-username"
    repo: "your-repo"
    path: "activity-reports"
    tokenEnv: "GITHUB_TOKEN"
    branch: "activity-report-{date}" # {date} placeholder supported
    base: "main" # Target branch for PR
    createPR: true # Open a PR automatically
```

## Pipeline Steps

1. FetchBuckets: Retrieves ActivityWatch buckets and identifies active devices.
2. QueryEvents: Queries event data from the ActivityWatch API.
3. FilterApps: Filters out events from excluded applications.
4. CleanTitles: Cleans window titles by removing suffixes or app-specific noise.
5. MergeEvents: Combines consecutive events from the same application.
6. FilterNoise: Filters out short events that represent switching or noise.
7. GenerateOutput: Generates the final output in the requested format.
8. SummarizeWithGemini: Sends the generated report to Gemini for AI
   summarization.
9. UploadToGitHub: Uploads the (AI) report to a specified GitHub repository.

## Output Formats

### Plain Text

```
Activity Report - 2026-01-24

Summary by App

Antigravity: 58m 56s
Google Chrome: 30m 37s

Detailed Timeline

06:14 | Antigravity (8m) | eaw — main.ts
06:24 | Google Chrome (1m) | New Tab
```

### Markdown

```markdown
# Activity Report (2026-01-24)

## Summary by App

- Antigravity: 58m 56s
- Google Chrome: 30m 37s

## Detailed Timeline

- [06:14] **Antigravity** (8m): eaw — main.ts
- [06:24] **Google Chrome** (1m): New Tab
```

### JSON

```json
{
  "date": "2026-01-24",
  "summary": {
    "Antigravity": 3536,
    "Google Chrome": 1837
  },
  "timeline": [...]
}
```

## Development

```bash
# Run locally
deno task start

# Run with a custom profile
deno run -A main.ts -c dev

# Type check
deno check main.ts
```

## Project Structure

```
eaw/
├── main.ts           # CLI Entry point
├── types.ts          # Type definitions
├── config.ts         # Configuration loader
├── pipeline.ts       # Pipeline runner
├── configs/          # Local configuration profiles
│   └── default.yaml
└── steps/            # Pipeline step implementations
    ├── fetch-buckets.ts
    ├── query-events.ts
    ├── filter-apps.ts
    ├── clean-titles.ts
    ├── merge-events.ts
    ├── filter-noise.ts
    ├── output.ts
    ├── gemini.ts
    └── github.ts
```

## License

MIT
