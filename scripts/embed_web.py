Import("env")

import base64
import mimetypes
from pathlib import Path
import re


project = Path(env.subst("$PROJECT_DIR"))
data = project / "data"
generated_dir = project / ".pio" / "generated"
generated_dir.mkdir(parents=True, exist_ok=True)
env.Append(CPPPATH=[str(generated_dir)])

html = (data / "index.html").read_text(encoding="utf-8")
styles = (data / "style.css").read_text(encoding="utf-8")
script = (data / "app.js").read_text(encoding="utf-8")
config = (data / "config.js").read_text(encoding="utf-8")

asset_references = set(
    re.findall(r"/assets/([A-Za-z0-9._-]+)", html + styles + script)
)
for asset_name in asset_references:
    asset_path = data / "assets" / asset_name
    if not asset_path.is_file():
        raise RuntimeError(f"Web UI asset is missing: {asset_path}")
    encoded = base64.b64encode(asset_path.read_bytes()).decode("ascii")
    mime_type = {
        ".woff2": "font/woff2",
    }.get(asset_path.suffix, mimetypes.guess_type(asset_path.name)[0])
    mime_type = mime_type or "application/octet-stream"
    data_uri = f"data:{mime_type};base64,{encoded}"
    html = html.replace(f"/assets/{asset_name}", data_uri)
    styles = styles.replace(f"/assets/{asset_name}", data_uri)
    script = script.replace(f"/assets/{asset_name}", data_uri)

html, stylesheet_count = re.subn(
    r"""<link\b(?=[^>]*\brel=["']stylesheet["'])(?=[^>]*\bhref=["']/style\.css["'])[^>]*>""",
    lambda _: f"<style>\n{styles}\n</style>",
    html,
    count=1,
)
html, scripts_count = re.subn(
    r"""<script\b(?=[^>]*\bsrc=["']/config\.js["'])[^>]*>\s*</script>\s*<script\b(?=[^>]*\bsrc=["']/app\.js["'])(?=[^>]*\bdefer)[^>]*>\s*</script>""",
    lambda _: f"<script>\n{config}\n</script>\n<script>\n{script}\n</script>",
    html,
    count=1,
)
if stylesheet_count != 1 or scripts_count != 1:
    raise RuntimeError("UI asset references in data/index.html do not match the embed script.")
if re.search(r"/assets/[A-Za-z0-9._-]+", html + styles + script):
    raise RuntimeError("A web UI asset reference was not embedded.")

generated = f'const char page[] PROGMEM=R"STUDIO(\n{html}\n)STUDIO";\n'
(generated_dir / "page.h").write_text(generated, encoding="utf-8")
