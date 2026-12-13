#!/bin/sh
# Encodes the rendered PNG layers into the WebP sizes the site loads.
set -e
cd "$(dirname "$0")/../.."
for p in outline materials lighting finished; do
  q=82; [ "$p" = outline ] && q=90
  for w in 1600 900; do
    ffmpeg -loglevel error -y -i tools/pavilion/out/pavilion-$p.png -vf scale=$w:-1 -c:v libwebp -quality $q public/images/pavilion-$p-$w.webp
  done
done
