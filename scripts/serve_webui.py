#!/usr/bin/env python3
"""Serve the standalone playground on loopback, without exposing the project tree."""
import argparse
import json
from ai_gateway import upstream,GatewayError,MAX_BODY
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from crawl import ROOT

class Handler(SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path not in ('/api/ai/models','/api/ai/complete'):
            self.send_error(404);return
        allowed={f'127.0.0.1:{self.server.server_port}',f'localhost:{self.server.server_port}'}
        host=self.headers.get('Host','');origin=self.headers.get('Origin')
        if host not in allowed or self.headers.get('X-Starforge-Request')!='1' or (origin and origin not in {f'http://{h}' for h in allowed}):
            self.json_response(403,{'error':'Only the local workbench may call this endpoint.'});return
        if self.headers.get_content_type()!='application/json':
            self.json_response(415,{'error':'Expected application/json.'});return
        try:
            length=int(self.headers.get('Content-Length','0'))
            if not 0<length<=MAX_BODY:raise GatewayError('Request must be between 1 byte and 2 MB.')
            body=json.loads(self.rfile.read(length))
            if not isinstance(body,dict):raise GatewayError('Expected a JSON object.')
            result=upstream(body,'models' if self.path.endswith('/models') else 'complete')
            self.json_response(200,result)
        except (GatewayError,ValueError,UnicodeError) as error:self.json_response(400,{'error':str(error) if isinstance(error,GatewayError) else 'Invalid JSON request.'})
        except (BrokenPipeError,ConnectionResetError):pass
        except Exception:self.json_response(502,{'error':'The local AI gateway could not complete the request.'})

    def json_response(self,status,data):
        raw=json.dumps(data,ensure_ascii=False).encode()
        self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)

    def end_headers(self):
        self.send_header('Cache-Control','no-cache')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        super().end_headers()

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port',type=int,default=8765)
    args=parser.parse_args()
    directory=ROOT/'webui/dist'
    if not all((directory/name).exists() for name in ('catalog.json','roster.json')):
        from build_webui import build
        build()
    server=ThreadingHTTPServer(('127.0.0.1',args.port),partial(Handler,directory=str(directory)))
    print(f'星构工坊 http://127.0.0.1:{args.port}',flush=True)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close()

if __name__=='__main__':main()
