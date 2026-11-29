#!/usr/bin/env bash
#
# Runs the Supabase CLI at the version this repo is tested with, for the local
# stack the database tests use. Not a devDependency on purpose: the CLI package
# is 135 MB, and only the Supabase tests need it.
#
# Images come from ghcr.io. The CLI's default registry (public.ecr.aws) caps
# anonymous downloads per IP, which shared CI and sandbox IPs can hit.
#
# Usage: scripts/supabase.sh <command> [flags]   e.g. scripts/supabase.sh status
#
# Never run `db push` or link this repo to a hosted project with it. See
# supabase/README.md.

set -euo pipefail
cd "$(dirname "$0")/.."

export SUPABASE_INTERNAL_IMAGE_REGISTRY="${SUPABASE_INTERNAL_IMAGE_REGISTRY:-ghcr.io}"
exec npx --yes supabase@3.1.0 "$@"
