#!/bin/sh
# Prepares cgroup v2 for isolate's control-group mode, then starts the executor.
#
# A container starts with every process in its root cgroup, and cgroup v2 only
# delegates controllers from a group that has no processes of its own. So the
# processes move to a leaf group first, and isolate gets a subtree beside it.
set -eu

CGROUP_ROOT=/sys/fs/cgroup
ISOLATE_GROUP="$CGROUP_ROOT/isolate"

if [ ! -f "$CGROUP_ROOT/cgroup.controllers" ]; then
  echo "executor: cgroup v2 is required (no $CGROUP_ROOT/cgroup.controllers)" >&2
  exit 1
fi

if ! mkdir -p "$CGROUP_ROOT/init" 2>/dev/null; then
  echo "executor: cannot write to $CGROUP_ROOT; run the container with --privileged" >&2
  exit 1
fi

while read -r pid; do
  # Processes that exit while being moved are fine to skip.
  echo "$pid" >"$CGROUP_ROOT/init/cgroup.procs" 2>/dev/null || true
done <"$CGROUP_ROOT/cgroup.procs"

mkdir -p "$ISOLATE_GROUP"
for group in "$CGROUP_ROOT" "$ISOLATE_GROUP"; do
  for controller in memory pids cpu cpuset; do
    if ! echo "+$controller" >"$group/cgroup.subtree_control" 2>/dev/null; then
      # Memory accounting is what the judge's limits are built on.
      if [ "$controller" = memory ]; then
        echo "executor: cannot delegate the memory controller in $group" >&2
        exit 1
      fi
    fi
  done
done

exec /usr/local/bin/executor "$@"
