#!/usr/bin/env bash
# build.sh [linux|windows|all] [--debug]   ->  build/grand-archiver, build/grand-archiver.exe
# The Windows compiler only runs on Windows, so from Linux it runs under Wine in a container (tools/wine.Dockerfile).
set -euo pipefail
cd "$(dirname "$0")"
what=${1:-linux}; level=-O3; [ "${2:-}" = --debug ] && level=--baseline
libs=core,os,access,heap,global,alloc,std
mkdir -p build
[ -d .toolchain/linux ] || tools/get-rattle.sh
if [ "$what" != windows ]; then
  T=.toolchain/linux; built=(); for l in ${libs//,/ }; do built+=("$l=$T/std/$l.rti"); done
  sandbox=()
  if command -v bwrap >/dev/null; then # the compiler needs no network and nothing from $HOME
    sandbox=(bwrap --ro-bind / / --dev /dev --proc /proc --tmpfs "$HOME" --unshare-net --bind "$PWD" "$PWD" --chdir "$PWD")
  fi
  rm -f build/grand-archiver
  "${sandbox[@]}" "$T/rattle" build --unproved $level --crate-name grand_archiver --output build/grand-archiver \
    --library-crates $libs "${built[@]}" "grand_archiver=src/main.rt,$libs" 2>&1 | grep -v 'checks no proof' || true
  test -x build/grand-archiver
fi
if [ "$what" != linux ]; then
  docker image inspect grand-archiver-wine >/dev/null 2>&1 || docker build -t grand-archiver-wine -f tools/wine.Dockerfile tools
  rm -f build/grand-archiver.exe
  docker run --rm --network none -v "$PWD/.toolchain/windows:/rattle:ro" -v "$PWD:/w" -w /w grand-archiver-wine sh -c '
    b=""; for l in core os access heap global alloc std; do b="$b $l=Z:\\rattle\\std\\$l.rti"; done
    wine /rattle/rattle.exe build --unproved '$level' --target x86_64-windows --library-crates '$libs' --crate-name grand_archiver \
      --output build/grand-archiver.exe $b grand_archiver=src/main.rt,'$libs 2>&1 | grep -v 'XDG_RUNTIME\|nothing models' || true
  test -f build/grand-archiver.exe
fi
