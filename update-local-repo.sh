#!/usr/bin/env bash
set -euo pipefail

trap 'read -rp "Press Enter to close..."' EXIT

cd "$(git rev-parse --show-toplevel)"
pwd
echo "-------status:"
git status --short
git checkout br1

if [[ -n "$(git status --porcelain)" ]]; then
    git stash push --include-untracked -m "auto-sync"
    git pull --rebase origin br1
    git stash pop
else
    git pull --rebase origin br1
fi
echo "-------status:"
git status --short
