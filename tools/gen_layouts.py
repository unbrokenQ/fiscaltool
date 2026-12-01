"""Генерирует src/gen/<Form>.json из InitializeComponent() декомпилированных форм WinForms.
Запуск: python3 tools/gen_layouts.py ../FiscalConfigurationApp_RE/src/FiscalConfigurationApp src/gen"""
import re, sys, json, os, glob

root, out = sys.argv[1], sys.argv[2]
KEEP = {"Label","Button","TextBox","ComboBox","CheckBox","RadioButton","NumericUpDown","DateTimePicker","ListBox",
        "CheckedListBox","DataGridView","Panel","GroupBox","TabControl","TabPage","ProgressBar","PictureBox","StatusStrip"}

def lit(v):
    v = v.strip()
    m = re.match(r'^"((?:[^"\\]|\\.)*)"$', v)
    if m: return json.loads('"' + m.group(1) + '"')
    if v in ("true", "false"): return v == "true"
    m = re.match(r"^'(.)'$", v)
    if m: return m.group(1)
    m = re.match(r'^-?\d+$', v)
    if m: return int(v)
    m = re.match(r'^\(\w+\)(-?\d+)$', v)
    if m: return int(m.group(1))
    m = re.match(r'new (?:Point|Size)\((-?\d+), (-?\d+)\)', v)
    if m: return [int(m.group(1)), int(m.group(2))]
    m = re.match(r'new decimal\(new int\[4\] \{ (-?\d+), 0, 0, (\d+) \}\)', v)
    if m: return int(m.group(1)) / (10 ** (int(m.group(2)) >> 16))
    m = re.match(r'new Font\("[^"]+", ([\d.]+)f, \(FontStyle\)(\d+)', v)
    if m: return {"size": float(m.group(1)), "bold": int(m.group(2)) & 1 == 1}
    return None

def strings(s):
    return [json.loads('"' + x + '"') for x in re.findall(r'"((?:[^"\\]|\\.)*)"', s)]

def parse(path):
    src = open(path, encoding="utf-8").read()
    i = src.find("private void InitializeComponent()")
    if i < 0: return None
    ic = src[i:]
    cls = re.search(r'class (\w+)', src).group(1)
    P, kids = {}, {}
    def g(n): return P.setdefault(n, {})
    def ctl(e):
        m = re.match(r'\(\((?:\w+)\)(\w+)\)$', e) or re.match(r'(\w+)$', e)
        return m.group(1) if m else None
    for m in re.finditer(r'(\w+) = new ([\w.]+)\(', ic):
        g(m.group(1)).setdefault("type", m.group(2).split(".")[-1])
    for m in re.finditer(r'^\s*(\(\(\w+\)\w+\)|\w+)\.(\w+) = (.+?);\s*$', ic, re.M):
        n = ctl(m.group(1))
        if n: g(n)[m.group(2)] = m.group(3)
    for m in re.finditer(r'(\(\(\w+\)\w+\)|\w+)\.Controls\.Add\(\(Control\)(?:\(object\))?(\w+)\);', ic):
        p = ctl(m.group(1)) if not m.group(1).startswith("((Control)this") else "this"
        if m.group(1) in ("this", "((Control)this)"): p = "this"
        kids.setdefault(p, [])
        if m.group(2) not in kids[p]: kids[p].append(m.group(2))
    for m in re.finditer(r'\(\(TabControl\)(\w+)\)\.TabPages\.Add|(\w+)\.TabPages\.Add\(\((?:TabPage)?\)?(?:\(object\))?(\w+)\)', ic):
        pass
    for m in re.finditer(r'(\w+)\.Controls\.Add\(\(Control\)\(object\)(\w+)\)', ic):
        pass
    ev = {}
    for m in re.finditer(r'(\(\(\w+\)\w+\)|\w+)\.(\w+) \+= (\w+);', ic):
        n = ctl(m.group(1)) or "this"
        if m.group(1) in ("this", "((Control)this)", "((Form)this)", "((UserControl)this)"): n = "this"
        ev.setdefault(n, {})[m.group(2)] = m.group(3)
    # StatusStrip показывает не свой Text, а текст первой ToolStripStatusLabel из Items.AddRange.
    for m in re.finditer(r'\(\(ToolStrip\)(\w+)\)\.Items\.AddRange\(new ToolStripItem\[\d+\]\s*\{\s*\(ToolStripItem\)(\w+)', ic):
        strip, label = m.group(1), m.group(2)
        g(strip)["Text"] = P.get(label, {}).get("Text", '""')
    items = {}
    for m in re.finditer(r'(\w+)\.Items\.AddRange\(new object\[\d+\]\s*\{(.*?)\}\);', ic, re.S):
        items[m.group(1)] = strings(m.group(2))
    cols = {}
    for m in re.finditer(r'(\w+)\.Columns\.AddRange\(new DataGridViewColumn\[\d+\]\s*\{(.*?)\}\);', ic, re.S):
        names = re.findall(r'\(DataGridViewColumn\)(\w+)', m.group(2))
        cols[m.group(1)] = [{"name": c, "header": lit(P.get(c, {}).get("HeaderText", '""')) or ""} for c in names]
    def node(n):
        p = P.get(n, {})
        t = p.get("type")
        if t not in KEEP: return None
        d = {"name": n, "type": t}
        tab_index = lit(p.get("TabIndex", ""))
        if isinstance(tab_index, int):
            d["tabIndex"] = tab_index
        loc = lit(p.get("Location", "new Point(0, 0)")); size = lit(p.get("Size", "new Size(0, 0)"))
        d["x"], d["y"] = loc; d["w"], d["h"] = size
        for k, v in p.items():
            if k in ("type", "Location", "Size", "Name", "TabIndex"): continue
            if k in ("Text", "Enabled", "Visible", "ReadOnly", "Multiline", "PasswordChar", "UseSystemPasswordChar", "MaxLength",
                     "DropDownStyle", "Maximum", "Minimum", "DecimalPlaces", "Increment", "Checked", "CheckState", "Format",
                     "CustomFormat", "ShowUpDown", "Font", "ScrollBars", "WordWrap", "Value", "DisplayMember", "ValueMember",
                     "SelectionMode", "Dock", "DialogResult", "BorderStyle", "ForeColor", "TextAlign"):
                val = lit(v)
                if val is not None: d[k[0].lower() + k[1:]] = val
        if n in items: d["items"] = items[n]
        if n in cols: d["columns"] = cols[n]
        if n in ev: d["events"] = ev[n]
        ch = [node(k) for k in kids.get(n, [])]
        ch = [c for c in ch if c]
        if ch: d["children"] = ch
        return d
    T = P.get("this", {})
    def ref(v):
        if not v: return None
        m = re.search(r'(\w+)$', v); return m.group(1) if m else None
    form = {
        "name": cls,
        "title": lit(T.get("Text", '""')) or "",
        "width": lit(T.get("ClientSize", "new Size(0, 0)"))[0],
        "height": lit(T.get("ClientSize", "new Size(0, 0)"))[1],
        "accept": ref(T.get("AcceptButton")),
        "cancel": ref(T.get("CancelButton")),
        "events": ev.get("this", {}),
        "controls": [c for c in (node(k) for k in kids.get("this", [])) if c],
    }
    if form["width"] == 0:
        s = lit(T.get("Size", "new Size(0, 0)")); form["width"], form["height"] = s
    return form

os.makedirs(out, exist_ok=True)
names = []
tab_order = {}

def extract_tab_order(controls):
    order = {}
    for control in controls:
        index = control.pop("tabIndex", None)
        if index is not None:
            order[control["name"]] = index
        order.update(extract_tab_order(control.get("children", [])))
    return order

for path in sorted(glob.glob(os.path.join(root, "**", "*.cs"), recursive=True)):
    f = parse(path)
    if not f or not f["controls"]: continue
    tab_order[f["name"]] = extract_tab_order(f["controls"])
    json.dump(f, open(os.path.join(out, f["name"] + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    names.append(f["name"])
with open(os.path.join(out, "tabOrder.json"), "w", encoding="utf-8") as output:
    output.write("{\n")
    output.write(",\n".join(f" {json.dumps(name)}: {json.dumps(order, sort_keys=True)}" for name, order in sorted(tab_order.items())))
    output.write("\n}\n")
print(len(names), "forms:", " ".join(names))
