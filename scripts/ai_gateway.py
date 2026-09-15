"""Small, non-persistent OpenAI-compatible gateway for the local workbench."""
import ipaddress
import json
import math
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit, urlunsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler

MAX_BODY=2_000_000
class GatewayError(ValueError):pass

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):return None

def endpoint(value,suffix):
    if not isinstance(value,str) or len(value)>2048 or any(ord(c)<33 for c in value):raise GatewayError('Invalid API Base URL.')
    try:u=urlsplit(value)
    except ValueError:raise GatewayError('Invalid API Base URL.') from None
    if u.scheme not in ('http','https') or not u.hostname or u.username or u.password or u.query or u.fragment:raise GatewayError('Use an HTTP(S) API Base URL without credentials, query, or fragment.')
    try:port=u.port
    except ValueError:raise GatewayError('Invalid API port.')
    if u.scheme=='http':
        try:local=ipaddress.ip_address(u.hostname).is_loopback
        except ValueError:local=u.hostname=='localhost'
        if not local:raise GatewayError('Use HTTPS for remote APIs; HTTP is supported for localhost / 127.0.0.1 / ::1.')
    path=u.path.rstrip('/')
    for ending in ('/chat/completions','/models'):
        if path.endswith(ending):path=path[:-len(ending)];break
    return urlunsplit((u.scheme,u.netloc,path+'/'+suffix,'',''))

def completion_payload(request):
    if not isinstance(request,dict):raise GatewayError('Missing generation request.')
    model=request.get('model');messages=request.get('messages')
    if not isinstance(model,str) or not model.strip() or len(model)>300:raise GatewayError('Enter a model ID.')
    if not isinstance(messages,list) or not 1<=len(messages)<=4:raise GatewayError('Invalid messages.')
    for m in messages:
        if not isinstance(m,dict) or set(m)!={'role','content'} or m['role'] not in ('system','user') or not isinstance(m['content'],str):raise GatewayError('Invalid message format.')
    out={'model':model,'messages':messages,'stream':False}
    for key in ('max_tokens','max_completion_tokens'):
        if key in request:
            value=request[key]
            if type(value)!=int or not 256<=value<=32768:raise GatewayError('Token limit must be between 256 and 32768.')
            out[key]=value
    if 'max_tokens' in out and 'max_completion_tokens' in out:raise GatewayError('Select one token-limit parameter.')
    if 'temperature' in request:
        value=request['temperature']
        if type(value) not in (float,int) or not math.isfinite(value) or not 0<=value<=2:raise GatewayError('Invalid temperature.')
        out['temperature']=value
    if 'response_format' in request:
        r=request['response_format']
        if not isinstance(r,dict) or r.get('type') not in ('json_schema','json_object'):raise GatewayError('Invalid output format.')
        out['response_format']=r
    return out

def upstream(body,mode):
    config=body.get('connection',{})
    if not isinstance(config,dict):raise GatewayError('Invalid API configuration.')
    url=endpoint(config.get('baseUrl',''), 'models' if mode=='models' else 'chat/completions')
    key=config.get('apiKey','')
    if not isinstance(key,str) or len(key)>8192 or '\r' in key or '\n' in key:raise GatewayError('Invalid API Key.')
    headers={'Accept':'application/json','Content-Type':'application/json'}
    if key:headers['Authorization']='Bearer '+key
    payload=None if mode=='models' else json.dumps(completion_payload(body.get('request')),ensure_ascii=False).encode()
    req=Request(url,data=payload,headers=headers,method='GET' if mode=='models' else 'POST')
    try:
        with build_opener(NoRedirect).open(req,timeout=15 if mode=='models' else 240) as response:
            raw=response.read(MAX_BODY+1)
    except HTTPError as e:
        # Do not echo upstream bodies: providers may include submitted credentials or text.
        e.close()
        raise GatewayError(f'API returned HTTP {e.code}. Check the endpoint, key, model and output format.') from None
    except (URLError,TimeoutError,OSError):raise GatewayError('Could not reach the API, or the request timed out. The request was not retried.') from None
    if len(raw)>MAX_BODY:raise GatewayError('API response exceeds 2 MB.')
    try:result=json.loads(raw)
    except (ValueError,UnicodeError):raise GatewayError('API did not return JSON.') from None
    if mode=='models':
        if not isinstance(result,dict) or not isinstance(result.get('data'),list):raise GatewayError('API did not return an OpenAI-compatible model list.')
        return {'models':[m['id'] for m in result['data'] if isinstance(m,dict) and isinstance(m.get('id'),str)][:500]}
    try:
        choice=result['choices'][0];message=choice['message']
        if not isinstance(choice,dict) or not isinstance(message,dict):raise GatewayError('API response has an invalid message.')
        content=message.get('content')
        if message.get('refusal'):raise GatewayError('The model declined the request; the draft is unchanged.')
        if choice.get('finish_reason')=='content_filter':raise GatewayError('The API filtered the response; the incomplete result was not accepted.')
        if choice.get('finish_reason')=='length':raise GatewayError('The model response was cut off. Increase the output token limit or select only the current entry.')
        if not isinstance(content,str) or not content.strip():raise GatewayError('The model returned no usable text.')
    except (KeyError,TypeError,IndexError):raise GatewayError('API response has no chat completion message.') from None
    usage=result.get('usage')
    return {'content':content,'model':result.get('model'),'usage':usage if isinstance(usage,dict) else {}}
