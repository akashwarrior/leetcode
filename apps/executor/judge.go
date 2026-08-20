package main

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"reflect"
	"strconv"
	"strings"
	"unicode/utf8"
)

const (
	maxCaseOutputBytes = 4_000
	maxCompileLogBytes = 32_000
	truncationNotice   = "\n… (truncated)"
)

type parameter struct {
	Name string `json:"name"`
	Type string `json:"type"`
}

type testCase struct {
	Input    map[string]any `json:"input"`
	Expected any            `json:"expected"`
	Hidden   bool           `json:"hidden"`
	order    int
	args     []any
	custom   bool
}

type problem struct {
	ID            string
	Entrypoint    string      `json:"entrypoint"`
	ReturnType    string      `json:"returnType"`
	JudgeMode     string      `json:"judgeMode"`
	Parameters    []parameter `json:"parameters"`
	TimeLimitMS   int
	MemoryLimitKB int
	TestCases     []testCase
}

type executionTestCase struct {
	Input          map[string]any `json:"input,omitempty"`
	ExpectedAnswer any            `json:"expectedAnswer,omitempty"`
	ActualAnswer   any            `json:"actualAnswer,omitempty"`
	Status         string         `json:"status,omitempty"`
	Output         *string        `json:"output,omitempty"`
}

type judgeResult struct {
	Status          string
	PassedTestCases int
	TotalTestCases  int
	FirstFailedCase *int
	TimeInMS        *int
	MemoryInKB      *int
	ErrorMessage    string
	// StoredError is persisted on Submission.errorMessage (only for compile
	// errors and system/validation rejections — never hidden-case stderr).
	StoredError string
	TestCases   []executionTestCase
}

// judge compiles (when needed) and runs every test case in its own isolate
// invocation, stopping at the first failure. Non-nil errors mean sandbox
// failure (retryable); user/program failures are returned in judgeResult.
func judge(cfg config, boxID int, p *problem, langID, sourceCode, jobType, customInput string) (judgeResult, error) {
	spec, ok := languages[langID]
	if !ok {
		msg := "Unsupported language: " + langID
		return judgeResult{Status: statusRuntimeError, ErrorMessage: msg, StoredError: msg}, nil
	}

	custom := jobType == jobTypeRun && strings.TrimSpace(customInput) != ""
	cases, err := buildCases(p, customInput, custom)
	if err != nil {
		return judgeResult{Status: statusRuntimeError, ErrorMessage: err.Error(), StoredError: err.Error(), TotalTestCases: len(p.TestCases)}, nil
	}

	marker := newResultMarker()
	wrapped, err := wrapSource(langID, sourceCode, p, cases, marker)
	if err != nil {
		return judgeResult{Status: statusRuntimeError, ErrorMessage: err.Error(), StoredError: err.Error(), TotalTestCases: len(cases)}, nil
	}

	box, err := initSandbox(boxID)
	if err != nil {
		return judgeResult{}, fmt.Errorf("sandbox init: %w", err)
	}
	defer box.cleanup()

	if err := box.writeFile(spec.sourceFile, wrapped); err != nil {
		return judgeResult{}, fmt.Errorf("write source: %w", err)
	}

	if len(spec.compile) > 0 {
		compileRun, err := box.run(cfg, limits{
			cpuSeconds:  float64(cfg.CompileTimeLimitSec),
			wallSeconds: float64(cfg.CompileTimeLimitSec + 5),
			memoryKB:    cfg.CompileMemoryLimitKB,
			fileSizeKB:  compileFileSizeKB,
		}, spec.compile...)
		if err != nil {
			return judgeResult{}, fmt.Errorf("compile: %w", err)
		}
		if status := sandboxStatus(compileRun.Meta); status != statusAccepted {
			compileErr := truncateText(sanitizeCompileLog(compileRun.Stderr), maxCompileLogBytes)
			if compileErr == "" {
				compileErr = map[string]string{
					statusTimeLimitExceeded:   "Compilation timed out.",
					statusMemoryLimitExceeded: "Compilation ran out of memory.",
				}[status]
				if compileErr == "" {
					compileErr = "Compilation failed."
				}
			}
			return judgeResult{
				Status:         statusCompilationError,
				TotalTestCases: len(cases),
				ErrorMessage:   compileErr,
				StoredError:    compileErr,
			}, nil
		}
	}

	visible := jobType == jobTypeRun
	lim := caseLimits(cfg, p)
	result := judgeResult{Status: statusAccepted, TotalTestCases: len(cases)}
	totalTimeMS, totalWallMS, maxMemoryKB := 0, 0, 0

	failCase := func(tc testCase, status, visibleMsg, hiddenMsg string, userOut string, actual any) {
		result.Status = status
		if tc.order > 0 {
			o := tc.order
			result.FirstFailedCase = &o
		}
		if visible {
			result.ErrorMessage = visibleMsg
			ec := executionTestCase{Input: tc.Input, Output: caseOutput(userOut), ActualAnswer: actual, Status: "FAILED"}
			if !tc.custom {
				ec.ExpectedAnswer = tc.Expected
			}
			result.TestCases = append(result.TestCases, ec)
		} else {
			result.ErrorMessage = hiddenMsg
		}
	}

	for index, tc := range cases {
		argv := append(append([]string{}, spec.run...), strconv.Itoa(index))
		run, err := box.run(cfg, lim, argv...)
		if err != nil {
			return judgeResult{}, fmt.Errorf("run test case %d: %w", tc.order, err)
		}

		totalTimeMS += parseFloatMS(run.Meta.time)
		totalWallMS += parseFloatMS(run.Meta.timeWall)
		if mem := parseInt(firstNonEmpty(run.Meta.maxRSS, run.Meta.cgMem)); mem > maxMemoryKB {
			maxMemoryKB = mem
		}
		if cfg.MaxTotalTimeLimitMS > 0 && (totalTimeMS > cfg.MaxTotalTimeLimitMS || totalWallMS > 2*cfg.MaxTotalTimeLimitMS) {
			msg := "Time limit exceeded across all test cases."
			failCase(tc, statusTimeLimitExceeded, msg, msg, "", nil)
			break
		}

		rawResult, userOut, hasResult := extractResult(run.Stdout, marker)
		if status := sandboxStatus(run.Meta); status != statusAccepted {
			failCase(tc, status, runtimeMessage(status, run), statusMessage(status), userOut, nil)
			break
		}
		if !hasResult {
			msg := "The program exited before returning a result."
			failCase(tc, statusRuntimeError, msg, msg, userOut, nil)
			break
		}

		var actual any
		if err := decodeJSON([]byte(rawResult), &actual); err != nil {
			msg := "The returned value could not be read as JSON: " + err.Error()
			failCase(tc, statusRuntimeError, msg, msg, userOut, nil)
			break
		}

		if !custom && !valuesEqual(tc.Expected, actual, p.JudgeMode == "unordered") {
			failCase(tc, statusWrongAnswer, fmt.Sprintf("Wrong answer on test case %d.", tc.order), "Wrong answer.", userOut, actual)
			break
		}

		result.PassedTestCases++
		if visible {
			ec := executionTestCase{Input: tc.Input, ActualAnswer: actual, Output: caseOutput(userOut), Status: "PASSED"}
			if !tc.custom {
				ec.ExpectedAnswer = tc.Expected
			}
			result.TestCases = append(result.TestCases, ec)
		}
	}

	if totalTimeMS > 0 {
		result.TimeInMS = &totalTimeMS
	}
	if maxMemoryKB > 0 {
		result.MemoryInKB = &maxMemoryKB
	}
	return result, nil
}

func buildCases(p *problem, customInput string, custom bool) ([]testCase, error) {
	if custom {
		var input map[string]any
		if err := decodeJSON([]byte(customInput), &input); err != nil {
			return nil, fmt.Errorf("invalid custom input: %w", err)
		}
		args, err := extractArgs(p.Parameters, input, "custom input")
		if err != nil {
			return nil, err
		}
		// Apply the same scalar and collection checks to every runtime.
		for i, param := range p.Parameters {
			if _, err := cppLiteral(args[i], param.Type); err != nil {
				return nil, fmt.Errorf("custom input %q: %w", param.Name, err)
			}
		}
		return []testCase{{Input: input, args: args, custom: true}}, nil
	}
	cases := make([]testCase, len(p.TestCases))
	for i, tc := range p.TestCases {
		args, err := extractArgs(p.Parameters, tc.Input, fmt.Sprintf("test case %d", tc.order))
		if err != nil {
			return nil, err
		}
		tc.args = args
		cases[i] = tc
	}
	return cases, nil
}

func extractArgs(params []parameter, input map[string]any, label string) ([]any, error) {
	if len(input) > len(params) {
		return nil, fmt.Errorf("%s contains unexpected parameters", label)
	}
	args := make([]any, len(params))
	for i, param := range params {
		v, ok := input[param.Name]
		if !ok {
			return nil, fmt.Errorf("%s is missing parameter %q", label, param.Name)
		}
		args[i] = v
	}
	return args, nil
}

func caseLimits(cfg config, p *problem) limits {
	cpu := float64(cfg.CPUTimeLimitSec)
	if p.TimeLimitMS > 0 {
		cpu = math.Max(float64(p.TimeLimitMS)/1000, 0.001)
	}
	wall := math.Max(cpu+2, 1)
	if maxWall := float64(cfg.WallTimeLimitSec) * 2; maxWall > 0 && wall > maxWall {
		wall = maxWall
	}
	mem := p.MemoryLimitKB
	if mem <= 0 {
		mem = cfg.MemoryLimitKB
	}
	return limits{cpuSeconds: cpu, wallSeconds: wall, memoryKB: mem, fileSizeKB: cfg.MaxFileSizeKB}
}

func newResultMarker() string {
	var b [16]byte
	_, _ = rand.Read(b[:])
	return "__BITWISE_RESULT_" + hex.EncodeToString(b[:]) + "__"
}

func extractResult(stdout, marker string) (string, string, bool) {
	idx := strings.LastIndex(stdout, marker)
	if idx < 0 {
		return "", strings.TrimSpace(stdout), false
	}
	line := stdout[idx+len(marker):]
	if nl := strings.IndexByte(line, '\n'); nl >= 0 {
		line = line[:nl]
	}
	return strings.TrimSpace(line), strings.TrimSpace(stdout[:idx]), true
}

func decodeJSON(data []byte, dst any) error {
	dec := json.NewDecoder(bytes.NewReader(data))
	dec.UseNumber()
	if err := dec.Decode(dst); err != nil {
		return err
	}
	var trailing any
	if err := dec.Decode(&trailing); err != io.EOF {
		return fmt.Errorf("unexpected trailing data")
	}
	return nil
}

func valuesEqual(a, b any, unordered bool) bool {
	if ai, aok := toInt64(a); aok {
		if bi, bok := toInt64(b); bok {
			return ai == bi
		}
	}
	if an, aok := toFloat64(a); aok {
		if bn, bok := toFloat64(b); bok {
			return !math.IsNaN(an) && !math.IsNaN(bn) && !math.IsInf(an, 0) && !math.IsInf(bn, 0) && math.Abs(an-bn) < 1e-9
		}
		return false
	}
	if _, bok := toFloat64(b); bok {
		return false
	}
	switch av := a.(type) {
	case []any:
		bv, ok := b.([]any)
		if !ok || len(av) != len(bv) {
			return false
		}
		if !unordered {
			for i := range av {
				if !valuesEqual(av[i], bv[i], false) {
					return false
				}
			}
			return true
		}
		used := make([]bool, len(bv))
		for i := range av {
			matched := false
			for j := range bv {
				if !used[j] && valuesEqual(av[i], bv[j], true) {
					used[j], matched = true, true
					break
				}
			}
			if !matched {
				return false
			}
		}
		return true
	case map[string]any:
		bv, ok := b.(map[string]any)
		if !ok || len(av) != len(bv) {
			return false
		}
		for k, v := range av {
			other, exists := bv[k]
			if !exists || !valuesEqual(v, other, unordered) {
				return false
			}
		}
		return true
	default:
		return reflect.DeepEqual(a, b)
	}
}

func toInt64(v any) (int64, bool) {
	switch n := v.(type) {
	case int:
		return int64(n), true
	case int64:
		return n, true
	case json.Number:
		i, err := n.Int64()
		return i, err == nil
	case float64:
		if !math.IsNaN(n) && !math.IsInf(n, 0) && math.Trunc(n) == n && n >= math.MinInt64 && n < float64(math.MaxInt64) {
			return int64(n), true
		}
	}
	return 0, false
}

func toFloat64(v any) (float64, bool) {
	switch n := v.(type) {
	case float64:
		return n, true
	case int:
		return float64(n), true
	case int64:
		return float64(n), true
	case json.Number:
		f, err := n.Float64()
		return f, err == nil
	}
	return 0, false
}

func jsonInt64(v any) (int64, error) {
	if i, ok := toInt64(v); ok {
		return i, nil
	}
	if _, ok := toFloat64(v); ok {
		return 0, fmt.Errorf("expected integer")
	}
	return 0, fmt.Errorf("expected number")
}

func runtimeMessage(status string, run runOutput) string {
	switch status {
	case statusTimeLimitExceeded:
		return "Time limit exceeded."
	case statusMemoryLimitExceeded:
		return "Memory limit exceeded."
	default:
		return firstNonEmpty(truncateText(run.Stderr, maxCaseOutputBytes), run.Meta.message, statusMessage(status))
	}
}

func statusMessage(status string) string {
	return strings.ToLower(strings.ReplaceAll(status, "_", " "))
}

func caseOutput(s string) *string {
	if s == "" {
		return nil
	}
	out := truncateText(s, maxCaseOutputBytes)
	return &out
}

func sanitizeCompileLog(value string) string {
	var out []string
	for _, line := range strings.Split(value, "\n") {
		trimmed := strings.TrimSpace(line)
		if strings.HasPrefix(trimmed, "|") {
			continue
		}
		if before, _, ok := strings.Cut(trimmed, "|"); ok {
			if _, err := strconv.Atoi(strings.TrimSpace(before)); err == nil {
				continue
			}
		}
		out = append(out, line)
	}
	return strings.TrimSpace(strings.Join(out, "\n"))
}

// validText strips NUL bytes and replaces invalid UTF-8 so Postgres accepts it.
func validText(s string) string {
	return strings.ToValidUTF8(strings.ReplaceAll(s, "\x00", ""), "\uFFFD")
}

func truncateText(s string, maxBytes int) string {
	if len(s) <= maxBytes {
		return s
	}
	if maxBytes <= len(truncationNotice) {
		return ""
	}
	cut := maxBytes - len(truncationNotice)
	for cut > 0 && !utf8.RuneStart(s[cut]) {
		cut--
	}
	return s[:cut] + truncationNotice
}

func mustJSON(v any) string { data, _ := json.Marshal(v); return string(data) }
func parseInt(s string) int { n, _ := strconv.Atoi(s); return n }
func parseFloatMS(s string) int {
	f, _ := strconv.ParseFloat(s, 64)
	return int(f * 1000)
}
