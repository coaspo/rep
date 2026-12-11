#!/home/th/python_venv/bin/python
#Activate venv:
# source python_venv/bin/activate
"""Describe a task in words -> get a Linux command, its etymology and a short note.

Type a description        -> command is printed and placed in the Up-arrow history as "!command"
Press Up, edit, Enter     -> a line starting with "!" is executed
Type exit (or Ctrl-C)     -> quit

LLM-neutral: any OpenAI-compatible /chat/completions endpoint (Ollama, OpenAI, vLLM, LM Studio, ...).
  LLM_BASE_URL  default http://localhost:11434/v1
  LLM_MODEL     required
  LLM_API_KEY   optional
"""
import json
import os
import platform
import re
import readline
import subprocess
import sys
import urllib.request

BASE = "https://generativelanguage.googleapis.com/v1beta/openai"
MODEL = "gemini-3.1-flash-lite"
KEY = ""

SYSTEM = """Convert the user's description of a Linux task into ONE shell command.
Reply with ONLY a JSON object: {{"command": "...", "etymology": "...", "note": "..."}}
- etymology: "name=expansion" for the main command, e.g. "pkill=process kill".
  If you are not certain of the origin, write "name=?". Never guess.
- note: very short phrases, one line. Add alternatives only if useful, e.g. "May also use: pkill -9 x".
- If the task is unclear, use "" for command and put a short question in note.
Environment: {distro}, shell {shell}, cwd {cwd}."""


def distro():
    try:
        with open("/etc/os-release") as f:
            return re.search(r'PRETTY_NAME="?([^"\n]*)', f.read()).group(1)
    except (OSError, AttributeError):
        return platform.system()


def ask_llm(text):
    body = {"model": MODEL, "temperature": 0, "messages": [
        {"role": "system", "content": SYSTEM.format(
            distro=distro(), shell=os.environ.get("SHELL", "sh"), cwd=os.getcwd())},
        {"role": "user", "content": text}]}
    req = urllib.request.Request(
        f"{BASE}/chat/completions", json.dumps(body).encode(),
        {"Content-Type": "application/json", "Authorization": f"Bearer {KEY}"})
    with urllib.request.urlopen(req, timeout=120) as r:
        content = json.load(r)["choices"][0]["message"]["content"]
    return json.loads(re.search(r"\{.*\}", content, re.S).group(0))


def describe(text):
    try:
        out = ask_llm(text)
    except Exception as e:  # network, bad JSON, wrong model name, ...
        print(f"LLM error: {e}")
        return
    cmd = (out.get("command") or "").strip()
    if not cmd:
        print(out.get("note") or "?")
        return
    print(cmd)
    print(out.get("etymology") or f"{cmd.split()[0]}=?")
    print(out.get("note") or "")
    readline.add_history("!" + cmd)          # Up arrow brings it back, ready to run


def short_cwd():
    cwd, home = os.getcwd(), os.path.expanduser("~")
    return "~" + cwd[len(home):] if cwd == home or cwd.startswith(home + os.sep) else cwd


def run(cmd):
    if cmd == "cd" or cmd.startswith("cd "):  # a subprocess cannot change our folder
        try:
            os.chdir(os.path.expanduser(cmd[2:].strip() or "~"))
        except OSError as e:
            print(e)
        return
    try:
        subprocess.run(cmd, shell=True)
    except KeyboardInterrupt:
        print()


def main():
    print("Hit enter to open a web page. Copy the API key.")
    KEY = input("enter API key:")
    while True:
        try:
            line = input(f"{short_cwd()}> ").strip()
        except (KeyboardInterrupt, EOFError):
            print()
            break
        if line == "exit":
            break
        if line.startswith("!"):
            run(line[1:].strip())
        elif line:
            describe(line)


if __name__ == "__main__":
    main()
