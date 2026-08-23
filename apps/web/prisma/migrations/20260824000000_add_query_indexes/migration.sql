-- CreateIndex
CREATE INDEX "Contest_isHidden_startTime_idx" ON "Contest"("isHidden", "startTime");

-- CreateIndex
CREATE INDEX "ContestParticipation_contestId_score_penalty_idx" ON "ContestParticipation"("contestId", "score", "penalty");

-- CreateIndex
CREATE INDEX "Problem_isHidden_difficulty_idx" ON "Problem"("isHidden", "difficulty");

-- CreateIndex
CREATE INDEX "Submission_userId_problemId_contestId_createdAt_idx" ON "Submission"("userId", "problemId", "contestId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Submission_contestId_userId_problemId_status_idx" ON "Submission"("contestId", "userId", "problemId", "status");

-- CreateIndex
CREATE INDEX "UserProblem_userId_status_idx" ON "UserProblem"("userId", "status");

-- CreateIndex
CREATE INDEX "UserProblem_userId_createdAt_idx" ON "UserProblem"("userId", "createdAt" DESC);
