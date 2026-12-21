#!/usr/bin/env bash
# Rebuild every wallpaper from this checkout and replace the installed copies
# in Steam's screensaver folder. Only this project's folders are touched;
# other screensavers (and Valve's bundled ones) are left alone.
#
#   npm run update              build, then replace the installed wallpapers
#   npm run update -- --no-build   reinstall what is already in dist/
#
# Online packages need PRESENCE_URL (wss://HOST/presence), taken from the
# environment or from a local .env file. Without it only offline ones install.
set -euo pipefail
cd "$(dirname "$0")/.."

build=1
for arg in "$@"; do
  case $arg in
    --no-build) build=0 ;;
    *) echo "Unknown option: $arg" >&2; exit 2 ;;
  esac
done

if [[ -z ${PRESENCE_URL:-} && -f .env ]]; then
  PRESENCE_URL=$(sed -n 's/^PRESENCE_URL=//p' .env | tail -n1 | tr -d "\"'")
fi
export PRESENCE_URL=${PRESENCE_URL:-}

# Offline wallpapers, then online ones (and the random picker built from them).
kinds=(art cycle trail maple)
[[ -n $PRESENCE_URL ]] && kinds+=(online cycle-online trail-online maple-online random)

# Every folder this project has ever installed, so stale ones get cleared too.
ours=(last-train last-train-cycle lantern-trail maple-street
      last-train-online last-train-cycle-online lantern-trail-online maple-street-online
      random-online skyline-check)

steam=${STEAM_ROOT:-}
if [[ -z $steam ]]; then
  for p in ~/.steam/root ~/.local/share/Steam ~/.var/app/com.valvesoftware.Steam/.local/share/Steam; do
    [[ -d $p/steamui/screensavers ]] && { steam=$p; break; }
  done
fi
[[ -n $steam && -d $steam/steamui/screensavers ]] || { echo "Could not find Steam. Set STEAM_ROOT." >&2; exit 1; }
export STEAM_ROOT=$steam
overrides=$steam/config/uioverrides
target=$overrides/screensavers

capped() { systemd-run --user --scope -q -p MemoryMax=8G -p MemorySwapMax=0 "$@"; }

if (( build )); then
  [[ -d node_modules ]] || npm ci
  echo "== Building${PRESENCE_URL:+ (online: $PRESENCE_URL)}"
  capped npm run --silent build
  capped npm run --silent cycle
  capped npm run --silent trail
  capped npm run --silent maple
  [[ -n $PRESENCE_URL ]] && capped npm run --silent random
fi

echo "== Removing old installs from $target"
for f in "${ours[@]}"; do
  if [[ -e $target/$f ]]; then rm -rf -- "${target:?}/$f"; echo "  removed $f"; fi
done
# Backups and half-finished copies left by earlier installs.
for d in "$overrides"/skyline-backup-* "$overrides"/.skyline-install-*; do
  [[ -e $d ]] && { rm -rf -- "$d"; echo "  removed $(basename "$d")"; }
done

echo "== Installing"
for k in "${kinds[@]}"; do
  node tools/install.js "$k" | sed 's/^/  /'
done

echo "Done. Pick a wallpaper under Settings > Customization > Screensaver in Steam."
