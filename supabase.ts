:root {
  --bg: #f5f7fb;
  --card: #ffffff;
  --text: #101828;
  --muted: #667085;
  --line: #e4e7ec;
  --primary: #155eef;
  --primary-soft: #eff4ff;
  --danger: #d92d20;
  --danger-soft: #fef3f2;
  --success: #039855;
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: var(--bg); color: var(--text); font-family: Arial, Helvetica, sans-serif; }
a { color: inherit; }
button, input, select, textarea { font: inherit; }
.container { max-width: 1200px; margin: 0 auto; padding: 16px; }
.card { background: var(--card); border: 1px solid var(--line); border-radius: 20px; box-shadow: 0 1px 2px rgba(16,24,40,0.04); }
.card-pad { padding: 18px; }
.grid { display: grid; gap: 16px; }
.grid-2 { grid-template-columns: repeat(2, minmax(0,1fr)); }
.grid-3 { grid-template-columns: repeat(3, minmax(0,1fr)); }
.grid-4 { grid-template-columns: repeat(4, minmax(0,1fr)); }
@media (max-width: 900px) { .grid-2, .grid-3, .grid-4 { grid-template-columns: 1fr; } }
.row { display: flex; gap: 12px; align-items: center; }
.space-between { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.h1 { font-size: 30px; font-weight: 700; margin: 0; }
.h2 { font-size: 20px; font-weight: 700; margin: 0 0 4px; }
.muted { color: var(--muted); }
.badge { display: inline-block; padding: 6px 10px; border-radius: 999px; background: var(--primary-soft); color: var(--primary); font-size: 12px; font-weight: 700; }
.badge-danger { background: var(--danger-soft); color: var(--danger); }
.badge-success { background: #ecfdf3; color: var(--success); }
.button { background: var(--primary); color: white; border: none; padding: 12px 16px; border-radius: 14px; cursor: pointer; font-weight: 700; }
.button.secondary { background: white; color: var(--text); border: 1px solid var(--line); }
.button.ghost { background: transparent; color: var(--text); border: 1px solid var(--line); }
.button:disabled { opacity: 0.5; cursor: not-allowed; }
.input, .select, .textarea { width: 100%; padding: 12px 14px; border: 1px solid var(--line); border-radius: 14px; background: white; }
.label { display: block; margin-bottom: 6px; font-size: 14px; font-weight: 700; }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
th, td { text-align: left; padding: 12px; border-bottom: 1px solid var(--line); font-size: 14px; }
.nav { display: flex; gap: 10px; flex-wrap: wrap; }
.nav button.active { background: var(--primary); color: white; border-color: var(--primary); }
.notice { padding: 12px 14px; border-radius: 14px; border: 1px solid var(--line); background: white; }
.small { font-size: 12px; }
.line-card { border: 1px solid var(--line); border-radius: 16px; padding: 14px; background: #fff; }
.stat { font-size: 32px; font-weight: 800; }
.topbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 16px; }
@media (max-width: 700px) { .topbar { flex-direction: column; align-items: stretch; } }
