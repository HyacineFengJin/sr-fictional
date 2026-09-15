#!/usr/bin/env python3
"""Fetch public nanoka character JSON. Standard library only; resumable, versioned."""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import time
from urllib.request import Request, urlopen
from urllib.error import HTTPError

ROOT = Path(__file__).resolve().parents[1]
UA = 'SR-Fictional-research/0.1'

def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + '.tmp')
    temp.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    temp.replace(path)

def fetch(url):
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers={'User-Agent': UA}), timeout=30) as r:
                return r.read()
        except HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504) or attempt == 2:
                raise
            time.sleep(min(30, int(e.headers.get('Retry-After', '3'))) * (attempt + 1))
        except OSError:
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)

class Embedded(HTMLParser):
    def __init__(self):
        super().__init__()
        self.url = None
        self.parts = []
        self.data = {}

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'script' and a.get('type') == 'application/json' and 'data-url' in a:
            self.url, self.parts = a['data-url'], []

    def handle_data(self, data):
        if self.url:
            self.parts.append(data)

    def handle_endtag(self, tag):
        if tag == 'script' and self.url:
            self.data[self.url] = json.loads(json.loads(''.join(self.parts))['body'])
            self.url = None

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--index-html', type=Path, help='Reuse downloaded index HTML')
    ap.add_argument('--limit', type=int, help='Optional smoke-test limit')
    ap.add_argument('--all-characters', action='store_true', help='Fetch every character in the source index')
    args = ap.parse_args()
    html = args.index_html.read_text() if args.index_html else fetch('https://hsr.nanoka.cc/character/').decode()
    embedded = Embedded()
    embedded.feed(html)
    url, index = next((u, d) for u, d in embedded.data.items() if u.endswith('/character.json'))
    match = re.fullmatch(r'https://static\.nanoka\.cc/hsr/([\d.]+)/character.json', url)
    if not match:
        raise ValueError('Unexpected index URL; inspect before fetching')
    version = match[1]
    folder = ROOT / 'data' / version
    save(folder / 'index.json', index)
    requested = sorted(map(int, index)) if args.all_characters else list(range(1201, 1504)) + list(range(8001, 8010))
    found = [str(i) for i in requested if str(i) in index]
    chosen = found[:args.limit] if args.limit else found
    manifest = {'version': version, 'locale': 'zh', 'scope': 'all_index' if args.all_characters else 'requested_ranges', 'fetched_at': datetime.now(timezone.utc).isoformat(),
                'index_url': url, 'requested_count': len(requested), 'indexed_count': len(found),
                'absent_from_index': [i for i in requested if str(i) not in index],
                'not_attempted': [i for i in found if i not in chosen], 'characters': []}

    def one(cid):
        source = f'https://static.nanoka.cc/hsr/{version}/zh/character/{cid}.json'
        out = folder / 'raw' / f'{cid}.json'
        result = {'id': cid, 'index_name': index[cid].get('zh'), 'url': source,
                  'page_url': f'https://hsr.nanoka.cc/character/{cid}/'}
        try:
            if out.exists():
                body = out.read_bytes()
            else:
                time.sleep(0.6)
                body = fetch(source)
            data = json.loads(body)
            if not isinstance(data, dict) or not data.get('name') or not isinstance(data.get('skills'), dict):
                raise ValueError('Not a character object')
            if not out.exists():
                out.parent.mkdir(parents=True, exist_ok=True)
                out.write_bytes(body)
            result.update(status='ok', name=data['name'], bytes=len(body), sha256=hashlib.sha256(body).hexdigest())
        except Exception as e:
            result.update(status='error', error=f'{type(e).__name__}: {e}')
        return result

    with ThreadPoolExecutor(max_workers=2) as pool:
        for future in as_completed([pool.submit(one, cid) for cid in chosen]):
            item = future.result()
            manifest['characters'].append(item)
            print(f"{len(manifest['characters'])}/{len(chosen)} {item['id']} {item['status']} {item.get('name', item.get('error'))}", flush=True)
            save(folder / 'manifest.json', manifest)
    manifest['characters'].sort(key=lambda x: int(x['id']))
    manifest['ok_count'] = sum(x['status'] == 'ok' for x in manifest['characters'])
    manifest['error_count'] = len(chosen) - manifest['ok_count']
    save(folder / 'manifest.json', manifest)
    print(f"Saved {manifest['ok_count']} characters to {folder}")
    return bool(manifest['error_count'])

if __name__ == '__main__':
    raise SystemExit(main())
