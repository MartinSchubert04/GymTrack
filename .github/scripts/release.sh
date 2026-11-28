#!/usr/bin/env bash
# Sube archivos al Release del tag actual (vX.Y.Z), creandolo si todavia no existe.
#
#   bash .github/scripts/release.sh 0.2.0 GymTrack-0.2.0-android.apk
set -euo pipefail

V="$1"
shift
TAG="$GITHUB_REF_NAME"

cat > notas.md <<NOTAS
**Android:** bajá \`GymTrack-$V-android.apk\` en el celular y abrilo. Android va a pedir permiso para instalar apps de esta fuente.

Los datos quedan en el celular: antes de desinstalar, exportá una copia desde Settings → Export backup.
NOTAS

if ! gh release view "$TAG" >/dev/null 2>&1; then
  gh release create "$TAG" --title "GymTrack $V" --notes-file notas.md || gh release view "$TAG" >/dev/null
fi
gh release upload "$TAG" "$@" --clobber
