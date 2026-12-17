from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import argparse

def main():
    parser=argparse.ArgumentParser(description='Servidor local para revisar Órbita Studio.')
    parser.add_argument('--port',type=int,default=8000)
    args=parser.parse_args()
    project=Path(__file__).resolve().parents[1]
    handler=partial(SimpleHTTPRequestHandler,directory=str(project))
    with ThreadingHTTPServer(('127.0.0.1',args.port),handler) as server:
        print(f'Órbita Studio en http://127.0.0.1:{server.server_port}/',flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

if __name__=='__main__':
    main()
