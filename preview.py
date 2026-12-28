"""Only serve the standalone HTML on this computer. No directory, API or file server."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import argparse

GAME=Path(__file__).resolve().with_name('index.html')

class Room(BaseHTTPRequestHandler):
    def log_message(self,*_): pass

    def do_GET(self):
        port=self.server.server_port
        if self.headers.get('Host') not in (f'127.0.0.1:{port}',f'localhost:{port}'):
            return self.send_error(403)
        if self.path not in ('/','/index.html'):
            return self.send_error(404)
        page=GAME.read_bytes()
        self.send_response(200)
        for key,value in [
            ('Content-Type','text/html; charset=utf-8'),('Content-Length',str(len(page))),
            ('Cache-Control','no-store'),('Referrer-Policy','no-referrer'),
            ('X-Content-Type-Options','nosniff'),('X-Frame-Options','DENY'),
            ('Permissions-Policy','camera=(), microphone=(), geolocation=()')]:
            self.send_header(key,value)
        self.end_headers()
        if self.command=='GET':
            try:self.wfile.write(page)
            except (BrokenPipeError,ConnectionResetError): pass

    do_HEAD=do_GET

def serve(port):
    if not GAME.is_file(): raise SystemExit('尚無 index.html。請先執行 npm run build。')
    with ThreadingHTTPServer(('127.0.0.1',port),Room) as http:
        print(f'漫途市 Mini · http://127.0.0.1:{http.server_port}/  只限本機，按 Ctrl+C 停止',flush=True)
        try:http.serve_forever()
        except KeyboardInterrupt: pass

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port',type=int,default=4198)
    serve(parser.parse_args().port)
