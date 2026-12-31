"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const T = require("../js/core.js");

test("formats messy markdown with alignment", () => {
  const input = "|a|bb|c|\n|:-|:-:|-:|\n|1|2|333|\n";
  assert.equal(
    T.format(T.parse(input)),
    "| a   | bb  |   c |\n| :-- | :-: | --: |\n| 1   |  2  | 333 |\n"
  );
});

test("pads short rows and keeps escaped pipes", () => {
  const t = T.parse("a | b | c\n--|--|--\nx \\| y\n");
  assert.deepEqual(t.rows[0], ["x \\| y", "", ""]);
});

test("first row becomes header when delimiter row missing", () => {
  const t = T.parse("| a | b |\n| 1 | 2 |");
  assert.deepEqual(t.header, ["a", "b"]);
  assert.deepEqual(t.rows, [["1", "2"]]);
});

test("converts CSV with quotes, commas and pipes", () => {
  const t = T.parse('name,note\n"Doe, J","say ""hi"" | bye"\n');
  assert.deepEqual(t.rows[0], ["Doe, J", 'say "hi" \\| bye']);
});

test("converts TSV", () => {
  assert.equal(T.detectFormat("a\tb\n1\t2"), "tsv");
  assert.deepEqual(T.parse("a\tb\n1\t2").rows, [["1", "2"]]);
});

test("compact output", () => {
  assert.equal(T.format(T.parse("|a|b|\n|1|2|"), { compact: true }), "| a | b |\n| --- | --- |\n| 1 | 2 |\n");
});

test("wide characters count as 2 columns", () => {
  assert.equal(T.displayWidth("日本"), 4);
  assert.equal(T.displayWidth("é"), 1);
});

test("transpose and blank", () => {
  const t = T.transpose(T.parse("|a|b|\n|-|-|\n|1|2|"));
  assert.deepEqual(t.header, ["a", "1"]);
  const b = T.blank(2, 3);
  assert.equal(b.header.length, 2);
  assert.equal(b.rows.length, 3);
  assert.equal(T.blank(9999, 9999).header.length, 50);
});

test("empty input", () => {
  assert.equal(T.format(T.parse("  \n")), "");
});

test("HTML is passed through as text, never interpreted", () => {
  const out = T.format(T.parse("|<img src=x onerror=alert(1)>|\n|-|"));
  assert.ok(out.includes("<img src=x onerror=alert(1)>"));
});

test("chunked Parser matches one-shot parse (markdown and CSV)", () => {
  const rows = Array.from({ length: 2500 }, (_, i) => `| r${i} | "q, ${i}" | ${i * 3} |`);
  const mdText = "| a | b | c |\n|:-|:-:|-:|\n" + rows.join("\n");
  const csvText = "a,b,c\n" + Array.from({ length: 2500 }, (_, i) => `r${i},"q, ""${i}""\nx",${i}`).join("\n");
  for (const text of [mdText, csvText]) {
    const p = new T.Parser(text);
    let guard = 0;
    while (!p.step(7)) { assert.ok(p.progress() < 1); guard++; }
    assert.ok(guard > 10);
    assert.deepEqual(p.result(), T.parse(text));
  }
});

test("chunked Formatter matches one-shot format", () => {
  const t = T.parse("| a | bb | 日本 |\n|:-|:-:|-:|\n" + Array.from({ length: 300 }, (_, i) => `| ${i} | x${i % 7} | y |`).join("\n"));
  for (const compact of [false, true]) {
    const f = new T.Formatter(t, { compact });
    while (!f.step(5)) assert.ok(f.progress() < 1);
    assert.equal(f.result(), T.format(t, { compact }));
  }
  const empty = new T.Formatter(T.parse("|a|b|\n|-|-|"));
  assert.ok(empty.step(5));
  assert.equal(empty.result(), "| a   | b   |\n| --- | --- |\n");
});

test("file format overrides detection and delimited output escapes quotes and pipes", () => {
  const table = T.parse('A|B,Label\r\n"a,b","C""D||E"\r\n', "csv");
  assert.deepEqual(table.header.map(T.displayCell), ["A|B", "Label"]);
  assert.deepEqual(table.rows[0].map(T.displayCell), ["a,b", 'C"D||E']);
  for (const [format, separator] of [["csv", ","], ["tsv", "\t"]]) {
    assert.deepEqual(T.parse(T.delimited(table, separator), format), table);
  }
});

test("spreadsheet protection is optional and keeps signed decimal numbers", () => {
  const table = T.parse("=header,+2\n@SUM(A1),-3.5\n+cmd,-cmd", "csv");
  assert.equal(T.delimited(table, ","), "'=header,+2\r\n'@SUM(A1),-3.5\r\n'+cmd,'-cmd\r\n");
  assert.equal(T.delimited(table, "\t", false), "=header\t+2\r\n@SUM(A1)\t-3.5\r\n+cmd\t-cmd\r\n");
});

test("sort handles decimals, stable ties, natural text and empty cells", () => {
  const rows = [["3.7"], ["-10"], [""], ["3.70"], ["3.12"]];
  assert.deepEqual(T.sortOrder(rows, 0, false), [1, 4, 0, 3, 2]);
  assert.deepEqual(T.sortOrder(rows, 0, true), [0, 3, 4, 1, 2]);
  assert.deepEqual(T.sortOrder([["A10"], ["a2"], ["A1"]], 0, false), [2, 1, 0]);
});

test("filter uses displayed text and a selected column or all columns", () => {
  const rows = [["x\\|y", "abc"], ["ABC", "z"]];
  assert.deepEqual(T.filterRows(rows, 0, "abc"), [rows[1]]);
  assert.deepEqual(T.filterRows(rows, -1, "ABC"), rows);
  assert.deepEqual(T.filterRows(rows, -1, "X|Y"), [rows[0]]);
});

test("find and replace is literal, case-aware, bounded and non-mutating", () => {
  const t = T.parse("a.*\nA.*a.*");
  assert.deepEqual([...T.findMatches(t, "a.*", true)].map(h => [h.r, h.index]), [[-1, 0], [0, 3]]);
  const result = T.replaceAll(t, "a.*", "$&|", false, 100);
  assert.equal(result.count, 3);
  assert.equal(result.table.rows[0][0], "$&\\|$&\\|");
  assert.throws(() => T.replaceAll(t, ".", "huge", false, 4), RangeError);
  assert.equal(t.header[0], "a.*");
});

test("explicit delimited file imports preserve spaces and empty records, including across slices", () => {
  const text = 'Name,Notes\r\n,\r\n"  Ada  ","Line 1\r\nLine 2"\r\n,\r\n';
  const parser = new T.Parser(text, "csv");
  while (!parser.step(1)) {}
  const table = parser.result();
  assert.deepEqual(table.rows, [["", ""], ["  Ada  ", "Line 1<br>Line 2"], ["", ""]]);
  assert.deepEqual(T.parse(T.delimited(table, ","), "csv"), table);
  assert.deepEqual(T.parse("Title\n\n", "tsv").rows, [[""]]);
});

test("range statistics count every cell and average only decimal numbers", () => {
  const table = { header: ["Qty", "Type"], rows: [["-2", " 4.5 "], ["", "0x10"], ["1e1", "5 kg"]] };
  assert.deepEqual(T.rangeStats(table, { top: -1, bottom: 2, left: 0, right: 1 }),
    { count: 8, sum: 12.5, average: 12.5 / 3 });
  assert.equal(T.rangeStats(table, { top: -1, bottom: -1, left: 0, right: 1 }).average, null);
});

test("range fills use original edge values and reject oversized results before applying", () => {
  const table = T.parse("a,b\n1,2\n3,4");
  const box = { top: 0, bottom: 1, left: 0, right: 1 };
  assert.deepEqual(T.rangeValues(table, box, "down", 8), [["1", "2"], ["1", "2"]]);
  assert.deepEqual(T.rangeValues(table, box, "right", 8), [["1", "1"], ["3", "3"]]);
  assert.throws(() => T.rangeValues(table, box, "paste", 10, "abc"), RangeError);
  assert.deepEqual(table.rows, [["1", "2"], ["3", "4"]]);
});

test("clipboard TSV preserves blank rows, tabs, quotes and escaped pipes", () => {
  const table = { header: ["", " "], rows: [["", ""], ['a"b', "a\tb"], ["\\|", ""]] };
  assert.deepEqual(T.parseDelimited(T.delimited(table, "\t", false), "\t", true), [table.header, ...table.rows]);
});
