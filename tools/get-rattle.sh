#!/usr/bin/env bash
# Downloads the pinned Rattle toolchain (community build, rattle-foundation) into .toolchain/ and checks its hash.
set -euo pipefail
cd "$(dirname "$0")/.."
V=v0.1.0-preview.3
BASE=https://github.com/rattle-foundation/rattle/releases/download/$V
mkdir -p .toolchain/dl
get() { # archive sha256 folder-inside target
  [ -d ".toolchain/$4" ] && return
  curl -fL --retry 3 -o ".toolchain/dl/$1" "$BASE/$1"
  echo "$2  .toolchain/dl/$1" | sha256sum -c -
  case $1 in *.zip) unzip -q ".toolchain/dl/$1" -d .toolchain/dl ;; *) tar xf ".toolchain/dl/$1" -C .toolchain/dl ;; esac
  mv ".toolchain/dl/$3" ".toolchain/$4"
}
get rattle-x86_64-linux.tar.xz 4da9a5f0d677e3e6c56fc35fc55dec74e419c25be3ac5f7b04e38fb0ba0eff5c rattle-x86_64-linux linux
get rattle-x86_64-windows.zip 24a5d4f15f8e4712d31774f7571c2892dad3d7e10b92c27a9a87917ee1acf698 rattle-x86_64-windows windows
