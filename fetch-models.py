import base64, hashlib, json, os, pathlib, urllib.request
from concurrent.futures import ThreadPoolExecutor

def download(item):
    url = 'https://api.github.com/repos/inspiration-smuggler/gesture-christmas-tree/git/blobs/' + item['sha']
    request = urllib.request.Request(url, headers={'Accept': 'application/vnd.github+json', 'User-Agent': 'Christmas-demo-build', 'Authorization': 'Bearer ' + os.environ['GITHUB_TOKEN']})
    with urllib.request.urlopen(request, timeout=120) as response:
        data = base64.b64decode(json.load(response)['content'])
    assert len(data) == item['size']
    assert hashlib.sha256(data).hexdigest() == item['sha256']
    target = pathlib.Path('site') / item['path']
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)

with ThreadPoolExecutor(max_workers=4) as pool:
    list(pool.map(download, json.loads(pathlib.Path('models.json').read_text())))
print('All public model files verified.')
