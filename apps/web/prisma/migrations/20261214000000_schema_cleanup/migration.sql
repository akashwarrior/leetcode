-- Rename Role enum to UserRole without losing existing role values
ALTER TYPE "Role" RENAME TO "UserRole";

-- Create NotificationType enum and convert Notification.type
CREATE TYPE "NotificationType" AS ENUM ('WELCOME', 'RATING', 'CONTEST_STARTING', 'SYSTEM');

UPDATE "Notification"
SET "type" = CASE
  WHEN "type" IN ('WELCOME', 'RATING', 'CONTEST_STARTING', 'SYSTEM') THEN "type"
  ELSE 'SYSTEM'
END;

ALTER TABLE "Notification"
  ALTER COLUMN "type" TYPE "NotificationType" USING ("type"::"NotificationType");

-- Convert Notification.readAt -> Notification.read boolean losslessly
DROP INDEX "Notification_userId_readAt_idx";

ALTER TABLE "Notification"
  ADD COLUMN "read" BOOLEAN NOT NULL DEFAULT false;

UPDATE "Notification"
SET "read" = ("readAt" IS NOT NULL);

ALTER TABLE "Notification"
  DROP COLUMN "readAt";

-- Rename ContestParticipation.registeredAt -> createdAt and align composite index order
DROP INDEX "ContestParticipation_contestId_score_penalty_idx";

ALTER TABLE "ContestParticipation"
  RENAME COLUMN "registeredAt" TO "createdAt";

-- Drop unused Submission columns and rename compileLog / firstFailedTestCaseOrder
DROP INDEX "Submission_userId_problemId_contestId_createdAt_idx";

ALTER TABLE "Submission"
  DROP COLUMN "stdout",
  DROP COLUMN "stderr",
  DROP COLUMN "actualOutput",
  DROP COLUMN "expectedOutput";

ALTER TABLE "Submission"
  RENAME COLUMN "compileLog" TO "errorMessage";

ALTER TABLE "Submission"
  RENAME COLUMN "firstFailedTestCaseOrder" TO "firstFailedCase";

ALTER TABLE "Submission"
  ALTER COLUMN "status" DROP DEFAULT;

-- Align column defaults
ALTER TABLE "Activity"
  ALTER COLUMN "submissionCount" SET DEFAULT 0;

ALTER TABLE "ContestProblem"
  ALTER COLUMN "points" SET DEFAULT 1;

ALTER TABLE "Problem"
  ALTER COLUMN "timeLimitMs" SET DEFAULT 2000,
  ALTER COLUMN "memoryLimitKb" SET DEFAULT 262144,
  ALTER COLUMN "hints" SET DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "user"
  ALTER COLUMN "rating" SET DEFAULT 1500;

-- Replace superseded Problem index and create updated query indexes
DROP INDEX "Problem_isHidden_difficulty_idx";

CREATE INDEX "Activity_userId_date_idx" ON "Activity"("userId", "date");
CREATE INDEX "Contest_isHidden_endTime_idx" ON "Contest"("isHidden", "endTime");
CREATE INDEX "ContestParticipation_contestId_score_penalty_idx" ON "ContestParticipation"("contestId", "score" DESC, "penalty" ASC);
CREATE INDEX "Notification_userId_read_createdAt_idx" ON "Notification"("userId", "read", "createdAt" DESC);
CREATE INDEX "Problem_isHidden_title_idx" ON "Problem"("isHidden", "title");
CREATE INDEX "Problem_isHidden_difficulty_title_idx" ON "Problem"("isHidden", "difficulty", "title");
CREATE INDEX "Submission_userId_problemId_createdAt_idx" ON "Submission"("userId", "problemId", "createdAt" DESC);
CREATE INDEX "Submission_contestId_createdAt_idx" ON "Submission"("contestId", "createdAt");
