"""Build one entry for workspace/briefing-references.json from a reviewed QTY issue."""
import argparse
import hashlib
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

BLOCK = re.compile(r'<!-- QTY_STRUCTURED_DATA_BEGIN -->(.*?)<!-- QTY_STRUCTURED_DATA_END -->',re.S)
TYPES = {'PRE_MARKET':'장전','POST_MARKET':'장마감','INTRADAY':'장중','INTRADAY_MOMENTUM':'섹터 모멘텀','NIGHT':'야간'}

def require(ok, message):
    if not ok:
        raise ValueError(message)

def unique(pairs):
    result = dict(pairs)
    require(len(result)==len(pairs),'Duplicate JSON key')
    return result

def entry(source, filename, post, universe, reviewed_terms):
    match = re.fullmatch(r'(\d{4}-\d\d-\d\d)_(\d{4})_[^/]+\.md', filename)
    require(match and post['id'].startswith('-'.join(match.groups())+'-'),'Issue filename does not match post')
    blocks = BLOCK.findall(source)
    require(len(blocks)==1,'Expected one QTY structured block')
    item = json.loads(blocks[0],object_pairs_hook=unique)
    require(item.get('schema')=='QTY_CHATGPT_BRIEFING_V1' and item.get('automatic_action') is False and item.get('order_execution') is False,'Unexpected briefing contract')
    require(TYPES.get(item.get('briefing_type'))==post['category'],'Unverified issue category')
    stamp = datetime.fromisoformat(item['as_of'])
    require(stamp.utcoffset() is not None,'Observation has no time zone')
    kst = stamp.astimezone(timezone(timedelta(hours=9)))
    require(kst.strftime('%Y-%m-%d')==match[1] and post['title'].startswith(kst.strftime('%Y-%m-%d %H:%M')+' '),'Issue time does not match public title')
    paras = [re.sub(r'\[[^\]]+\]\([^)]+\)','',p).strip() for p in re.split(r'\n\s*\n',post['body'].strip())]
    themes = [row['name'] for row in item['sectors_themes'] if isinstance(row.get('name'),str) and row['name']]
    sectors = {}
    for term in dict.fromkeys(reviewed_terms or themes):
        require(term and any(term in theme for theme in themes),'Unverified theme label')
        idx = next((i for i,p in enumerate(paras) if term in p and not p.startswith('검증보류')),None)
        if idx is None:
            require(not reviewed_terms,'Reviewed term absent from public excerpt')
            continue
        sectors.setdefault(idx,[]).append(term)
    # Prefer complete QTY names when multiple listed names overlap in the passage.
    names = {row['name'] for row in universe.values() if isinstance(row.get('name'),str) and row['name']}
    matcher = re.compile('|'.join(re.escape(name) for name in sorted(names,key=lambda n:(-len(n),n)))) if names else None
    mentioned = {m.group() for passage in paras for m in matcher.finditer(passage)} if matcher else set()
    stocks = []
    for row in item['stocks']:
        code,name = row.get('identifier'),row.get('name')
        if not isinstance(code,str) or not re.fullmatch('[0-9A-Z]{6}',code) or not isinstance(name,str) or not name:
            continue
        if universe.get(code,{}).get('name')==name and name in mentioned and [code,name] not in stocks:
            stocks.append([code,name])
    return {'sha256':hashlib.sha256(post['body'].encode()).hexdigest(),'title':post['title'],
            'sectors':[[i,names] for i,names in sorted(sectors.items())],'stocks':stocks}

def main():
    repo = Path(__file__).resolve().parents[1]
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('source',type=Path)
    p.add_argument('post_id')
    p.add_argument('--theme',action='append',default=[],help='Reviewed public wording for a theme in this issue')
    args = p.parse_args()
    posts = json.loads((repo/'briefings/posts.json').read_bytes(),object_pairs_hook=unique)
    universe = json.loads((repo/'workspace/publication-universe.json').read_bytes(),object_pairs_hook=unique)['payload']['data']
    matches = [post for post in posts if post['id']==args.post_id]
    require(len(matches)==1,'Public issue ID missing or duplicated')
    value = entry(args.source.read_text(encoding='utf-8-sig'),args.source.name,matches[0],universe,args.theme)
    print(json.dumps({args.post_id:value},ensure_ascii=False,indent=2))

if __name__=='__main__':
    main()
