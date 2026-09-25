package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/redis/go-redis/v9"
)

const wrongAttemptPenaltyMinutes = 20

type job struct {
	ID                 string
	Type               string
	UserID             string
	ProblemID          string
	LanguageID         string
	SourceCode         string
	CustomInput        string
	AllowHiddenProblem bool
}

func (j job) valid() bool {
	if j.ID == "" || j.UserID == "" {
		return false
	}
	if j.CustomInput != "" && (j.Type != jobTypeRun || len(j.CustomInput) > maxCustomInputSize) {
		return false
	}
	if j.Type == jobTypeRun {
		return j.SourceCode != "" && j.ProblemID != "" && j.LanguageID != "" && len(j.SourceCode) <= maxSourceSize
	}
	return j.Type == jobTypeSubmit
}

type executionPayload struct {
	ID              string              `json:"id"`
	Type            string              `json:"type"`
	UserID          string              `json:"userId,omitempty"`
	Status          string              `json:"status"`
	PassedTestCases int                 `json:"passedTestCases"`
	TotalTestCases  int                 `json:"totalTestCases"`
	TestCases       []executionTestCase `json:"testCases"`
	MemoryInKB      *int                `json:"memoryInKb,omitempty"`
	TimeInMS        *int                `json:"timeInMs,omitempty"`
	ErrorMessage    *string             `json:"errorMessage"`
}

func newPayload(j job, status string) *executionPayload {
	return &executionPayload{ID: j.ID, Type: j.Type, UserID: j.UserID, Status: status, TestCases: []executionTestCase{}}
}

func parseJob(values map[string]any) job {
	str := func(k string) string { s, _ := values[k].(string); return s }
	allowHidden, _ := strconv.ParseBool(str("allowHiddenProblem"))
	return job{
		ID:                 str("id"),
		Type:               str("type"),
		UserID:             str("userId"),
		ProblemID:          str("problemId"),
		LanguageID:         str("languageId"),
		SourceCode:         str("sourceCode"),
		CustomInput:        str("customInput"),
		AllowHiddenProblem: allowHidden,
	}
}

// --- Redis queue & cache ---

func connectRedis(ctx context.Context, url string) (*redis.Client, error) {
	opts, err := redis.ParseURL(url)
	if err != nil {
		return nil, err
	}
	rdb := redis.NewClient(opts)
	return rdb, rdb.Ping(ctx).Err()
}

func ensureStreamGroup(ctx context.Context, rdb *redis.Client, cfg config) error {
	err := rdb.XGroupCreateMkStream(ctx, streamKey, cfg.StreamGroup, "0").Err()
	if err != nil && !strings.Contains(err.Error(), "BUSYGROUP") {
		return err
	}
	return nil
}

func readNextMessage(ctx context.Context, rdb *redis.Client, cfg config) (redis.XMessage, bool) {
	read := func(id string, block time.Duration) (redis.XMessage, bool) {
		streams, err := rdb.XReadGroup(ctx, &redis.XReadGroupArgs{
			Group: cfg.StreamGroup, Consumer: cfg.StreamConsumer,
			Streams: []string{streamKey, id}, Count: 1, Block: block,
		}).Result()
		if err != nil {
			if !errors.Is(err, redis.Nil) && ctx.Err() == nil {
				slog.Warn("redis stream read failed", "err", err)
				pause(ctx, time.Second)
			}
			return redis.XMessage{}, false
		}
		if len(streams) == 0 || len(streams[0].Messages) == 0 {
			return redis.XMessage{}, false
		}
		return streams[0].Messages[0], true
	}

	if msg, ok := read("0", 0); ok {
		return msg, true
	}
	if msgs, _, err := rdb.XAutoClaim(ctx, &redis.XAutoClaimArgs{
		Stream: streamKey, Group: cfg.StreamGroup, Consumer: cfg.StreamConsumer,
		MinIdle: cfg.PendingMinIdle, Start: "0-0", Count: 1,
	}).Result(); err == nil && len(msgs) > 0 {
		return msgs[0], true
	} else if err != nil && !errors.Is(err, redis.Nil) && ctx.Err() == nil {
		slog.Warn("redis stream claim failed", "err", err)
		pause(ctx, time.Second)
	}
	return read(">", 2*time.Second)
}

func deliveryCount(ctx context.Context, rdb *redis.Client, cfg config, id string) int64 {
	pending, err := rdb.XPendingExt(ctx, &redis.XPendingExtArgs{
		Stream: streamKey, Group: cfg.StreamGroup, Start: id, End: id, Count: 1,
	}).Result()
	if err != nil || len(pending) == 0 {
		return 0
	}
	return pending[0].RetryCount
}

func ackMessage(ctx context.Context, rdb *redis.Client, cfg config, id string) {
	_, err := rdb.TxPipelined(ctx, func(pipe redis.Pipeliner) error {
		pipe.XAck(ctx, streamKey, cfg.StreamGroup, id)
		pipe.XDel(ctx, streamKey, id)
		return nil
	})
	if err != nil {
		slog.Error("redis stream ack failed", "id", id, "err", err)
	}
}

func putExecution(ctx context.Context, rdb *redis.Client, cfg config, payload *executionPayload) error {
	data, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("marshal execution %s: %w", payload.ID, err)
	}
	_, err = rdb.TxPipelined(ctx, func(pipe redis.Pipeliner) error {
		pipe.Set(ctx, cachePrefix+payload.ID, data, time.Duration(cfg.ResultTTLSeconds)*time.Second)
		if payload.Status != statusRunning {
			pipe.ZRem(ctx, "active-runs:"+payload.UserID, payload.ID)
		}
		return nil
	})
	return err
}

// --- Postgres persistence ---

func connectDB(ctx context.Context, url string) (*pgxpool.Pool, error) {
	poolCfg, err := pgxpool.ParseConfig(url)
	if err != nil {
		return nil, err
	}
	poolCfg.ConnConfig.RuntimeParams["timezone"] = "UTC"
	pool, err := pgxpool.NewWithConfig(ctx, poolCfg)
	if err != nil {
		return nil, err
	}
	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, err
	}
	return pool, nil
}

type claimedSubmission struct {
	SourceCode string
	UserID     string
	ProblemID  string
	LanguageID string
	ContestID  *string
}

func claimSubmission(ctx context.Context, pg *pgxpool.Pool, submissionID string) (claimedSubmission, bool, error) {
	var s claimedSubmission
	err := pg.QueryRow(ctx, `
		UPDATE "Submission"
		SET status = 'RUNNING', "updatedAt" = CURRENT_TIMESTAMP
		WHERE id = $1 AND status IN ('QUEUED', 'RUNNING')
		RETURNING "sourceCode", "userId", "problemId", "languageId", "contestId"
	`, submissionID).Scan(&s.SourceCode, &s.UserID, &s.ProblemID, &s.LanguageID, &s.ContestID)
	if errors.Is(err, pgx.ErrNoRows) {
		return s, false, nil
	}
	if err != nil {
		return s, false, fmt.Errorf("claim submission: %w", err)
	}
	return s, true, nil
}

func loadProblem(ctx context.Context, pg *pgxpool.Pool, problemID, languageID string, allowHiddenProblem, includeHiddenTests, requireCases bool) (*problem, error) {
	var (
		p                            problem
		sigRaw, casesRaw, starterRaw []byte
		langEnabled                  bool
	)
	err := pg.QueryRow(ctx, `
		SELECT p."timeLimitMs", p."memoryLimitKb", p.signature, p."testCases", p."starterCodes", l."isEnabled"
		FROM "Problem" p
		JOIN "Language" l ON l.id = $2
		WHERE p.id = $1 AND ($3::boolean OR p."isHidden" = false)
	`, problemID, languageID, allowHiddenProblem).Scan(&p.TimeLimitMS, &p.MemoryLimitKB, &sigRaw, &casesRaw, &starterRaw, &langEnabled)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, rejectf("problem or language not found")
	}
	if err != nil {
		return nil, fmt.Errorf("load problem: %w", err)
	}
	if !langEnabled {
		return nil, rejectf("language is not enabled")
	}

	if err := json.Unmarshal(sigRaw, &p); err != nil {
		return nil, rejectf("invalid problem signature: %v", err)
	}
	if !validIdentifier(p.Entrypoint) || !supportedType(p.ReturnType) || len(p.Parameters) == 0 {
		return nil, rejectf("invalid problem signature")
	}
	for _, param := range p.Parameters {
		if !validIdentifier(param.Name) || !supportedType(param.Type) {
			return nil, rejectf("invalid parameter %q", param.Name)
		}
	}
	if p.JudgeMode == "" {
		p.JudgeMode = "exact"
	} else if p.JudgeMode != "exact" && p.JudgeMode != "unordered" {
		return nil, rejectf("unsupported judge mode: %s", p.JudgeMode)
	}

	var starters []struct {
		LanguageID string `json:"languageId"`
	}
	if err := json.Unmarshal(starterRaw, &starters); err != nil {
		return nil, rejectf("invalid starter codes: %v", err)
	}
	supported := false
	for _, sc := range starters {
		if sc.LanguageID == languageID {
			supported = true
			break
		}
	}
	if !supported {
		return nil, rejectf("language is not supported for this problem")
	}

	var allCases []testCase
	if err := decodeJSON(casesRaw, &allCases); err != nil {
		return nil, rejectf("invalid test cases: %v", err)
	}
	p.ID = problemID
	for i, tc := range allCases {
		if !includeHiddenTests && tc.Hidden {
			continue
		}
		tc.order = i + 1
		p.TestCases = append(p.TestCases, tc)
	}
	if requireCases && len(p.TestCases) == 0 {
		return nil, rejectf("problem has no runnable test cases")
	}
	return &p, nil
}

func progressStatus(verdict string) string {
	if verdict == statusAccepted {
		return "SOLVED"
	}
	return "ATTEMPTED"
}

func persistSubmission(ctx context.Context, pg *pgxpool.Pool, submissionID string, result judgeResult) error {
	tx, err := pg.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback(ctx)

	var storedError *string
	if result.StoredError != "" {
		s := truncateText(result.StoredError, maxCompileLogBytes)
		storedError = &s
	}

	var (
		userID, problemID string
		contestID         *string
		createdAt         time.Time
	)
	err = tx.QueryRow(ctx, `
		UPDATE "Submission"
		SET status = $1, "timeInMs" = $2, "memoryInKb" = $3,
		    "passedTestCases" = $4, "totalTestCases" = $5,
		    "firstFailedCase" = $6, "errorMessage" = $7,
		    "updatedAt" = CURRENT_TIMESTAMP
		WHERE id = $8 AND status IN ('QUEUED', 'RUNNING')
		RETURNING "userId", "problemId", "contestId", "createdAt"
	`, result.Status, result.TimeInMS, result.MemoryInKB, result.PassedTestCases, result.TotalTestCases, result.FirstFailedCase, storedError, submissionID,
	).Scan(&userID, &problemID, &contestID, &createdAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil
	}
	if err != nil {
		return fmt.Errorf("finalize submission: %w", err)
	}

	if result.Status == statusJudgeError {
		return tx.Commit(ctx)
	}

	if _, err = tx.Exec(ctx, `
		UPDATE "Problem"
		SET "totalSubmissions" = "totalSubmissions" + 1,
		    "totalAccepted" = "totalAccepted" + CASE WHEN $1::boolean THEN 1 ELSE 0 END
		WHERE id = $2
	`, result.Status == statusAccepted, problemID); err != nil {
		return fmt.Errorf("update problem totals: %w", err)
	}

	// A judge outage must not mark an untouched problem as attempted. A
	// later wrong answer updates recent activity without losing a solve.
	if _, err = tx.Exec(ctx, `
		INSERT INTO "UserProblem" (id, "userId", "problemId", status, "createdAt", "updatedAt")
		VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
		ON CONFLICT ("userId", "problemId") DO UPDATE SET
		  status = CASE WHEN "UserProblem".status = 'SOLVED' THEN 'SOLVED' ELSE EXCLUDED.status END,
		  "updatedAt" = CURRENT_TIMESTAMP
	`, submissionID, userID, problemID, progressStatus(result.Status)); err != nil {
		return fmt.Errorf("update problem progress: %w", err)
	}

	activityDate := createdAt.UTC().Truncate(24 * time.Hour)
	if _, err = tx.Exec(ctx, `
		INSERT INTO "Activity" (id, "userId", date, "submissionCount")
		VALUES ($1, $2, $3, 1)
		ON CONFLICT ("userId", date)
		DO UPDATE SET "submissionCount" = "Activity"."submissionCount" + 1
	`, submissionID, userID, activityDate); err != nil {
		return fmt.Errorf("update activity: %w", err)
	}

	if contestID != nil {
		if err := scoreContest(ctx, tx, userID, *contestID); err != nil {
			return fmt.Errorf("score contest: %w", err)
		}
	}
	return tx.Commit(ctx)
}

// A later submission can finish first. Recompute from submission timestamps
// after every verdict under the same lock used by rating finalization.
func scoreContest(ctx context.Context, tx pgx.Tx, userID, contestID string) error {
	var start, end time.Time
	err := tx.QueryRow(ctx, `
		SELECT "startTime", "endTime" FROM "Contest"
		WHERE id = $1 AND NOT "ratingFinalized" FOR UPDATE
	`, contestID).Scan(&start, &end)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil
	}
	if err != nil {
		return err
	}

	changed, err := tx.Exec(ctx, `
		WITH attempts AS (
			SELECT "problemId", "createdAt", status,
			       MIN("createdAt") FILTER (WHERE status = 'ACCEPTED')
			           OVER (PARTITION BY "problemId") AS solved
			FROM "Submission"
			WHERE "contestId" = $1 AND "userId" = $2
			  AND "createdAt" >= $3 AND "createdAt" < $4
			  AND status NOT IN ('QUEUED', 'RUNNING', 'JUDGE_ERROR')
		), solutions AS (
			SELECT "problemId", FLOOR(EXTRACT(EPOCH FROM (solved - $3)) / 60)
			       + COUNT(*) FILTER (WHERE "createdAt" < solved) * $5::integer AS penalty
			FROM attempts WHERE solved IS NOT NULL
			GROUP BY "problemId", solved
		), totals AS (
			SELECT COALESCE(SUM(cp.points), 0)::integer AS score,
			       COALESCE(SUM(s.penalty), 0)::integer AS penalty
			FROM solutions s JOIN "ContestProblem" cp USING ("problemId")
			WHERE cp."contestId" = $1
		)
		UPDATE "ContestParticipation" p SET score = t.score, penalty = t.penalty
		FROM totals t WHERE p."contestId" = $1 AND p."userId" = $2
		  AND (p.score, p.penalty) IS DISTINCT FROM (t.score, t.penalty)
	`, contestID, userID, start, end, wrongAttemptPenaltyMinutes)
	if err != nil || changed.RowsAffected() == 0 {
		return err
	}

	_, err = tx.Exec(ctx, `
		WITH ranked AS (
			SELECT id, RANK() OVER (ORDER BY score DESC, penalty ASC)::integer AS rank
			FROM "ContestParticipation" WHERE "contestId" = $1
		)
		UPDATE "ContestParticipation" p SET rank = ranked.rank FROM ranked WHERE p.id = ranked.id
	`, contestID)
	return err
}

// expireStaleSubmissions closes submissions left stranded (e.g. after a Redis flush)
// so they never stay QUEUED/RUNNING forever. Normal worker crashes are reclaimed by XAUTOCLAIM.
func expireStaleSubmissions(ctx context.Context, pg *pgxpool.Pool) error {
	tag, err := pg.Exec(ctx, `
		UPDATE "Submission"
		SET status = 'JUDGE_ERROR', "errorMessage" = $1, "updatedAt" = CURRENT_TIMESTAMP
		WHERE status IN ('QUEUED', 'RUNNING')
		  AND "updatedAt" < CURRENT_TIMESTAMP - make_interval(secs => $2)
	`, judgeFailureMessage, orphanAge.Seconds())
	if err == nil && tag.RowsAffected() > 0 {
		slog.Warn("expired stale submissions", "count", tag.RowsAffected())
	}
	return err
}
