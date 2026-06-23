#!/usr/bin/env bash
set -euo pipefail
cd "${CLAUDE_PROJECT_DIR:-.}"
node "${CLAUDE_PROJECT_DIR}/dist/hooks/session-start.js"