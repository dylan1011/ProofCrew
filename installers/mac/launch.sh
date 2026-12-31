#!/bin/sh
# ProofCrew.app: keeps the program in the user's own folder, runs the setup one time, and opens the office.
set -eu
VERSION='@VERSION@'
here=$(cd "$(dirname "$0")/../Resources" && pwd)
base="$HOME/Library/Application Support/ProofCrew"
app="$base/$VERSION"

# An app that is opened with a click does not know the folders of the Terminal.
for folder in "$HOME"/.nvm/versions/node/*/bin "$HOME/.volta/bin" "$HOME/.local/bin" /usr/local/bin /opt/homebrew/bin; do
  [ -d "$folder" ] && PATH="$folder:$PATH"
done
export PATH

tell() { /usr/bin/osascript -e 'on run argv' -e 'display dialog (item 1 of argv) with title "ProofCrew" buttons {"OK"} default button 1' -e 'end run' "$1" >/dev/null 2>&1 || true; }

if ! command -v node >/dev/null 2>&1 || ! node -e 'process.exit(parseInt(process.versions.node) >= 18 ? 0 : 1)'; then
  tell 'ProofCrew needs Node.js 18 or newer. The download page opens now. Install it, then open ProofCrew again.'
  /usr/bin/open 'https://nodejs.org/en/download'
  exit 1
fi

if [ ! -f "$app/bin/proofcrew.js" ]; then
  mkdir -p "$base"
  new=$(mktemp -d "$base/new-XXXXXX")
  cp -R "$here/proofcrew/." "$new/"
  mv "$new" "$app"
fi
# The command for the Terminal. A file of the user with this name that is not a link stays.
mkdir -p "$HOME/.local/bin"
link="$HOME/.local/bin/proofcrew"
if [ -L "$link" ] || [ ! -e "$link" ]; then ln -sfn "$app/bin/proofcrew.js" "$link"; fi

if [ ! -f "${PROOFCREW_HOME:-$HOME/.proofcrew}/settings.json" ]; then
  cat > "$base/setup.command" <<'SETUP'
#!/bin/sh
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
for folder in "$HOME"/.nvm/versions/node/*/bin "$HOME/.volta/bin"; do [ -d "$folder" ] && PATH="$folder:$PATH"; done
cd "$HOME" && proofcrew setup
printf '\nYou can close this window. Open ProofCrew again to see the office.\nTo use the command proofcrew in every Terminal, add this line to the file .zprofile in your home folder:\n\n  export PATH="$HOME/.local/bin:$PATH"\n'
SETUP
  chmod 755 "$base/setup.command"
  exec /usr/bin/open -a Terminal "$base/setup.command"
fi
cd "$HOME"
if ! problem=$(node "$app/bin/proofcrew.js" office 2>&1); then tell "The office did not open. $problem"; exit 1; fi
