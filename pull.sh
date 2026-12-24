#!/usr/bin/env bash
set -u

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="$ROOT_DIR/deploy.config"

BOLD="$(tput bold 2>/dev/null || true)"
RED="$(tput setaf 1 2>/dev/null || true)"
GREEN="$(tput setaf 2 2>/dev/null || true)"
YELLOW="$(tput setaf 3 2>/dev/null || true)"
BLUE="$(tput setaf 4 2>/dev/null || true)"
RESET="$(tput sgr0 2>/dev/null || true)"

info()  { echo "${BLUE}${BOLD}==>${RESET} $*"; }
ok()    { echo "${GREEN}✓${RESET} $*"; }
warn()  { echo "${YELLOW}!${RESET} $*"; }
err()   { echo "${RED}✗${RESET} $*" >&2; }

usage() {
  cat <<'USAGE'
pull.sh: get the latest version from GitHub.

Uncommitted local changes, including new files, are stashed first
and restored after the pull.

Usage:
  ./pull.sh       pulls the current branch
  ./pull.sh -h    shows this help
USAGE
}

local_git() { git -C "$ROOT_DIR" "$@"; }

remote_git() {
  GIT_TERMINAL_PROMPT=0 \
  GIT_CONFIG_COUNT=1 \
  GIT_CONFIG_KEY_0="http.https://github.com/.extraheader" \
  GIT_CONFIG_VALUE_0="$AUTH_HEADER" \
  git -C "$ROOT_DIR" "$@"
}

while getopts ":h" opt; do
  case "$opt" in
    h) usage; exit 0 ;;
    \?) err "Unknown option -$OPTARG"; usage; exit 1 ;;
  esac
done

if [[ ! -f "$CONFIG_FILE" ]]; then
  err "Missing deploy.config. Run: cp deploy.config.example deploy.config, then paste your GitHub token in it."
  exit 1
fi
source "$CONFIG_FILE"
if [[ -z "${GIT_TOKEN:-}" || "$GIT_TOKEN" == "PASTE_YOUR_TOKEN_HERE" ]]; then
  err "Set GIT_TOKEN in deploy.config (paste your GitHub token there)."
  exit 1
fi
AUTH_HEADER="Authorization: Basic $(printf '%s:%s' "${GIT_USERNAME:-dev}" "$GIT_TOKEN" | base64 | tr -d '\n')"

if [[ ! -d "$ROOT_DIR/.git" ]]; then
  err "$ROOT_DIR is not a git repository."
  exit 1
fi
BRANCH="$(local_git symbolic-ref --short -q HEAD)"
ORIGIN_URL="$(local_git config --get remote.origin.url)"
if [[ -z "$BRANCH" ]]; then
  err "Not on a branch. Run 'git checkout main' first."
  exit 1
fi
if [[ "$ORIGIN_URL" != https://github.com/* ]]; then
  err "origin must be an https://github.com/ URL (found: ${ORIGIN_URL:-none})."
  exit 1
fi
if [[ -f "$ROOT_DIR/.git/MERGE_HEAD" || -n "$(local_git ls-files --unmerged)" ]]; then
  err "An earlier conflict is not finished. Fix the conflicting files, then run ./deploy.sh."
  exit 1
fi

info "Fetching origin/$BRANCH"
if ! remote_git fetch origin "$BRANCH"; then
  err "Fetch failed. Check your internet and the token in deploy.config. Nothing was changed."
  exit 1
fi

if local_git merge-base --is-ancestor "origin/$BRANCH" HEAD; then
  ok "Already up to date with GitHub."
  exit 0
fi

STASHED=0
if [[ -n "$(local_git status --porcelain)" ]]; then
  info "Stashing local changes"
  if local_git stash push --include-untracked -m "pull.sh auto-stash $(date '+%Y-%m-%d %H:%M:%S')"; then
    STASHED=1
  else
    err "Stash failed. Nothing was pulled."
    exit 1
  fi
fi

info "Merging origin/$BRANCH into $BRANCH"
if ! local_git merge "origin/$BRANCH" --no-edit; then
  err "Merge conflict. Fix the files listed above, then run ./deploy.sh."
  if [[ $STASHED -eq 1 ]]; then
    warn "Your uncommitted changes are safe in the stash. After deploying, run 'git stash pop' to get them back."
  fi
  exit 1
fi

if [[ $STASHED -eq 1 ]]; then
  info "Restoring local changes"
  if ! local_git stash pop; then
    err "Your local changes conflict with the new version. Fix the files listed above, then run ./deploy.sh."
    warn "A backup copy is still in the stash. Once everything looks right, remove it with 'git stash drop'."
    exit 1
  fi
fi

ok "Done. This laptop has the latest version."
