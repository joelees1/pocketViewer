Import("env")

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

generated = f'const char page[] PROGMEM=R"STUDIO(\n{html}\n)STUDIO";\n'
(generated_dir / "page.h").write_text(generated, encoding="utf-8")
