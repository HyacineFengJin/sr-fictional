import io
import json
from email.message import Message
from types import SimpleNamespace
import unittest
from unittest.mock import patch,MagicMock
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from ai_gateway import endpoint,completion_payload,upstream,GatewayError,NoRedirect,MAX_BODY
from serve_webui import Handler

class AiGatewayTests(unittest.TestCase):
    def test_endpoint_requires_secure_remote_and_blocks_embedded_credentials(self):
        self.assertEqual(endpoint('http://127.0.0.1:1234/v1/','models'),'http://127.0.0.1:1234/v1/models')
        self.assertEqual(endpoint('https://api.example.test/v1/chat/completions','models'),'https://api.example.test/v1/models')
        for value in ['file:///etc/passwd','http://example.test/v1','https://key:secret@example.test','https://example.test/v1?key=secret','https://[bad','https://example.test/#secret']:
            with self.subTest(value=value),self.assertRaises(GatewayError):endpoint(value,'models')
    def test_generation_request_has_no_tools_and_preserves_token_compatibility(self):
        request={'model':'model','messages':[{'role':'system','content':'rules'},{'role':'user','content':'data'}],'max_completion_tokens':8192,'tools':[{'name':'bad'}],'stream':True}
        out=completion_payload(request);self.assertFalse(out['stream']);self.assertNotIn('tools',out);self.assertEqual(out['max_completion_tokens'],8192)
        with self.assertRaises(GatewayError):completion_payload({**request,'max_tokens':8192})
        with self.assertRaises(GatewayError):completion_payload({**request,'messages':[{'role':'tool','content':'x'}]})
    def mock_response(self,body,payload,mode='complete'):
        response=MagicMock();response.__enter__.return_value=response;response.read.return_value=json.dumps(payload).encode()
        with patch('ai_gateway.build_opener') as opener:
            opener.return_value.open.return_value=response
            result=upstream(body,mode)
            return result,opener.return_value.open.call_args
    def body(self):return {'connection':{'baseUrl':'http://localhost:1234/v1','apiKey':'test-secret'},'request':{'model':'test-model','messages':[{'role':'user','content':'input'}],'max_tokens':1024}}
    def test_model_list_and_completion_response(self):
        result,args=self.mock_response(self.body(),{'data':[{'id':'one'},{'id':'two'},{}]},'models');self.assertEqual(result,{'models':['one','two']});self.assertEqual(args.kwargs['timeout'],15)
        result,args=self.mock_response(self.body(),{'choices':[{'message':{'content':'{"changes":[],"notes":[]}'},'finish_reason':'stop'}],'model':'test','usage':{'total_tokens':5}})
        self.assertEqual(result['model'],'test');self.assertEqual(args.kwargs['timeout'],240);self.assertEqual(args.args[0].get_header('Authorization'),'Bearer test-secret')
    def test_malformed_refused_filtered_and_truncated_answers_fail_closed(self):
        for payload in [{},[],{'choices':[{'message':'bad'}]},{'choices':[{'message':{'content':'{}'},'finish_reason':'length'}]},{'choices':[{'message':{'content':'{}'},'finish_reason':'content_filter'}]},{'choices':[{'message':{'refusal':'no'}}]}]:
            with self.subTest(payload=payload),self.assertRaises(GatewayError):self.mock_response(self.body(),payload)
    def test_redirects_are_not_followed_and_upstream_errors_do_not_expose_key(self):
        from urllib.error import HTTPError
        self.assertIsNone(NoRedirect().redirect_request(None,None,None,None,None,None))
        with patch('ai_gateway.build_opener') as opener:
            opener.return_value.open.side_effect=HTTPError('https://example.test',401,'secret',{},io.BytesIO(b'test-secret'))
            with self.assertRaises(GatewayError) as error:upstream(self.body(),'complete')
            self.assertNotIn('test-secret',str(error.exception));self.assertEqual(opener.return_value.open.call_count,1)
    def call_handler(self,headers,body=None):
        h=object.__new__(Handler);h.path='/api/ai/models';h.server=SimpleNamespace(server_port=8765);h.headers=Message()
        raw=json.dumps(body or {'connection':{'baseUrl':'http://localhost:1234/v1'}}).encode()
        for k,v in {'Content-Type':'application/json','Content-Length':str(len(raw)),**headers}.items():h.headers[k]=v
        h.rfile=io.BytesIO(raw);answers=[];h.json_response=lambda status,result:answers.append((status,result))
        with patch('serve_webui.upstream',return_value={'models':['test']}) as mocked:h.do_POST();return answers[0],mocked.call_count
    def test_local_gateway_rejects_cross_origin_and_missing_request_header(self):
        for headers in [{'Host':'evil.test:8765','X-Starforge-Request':'1'},{'Host':'127.0.0.1:8765'},{'Host':'127.0.0.1:8765','X-Starforge-Request':'1','Origin':'https://evil.test'}]:
            answer,count=self.call_handler(headers);self.assertEqual(answer[0],403);self.assertEqual(count,0)
        answer,count=self.call_handler({'Host':'127.0.0.1:8765','X-Starforge-Request':'1','Origin':'http://127.0.0.1:8765'});self.assertEqual(answer[0],200);self.assertEqual(count,1)
    def test_gateway_rejects_oversize_requests_before_reading_or_sending(self):
        h=object.__new__(Handler);h.path='/api/ai/models';h.server=SimpleNamespace(server_port=8765);h.headers=Message()
        for k,v in {'Host':'localhost:8765','X-Starforge-Request':'1','Content-Type':'application/json','Content-Length':str(MAX_BODY+1)}.items():h.headers[k]=v
        h.rfile=MagicMock();answers=[];h.json_response=lambda status,result:answers.append(status)
        with patch('serve_webui.upstream') as mocked:h.do_POST();mocked.assert_not_called()
        h.rfile.read.assert_not_called();self.assertEqual(answers,[400])

if __name__=='__main__':unittest.main()
