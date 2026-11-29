import re, glob, json, sys, os
_HERE = os.path.dirname(os.path.abspath(__file__))
ORIG = os.path.normpath(os.path.join(_HERE, "../../FiscalConfigurationApp_RE/src/FiscalConfigurationApp"))
PORT = os.path.normpath(os.path.join(_HERE, "../src"))

def methods_cs(src):
    """(name, start, end) для методов C# по балансу скобок."""
    out = []
    for m in re.finditer(r'\n\t(?:public|private|protected|internal)[^\n(]*?\s(\w+)\s*\([^)]*\)\s*\n\t\{', src):
        i = m.end(); depth = 1
        while depth and i < len(src):
            c = src[i]; depth += (c == '{') - (c == '}'); i += 1
        out.append((m.group(1), m.start(), i))
    return out

def methods_ts(src):
    out = []
    for m in re.finditer(r'\n\s*(?:(?:private|public|protected|static|async|get)\s+)*(\w+)\s*(?:=\s*async\s*)?\([^)]*\)\s*(?::[^{=]+)?(?:=>)?\s*\{', src):
        i = m.end(); depth = 1
        while depth and i < len(src):
            c = src[i]; depth += (c == '{') - (c == '}'); i += 1
        out.append((m.group(1), m.start(), i))
    return out

def enclosing(ms, pos):
    best = None
    for n, a, b in ms:
        if a <= pos < b and (best is None or a > best[1]): best = (n, a, b)
    return best

def args_span(src, start):
    """Текст аргументов вызова от '(' с учётом вложенности."""
    i = src.index('(', start); depth = 0; j = i
    while j < len(src):
        c = src[j]
        if c in '([{': depth += 1
        elif c in ')]}':
            depth -= 1
            if depth == 0: return src[i+1:j], j
        j += 1
    return src[i+1:], len(src)

RESP_CS = re.compile(r'\.(?:getString|getInt|getLong|getBool|getDecimal|getDouble|getArray|getObject|getDateTime|getStringOrNull|getIntOrNull|ContainsKey|getStringOrEmpty|getUInt|getByte)\("(\w+)"\)|\["(\w+)"\]')
RESP_TS = re.compile(r'(?:getString|getInt|getLong|getBool|getDecimal|getNumber|getArray|getObject|getDateTime|has|vStr|vInt|vNum|vBool|req)\(\s*\w+\s*,\s*"(\w+)"|\.(\w+)\b|\["(\w+)"\]')

def collect(root, exts, call_re, lang):
    calls = []
    for f in sorted(sum([glob.glob(f"{root}/**/*.{e}", recursive=True) for e in exts], [])):
        if "/gen/" in f: continue
        src = open(f, encoding="utf-8", errors="ignore").read()
        ms = methods_cs(src) if lang == "cs" else methods_ts(src)
        for m in call_re.finditer(src):
            args, end = args_span(src, m.start())
            cm = re.search(r'"([a-zA-Z]+/[A-Za-z]+/?)"', args)
            cmd = cm.group(1) if cm else None
            # ключи запроса: литеральные ключи внутри args
            if lang == "cs": keys = re.findall(r'\["(\w+)"\]\s*=', args)
            else:
                tail = args[cm.end():] if cm else args
                keys = re.findall(r'(?:^|[{,\s])(\w+)\s*:', tail) + re.findall(r'"(\w+)"\s*:', tail) + re.findall(r'[{,]\s*(\w+)\s*(?=[,}])', tail)
            keys = sorted(set(k for k in keys if k not in ("showError","throwError","isBackground","doNotUseFmNumber","method") or k == "method"))
            enc = enclosing(ms, m.start())
            body = src[end:enc[2]] if enc else src[end:end+1500]
            resp = set()
            for r in (RESP_CS if lang == "cs" else RESP_TS).finditer(body):
                k = next(g for g in r.groups() if g)
                if lang == "ts" and r.group(2) and not r.group(2)[0].islower(): continue
                resp.add(k)
            calls.append({"cmd": cmd, "file": os.path.relpath(f, root), "line": src[:m.start()].count("\n")+1,
                          "method": enc[0] if enc else "?", "req": keys, "resp": sorted(resp), "raw": None if cmd else args[:120]})
    return calls

orig = collect(ORIG, ["cs"], re.compile(r'RequestHelper\.MakeRequest\b'), "cs")
port = collect(PORT, ["ts", "tsx"], re.compile(r'\bmakeRequest\('), "ts")
json.dump({"orig": orig, "port": port}, open(sys.argv[1] if len(sys.argv) > 1 else "api.json", "w"), ensure_ascii=False, indent=1)
print(len(orig), "original calls,", len(port), "port calls")
print("orig без литерала команды:", [(c["file"], c["line"], c["raw"]) for c in orig if not c["cmd"]][:10])
print("port без литерала команды:", [(c["file"], c["line"], c["raw"]) for c in port if not c["cmd"]][:10])
