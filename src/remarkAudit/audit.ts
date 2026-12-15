// Remarks audit (eSign): who wrote each line of a work order's Remarks, and who signed for someone else
// ("ký hộ") or changed/removed someone else's line. Pure logic, no file access: input tables are the CSV
// exports of extract_remark_history_{scope,infos,revisions,current}.sql, output is report sheets.
//
// A Remarks save is logged one of two ways (probed 2026-12-15, see SESSION_CONTEXT.md):
//   INFO  bohi_info.action "Remarks were modified to:<br/>line<br/>line" = the Remarks after the save,
//         cut at 255 characters (newest lines are on top, so the cut drops the oldest lines at the bottom).
//   REV   bohi_changes.action "Remarks were modified", XML with the wo_remarks rows before (DELETE, oldValue)
//         and after (INSERT, newValue) the save, in full.
// The author of a line is the user of the first save in which it appears (lines counted as a multiset).
import type { Table } from "../stitch/stitch.ts";
import type { Sheet } from "./xlsxWrite.ts";

export const INFO_PREFIX = "Remarks were modified to:";
export const INFO_MAX = 255;
export const SIMILARITY_EDIT = 0.6;
export const UNKNOWN = "?";

export type Source = "INFO" | "REV";

export interface Save {
  event: string;
  objectType: string;
  source: Source;
  id: string;
  sign: string;
  date: number; // days since 1971-12-31
  time: number; // minutes since midnight, local
  pc: string;
  ip: string;
  after: string[];
  before?: string[]; // REV only
  truncated: boolean;
  partialXml: boolean;
  mergedInfo?: string; // an INFO of the same save, folded into this REV
}

export interface AuditInput {
  scope: Table;
  infos?: Table;
  revisions?: Table;
  current?: Table;
  /** VAE IDs of the QC inspectors: only they may write a QC line. Undefined = no list given (not checked). */
  qcInspectors?: Set<string>;
}

/** Every well-formed VAE ID found anywhere in a table (the QC inspector list, in whatever layout). */
export function idsInTable(t: Table): Set<string> {
  const out = new Set<string>();
  for (const row of [t.header, ...t.rows]) for (const v of row) for (const m of v.matchAll(/(?<![A-Z])VAE\s?(\d{5})(?!\d)/gi)) out.add(`VAE${m[1]}`);
  return out;
}

// ---------------------------------------------------------------- reading the exports

/** AMOS export cell: NULL may be written as a single space. */
const cell = (v: string | undefined) => (v === undefined || v.trim() === "" ? "" : v);

/** AMOS export number: may carry apostrophe (or comma) thousands separators. */
export function num(v: string | undefined): number {
  const s = cell(v).replace(/['’,\s]/g, "");
  return s === "" ? NaN : Number(s);
}

function column(t: Table, file: string, ...names: string[]): (row: string[]) => string {
  const lower = t.header.map(h => h.trim().toLowerCase());
  for (const n of names) {
    const i = lower.indexOf(n.toLowerCase());
    if (i >= 0) return row => cell(row[i]);
  }
  throw new Error(`The ${file} file has no column ${names[0]}. Is it the export of the right query?`);
}

export const normLine = (s: string) => s.replace(/\s+/g, " ").trim();

/** Lines of an Info action, the partial last line dropped when the text was cut at 255. */
export function parseInfoAction(action: string): { lines: string[]; truncated: boolean } {
  const truncated = [...action].length >= INFO_MAX;
  let rest = action.startsWith(INFO_PREFIX) ? action.slice(INFO_PREFIX.length) : action;
  rest = rest.replace(/^\s*<br\s*\/?>/i, "");
  const parts = rest.split(/<br\s*\/?>|\r?\n/i);
  if (truncated) parts.pop();
  return { lines: parts.map(normLine).filter(l => l !== ""), truncated };
}

const decodeXml = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");

function xmlValue(col: string, tag: "newValue" | "oldValue"): string | undefined {
  if (new RegExp(`<${tag}\\s*/>`).test(col)) return "";
  const m = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(col);
  return m ? decodeXml(m[1]!) : undefined;
}

/** wo_remarks rows before and after a Revision, from its businessObjectChanges XML. */
export function parseRevXml(xml: string): { before: string[]; after: string[]; partial: boolean; found: boolean } {
  const before: [number, string][] = [];
  const after: [number, string][] = [];
  let partial = false;
  let found = false;
  for (const table of xml.match(/<table>[\s\S]*?<\/table>/g) ?? []) {
    if (!/^<table>(?:<datetime>[^<]*<\/datetime>)?\s*<name>wo_remarks<\/name>/.test(table)) continue;
    found = true;
    for (const row of table.match(/<row>[\s\S]*?<\/row>/g) ?? []) {
      const tx = /<transactionType>(\w+)<\/transactionType>/.exec(row)?.[1] ?? "";
      let recno = NaN;
      let oldText: string | undefined;
      let newText: string | undefined;
      for (const col of row.match(/<column>[\s\S]*?<\/column>/g) ?? []) {
        const name = /<name>([^<]*)<\/name>/.exec(col)?.[1];
        if (name === "recno") recno = Number(xmlValue(col, "newValue") ?? xmlValue(col, "oldValue"));
        if (name === "text") {
          oldText = xmlValue(col, "oldValue");
          newText = xmlValue(col, "newValue");
        }
      }
      if (tx === "DELETE") before.push([recno, oldText ?? ""]);
      else if (tx === "INSERT") after.push([recno, newText ?? ""]);
      else {
        // An UPDATE only lists what changed, so neither side is the whole Remarks.
        partial = true;
        if (oldText !== undefined) before.push([recno, oldText]);
        if (newText !== undefined) after.push([recno, newText]);
      }
    }
  }
  const lines = (rows: [number, string][]) =>
    rows
      .sort((a, b) => a[0] - b[0])
      .map(r => normLine(r[1]))
      .filter(l => l !== "");
  return { before: lines(before), after: lines(after), partial, found };
}

export function readSaves(input: AuditInput): Save[] {
  const saves: Save[] = [];
  if (input.infos) {
    const t = input.infos;
    const f = "infos";
    const get = {
      type: column(t, f, "z_HIST_OBJECT_TYPE", "mime_type"),
      event: column(t, f, "z_HIST_OBJECT_ID", "primkey"),
      id: column(t, f, "z_HIST_INFO_ID", "infono_i"),
      sign: column(t, f, "z_HIST_INFO_SIGN", "user_sign"),
      date: column(t, f, "z_HIST_INFO_DATE", "entry_date"),
      time: column(t, f, "z_HIST_INFO_TIME", "entry_time"),
      pc: column(t, f, "z_HIST_INFO_PC", "pc_name"),
      ip: column(t, f, "z_HIST_INFO_IP", "ip_address"),
      action: column(t, f, "z_HIST_INFO_ACTION", "action"),
    };
    for (const r of t.rows) {
      const action = get.action(r);
      if (!action.startsWith(INFO_PREFIX)) continue;
      const { lines, truncated } = parseInfoAction(action);
      saves.push({
        event: String(num(get.event(r))),
        objectType: get.type(r),
        source: "INFO",
        id: String(num(get.id(r))),
        sign: get.sign(r).trim().toUpperCase(),
        date: num(get.date(r)),
        time: num(get.time(r)),
        pc: get.pc(r),
        ip: get.ip(r),
        after: lines,
        truncated,
        partialXml: false,
      });
    }
  }
  if (input.revisions) {
    const t = input.revisions;
    const f = "revisions";
    const get = {
      type: column(t, f, "z_HIST_OBJECT_TYPE", "mime_type"),
      event: column(t, f, "z_HIST_OBJECT_ID", "primkey"),
      id: column(t, f, "z_HIST_REV_ID", "changesno_i"),
      sign: column(t, f, "z_HIST_REV_SIGN", "user_sign"),
      date: column(t, f, "z_HIST_REV_DATE", "changes_date"),
      time: column(t, f, "z_HIST_REV_TIME", "changes_time"),
      pc: column(t, f, "z_HIST_REV_PC", "pc_name"),
      ip: column(t, f, "z_HIST_REV_IP", "ip_address"),
      xml: column(t, f, "z_HIST_REV_XML", "changes"),
    };
    for (const r of t.rows) {
      const x = parseRevXml(get.xml(r));
      if (!x.found) continue;
      saves.push({
        event: String(num(get.event(r))),
        objectType: get.type(r),
        source: "REV",
        id: String(num(get.id(r))),
        sign: get.sign(r).trim().toUpperCase(),
        date: num(get.date(r)),
        time: num(get.time(r)),
        pc: get.pc(r),
        ip: get.ip(r),
        after: x.after,
        before: x.before,
        truncated: false,
        partialXml: x.partial,
      });
    }
  }
  return saves;
}

// ---------------------------------------------------------------- line content

export type QcKind = "QC_OK" | "QC_NOT_OK" | "QC_DONE";

export interface LineFacts {
  ids: string[]; // well-formed, VAE#####
  badIds: string[]; // VAE + a number of another length
  qc?: QcKind;
  waitQc: boolean; // "WAIT QC", "CHỜ QC": someone asks a QC inspector to come and check
  qcWordUnmatched: boolean; // the line says QC but neither a QC result nor a request
  kind: QcKind | "CHO_QC" | "GSGT" | "KHAC";
}

const QC_RE = /QC[\s:.\-]*(?:CHECKED[\s:.\-]*)?(NOT[\s:.\-]*OK|N\/?OK|OK|DONE)(?![A-Z])/i;

/** A request for QC: WAIT(ING) (FOR) QC, CHỜ/CHO QC, ĐỢI/DOI QC. */
const WAIT_QC_RE = /(?:WAIT(?:ING)?(?:\s*FOR)?|CHỜ|CHO|ĐỢI|DOI)[\s:.\-]*QC(?![A-Z])/iu;

export function lineFacts(line: string): LineFacts {
  const ids: string[] = [];
  const badIds: string[] = [];
  for (const m of line.matchAll(/(?<![A-Z])VAE\s?(\d+)/gi)) {
    if (m[1]!.length === 5) ids.push(`VAE${m[1]}`);
    else badIds.push(m[0]);
  }
  const q = QC_RE.exec(line);
  let qc: QcKind | undefined;
  if (q) {
    const word = q[1]!.toUpperCase().replace(/[\s:.\-]/g, "");
    qc = word === "OK" ? "QC_OK" : word === "DONE" ? "QC_DONE" : "QC_NOT_OK";
  }
  const waitQc = !qc && WAIT_QC_RE.test(line.normalize("NFC"));
  const qcWordUnmatched = !qc && !waitQc && /(?<![A-Z])QC/i.test(line);
  const kind = qc ?? (waitQc ? "CHO_QC" : /GSGT/i.test(line) ? "GSGT" : "KHAC");
  return { ids: [...new Set(ids)], badIds, qc, waitQc, qcWordUnmatched, kind };
}

/** Similarity 0..1 of two lines (Dice coefficient on character bigrams, case and spaces ignored). */
export function similarity(a: string, b: string): number {
  const grams = (s: string) => {
    const x = s.toUpperCase().replace(/\s+/g, "");
    const out = new Map<string, number>();
    for (let i = 0; i < x.length - 1; i++) out.set(x.slice(i, i + 2), (out.get(x.slice(i, i + 2)) ?? 0) + 1);
    return { out, n: Math.max(0, x.length - 1) };
  };
  if (a.toUpperCase().replace(/\s+/g, "") === b.toUpperCase().replace(/\s+/g, "")) return 1;
  const A = grams(a);
  const B = grams(b);
  if (A.n === 0 || B.n === 0) return 0;
  let common = 0;
  for (const [g, c] of A.out) common += Math.min(c, B.out.get(g) ?? 0);
  return (2 * common) / (A.n + B.n);
}

// ---------------------------------------------------------------- following one event's Remarks

interface Line {
  text: string;
  author: string; // user sign, or UNKNOWN
}

export interface AddedLine {
  save: Save;
  text: string;
  facts: LineFacts;
  kyHo: boolean;
}

export interface Change {
  save: Save;
  action: "SUA" | "XOA";
  author: string;
  before: string;
  after: string;
}

export interface Review {
  save?: Save;
  event: string;
  reason: string;
  detail: string;
}

export interface EventResult {
  event: string;
  saves: Save[];
  added: AddedLine[];
  changes: Change[];
  reviews: Review[];
  final: Line[];
  finalComplete: boolean;
}

const minuteOf = (s: Save) => s.date * 1440 + s.time;

/** One save logged both ways (same object, user, minute, text): keep the Revision, which has the before state. */
export function mergeDuplicates(saves: Save[], reviews: Review[]): Save[] {
  const revs = saves.filter(s => s.source === "REV");
  const out: Save[] = [];
  for (const s of saves) {
    if (s.source !== "INFO") {
      out.push(s);
      continue;
    }
    const twin = revs.find(r => r.event === s.event && r.sign === s.sign && Math.abs(minuteOf(r) - minuteOf(s)) <= 1 && !r.mergedInfo);
    if (!twin) {
      out.push(s);
      continue;
    }
    const same = s.truncated ? s.after.every((l, i) => twin.after[i] === l) : s.after.join("\n") === twin.after.join("\n");
    if (same) twin.mergedInfo = s.id;
    else {
      out.push(s);
      reviews.push({ save: s, event: s.event, reason: "Info và Revision cùng phút nhưng khác nội dung", detail: `Info ${s.id} / Revision ${twin.id}` });
    }
  }
  return out;
}

/** Pairs each line of `after` with an unused line of `prev` with the same text, in order. */
function matchLines(prev: Line[], after: string[]): (number | undefined)[] {
  const used = new Set<number>();
  return after.map(text => {
    const i = prev.findIndex((p, k) => !used.has(k) && p.text === text);
    if (i < 0) return undefined;
    used.add(i);
    return i;
  });
}

export function followEvent(event: string, savesIn: Save[], current: string[] | undefined): EventResult {
  const reviews: Review[] = [];
  const saves = mergeDuplicates(savesIn, reviews).sort(
    (a, b) => minuteOf(a) - minuteOf(b) || (a.source === b.source ? Number(a.id) - Number(b.id) : a.source === "REV" ? -1 : 1),
  );
  const added: AddedLine[] = [];
  const changes: Change[] = [];
  let state: Line[] = [];
  let incomplete = false; // the oldest lines may be missing (the last snapshot was cut at 255)

  for (const s of saves) {
    if (s.truncated) reviews.push({ save: s, event, reason: "Snapshot bị cắt 255 ký tự", detail: "Dòng cuối bị cắt bỏ qua; dòng cũ có thể nằm sau chỗ cắt" });
    if (s.partialXml) reviews.push({ save: s, event, reason: "XML Revision không đủ (UPDATE)", detail: "Chỉ có các dòng thay đổi" });

    // A Revision says itself what the Remarks were before the save: take that as the truth.
    if (s.before && !s.partialXml) {
      const known = state.map(l => l.text);
      if (!incomplete && known.join("\n") !== s.before.join("\n") && !(known.length === 0 && saves[0] === s)) {
        reviews.push({ save: s, event, reason: "Trạng thái trước của Revision khác lần lưu trước", detail: `Trước theo Revision: ${s.before.join(" | ")} — theo lịch sử: ${known.join(" | ")}` });
      }
      const m = matchLines(state, s.before);
      state = s.before.map((text, i) => ({ text, author: m[i] === undefined ? UNKNOWN : state[m[i]!]!.author }));
      incomplete = false;
    }

    const prev = state;
    const match = matchLines(prev, s.after);
    const matchedPrev = new Set(match.filter((i): i is number => i !== undefined));
    const lastMatchedPrev = Math.max(-1, ...matchedPrev);
    const lastMatchedAfter = match.reduce<number>((acc, m, i) => (m === undefined ? acc : i), -1);

    // Lines of prev that are gone. Under a cut snapshot, a line below the last one still seen may only be hidden.
    const gone: number[] = [];
    const hidden: Line[] = [];
    prev.forEach((l, i) => {
      if (matchedPrev.has(i)) return;
      if (s.truncated && i > lastMatchedPrev) hidden.push(l);
      else gone.push(i);
    });

    const next: Line[] = s.after.map((text, i) => {
      if (match[i] !== undefined) return prev[match[i]!]!;
      // A new line below everything already known, after a cut snapshot, may be an old line coming back into view.
      const revealed = incomplete && i > lastMatchedAfter;
      return { text, author: revealed ? UNKNOWN : s.sign };
    });

    const editTargets = new Set<number>();
    for (const gi of gone) {
      const l = prev[gi]!;
      if (l.author === s.sign) continue;
      let best = -1;
      let bestSim = 0;
      next.forEach((n, i) => {
        if (match[i] !== undefined || editTargets.has(i) || n.author !== s.sign) return;
        const sim = similarity(l.text, n.text);
        if (sim > bestSim) {
          bestSim = sim;
          best = i;
        }
      });
      const isEdit = best >= 0 && bestSim >= SIMILARITY_EDIT;
      if (isEdit) editTargets.add(best);
      if (l.author === UNKNOWN) {
        reviews.push({ save: s, event, reason: isEdit ? "Sửa dòng không rõ tác giả" : "Xóa dòng không rõ tác giả", detail: isEdit ? `${l.text} → ${next[best]!.text}` : l.text });
        continue;
      }
      changes.push({ save: s, action: isEdit ? "SUA" : "XOA", author: l.author, before: l.text, after: isEdit ? next[best]!.text : "" });
    }

    next.forEach((n, i) => {
      if (match[i] !== undefined || n.author !== s.sign || editTargets.has(i)) return;
      const facts = lineFacts(n.text);
      const kyHo = facts.ids.length > 0 && !facts.ids.includes(s.sign);
      added.push({ save: s, text: n.text, facts, kyHo });
      if (facts.badIds.length) reviews.push({ save: s, event, reason: "ID sai định dạng", detail: `${facts.badIds.join(", ")} — ${n.text}` });
      if (facts.qcWordUnmatched) reviews.push({ save: s, event, reason: "Có chữ QC nhưng không khớp mẫu", detail: n.text });
    });

    state = s.truncated ? [...next, ...hidden] : next;
    incomplete = s.truncated;
  }

  if (current && !incomplete && saves.length) {
    const now = current.map(normLine).filter(l => l !== "");
    if (now.join("\n") !== state.map(l => l.text).join("\n")) {
      reviews.push({ event, reason: "Lần lưu cuối khác wo_remarks hiện tại", detail: `Lịch sử: ${state.map(l => l.text).join(" | ")} — hiện tại: ${now.join(" | ")}` });
    }
  }
  return { event, saves, added, changes, reviews, final: state, finalComplete: !incomplete };
}

// ---------------------------------------------------------------- the report

export interface WpRef {
  wpNo: string;
  wpDesc: string;
}

export interface AuditResult {
  events: EventResult[];
  sheets: Sheet[];
}

const pad = (n: number) => String(n).padStart(2, "0");

/** AMOS date int (days since 1971-12-31) and minutes since midnight -> "YYYY-MM-DD HH:MM". */
export function amosDateTime(date: number, time: number): string {
  if (!Number.isFinite(date)) return "";
  const d = new Date(Date.UTC(1971, 11, 31) + date * 86400000);
  const day = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  return Number.isFinite(time) ? `${day} ${pad(Math.floor(time / 60))}:${pad(time % 60)}` : day;
}

export function runAudit(input: AuditInput): AuditResult {
  const wps = new Map<string, WpRef[]>();
  const acReg = new Map<string, string>();
  {
    const t = input.scope;
    const f = "scope";
    const event = column(t, f, "event_perfno_i");
    const wpNo = column(t, f, "z_WP_NO", "wpno");
    const wpDesc = column(t, f, "z_WP_DESC", "description");
    const ac = column(t, f, "ac_registr");
    for (const r of t.rows) {
      const e = String(num(event(r)));
      if (e === "NaN") continue;
      const list = wps.get(e) ?? [];
      if (!list.some(w => w.wpNo === wpNo(r))) list.push({ wpNo: wpNo(r), wpDesc: wpDesc(r) });
      wps.set(e, list);
      acReg.set(e, ac(r));
    }
  }
  const current = new Map<string, [number, string][]>();
  if (input.current) {
    const t = input.current;
    const f = "current";
    const event = column(t, f, "event_perfno_i");
    const recno = column(t, f, "recno");
    const text = column(t, f, "text");
    for (const r of t.rows) {
      const e = String(num(event(r)));
      current.set(e, [...(current.get(e) ?? []), [num(recno(r)), text(r)]]);
    }
  }

  const byEvent = new Map<string, Save[]>();
  for (const s of readSaves(input)) byEvent.set(s.event, [...(byEvent.get(s.event) ?? []), s]);
  const events = [...byEvent.entries()]
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([e, saves]) => followEvent(e, saves, current.has(e) ? current.get(e)!.sort((a, b) => a[0] - b[0]).map(r => r[1]) : undefined));

  const wpText = (e: string) => (wps.get(e) ?? []).map(w => w.wpNo).join("; ");
  const wpDescText = (e: string) => (wps.get(e) ?? []).map(w => w.wpDesc).join("; ");
  const when = (s: Save) => amosDateTime(s.date, s.time);
  const src = (s: Save) => (s.mergedInfo ? `REV ${s.id} (+INFO ${s.mergedInfo})` : `${s.source} ${s.id}`);
  const base = (e: string) => [e, acReg.get(e) ?? "", wpText(e), wpDescText(e)];
  const baseHeader = ["event_perfno_i", "ac_registr", "wp_no", "wp_desc"];

  const inspectors = input.qcInspectors;
  const isInspector = (sign: string) => (inspectors ? (inspectors.has(sign) ? "Y" : "N") : "?");
  const qcRows: string[][] = [];
  const impostorRows: string[][] = [];
  const waitRows: string[][] = [];
  const waitOpen = new Set<AddedLine>();
  const kyHoRows: string[][] = [];
  const changeRows: string[][] = [];
  const reviewRows: string[][] = [];
  for (const ev of events) {
    for (const a of ev.added) {
      const ids = a.facts.ids.join(", ");
      if (a.facts.qc) {
        const insp = isInspector(a.save.sign);
        const row = [...base(ev.event), a.facts.qc, ids, a.save.sign, insp, insp === "N" ? "MAO_DANH" : "", when(a.save), a.kyHo ? "KY_HO" : a.facts.ids.length ? "OK" : "KHONG_CO_ID", a.text, src(a.save), a.save.pc, a.save.ip];
        qcRows.push(row);
        if (insp === "N") impostorRows.push(row);
      }
      if (a.facts.waitQc) {
        // Was a QC result written on the same work order after the request?
        const order = (x: Save) => ev.saves.indexOf(x);
        const answer = ev.added.find(q => q.facts.qc && order(q.save) > order(a.save));
        if (!answer) waitOpen.add(a);
        waitRows.push([...base(ev.event), a.save.sign, when(a.save), a.text, answer ? "DA_QC" : "CHUA_QC", answer?.save.sign ?? "", answer ? when(answer.save) : "", answer?.text ?? "", src(a.save)]);
      }
      if (a.kyHo) kyHoRows.push([...base(ev.event), a.facts.kind, ids, a.save.sign, when(a.save), a.text, src(a.save), a.save.pc, a.save.ip]);
    }
    for (const c of ev.changes) changeRows.push([...base(ev.event), c.action, c.author, c.save.sign, when(c.save), c.before, c.after, src(c.save)]);
    for (const r of ev.reviews) reviewRows.push([...base(ev.event), r.reason, r.save?.sign ?? "", r.save ? when(r.save) : "", r.detail, r.save ? src(r.save) : ""]);
  }

  // Counts per workpack and per user, the base for the KPI.
  type Count = { saves: number; lines: number; qc: number; qcKyHo: number; qcNoId: number; qcImpostor: number; waitQc: number; waitQcOpen: number; kyHo: number; changesDone: number; changesSuffered: number; reviews: number };
  const zero = (): Count => ({ saves: 0, lines: 0, qc: 0, qcKyHo: 0, qcNoId: 0, qcImpostor: 0, waitQc: 0, waitQcOpen: 0, kyHo: 0, changesDone: 0, changesSuffered: 0, reviews: 0 });
  const perWp = new Map<string, Count>();
  const perUser = new Map<string, Count>();
  const bump = (map: Map<string, Count>, key: string, f: (c: Count) => void) => {
    if (!key) return;
    const c = map.get(key) ?? zero();
    f(c);
    map.set(key, c);
  };
  for (const ev of events) {
    const wpKeys = (wps.get(ev.event) ?? []).map(w => w.wpNo);
    const both = (user: string, f: (c: Count) => void) => {
      for (const w of wpKeys) bump(perWp, w, f);
      bump(perUser, user, f);
    };
    for (const s of ev.saves) both(s.sign, c => c.saves++);
    for (const a of ev.added) {
      both(a.save.sign, c => {
        c.lines++;
        if (a.facts.qc) c.qc++;
        if (a.facts.qc && a.kyHo) c.qcKyHo++;
        if (a.facts.qc && !a.facts.ids.length) c.qcNoId++;
        if (a.facts.qc && isInspector(a.save.sign) === "N") c.qcImpostor++;
        if (a.facts.waitQc) c.waitQc++;
        if (a.facts.waitQc && waitOpen.has(a)) c.waitQcOpen++;
        if (a.kyHo) c.kyHo++;
      });
    }
    for (const ch of ev.changes) {
      both(ch.save.sign, c => c.changesDone++);
      bump(perUser, ch.author, c => c.changesSuffered++);
      for (const w of wpKeys) bump(perWp, w, c => c.changesSuffered++);
    }
    for (const r of ev.reviews) both(r.save?.sign ?? "", c => c.reviews++);
  }
  const countCells = (c: Count) => [c.saves, c.lines, c.qc, c.qcKyHo, c.qcNoId, c.qcImpostor, c.waitQc, c.waitQcOpen, c.kyHo, c.changesDone, c.changesSuffered, c.reviews].map(String);
  const summaryRows = [
    ...[...perWp.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, c]) => ["WP", k, ...countCells(c)]),
    ...[...perUser.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, c]) => ["USER", k, ...countCells(c)]),
  ];

  const qcHeader = [...baseHeader, "loai_qc", "id_trong_cau", "user_luu", "la_qc_inspector", "mao_danh", "thoi_diem", "ky_ho", "dong", "nguon", "pc_name", "ip_address"];
  const sheets: Sheet[] = [
    { name: "qc_entries", header: qcHeader, rows: qcRows },
    { name: "mao_danh_qc", header: qcHeader, rows: impostorRows },
    { name: "cho_qc", header: [...baseHeader, "user_luu", "thoi_diem", "dong", "trang_thai", "qc_boi", "qc_luc", "dong_qc", "nguon"], rows: waitRows },
    { name: "ky_ho", header: [...baseHeader, "loai_dong", "id_trong_cau", "user_luu", "thoi_diem", "dong", "nguon", "pc_name", "ip_address"], rows: kyHoRows },
    { name: "sua_xoa", header: [...baseHeader, "hanh_dong", "tac_gia_goc", "nguoi_sua_xoa", "thoi_diem", "truoc", "sau", "nguon"], rows: changeRows },
    { name: "can_duyet", header: [...baseHeader, "ly_do", "user_luu", "thoi_diem", "chi_tiet", "nguon"], rows: reviewRows },
    {
      name: "tong_hop",
      header: ["nhom", "khoa", "so_lan_luu", "so_dong_them", "so_dong_qc", "so_qc_ky_ho", "so_qc_khong_id", "so_qc_mao_danh", "so_cho_qc", "so_cho_qc_chua_xu_ly", "so_dong_ky_ho", "so_sua_xoa_dong_nguoi_khac", "so_dong_bi_sua_xoa", "so_can_duyet"],
      rows: summaryRows,
    },
  ];
  return { events, sheets };
}
