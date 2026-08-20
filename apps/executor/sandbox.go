package main

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
)

const (
	isolateBin        = "isolate"
	compileFileSizeKB = 65_536
)

var sandboxEnv = []string{
	"PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
	"HOME=/tmp",
}

// sandbox wraps one isolate box. Program files live in <root>/box; judge files
// (stdout, stderr, metadata) stay in <root> where user code cannot touch them.
type sandbox struct {
	id   int
	root string
}

type limits struct {
	cpuSeconds  float64
	wallSeconds float64
	memoryKB    int
	fileSizeKB  int
}

type isolateMeta struct {
	time      string
	timeWall  string
	cgMem     string
	maxRSS    string
	exitcode  string
	status    string
	message   string
	oomKilled bool
}

type runOutput struct {
	Meta   isolateMeta
	Stdout string
	Stderr string
}

func isolateArgs(boxID int, args ...string) []string {
	return append([]string{"--cg", "--box-id=" + strconv.Itoa(boxID)}, args...)
}

func initSandbox(boxID int) (sandbox, error) {
	out, err := exec.Command(isolateBin, isolateArgs(boxID, "--init")...).CombinedOutput()
	root := strings.TrimSpace(string(out))
	if err != nil {
		return sandbox{}, fmt.Errorf("isolate --init: %w: %s", err, root)
	}
	if !filepath.IsAbs(root) {
		return sandbox{}, fmt.Errorf("isolate --init returned unexpected path %q", root)
	}
	return sandbox{id: boxID, root: root}, nil
}

func (s sandbox) cleanup() {
	_ = exec.Command(isolateBin, isolateArgs(s.id, "--cleanup")...).Run()
}

func (s sandbox) boxPath(name string) string  { return filepath.Join(s.root, "box", name) }
func (s sandbox) hostPath(name string) string { return filepath.Join(s.root, name) }

func (s sandbox) writeFile(name, content string) error {
	return os.WriteFile(s.boxPath(name), []byte(content), 0644)
}

// run executes command inside the box. A non-nil error indicates sandbox trouble
// (retryable); program failures are returned through Meta/Stdout/Stderr.
func (s sandbox) run(cfg config, lim limits, command ...string) (runOutput, error) {
	stdoutPath, stderrPath, metaPath := s.hostPath("stdout.txt"), s.hostPath("stderr.txt"), s.hostPath("metadata.txt")
	stdout, err := os.Create(stdoutPath)
	if err != nil {
		return runOutput{}, fmt.Errorf("create stdout: %w", err)
	}
	stderr, err := os.Create(stderrPath)
	if err != nil {
		_ = stdout.Close()
		return runOutput{}, fmt.Errorf("create stderr: %w", err)
	}
	_ = os.Remove(metaPath)

	args := isolateArgs(s.id,
		"--silent",
		"--meta="+metaPath,
		"--time="+strconv.FormatFloat(lim.cpuSeconds, 'f', 3, 64),
		"--wall-time="+strconv.FormatFloat(lim.wallSeconds, 'f', 3, 64),
		"--cg-mem="+strconv.Itoa(lim.memoryKB),
		"--stack="+strconv.Itoa(cfg.StackLimitKB),
		"--processes="+strconv.Itoa(cfg.MaxProcesses),
		"--fsize="+strconv.Itoa(lim.fileSizeKB),
	)
	for _, envVar := range sandboxEnv {
		args = append(args, "--env="+envVar)
	}
	args = append(args, "--run", "--")
	args = append(args, command...)

	cmd := exec.Command(isolateBin, args...)
	cmd.Stdout = stdout
	cmd.Stderr = stderr
	runErr := cmd.Run()
	_ = stdout.Close()
	_ = stderr.Close()

	out := runOutput{
		Meta:   parseMetadata(readText(metaPath)),
		Stdout: readText(stdoutPath),
		Stderr: readText(stderrPath),
	}

	var exitErr *exec.ExitError
	switch {
	case runErr != nil && !errors.As(runErr, &exitErr):
		return out, fmt.Errorf("start isolate: %w", runErr)
	case out.Meta.status == "XX", exitErr != nil && exitErr.ExitCode() > 1, out.Meta.empty():
		return out, fmt.Errorf("sandbox failure: %s", firstNonEmpty(out.Meta.message, out.Stderr, "no metadata produced"))
	}
	return out, nil
}

func selfTest(cfg config) error {
	box, err := initSandbox(0)
	if err != nil {
		return err
	}
	defer box.cleanup()

	run, err := box.run(cfg, limits{cpuSeconds: 2, wallSeconds: 5, memoryKB: 65_536, fileSizeKB: cfg.MaxFileSizeKB}, "/bin/true")
	if err != nil {
		return err
	}
	if status := sandboxStatus(run.Meta); status != statusAccepted {
		return fmt.Errorf("sandbox probe ended with %s: %s", status, firstNonEmpty(run.Meta.message, run.Stderr))
	}
	return nil
}

func parseMetadata(raw string) isolateMeta {
	var meta isolateMeta
	for _, line := range strings.Split(raw, "\n") {
		key, val, ok := strings.Cut(line, ":")
		if !ok {
			continue
		}
		val = strings.TrimSpace(val)
		switch strings.TrimSpace(key) {
		case "time":
			meta.time = val
		case "time-wall":
			meta.timeWall = val
		case "cg-mem":
			meta.cgMem = val
		case "max-rss":
			meta.maxRSS = val
		case "exitcode":
			meta.exitcode = val
		case "status":
			meta.status = val
		case "message":
			meta.message = val
		case "cg-oom-killed":
			meta.oomKilled = val == "1"
		}
	}
	return meta
}

func (m isolateMeta) empty() bool  { return m.time == "" && m.exitcode == "" && m.status == "" }
func (m isolateMeta) failed() bool { return m.status != "" || (m.exitcode != "" && m.exitcode != "0") }

func sandboxStatus(meta isolateMeta) string {
	switch {
	case meta.status == "TO":
		return statusTimeLimitExceeded
	case meta.failed() && meta.oomKilled:
		return statusMemoryLimitExceeded
	case meta.failed():
		return statusRuntimeError
	default:
		return statusAccepted
	}
}

func readText(path string) string {
	data, _ := os.ReadFile(path)
	return validText(strings.TrimSpace(string(data)))
}
