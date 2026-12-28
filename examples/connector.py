"""Stateless local example. Confirms the envelope without storing or forwarding it."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from datetime import date
import argparse, json, re

LIMITS={'desk.note':520,'calendar.add':160,'shelf.save':350,'frame.set':460000,
        'pet.ask':280,'computer.run':280,'trip.plan':220}
RESPONSES={
 'desk.note':'收到一張便條。',
 'calendar.add':'收到一個有日期的行程。',
 'shelf.save':'收到一筆書架收藏。',
 'frame.set':'收到一張相框縮圖。',
 'pet.ask':'你好！這次是從旅舍外的範例服務回信。',
 'computer.run':'收到一筆待辦。',
 'trip.plan':'記得帶毛衣，今晚去山上看星星吧。'
}
def accepts_origin(origin):
    return not origin or origin=='null' or bool(re.fullmatch(r'http://(?:localhost|127\.0\.0\.1)(?::\d{1,5})?',origin))

def valid(method,item):
    if not isinstance(method,str) or method not in LIMITS or not isinstance(item,dict): return False
    prop='image' if method=='frame.set' else 'text'
    fields={prop,'date'} if method=='calendar.add' else {prop}
    if set(item)!=fields: return False
    value=item[prop]
    if not isinstance(value,str) or not value.strip() or len(value)>LIMITS[method]: return False
    if prop=='image':
        return bool(re.fullmatch('data:image/jpeg;base64,/9j/[a-zA-Z0-9+/]+={0,2}',value))
    if method=='calendar.add':
        try:return date.fromisoformat(item['date']).isoformat()==item['date']
        except (TypeError,ValueError):return False
    return True

def respond(request):
    if not isinstance(request,dict) or set(request)!={'version','id','method','input'}:
        raise ValueError()
    v,uid,method=request['version'],request['id'],request['method']
    if v!='1.0' or not isinstance(uid,str) or not re.fullmatch('[a-zA-Z0-9_-]{1,96}',uid):
        raise ValueError()
    if not valid(method,request['input']):raise ValueError()
    return {'version':v,'id':uid,'ok':True,'result':{'text':'本機連接器 · '+RESPONSES[method]}}

class Connector(BaseHTTPRequestHandler):
    timeout=9
    def log_message(self,*_): pass
    def _allowed(self):
        port=self.server.server_port
        return (self.headers.get('Host') in (f'127.0.0.1:{port}',f'localhost:{port}')
                and accepts_origin(self.headers.get('Origin')))

    def _send(self,code,content=None):
        payload=b'' if content is None else json.dumps(content,ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type','application/json; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Length',str(len(payload)))
        self.send_header('Vary','Origin')
        if self._allowed() and self.headers.get('Origin'):
            self.send_header('Access-Control-Allow-Origin',self.headers['Origin'])
            self.send_header('Access-Control-Allow-Headers','Content-Type, Accept')
            self.send_header('Access-Control-Allow-Methods','POST, OPTIONS')
            self.send_header('Access-Control-Allow-Private-Network','true')
        self.end_headers()
        if payload:self.wfile.write(payload)

    def do_OPTIONS(self):
        self._send(204 if self.path=='/room' and self._allowed() else 403)

    def do_GET(self):
        if not self._allowed():return self._send(403)
        if self.path!='/health':return self._send(404)
        self._send(200,{'version':'1.0','methods':list(LIMITS),'example':True})

    def do_POST(self):
        if not self._allowed():return self._send(403)
        if self.path!='/room':return self._send(404)
        if self.headers.get_content_type()!='application/json':return self._send(415)
        try:
            size=int(self.headers.get('Content-Length','0'))
            if size<1 or size>470000:return self._send(413)
            content=json.loads(self.rfile.read(size).decode('utf-8'))
            reply=respond(content)
        except (ValueError,UnicodeError,RecursionError,TimeoutError):
            return self._send(400,{'ok':False})
        self._send(200,reply)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port',type=int,default=8765)
    with ThreadingHTTPServer(('127.0.0.1',parser.parse_args().port),Connector) as server:
        print(f'示範連接器 · http://127.0.0.1:{server.server_port}/room  不存資料，按 Ctrl+C 停止',flush=True)
        try:server.serve_forever()
        except KeyboardInterrupt:pass
