#!/home/th/python_venv/bin/python
#Activate venv:
# source python_venv/bin/activateimport json
import sys
import urllib.request
from pathlib import Path
from urllib.parse import quote, unquote

URL = "https://github.com/coaspo/rep/tree/br1/w/apps/browser-extnsions/ai-prompt"

def download(url, dest):
    """1) list the files at the folder URL, 2) download each one (recursing into subfolders)."""
    print("Download from:", url, "\to:", dest)
    dest.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    items = json.load(urllib.request.urlopen(req))["payload"]["codeViewTreeRoute"]["tree"]["items"]
    print("Downloads from", item['name')
    for item in items:
        print("  item:", item['name'])
        child = f"{url}/{quote(item['name'])}"
        if item["contentType"] == "directory":
            download(child, dest / item["name"])
        elif item["contentType"] == "file":
            urllib.request.urlretrieve(child.replace("/tree/", "/raw/", 1), dest / item["name"])
            print("   saved", dest / item["name"])


def main(url):
    url = url.strip().rstrip("/")
    download(url, Path.home() / "Desktop" / unquote(url.split("/")[-1]))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else URL)
