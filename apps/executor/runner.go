package main

import (
	"fmt"
	"math"
	"strconv"
	"strings"
	"unicode"
)

type languageSpec struct {
	sourceFile string
	compile    []string
	run        []string
}

var languages = map[string]languageSpec{
	"javascript": {
		sourceFile: "index.js",
		run:        []string{"/usr/bin/node", "./index.js"},
	},
	"python": {
		sourceFile: "index.py",
		run:        []string{"/usr/bin/python3", "./index.py"},
	},
	"cpp": {
		sourceFile: "index.cpp",
		compile:    []string{"/usr/bin/g++", "-std=c++17", "-O2", "-pipe", "./index.cpp", "-o", "./main"},
		run:        []string{"./main"},
	},
}

var scalarCppTypes = map[string]string{
	"int":     "int",
	"long":    "long long",
	"double":  "double",
	"boolean": "bool",
	"string":  "string",
}

func supportedType(typeID string) bool {
	return cppType(typeID) != "auto"
}

func cppType(typeID string) string {
	if base, ok := strings.CutSuffix(typeID, "_matrix"); ok {
		if t, ok := scalarCppTypes[base]; ok {
			return "vector<vector<" + t + ">>"
		}
	}
	if base, ok := strings.CutSuffix(typeID, "_array"); ok {
		if t, ok := scalarCppTypes[base]; ok {
			return "vector<" + t + ">"
		}
	}
	if t, ok := scalarCppTypes[typeID]; ok {
		return t
	}
	return "auto"
}

func validIdentifier(s string) bool {
	if s == "" {
		return false
	}
	for i, r := range s {
		if r != '_' && !unicode.IsLetter(r) && (i == 0 || !unicode.IsDigit(r)) {
			return false
		}
	}
	return true
}

func wrapSource(langID, source string, p *problem, cases []testCase, marker string) (string, error) {
	switch langID {
	case "javascript":
		return jsRunner(source, p.Entrypoint, cases, marker), nil
	case "python":
		return pyRunner(source, p.Entrypoint, cases, marker), nil
	case "cpp":
		return cppRunner(source, p, cases, marker)
	default:
		return "", fmt.Errorf("unsupported language: %s", langID)
	}
}

func casesArgsJSON(cases []testCase) string {
	args := make([][]any, len(cases))
	for i, tc := range cases {
		args[i] = tc.args
	}
	return mustJSON(args)
}

func jsRunner(source, entrypoint string, cases []testCase, marker string) string {
	return fmt.Sprintf(`%s

;(async () => {
  const __cases = JSON.parse(%s);
  const __args = __cases[Number(process.argv[2] || "0")];
  if (!__args) throw new Error("Invalid test case index");
  const __solution = typeof Solution === "function" ? new Solution() : null;
  const __method = __solution && typeof __solution[%q] === "function" ? __solution[%q] : null;
  const __fn = __method ? __method.bind(__solution) : typeof %s === "function" ? %s : globalThis[%q];
  if (typeof __fn !== "function") throw new Error("Entrypoint not found: %s");
  const __result = await __fn(...__args);
  console.log(%s + JSON.stringify(__result === undefined ? null : __result));
})().catch((error) => {
  console.error(error && error.stack ? error.stack : String(error));
  process.exit(1);
});
`, source, mustJSON(casesArgsJSON(cases)), entrypoint, entrypoint, entrypoint, entrypoint, entrypoint, entrypoint, mustJSON(marker))
}

func pyRunner(source, entrypoint string, cases []testCase, marker string) string {
	return fmt.Sprintf(`import json
import math
import sys

%s

def __bitwise_sanitize(v):
    if isinstance(v, float) and not math.isfinite(v):
        return None
    if isinstance(v, (list, tuple)):
        return [__bitwise_sanitize(x) for x in v]
    return v

def __bitwise_main():
    __cases = json.loads(%s)
    __index = int(sys.argv[1]) if len(sys.argv) > 1 else 0
    if not 0 <= __index < len(__cases):
        raise RuntimeError("Invalid test case index")
    __solution = Solution() if "Solution" in globals() else None
    __fn = (getattr(__solution, %q, None) if __solution is not None else None) or globals().get(%q)
    if not callable(__fn):
        raise RuntimeError("Entrypoint not found: %s")
    __result = __fn(*__cases[__index])
    print(%q + json.dumps(__bitwise_sanitize(__result), separators=(",", ":"), allow_nan=False))

__bitwise_main()
`, source, mustJSON(casesArgsJSON(cases)), entrypoint, entrypoint, entrypoint, marker)
}

const cppPrelude = `#include <bits/stdc++.h>
using namespace std;

string __json_escape(const string& value) {
    string out = "\"";
    for (char c : value) {
        if (c == '\\') out += "\\\\";
        else if (c == '"') out += "\\\"";
        else if (c == '\n') out += "\\n";
        else if (c == '\r') out += "\\r";
        else if (c == '\t') out += "\\t";
        else if (static_cast<unsigned char>(c) < 0x20) {
            char buf[8];
            snprintf(buf, sizeof(buf), "\\u%04x", static_cast<unsigned char>(c));
            out += buf;
        }
        else out += c;
    }
    return out + "\"";
}
string __to_json(const string& v) { return __json_escape(v); }
string __to_json(const char* v) { return __json_escape(string(v)); }
string __to_json(bool v) { return v ? "true" : "false"; }
template <typename T, typename enable_if<is_integral<T>::value && !is_same<T, bool>::value, int>::type = 0>
string __to_json(T v) { return to_string(v); }
template <typename T, typename enable_if<is_floating_point<T>::value, int>::type = 0>
string __to_json(T v) { if (!isfinite(v)) return "null"; ostringstream out; out << setprecision(17) << v; return out.str(); }
template <typename T>
string __to_json(const vector<T>& values) {
    string out = "[";
    for (size_t i = 0; i < values.size(); ++i) { if (i) out += ","; out += __to_json(values[i]); }
    return out + "]";
}

`

func cppRunner(source string, p *problem, cases []testCase, marker string) (string, error) {
	var b strings.Builder
	b.WriteString(cppPrelude)
	b.WriteString("#line 1 \"solution.cpp\"\n")
	b.WriteString(source)
	b.WriteString("\n#line 1 \"judge.cpp\"\nint main(int argc, char** argv) {\n    int __case = argc > 1 ? atoi(argv[1]) : 0;\n    string __result;\n")

	for i, tc := range cases {
		kw := "else if"
		if i == 0 {
			kw = "if"
		}
		fmt.Fprintf(&b, "    %s (__case == %d) {\n        Solution __solution;\n", kw, i)
		argNames := make([]string, len(p.Parameters))
		for j, param := range p.Parameters {
			lit, err := cppLiteral(tc.Input[param.Name], param.Type)
			if err != nil {
				return "", fmt.Errorf("test case %d input %q: %w", tc.order, param.Name, err)
			}
			argNames[j] = fmt.Sprintf("__arg%d", j)
			fmt.Fprintf(&b, "        %s %s = %s;\n", cppType(param.Type), argNames[j], lit)
		}
		fmt.Fprintf(&b, "        __result = __to_json(__solution.%s(%s));\n    }\n", p.Entrypoint, strings.Join(argNames, ", "))
	}

	fmt.Fprintf(&b, "    else { cerr << \"Invalid test case index\" << endl; return 1; }\n    cout << %q << __result << endl;\n    return 0;\n}\n", marker)
	return b.String(), nil
}

func cppLiteral(value any, typeID string) (string, error) {
	if base, ok := strings.CutSuffix(typeID, "_matrix"); ok {
		return cppSeqLiteral(value, base+"_array", "matrix")
	}
	if base, ok := strings.CutSuffix(typeID, "_array"); ok {
		return cppSeqLiteral(value, base, "array")
	}
	switch typeID {
	case "int":
		n, err := jsonInt64(value)
		if err != nil {
			return "", err
		}
		if n < math.MinInt32 || n > math.MaxInt32 {
			return "", fmt.Errorf("int out of 32-bit range")
		}
		return strconv.FormatInt(n, 10), nil
	case "long":
		n, err := jsonInt64(value)
		if err != nil {
			return "", err
		}
		if n == math.MinInt64 {
			return "(-9223372036854775807LL - 1)", nil
		}
		return strconv.FormatInt(n, 10) + "LL", nil
	case "double":
		n, ok := toFloat64(value)
		if !ok || math.IsNaN(n) || math.IsInf(n, 0) {
			return "", fmt.Errorf("expected finite number")
		}
		return strconv.FormatFloat(n, 'g', 17, 64), nil
	case "boolean":
		b, ok := value.(bool)
		if !ok {
			return "", fmt.Errorf("expected boolean")
		}
		return strconv.FormatBool(b), nil
	case "string":
		s, ok := value.(string)
		if !ok {
			return "", fmt.Errorf("expected string")
		}
		if strings.ContainsRune(s, 0) {
			return fmt.Sprintf("string(%s, %d)", cppStringLiteral(s), len(s)), nil
		}
		return cppStringLiteral(s), nil
	default:
		return "", fmt.Errorf("unsupported type %q", typeID)
	}
}

func cppSeqLiteral(value any, elemType, kind string) (string, error) {
	items, ok := value.([]any)
	if !ok {
		return "", fmt.Errorf("expected %s", kind)
	}
	parts := make([]string, len(items))
	for i, item := range items {
		lit, err := cppLiteral(item, elemType)
		if err != nil {
			return "", err
		}
		parts[i] = lit
	}
	return "{" + strings.Join(parts, ", ") + "}", nil
}

// cppStringLiteral uses 3-digit octal escapes outside printable ASCII so a
// following hex digit can never be absorbed into an escape sequence.
func cppStringLiteral(s string) string {
	var b strings.Builder
	b.WriteByte('"')
	for i := 0; i < len(s); i++ {
		switch c := s[i]; {
		case c == '"' || c == '\\':
			b.WriteByte('\\')
			b.WriteByte(c)
		case c >= 0x20 && c < 0x7f:
			b.WriteByte(c)
		default:
			fmt.Fprintf(&b, "\\%03o", c)
		}
	}
	b.WriteByte('"')
	return b.String()
}
