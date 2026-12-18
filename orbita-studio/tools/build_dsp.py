"""Compile the standalone C++ return kernel with Zig 0.15."""
import argparse
import subprocess
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--zig', default='zig')
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
subprocess.run([
    args.zig, 'c++', '-target', 'wasm32-freestanding', '-O3', '-nostdlib',
    '-fno-exceptions', '-fno-rtti', '-Wl,--no-entry', '-Wl,--strip-all',
    '-o', str(root/'assets/orbita-dsp.wasm'), str(root/'src/orbita-dsp.cpp'),
], check=True)
