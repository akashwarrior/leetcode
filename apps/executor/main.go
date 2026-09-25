package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/redis/go-redis/v9"
)

const (
	streamKey           = "code-executions"
	cachePrefix         = "executions:"
	maxSourceSize       = 100_000
	maxCustomInputSize  = 10_000
	maxDeliveries       = 5
	jobTimeout          = 10 * time.Minute
	orphanSweepInterval = 5 * time.Minute
	orphanAge           = 10 * time.Minute
	judgeFailureMessage = "The judge could not process this run. Please try again."

	jobTypeRun    = "RUN"
	jobTypeSubmit = "SUBMIT"

	statusRunning             = "RUNNING"
	statusAccepted            = "ACCEPTED"
	statusWrongAnswer         = "WRONG_ANSWER"
	statusTimeLimitExceeded   = "TIME_LIMIT_EXCEEDED"
	statusMemoryLimitExceeded = "MEMORY_LIMIT_EXCEEDED"
	statusRuntimeError        = "RUNTIME_ERROR"
	statusJudgeError          = "JUDGE_ERROR"
	statusCompilationError    = "COMPILATION_ERROR"
)

// rejection is a permanent user/authoring error reported as the verdict instead of retried.
type rejection string

func (r rejection) Error() string { return string(r) }

func rejectf(format string, args ...any) error { return rejection(fmt.Sprintf(format, args...)) }

type config struct {
	RedisURL             string
	DatabaseURL          string
	StreamGroup          string
	StreamConsumer       string
	PendingMinIdle       time.Duration
	CPUTimeLimitSec      int
	WallTimeLimitSec     int
	CompileTimeLimitSec  int
	CompileMemoryLimitKB int
	MaxTotalTimeLimitMS  int
	StackLimitKB         int
	MaxProcesses         int
	MaxFileSizeKB        int
	MemoryLimitKB        int
	ResultTTLSeconds     int
	WorkerCount          int
}

func loadConfig() config {
	host, err := os.Hostname()
	if err != nil || host == "" {
		host = "executor"
	}
	return config{
		RedisURL:             env("REDIS_URL", "redis://localhost:6379"),
		DatabaseURL:          env("DATABASE_URL", ""),
		StreamGroup:          env("REDIS_STREAM_GROUP", "code-executors"),
		StreamConsumer:       env("REDIS_STREAM_CONSUMER", host+"-"+strconv.Itoa(os.Getpid())),
		PendingMinIdle:       time.Duration(envInt("REDIS_PENDING_MIN_IDLE_SECONDS", 120)) * time.Second,
		CPUTimeLimitSec:      envInt("CPU_TIME_LIMIT", 5),
		WallTimeLimitSec:     envInt("WALL_TIME_LIMIT", 10),
		CompileTimeLimitSec:  envInt("COMPILE_TIME_LIMIT", 15),
		CompileMemoryLimitKB: envInt("COMPILE_MEMORY_LIMIT", 1_048_576),
		MaxTotalTimeLimitMS:  envInt("MAX_TOTAL_TIME_LIMIT_MS", 60_000),
		StackLimitKB:         envInt("STACK_LIMIT", 64000),
		MaxProcesses:         envInt("MAX_PROCESSES", 60),
		MaxFileSizeKB:        envInt("MAX_FILE_SIZE", 1024),
		MemoryLimitKB:        envInt("MEMORY_LIMIT", 250000),
		ResultTTLSeconds:     envInt("EXECUTION_RESULT_TTL_SECONDS", 900),
		WorkerCount:          envInt("WORKER_COUNT", 2),
	}
}

func main() {
	cfg := loadConfig()
	slog.Info("starting executor", "workers", cfg.WorkerCount)

	if cfg.DatabaseURL == "" {
		slog.Error("DATABASE_URL is required")
		os.Exit(1)
	}
	if err := selfTest(cfg); err != nil {
		slog.Error("sandbox self-test failed; isolate needs cgroup v2 and, in Docker, a privileged container", "err", err)
		os.Exit(1)
	}

	ctx, cancel := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer cancel()

	rdb, err := connectRedis(ctx, cfg.RedisURL)
	if err != nil {
		slog.Error("redis connect failed", "err", err)
		os.Exit(1)
	}
	defer rdb.Close()

	pg, err := connectDB(ctx, cfg.DatabaseURL)
	if err != nil {
		slog.Error("postgres connect failed", "err", err)
		os.Exit(1)
	}
	defer pg.Close()

	if err := ensureStreamGroup(ctx, rdb, cfg); err != nil {
		slog.Error("redis stream group setup failed", "err", err)
		os.Exit(1)
	}

	var wg sync.WaitGroup
	wg.Add(1)
	go func() {
		defer wg.Done()
		for ctx.Err() == nil {
			if err := expireStaleSubmissions(ctx, pg); err != nil && ctx.Err() == nil {
				slog.Warn("stale submission sweep failed", "err", err)
			}
			pause(ctx, orphanSweepInterval)
		}
	}()

	for boxID := range cfg.WorkerCount {
		wg.Add(1)
		go func() {
			defer wg.Done()
			wcfg := cfg
			wcfg.StreamConsumer = fmt.Sprintf("%s-w%d", cfg.StreamConsumer, boxID)
			for ctx.Err() == nil {
				if !handleNext(ctx, rdb, pg, wcfg, boxID) {
					pause(ctx, 100*time.Millisecond)
				}
			}
		}()
	}
	wg.Wait()
	slog.Info("shutting down")
}

func handleNext(ctx context.Context, rdb *redis.Client, pg *pgxpool.Pool, cfg config, boxID int) bool {
	msg, ok := readNextMessage(ctx, rdb, cfg)
	if !ok {
		return false
	}

	// Finish an in-flight job even if shutdown starts, so submissions aren't stranded.
	jobCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), jobTimeout)
	defer cancel()

	j := parseJob(msg.Values)
	if !j.valid() {
		slog.Warn("malformed execution job", "id", j.ID, "type", j.Type)
		ackMessage(jobCtx, rdb, cfg, msg.ID)
		return true
	}

	slog.Info("processing execution job", "id", j.ID, "type", j.Type, "problem", j.ProblemID, "language", j.LanguageID, "box", boxID)
	err := processJob(jobCtx, rdb, pg, cfg, j, boxID)
	if err == nil {
		ackMessage(jobCtx, rdb, cfg, msg.ID)
		return true
	}

	attempts := deliveryCount(jobCtx, rdb, cfg, msg.ID)
	if attempts < maxDeliveries {
		slog.Error("execution job failed, retrying", "id", j.ID, "attempt", attempts, "err", err)
		pause(ctx, time.Duration(max(attempts, 1))*time.Second)
		return true
	}

	slog.Error("execution job failed permanently", "id", j.ID, "attempts", attempts, "err", err)
	failed := judgeResult{Status: statusJudgeError, ErrorMessage: judgeFailureMessage, StoredError: judgeFailureMessage}
	if err := saveVerdict(jobCtx, rdb, pg, cfg, j, failed); err != nil {
		slog.Error("could not record job failure", "id", j.ID, "err", err)
		pause(ctx, 5*time.Second)
		return true
	}
	ackMessage(jobCtx, rdb, cfg, msg.ID)
	return true
}

func processJob(ctx context.Context, rdb *redis.Client, pg *pgxpool.Pool, cfg config, j job, boxID int) error {
	if j.Type == jobTypeSubmit {
		claimed, ok, err := claimSubmission(ctx, pg, j.ID)
		if err != nil {
			return err
		}
		if !ok {
			return nil
		}
		j.SourceCode = claimed.SourceCode
		j.UserID = claimed.UserID
		j.ProblemID = claimed.ProblemID
		j.LanguageID = claimed.LanguageID
		j.AllowHiddenProblem = claimed.ContestID != nil
		if strings.TrimSpace(j.SourceCode) == "" || len(j.SourceCode) > maxSourceSize {
			msg := "Submission source code is invalid."
			return saveVerdict(ctx, rdb, pg, cfg, j, judgeResult{Status: statusRuntimeError, ErrorMessage: msg, StoredError: msg})
		}
	} else if err := putExecution(ctx, rdb, cfg, newPayload(j, statusRunning)); err != nil {
		return err
	}

	p, err := loadProblem(ctx, pg, j.ProblemID, j.LanguageID, j.AllowHiddenProblem, j.Type == jobTypeSubmit, j.CustomInput == "")
	var rejected rejection
	if errors.As(err, &rejected) {
		msg := rejected.Error()
		return saveVerdict(ctx, rdb, pg, cfg, j, judgeResult{Status: statusRuntimeError, ErrorMessage: msg, StoredError: msg})
	}
	if err != nil {
		return err
	}

	result, err := judge(cfg, boxID, p, j.LanguageID, j.SourceCode, j.Type, j.CustomInput)
	if err != nil {
		return err
	}
	return saveVerdict(ctx, rdb, pg, cfg, j, result)
}

func saveVerdict(ctx context.Context, rdb *redis.Client, pg *pgxpool.Pool, cfg config, j job, result judgeResult) error {
	if j.Type == jobTypeSubmit {
		return persistSubmission(ctx, pg, j.ID, result)
	}
	payload := newPayload(j, result.Status)
	payload.PassedTestCases = result.PassedTestCases
	payload.TotalTestCases = result.TotalTestCases
	payload.TestCases = append(payload.TestCases, result.TestCases...)
	payload.TimeInMS = result.TimeInMS
	payload.MemoryInKB = result.MemoryInKB
	if result.ErrorMessage != "" {
		payload.ErrorMessage = &result.ErrorMessage
	}

	return putExecution(ctx, rdb, cfg, payload)
}

func pause(ctx context.Context, d time.Duration) {
	select {
	case <-ctx.Done():
	case <-time.After(d):
	}
}

func env(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func envInt(key string, fallback int) int {
	if n, err := strconv.Atoi(os.Getenv(key)); err == nil && n > 0 {
		return n
	}
	return fallback
}

func firstNonEmpty(values ...string) string {
	for _, v := range values {
		if v != "" {
			return v
		}
	}
	return ""
}
