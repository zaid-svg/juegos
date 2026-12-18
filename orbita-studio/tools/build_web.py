from pathlib import Path
import argparse
import shutil

def build(root, output):
    public = output / 'publico' / 'juegos'
    private = output / 'privado' / 'estudio-01' / 'v5.8-ajustada'
    public.mkdir(parents=True, exist_ok=True)
    private.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(root / 'web' / 'juegos.html', public / 'index.html')
    shutil.copyfile(root / 'index.html', private / 'index.html')
    for folder in ('src', 'vendor', 'assets/v58-room', 'assets/meters'):
        shutil.copytree(root / folder, private / folder, dirs_exist_ok=True)
    shutil.copyfile(root / 'assets' / 'studio.glb', private / 'assets' / 'studio.glb')
    shutil.copyfile(root / 'assets' / 'orbita-dsp.wasm', private / 'assets' / 'orbita-dsp.wasm')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Genera dos raíces de despliegue independientes.')
    parser.add_argument('destino', type=Path)
    build(Path(__file__).resolve().parents[1], parser.parse_args().destino)
