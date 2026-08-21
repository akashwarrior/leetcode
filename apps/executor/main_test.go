package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"reflect"
	"strings"
	"testing"
	"unicode/utf8"
)

func TestValuesEqual(t *testing.T) {
	if valuesEqual(true, "true", false) {
		t.Fatal("boolean and string must not match")
	}
	if !valuesEqual(0.1+0.2, 0.3, false) {
		t.Fatal("floats should match within tolerance")
	}
	if !valuesEqual(1, 1.0, false) || !valuesEqual(int64(42), 42.0, false) {
		t.Fatal("equal ints and floats must match")
	}
	if valuesEqual(json.Number("9007199254740992"), json.Number("9007199254740993"), false) {
		t.Fatal("distinct 64-bit ints beyond 2^53 must not match")
	}
	if !valuesEqual(json.Number("9007199254740993"), json.Number("9007199254740993"), false) {
		t.Fatal("identical 64-bit ints must match")
	}
	if valuesEqual(map[string]any{"a": nil}, map[string]any{"b": nil}, false) {
		t.Fatal("maps with different keys must not match")
	}
	if !valuesEqual([]any{[]any{1.0, 2.0}, []any{3.0}}, []any{[]any{3.0}, []any{2.0, 1.0}}, true) {
		t.Fatal("nested unordered arrays must match")
	}
	if valuesEqual([]any{1.0, 1.0}, []any{1.0, 2.0}, true) {
		t.Fatal("unordered comparison must respect multiplicity")
	}
}

func TestExtractResultAndRandomMarker(t *testing.T) {
	marker := newResultMarker()
	raw, out, ok := extractResult("debug\n"+marker+"[1,2]\n", marker)
	if !ok || raw != "[1,2]" || out != "debug" {
		t.Fatalf("unexpected extraction: raw=%q out=%q ok=%v", raw, out, ok)
	}
	if _, _, ok := extractResult("__BITWISE_RESULT__[1,2]\n", marker); ok {
		t.Fatal("static marker must not match random per-run marker")
	}
}

func TestSandboxMetadataAndStatus(t *testing.T) {
	meta := parseMetadata("time:0.237\ntime-wall:0.224\nmax-rss:298184\ncg-mem:262144\ncg-oom-killed:1\nstatus:SG\nmessage:Caught fatal signal 9")
	want := isolateMeta{time: "0.237", timeWall: "0.224", maxRSS: "298184", cgMem: "262144", status: "SG", message: "Caught fatal signal 9", oomKilled: true}
	if meta != want {
		t.Fatalf("parseMetadata = %+v, want %+v", meta, want)
	}
	if !parseMetadata("").empty() || parseMetadata("time:0.009\nexitcode:0").empty() {
		t.Fatal("empty() classification failed")
	}

	cases := []struct {
		meta isolateMeta
		want string
	}{
		{isolateMeta{exitcode: "0"}, statusAccepted},
		{isolateMeta{exitcode: "0", oomKilled: true}, statusAccepted},
		{isolateMeta{status: "TO", oomKilled: true}, statusTimeLimitExceeded},
		{isolateMeta{status: "SG", oomKilled: true}, statusMemoryLimitExceeded},
		{isolateMeta{exitcode: "1"}, statusRuntimeError},
		{isolateMeta{status: "SG"}, statusRuntimeError},
	}
	for _, tc := range cases {
		if got := sandboxStatus(tc.meta); got != tc.want {
			t.Fatalf("sandboxStatus(%+v) = %q, want %q", tc.meta, got, tc.want)
		}
	}

	box := sandbox{id: 3, root: "/var/lib/isolate/3"}
	if box.boxPath("index.py") != "/var/lib/isolate/3/box/index.py" || box.hostPath("metadata.txt") != "/var/lib/isolate/3/metadata.txt" {
		t.Fatal("sandbox paths must keep metadata outside <root>/box")
	}
	if !reflect.DeepEqual(isolateArgs(2, "--init"), []string{"--cg", "--box-id=2", "--init"}) {
		t.Fatal("isolateArgs must enable cgroups")
	}
}

func TestTypesAndCppLiterals(t *testing.T) {
	for _, typ := range []string{"int", "long", "double", "boolean", "string", "int_array", "long_matrix", "string_matrix"} {
		if !supportedType(typ) || cppType(typ) == "auto" {
			t.Fatalf("type %q must be supported", typ)
		}
	}
	if lit, err := cppLiteral([]any{[]any{1.0, 2.0}, []any{3.0, 4.0}}, "int_matrix"); err != nil || lit != "{{1, 2}, {3, 4}}" {
		t.Fatalf("int_matrix literal = %q, %v", lit, err)
	}
	if lit, err := cppLiteral(json.Number("9007199254740993"), "long"); err != nil || lit != "9007199254740993LL" {
		t.Fatalf("long literal = %q, %v", lit, err)
	}
	if lit, err := cppLiteral(int64(math.MinInt64), "long"); err != nil || lit != "(-9223372036854775807LL - 1)" {
		t.Fatalf("MinInt64 literal = %q, %v", lit, err)
	}
	if _, err := cppLiteral(int64(math.MaxInt32)+1, "int"); err == nil {
		t.Fatal("out-of-range int32 must fail")
	}
	if got := cppStringLiteral("say \"hi\"\n\x7f1"); got != `"say \"hi\"\012\1771"` {
		t.Fatalf("cppStringLiteral = %s", got)
	}
}

func TestRunners(t *testing.T) {
	p := &problem{Entrypoint: "solve", Parameters: []parameter{{Name: "nums", Type: "int_array"}}}
	cases := []testCase{{order: 1, Input: map[string]any{"nums": []any{1.0}}, args: []any{[]any{1.0}}}}
	marker := newResultMarker()

	js := jsRunner("const solve = (nums) => nums", "solve", cases, marker)
	if !strings.Contains(js, ";(async () => {") || !strings.Contains(js, "console.log("+mustJSON(marker)+" +") {
		t.Fatalf("unexpected js runner:\n%s", js)
	}

	py := pyRunner("def solve(nums): return nums\n", "solve", cases, marker)
	if !strings.Contains(py, "print("+mustJSON(marker)+" +") || !strings.Contains(py, "allow_nan=False") {
		t.Fatalf("unexpected py runner:\n%s", py)
	}

	cpp, err := cppRunner("class Solution {\npublic:\n    vector<int> solve(vector<int> nums) { return nums; }\n};", p, cases, marker)
	if err != nil {
		t.Fatalf("cppRunner failed: %v", err)
	}
	if !strings.Contains(cpp, "#line 1 \"solution.cpp\"") || !strings.Contains(cpp, `if (!isfinite(v)) return "null";`) {
		t.Fatalf("unexpected cpp runner:\n%s", cpp)
	}
}

func TestBuildCasesAndValidation(t *testing.T) {
	p := &problem{
		Parameters: []parameter{{Name: "nums", Type: "int_array"}, {Name: "target", Type: "int"}},
		TestCases:  []testCase{{order: 1, Input: map[string]any{"nums": []any{1.0}}}},
	}
	if _, err := buildCases(p, "", false); err == nil {
		t.Fatal("missing test case parameter must fail")
	}
	if got, err := buildCases(p, `{"nums":[2,7],"target":9}`, true); err != nil || len(got) != 1 || !got[0].custom {
		t.Fatalf("custom case failed: %+v, %v", got, err)
	}
	if _, err := buildCases(p, `not json`, true); err == nil {
		t.Fatal("invalid custom JSON must fail")
	}
}

func TestTextSanitizationAndLimits(t *testing.T) {
	cleaned := sanitizeCompileLog("index.cpp:12:5: error: bad\n  12 | secret\n     | ^~~~")
	if strings.Contains(cleaned, "secret") || !strings.Contains(cleaned, "error: bad") {
		t.Fatalf("sanitizeCompileLog = %q", cleaned)
	}
	if got := validText("ok\x00\xff!"); strings.ContainsRune(got, 0) || !utf8.ValidString(got) {
		t.Fatalf("validText = %q", got)
	}
	if got := truncateText(strings.Repeat("é", 200), 64); len(got) > 64 || !utf8.ValidString(got) || !strings.HasSuffix(got, truncationNotice) {
		t.Fatalf("truncateText = %q", got)
	}
	lim := caseLimits(config{CPUTimeLimitSec: 5, WallTimeLimitSec: 10, MemoryLimitKB: 250000}, &problem{TimeLimitMS: 500})
	if lim.cpuSeconds != 0.5 || lim.wallSeconds != 2.5 || lim.memoryKB != 250000 {
		t.Fatalf("caseLimits = %+v", lim)
	}
	var rej rejection
	if !errors.As(rejectf("bad"), &rej) || errors.As(fmt.Errorf("db: %w", errors.New("down")), &rej) {
		t.Fatal("rejection classification failed")
	}
	j := parseJob(map[string]any{"id": "a", "type": "SUBMIT", "userId": "u"})
	if !j.valid() || j.Type != jobTypeSubmit {
		t.Fatalf("parseJob = %+v", j)
	}
	if p := newPayload(j, statusRunning); p.Type != jobTypeSubmit {
		t.Fatalf("newPayload type = %q, want %q", p.Type, jobTypeSubmit)
	}
}

func TestCustomInputTypes(t *testing.T) {
	p := &problem{Parameters: []parameter{{Name: "nums", Type: "int_array"}}}
	for _, raw := range []string{`{"nums":"123"}`, `{"nums":[1.5]}`, `{"nums":[],"extra":1}`} {
		if _, err := buildCases(p, raw, true); err == nil {
			t.Errorf("accepted invalid input %s", raw)
		}
	}
	if supportedType("int_array_matrix") {
		t.Fatal("invalid compound type accepted")
	}
	if got := truncateText("long message", 3); len(got) > 3 {
		t.Fatal("truncation exceeded its budget")
	}
}
