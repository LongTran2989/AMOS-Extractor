// npm run remark-audit -- --scope scope.csv --infos infos.csv --revisions revisions.csv [--current current.csv] out.xlsx
// Inputs are the AMOS exports (CSV, or xlsx) of extract_remark_history_{scope,infos,revisions,current}.sql.
import { writeFileSync } from "node:fs";
import { readTableFile } from "../dwh/compare.ts";
import { runAudit } from "./audit.ts";
import { buildXlsx } from "./xlsxWrite.ts";

export const REMARK_AUDIT_USAGE =
  "Usage: npm run remark-audit -- --scope scope.csv --infos infos.csv --revisions revisions.csv [--current current.csv] out.xlsx";

export function remarkAuditCli(args: string[], log: (s: string) => void): number {
  const opts = new Map<string, string>();
  const positional: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    const m = /^--(scope|infos|revisions|current)(?:=(.*))?$/.exec(a);
    if (m) opts.set(m[1]!, m[2] ?? args[++i] ?? "");
    else positional.push(a);
  }
  const out = positional[0];
  if (!opts.get("scope") || !(opts.get("infos") || opts.get("revisions")) || !out || !/\.xlsx$/i.test(out)) {
    log(REMARK_AUDIT_USAGE);
    return 1;
  }
  const read = (k: string) => (opts.get(k) ? readTableFile(opts.get(k)!) : undefined);
  const result = runAudit({ scope: read("scope")!, infos: read("infos"), revisions: read("revisions"), current: read("current") });
  writeFileSync(out, buildXlsx(result.sheets));
  const n = (name: string) => result.sheets.find(s => s.name === name)!.rows.length;
  log(`Wrote ${out}: ${result.events.length} work orders with Remarks history, ${n("qc_entries")} QC lines, ${n("ky_ho")} ký hộ, ${n("sua_xoa")} sửa/xóa, ${n("can_duyet")} cần duyệt.`);
  return 0;
}
