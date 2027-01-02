#!/bin/sh
# Puts the preview in one folder: sh previews/inplace/build.sh <out> [folder with fonts/]
set -e;cd "$(dirname "$0")";mkdir -p "$1";cp index.html page.js blanks.js samples.js ../../public/paste.js "$1/";rm -rf "$1/fonts";cp -r "${2:-../../public}/fonts" "$1/fonts"
