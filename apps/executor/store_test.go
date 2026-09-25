package main

import (
	"os"
	"testing"

	"github.com/jackc/pgx/v5"
)

// The test shadows application tables with transaction-local fixtures.
func TestContestScoring(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("set TEST_DATABASE_URL to run the Postgres scoring test")
	}
	ctx := t.Context()
	conn, err := pgx.Connect(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close(ctx)
	tx, err := conn.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)
	exec := func(sql string) {
		t.Helper()
		if _, err := tx.Exec(ctx, sql); err != nil {
			t.Fatal(err)
		}
	}
	exec(`
		CREATE TEMP TABLE "Contest" (id text, "startTime" timestamp, "endTime" timestamp, "ratingFinalized" boolean);
		CREATE TEMP TABLE "ContestParticipation" (id text, "contestId" text, "userId" text, score int, penalty int, rank int);
		CREATE TEMP TABLE "ContestProblem" ("contestId" text, "problemId" text, points int);
		CREATE TEMP TABLE "Submission" ("contestId" text, "userId" text, "problemId" text, "createdAt" timestamp, status text);
		INSERT INTO "Contest" VALUES ('c','2026-01-01 10:00','2026-01-01 11:00',false);
		INSERT INTO "ContestParticipation" VALUES ('1','c','a',0,0,NULL), ('2','c','b',5,30,NULL);
		INSERT INTO "ContestProblem" VALUES ('c','p',5), ('c','q',3);
		INSERT INTO "Submission" VALUES
			('c','a','p','2026-01-01 09:59','WRONG_ANSWER'),
			('c','a','p','2026-01-01 10:01','JUDGE_ERROR'),
			('c','a','p','2026-01-01 10:02','QUEUED'),
			('c','a','p','2026-01-01 10:10','RUNNING'),
			('c','a','p','2026-01-01 10:12','WRONG_ANSWER'),
			('c','a','p','2026-01-01 10:15','ACCEPTED'),
			('c','a','q','2026-01-01 11:00','ACCEPTED');
	`)
	check := func(score, penalty, rank int) {
		t.Helper()
		if err := scoreContest(ctx, tx, "a", "c"); err != nil {
			t.Fatal(err)
		}
		var gotScore, gotPenalty, gotRank int
		if err := tx.QueryRow(ctx, `SELECT score, penalty, rank FROM "ContestParticipation" WHERE id = '1'`).Scan(&gotScore, &gotPenalty, &gotRank); err != nil {
			t.Fatal(err)
		}
		if score != gotScore || penalty != gotPenalty || rank != gotRank {
			t.Fatalf("got (%d, %d, %d), want (%d, %d, %d)", gotScore, gotPenalty, gotRank, score, penalty, rank)
		}
	}
	check(5, 35, 2)
	exec(`UPDATE "Submission" SET status = 'WRONG_ANSWER' WHERE status = 'QUEUED'`)
	check(5, 55, 2)
	exec(`UPDATE "Submission" SET status = 'ACCEPTED' WHERE status = 'RUNNING'`)
	check(5, 30, 1)
	exec(`INSERT INTO "Submission" VALUES ('c','a','q','2026-01-01 10:42:59','ACCEPTED')`)
	check(8, 72, 1)
	check(8, 72, 1)
}
