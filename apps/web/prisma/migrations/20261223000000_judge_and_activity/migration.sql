ALTER TYPE "SubmissionStatus" ADD VALUE 'JUDGE_ERROR';

-- Streaks are derived from Activity. Its unique key already indexes these columns.
ALTER TABLE "user" DROP COLUMN "streak";
DROP INDEX "Activity_userId_date_idx";
