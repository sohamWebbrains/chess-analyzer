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
deploy.sh: add, commit and push the whole project in one go.

Usage:
  ./deploy.sh              asks for a commit message (blank = cancel)
  ./deploy.sh "message"    commits and pushes with that message
  ./deploy.sh -m "message" same as above
  ./deploy.sh -h           shows this help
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

MESSAGE=""
while getopts ":m:h" opt; do
  case "$opt" in
    m) MESSAGE="$OPTARG" ;;
    h) usage; exit 0 ;;
    \?) err "Unknown option -$OPTARG"; usage; exit 1 ;;
    :)  err "Option -$OPTARG needs a commit message"; exit 1 ;;
  esac
done
shift $((OPTIND - 1))
[[ -z "$MESSAGE" ]] && MESSAGE="$*"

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

if [[ -z "$MESSAGE" ]]; then
  read -r -p "${BOLD}Commit message${RESET} (blank = cancel): " MESSAGE
fi
if [[ -z "$MESSAGE" ]]; then
  warn "Cancelled (no commit message)."
  exit 0
fi

while IFS= read -r -d '' file; do
  if [[ -f "$ROOT_DIR/$file" ]] && grep -qE '^(<<<<<<<|>>>>>>>) ' "$ROOT_DIR/$file"; then
    err "$file still has conflict markers. Fix it, then run deploy.sh again."
    exit 1
  fi
done < <(local_git diff --name-only --diff-filter=U -z)

info "Committing changes in $ROOT_DIR"
local_git add -A || { err "git add failed."; exit 1; }

if local_git diff --cached --quiet && [[ ! -f "$ROOT_DIR/.git/MERGE_HEAD" ]]; then
  warn "Nothing new to commit."
elif local_git commit -m "$MESSAGE"; then
  ok "Committed."
else
  err "Commit failed."
  exit 1
fi

info "Syncing with origin/$BRANCH"
remote_git ls-remote --exit-code --heads origin "$BRANCH" >/dev/null
case $? in
  0)
    if ! remote_git fetch origin "$BRANCH"; then
      err "Fetch failed. Your commit is saved locally; run deploy.sh again later."
      exit 1
    fi
    if local_git merge-base --is-ancestor "origin/$BRANCH" HEAD; then
      ok "Already contains origin/$BRANCH."
    elif local_git merge "origin/$BRANCH" --no-edit; then
      ok "Merged origin/$BRANCH."
    else
      local_git merge --abort 2>/dev/null
      err "Your changes conflict with GitHub. Your commit is saved locally, nothing was pushed."
      err "Run ./pull.sh, fix the conflicting files, then run ./deploy.sh again."
      exit 1
    fi
    ;;
  2)
    warn "Branch $BRANCH is not on GitHub yet; it will be created."
    ;;
  *)
    err "Could not reach GitHub. Check your internet and the token in deploy.config."
    err "Your commit is saved locally; run deploy.sh again later."
    exit 1
    ;;
esac

info "Pushing to $ORIGIN_URL ($BRANCH)"
if remote_git push -u origin "HEAD:refs/heads/$BRANCH"; then
  ok "Done. GitHub is up to date."
else
  err "Push failed. Your commit is saved locally."
  exit 1
fi
