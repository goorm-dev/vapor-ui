# Sourced by hooks: hide unstaged and untracked changes so checks see only what git holds.
# Restores them on exit. On a failed restore the changes stay in $hidden for manual recovery.
hidden="$(git rev-parse --git-dir)/husky-hidden"

if [ -e "$hidden" ]; then
  echo "husky: $hidden is left from an interrupted run. Restore it, then delete it:" >&2
  echo "  tar -xf $hidden/untracked.tar; git apply $hidden/tracked.patch" >&2
  exit 1
fi

mkdir "$hidden"
git diff --binary > "$hidden/tracked.patch"
git ls-files -z --others --exclude-standard > "$hidden/untracked.list"

restore() {
  ok=1
  if [ -s "$hidden/untracked.list" ]; then tar -xf "$hidden/untracked.tar" || ok=0; fi
  if [ -s "$hidden/tracked.patch" ]; then git apply --whitespace=nowarn "$hidden/tracked.patch" || ok=0; fi
  if [ "$ok" = 1 ]; then
    rm -rf "$hidden"
  else
    echo "husky: could not restore your uncommitted changes. They are kept in $hidden" >&2
  fi
}
trap restore EXIT
trap 'exit 130' INT TERM HUP

if [ -s "$hidden/untracked.list" ]; then
  tar -cf "$hidden/untracked.tar" --null -T "$hidden/untracked.list"
  xargs -0 rm -f < "$hidden/untracked.list"
fi
if [ -s "$hidden/tracked.patch" ]; then git checkout -- :/; fi
