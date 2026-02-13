import sys
import re

def parse_md(text):
    html = []
    html.append("<html><head><style>body{font-family:Helvetica,Arial,sans-serif;max-width:800px;margin:40px auto;padding:20px;line-height:1.6;color:#333} h1,h2,h3{color:#2c3e50;margin-top:1.5em;margin-bottom:0.5em} h1{border-bottom:2px solid #eee;padding-bottom:10px} pre{background:#f8f9fa;padding:15px;border-radius:5px;overflow-x:auto;border:1px solid #e9ecef} code{font-family:Consolas,Monaco,'Courier New',monospace;background:#f8f9fa;padding:2px 4px;border-radius:3px;color:#e83e8c} table{width:100%;border-collapse:collapse;margin:20px 0} th,td{border:1px solid #dee2e6;padding:12px;text-align:left} th{background:#f8f9fa} li{margin-bottom:5px}</style></head><body>")
    
    in_code_block = False
    in_list = False
    
    lines = text.split('\n')
    for i, line in enumerate(lines):
        stripped = line.strip()
        
        # Code blocks
        if stripped.startswith('```'):
            in_code_block = not in_code_block
            html.append('<pre><code>' if in_code_block else '</code></pre>')
            continue
            
        if in_code_block:
            html.append(line + "\n")
            continue
            
        # Lists
        if stripped.startswith('- ') or stripped.startswith('* '):
            if not in_list:
                html.append("<ul>")
                in_list = True
            content = stripped[2:]
            # Basic bold parsing
            content = re.sub(r'\*\*(.*?)\*\*', r'<b>\1</b>', content)
            html.append(f"<li>{content}</li>")
            continue
        elif in_list and stripped == "":
            # End of list via empty line logic (simplified)
            pass
        elif in_list and not (stripped.startswith('- ') or stripped.startswith('* ')):
             if stripped: # If line has content but not list item, close list
                 html.append("</ul>")
                 in_list = False
        
        if stripped == "":
            if in_list:
                html.append("</ul>")
                in_list = False
            continue

        # Headers
        if stripped.startswith('# '):
            html.append(f"<h1>{stripped[2:]}</h1>")
        elif stripped.startswith('## '):
            html.append(f"<h2>{stripped[3:]}</h2>")
        elif stripped.startswith('### '):
            html.append(f"<h3>{stripped[4:]}</h3>")
        elif stripped.startswith('#### '):
            html.append(f"<h4>{stripped[5:]}</h4>")
        
        # Paragraphs
        else:
            content = stripped
            # Basic bold parsing
            content = re.sub(r'\*\*(.*?)\*\*', r'<b>\1</b>', content)
            # Basic link parsing [text](url)
            content = re.sub(r'\[(.*?)\]\((.*?)\)', r'<a href="\2">\1</a>', content)
            html.append(f"<p>{content}</p>")
            
    if in_list:
        html.append("</ul>")
        
    html.append("</body></html>")
    return "\n".join(html)

if __name__ == "__main__":
    if len(sys.argv) > 1:
        with open(sys.argv[1], 'r') as f:
            print(parse_md(f.read()))
