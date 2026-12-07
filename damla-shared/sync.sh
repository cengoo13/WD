#!/bin/sh
# copy the shared series files into every episode project
cd "$(dirname "$0")/.."
for d in damla-0*; do cp damla-shared/story.js damla-shared/damla.js damla-shared/songlib.js "$d/"; done
