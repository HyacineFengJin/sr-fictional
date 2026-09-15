"""Fetch a second public source locale for the existing, pinned character roster."""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import json
import time
from crawl import ROOT, fetch, save

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--version',default='4.5.54')
    parser.add_argument('--locale',choices=['en'],default='en')
    args=parser.parse_args()
    folder=ROOT/'data'/args.version
    index=json.loads((folder/'index.json').read_text())
    target=folder/args.locale
    def one(cid):
        url=f'https://static.nanoka.cc/hsr/{args.version}/{args.locale}/character/{cid}.json'
        path=target/'raw'/f'{cid}.json'
        try:
            if path.exists(): data=json.loads(path.read_text())
            else:
                time.sleep(.6)
                data=json.loads(fetch(url))
                if not data.get('name') or not isinstance(data.get('skills'),dict): raise ValueError('Invalid character payload')
                save(path,data)
            return {'id':cid,'url':url,'page_url':f'https://hsr.nanoka.cc/character/{cid}/','status':'ok','name':data['name']}
        except Exception as e: return {'id':cid,'url':url,'status':'error','error':str(e)}
    records=[]
    with ThreadPoolExecutor(max_workers=2) as pool:
        for f in as_completed([pool.submit(one,cid) for cid in index]):
            r=f.result();records.append(r)
            print(f'{len(records)}/{len(index)} {r["id"]} {r["status"]}',flush=True)
            save(target/'manifest.json',{'version':args.version,'locale':args.locale,'characters':records})
    failed=[r for r in records if r['status']!='ok']
    print(f'{len(records)-len(failed)} ready; {len(failed)} failed')
    return bool(failed)

if __name__=='__main__': raise SystemExit(main())
