#!/usr/bin/env bash
# Start a disposable Harness Web profile with a persisted QA session.
set -euo pipefail
cd "$(dirname "$0")/../.."
dsh="${DSH_BIN:-dsh}"
command -v zstd >/dev/null || { echo 'This fixture requires the zstd CLI.' >&2; exit 1; }
root="$(mktemp -d "${TMPDIR:-/tmp}/dsh-qa-host.XXXXXXXX")"
export DSH_HOME="$root/home" QA_DATA_DIR="$root/data"
echo "Temporary host directory: $root"
fixture=test/fixtures/dsh-qa-resume.jsonl
id="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8").split("\n")[0]).id)' "$fixture")"
dir="$DSH_HOME/sessions/--tmp--/$id"
mkdir -p "$dir"
# Harness requires a separate Zstandard frame for the header.
while IFS= read -r line; do
  printf '%s\n' "$line" | zstd -q -c
done < "$fixture" > "$dir/session.v4.jsonl.zstd"
"$dsh" plugin --profile web add "link:$PWD"
exec "$dsh" web --no-open --port 0
