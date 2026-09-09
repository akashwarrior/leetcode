-- DropIndex
DROP INDEX IF EXISTS "UserProblem_userId_createdAt_idx";

-- CreateIndex
CREATE INDEX "Submission_status_updatedAt_idx" ON "Submission"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "UserProblem_userId_updatedAt_idx" ON "UserProblem"("userId", "updatedAt" DESC);

-- CreateIndex
CREATE INDEX "user_rating_idx" ON "user"("rating" DESC);

-- Seed default judge languages so fresh deployments work without running the destructive demo seed.
INSERT INTO "Language" ("id", "name", "extension", "isEnabled")
VALUES
  ('javascript', 'JavaScript', 'js', true),
  ('python', 'Python', 'py', true),
  ('cpp', 'C++', 'cpp', true)
ON CONFLICT ("id") DO NOTHING;
