#!/bin/sh
# Installs the small Python environment used by the "real pack" video step (OpenCV + NumPy) into <data dir>/pyenv.
set -e
cd "$(dirname "$0")/../.."
DATA="${LB_DATA_DIR:-data}"
python3 -m venv "$DATA/pyenv"
"$DATA/pyenv/bin/pip" install -q --upgrade pip
"$DATA/pyenv/bin/pip" install -q opencv-python-headless numpy
"$DATA/pyenv/bin/python" -c "import cv2; print('OpenCV', cv2.__version__, 'ready')"
