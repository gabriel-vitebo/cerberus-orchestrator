#!/bin/sh
set -eu
HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
codex exec --cd "$HERE/fixture" --sandbox read-only --json 'List the files in the current directory. Do not modify anything.'
