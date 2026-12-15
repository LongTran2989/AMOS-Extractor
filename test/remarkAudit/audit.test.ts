import { test } from "node:test";
import assert from "node:assert/strict";
import * as path from "node:path";
import { readTableFile } from "../../src/dwh/compare.ts";
import { readXlsx } from "../../src/dwh/xlsx.ts";
import {
  amosDateTime,
  followEvent,
  idsInTable,
  lineFacts,
  num,
  parseInfoAction,
  parseRevXml,
  runAudit,
  similarity,
  type Save,
} from "../../src/remarkAudit/audit.ts";
import { buildXlsx, columnName } from "../../src/remarkAudit/xlsxWrite.ts";

const fx = (name: string) => readTableFile(path.join(import.meta.dirname, "fixtures", `${name}.csv`));
const audit = () => runAudit({ scope: fx("scope"), infos: fx("infos"), revisions: fx("revisions"), current: fx("current"), qcInspectors: idsInTable(fx("qc_inspectors")) });
const sheet = (name: string) => {
  const s = audit().sheets.find(x => x.name === name)!;
  return s.rows.map(r => Object.fromEntries(s.header.map((h, i) => [h, r[i]!])));
};

// ---------------------------------------------------------------- the two examples from the brief

test("A601 example: Info 1 is ký hộ (VAE03224 written, VAE00500 saved), Info 2 is a valid QC_OK of VAE02205", () => {
  const kyHo = sheet("ky_ho").filter(r => r.event_perfno_i === "9000001");
  assert.deepEqual(
    kyHo.map(r => [r.id_trong_cau, r.user_luu, r.loai_dong, r.thoi_diem, r.nguon]),
    [["VAE03224", "VAE00500", "GSGT", "2026-12-05 08:13", "INFO 5900001"]],
  );
  const qc = sheet("qc_entries").filter(r => r.event_perfno_i === "9000001");
  assert.deepEqual(qc.map(r => [r.loai_qc, r.id_trong_cau, r.user_luu, r.ky_ho]), [["QC_OK", "VAE02205", "VAE02205", "OK"]]);
  assert.equal(sheet("sua_xoa").filter(r => r.event_perfno_i === "9000001").length, 0);
});

test("Workorder 8904592 (real acceptance rows): QC DONE without an ID, then ABCDCE added on top, nothing removed", () => {
  const qc = sheet("qc_entries").filter(r => r.event_perfno_i === "8904592");
  assert.deepEqual(
    qc.map(r => [r.loai_qc, r.id_trong_cau, r.user_luu, r.thoi_diem, r.ky_ho, r.wp_no, r.pc_name]),
    [["QC_DONE", "", "VAE03243", "2026-09-20 05:27", "KHONG_CO_ID", "A357-250826-CHK-Y01", "VAE-NO-DOCTEAM4"]],
  );
  const ev = audit().events.find(e => e.event === "8904592")!;
  assert.deepEqual(ev.added.map(a => [a.text, a.save.sign]), [["QC DONE", "VAE03243"], ["ABCDCE", "VAE02537"]]);
  assert.equal(ev.changes.length, 0);
  // The last snapshot equals today's wo_remarks, so no review row.
  assert.equal(ev.reviews.length, 0);
});

// ---------------------------------------------------------------- cut snapshots, revisions, duplicates

test("a snapshot cut at 255 hides the oldest line without counting it as removed; a later full one shows a real removal", () => {
  const ev = audit().events.find(e => e.event === "9000002")!;
  assert.deepEqual(ev.changes.map(c => [c.action, c.author, c.save.sign, c.before]), [["XOA", "VAE01111", "VAE03333", "19/12/2026 - VAE01111 - NOTED: WAITING FOR PARTS, ETA 20/12"]]);
  assert.deepEqual(ev.reviews.map(r => [r.reason, r.save?.id]), [["Snapshot bị cắt 255 ký tự", "5900011"]]);
  assert.ok(ev.finalComplete);
  assert.ok(ev.final.some(l => l.text.startsWith("18/12/2026") && l.author === "VAE01111"), "the hidden line keeps its author");
});

test("a Revision edit of someone else's line is SUA; the same save logged as an Info too is counted once", () => {
  const ev = audit().events.find(e => e.event === "9000003")!;
  assert.equal(ev.saves.length, 2);
  assert.equal(ev.saves[1]!.mergedInfo, "5900020");
  assert.deepEqual(ev.changes.map(c => [c.action, c.author, c.save.sign, c.before, c.after]), [["SUA", "VAE04444", "VAE05555", "20/09: Step 1 to 10 Done", "20/09: Step 1 to 12 Done"]]);
  assert.deepEqual(ev.added.map(a => [a.save.sign, a.text, a.facts.qc, a.kyHo]), [
    ["VAE04444", "20/09: Step 1 to 10 Done", undefined, false],
    ["VAE05555", "21/09 QC OK VAE05555", "QC_OK", false],
  ]);
});

test("summary counts per WP and per user", () => {
  const rows = sheet("tong_hop");
  const wp = rows.find(r => r.nhom === "WP" && r.khoa === "A601-051226-TEST")!;
  assert.equal(wp.so_dong_ky_ho, "1");
  assert.equal(wp.so_sua_xoa_dong_nguoi_khac, "2");
  const u = rows.find(r => r.nhom === "USER" && r.khoa === "VAE01111")!;
  assert.equal(u.so_dong_bi_sua_xoa, "1");
  assert.equal(rows.find(r => r.nhom === "USER" && r.khoa === "VAE00500")!.so_dong_ky_ho, "1");
});

test("QC lines are checked against the QC inspector list: a QC line saved by someone else is MAO_DANH", () => {
  const qc = sheet("qc_entries");
  assert.deepEqual(
    qc.map(r => [r.event_perfno_i, r.user_luu, r.la_qc_inspector, r.mao_danh]),
    [
      ["8904592", "VAE03243", "N", "MAO_DANH"],
      ["9000001", "VAE02205", "Y", ""],
      ["9000003", "VAE05555", "Y", ""],
      ["9000004", "VAE02205", "Y", ""],
    ],
  );
  assert.deepEqual(sheet("mao_danh_qc").map(r => [r.event_perfno_i, r.user_luu, r.dong]), [["8904592", "VAE03243", "QC DONE"]]);
  const noList = runAudit({ scope: fx("scope"), infos: fx("infos") }).sheets.find(s => s.name === "mao_danh_qc")!;
  assert.equal(noList.rows.length, 0, "without a list nobody is called an impostor");
});

test("requests for QC (WAIT QC, CHỜ QC) list who asked and whether a QC result followed", () => {
  assert.deepEqual(
    sheet("cho_qc").map(r => [r.event_perfno_i, r.user_luu, r.dong, r.trang_thai, r.qc_boi, r.qc_luc]),
    [
      ["9000004", "VAE06666", "12/12: CHỜ QC ĐÓN TÀU", "DA_QC", "VAE02205", "2026-12-12 11:40"],
      ["9000005", "VAE06666", "WAIT QC", "CHUA_QC", "", ""],
    ],
  );
  assert.equal(sheet("can_duyet").filter(r => /QC/.test(r.ly_do ?? "")).length, 0, "a request is not a case to review");
  const u = sheet("tong_hop").find(r => r.nhom === "USER" && r.khoa === "VAE06666")!;
  assert.deepEqual([u.so_cho_qc, u.so_cho_qc_chua_xu_ly], ["2", "1"]);
  assert.equal(sheet("tong_hop").find(r => r.nhom === "USER" && r.khoa === "VAE03243")!.so_qc_mao_danh, "1");
});

test("the QC inspector list is read from any layout: every VAE + 5 digits", () => {
  assert.deepEqual([...idsInTable({ header: ["x"], rows: [["vae 02205; VAE05555"], ["VAE001755"], ["Nguyen A"]] })], ["VAE02205", "VAE05555"]);
});

// ---------------------------------------------------------------- pieces

test("AMOS export numbers and NULLs", () => {
  assert.equal(num("8'904'592"), 8904592);
  assert.equal(num("19'987"), 19987);
  assert.ok(Number.isNaN(num(" ")));
  assert.equal(amosDateTime(19987, 327), "2026-09-20 05:27");
});

test("Info action: prefix and <br/> removed, blank lines dropped, the half line of a cut text dropped", () => {
  assert.deepEqual(parseInfoAction("Remarks were modified to:<br/>ABCDCE<br/><br/>QC DONE"), { lines: ["ABCDCE", "QC DONE"], truncated: false });
  assert.deepEqual(parseInfoAction("Remarks were modified to:<br/>"), { lines: [], truncated: false });
  assert.deepEqual(parseInfoAction("Remarks were modified to:<br/>a  b <BR>c"), { lines: ["a b", "c"], truncated: false });
  const cut = parseInfoAction(`Remarks were modified to:<br/>KEEP<br/>${"x".repeat(255)}`.slice(0, 255));
  assert.deepEqual(cut, { lines: ["KEEP"], truncated: true });
});

test("Revision XML: only the wo_remarks table, rows by recno, entities decoded, UPDATE marks it partial", () => {
  const xml =
    `<?xml version="1.0"?><businessObjectChanges version="1"><table><datetime>1</datetime><name>wo_remarks</name>` +
    `<row><transactionType>INSERT</transactionType><column><name>recno</name><newValue>2</newValue></column><column><name>text</name><newValue>B &amp; C</newValue></column></row>` +
    `<row><transactionType>INSERT</transactionType><column><name>recno</name><newValue>1</newValue></column><column><name>text</name><newValue>A</newValue></column></row>` +
    `<row><transactionType>DELETE</transactionType><column><name>recno</name><oldValue>1</oldValue></column><column><name>text</name><oldValue>OLD</oldValue></column></row>` +
    `</table><table><name>link</name><row><column><name>link_remarks</name><newValue>no</newValue></column></row></table></businessObjectChanges>`;
  assert.deepEqual(parseRevXml(xml), { before: ["OLD"], after: ["A", "B & C"], partial: false, found: true });
  assert.equal(parseRevXml(xml.replace("<transactionType>DELETE", "<transactionType>UPDATE")).partial, true);
  assert.equal(parseRevXml("<businessObjectChanges><table><name>time_captured</name></table></businessObjectChanges>").found, false);
});

test("VAECO IDs and QC phrases, tolerant of spacing and case", () => {
  assert.deepEqual(lineFacts("QC OK (VAE02205)"), { ids: ["VAE02205"], badIds: [], qc: "QC_OK", waitQc: false, qcWordUnmatched: false, kind: "QC_OK" });
  assert.equal(lineFacts("qc checked ok vae 02205").qc, "QC_OK");
  assert.deepEqual(lineFacts("qc checked ok vae 02205").ids, ["VAE02205"]);
  assert.equal(lineFacts("QC NOT OK").qc, "QC_NOT_OK");
  assert.equal(lineFacts("QC N/OK").qc, "QC_NOT_OK");
  assert.equal(lineFacts("QCNOK").qc, "QC_NOT_OK");
  assert.equal(lineFacts("QC DONE-12").qc, "QC_DONE");
  assert.equal(lineFacts("QC: done").qc, "QC_DONE");
  assert.equal(lineFacts("WAIT QC").waitQc, true);
  assert.equal(lineFacts("WAIT QC").qcWordUnmatched, false);
  assert.equal(lineFacts("waiting for QC").kind, "CHO_QC");
  assert.equal(lineFacts("12/12: CHỜ QC ĐÓN TÀU").kind, "CHO_QC");
  assert.equal(lineFacts("chờ qc").waitQc, true);
  assert.equal(lineFacts("đợi QC").waitQc, true);
  assert.equal(lineFacts("QC ABC").qcWordUnmatched, true);
  assert.equal(lineFacts("QCOKAY").qc, undefined);
  assert.deepEqual(lineFacts("20/09/2026 - VAE001755 - NOTED").badIds, ["VAE001755"]);
  assert.deepEqual(lineFacts("by VAECO 1234 AC").ids, []);
  assert.equal(lineFacts("05/12/2026: GSGT BY VAE03224.").kind, "GSGT");
});

test("similarity: edits score high, unrelated lines low", () => {
  assert.ok(similarity("20/09: Step 1 to 10 Done", "20/09: Step 1 to 12 Done") >= 0.6);
  assert.ok(similarity("QC OK (VAE02205)", "05/12/2026: GSGT BY VAE03224.") < 0.6);
});

const save = (p: Partial<Save> & Pick<Save, "id" | "sign" | "time" | "after">): Save => ({
  event: "1",
  objectType: "WO",
  source: "INFO",
  date: 20000,
  pc: "",
  ip: "",
  truncated: false,
  partialXml: false,
  ...p,
});

test("a line first seen below a cut snapshot has no known author and is not ký hộ", () => {
  const r = followEvent("1", [
    save({ id: "1", sign: "VAE00001", time: 1, after: ["TOP"], truncated: true }),
    save({ id: "2", sign: "VAE00002", time: 2, after: ["TOP", "OLD LINE VAE00009"] }),
  ], undefined);
  assert.deepEqual(r.final.map(l => [l.text, l.author]), [["TOP", "VAE00001"], ["OLD LINE VAE00009", "?"]]);
  assert.equal(r.added.length, 1);
});

test("a Revision whose before-state differs from the history is sent for review, and its before-state wins", () => {
  const r = followEvent("1", [
    save({ id: "1", sign: "VAE00001", time: 1, after: ["A"] }),
    save({ id: "2", sign: "VAE00002", time: 2, source: "REV", before: ["A", "B"], after: ["A", "B", "C"] }),
  ], undefined);
  assert.deepEqual(r.reviews.map(x => x.reason), ["Trạng thái trước của Revision khác lần lưu trước"]);
  assert.deepEqual(r.final.map(l => [l.text, l.author]), [["A", "VAE00001"], ["B", "?"], ["C", "VAE00002"]]);
});

test("removing your own line is not counted", () => {
  const r = followEvent("1", [
    save({ id: "1", sign: "VAE00001", time: 1, after: ["A"] }),
    save({ id: "2", sign: "VAE00001", time: 2, after: [] }),
  ], undefined);
  assert.equal(r.changes.length, 0);
});

test("xlsx writer: readable back, names and odd characters survive", () => {
  assert.equal(columnName(0), "A");
  assert.equal(columnName(25), "Z");
  assert.equal(columnName(26), "AA");
  const buf = buildXlsx([
    { name: "first", header: ["a", "b"], rows: [["Đã trả <doc> & \"x\"", ""], ["1", "x\u0001y"]] },
    { name: "second", header: ["c"], rows: [] },
  ]);
  const t = readXlsx(buf);
  assert.deepEqual(t.header, ["a", "b"]);
  assert.deepEqual(t.rows, [["Đã trả <doc> & \"x\"", ""], ["1", "xy"]]);
});
