/*
  Warnings:

  - You are about to drop the column `publicTestCases` on the `Problem` table. All the data in the column will be lost.
  - You are about to drop the column `code` on the `Submission` table. All the data in the column will be lost.
  - You are about to drop the column `codeAnswer` on the `Submission` table. All the data in the column will be lost.
  - You are about to drop the column `codeOutput` on the `Submission` table. All the data in the column will be lost.
  - You are about to drop the column `errorMessage` on the `Submission` table. All the data in the column will be lost.
  - You are about to drop the column `language` on the `Submission` table. All the data in the column will be lost.
  - You are about to drop the column `lastTestCaseId` on the `Submission` table. All the data in the column will be lost.
  - You are about to drop the column `solvedEasy` on the `user` table. All the data in the column will be lost.
  - You are about to drop the column `solvedHard` on the `user` table. All the data in the column will be lost.
  - You are about to drop the column `solvedMedium` on the `user` table. All the data in the column will be lost.
  - You are about to drop the `ProblemOfTheDay` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[dailyDate]` on the table `Problem` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `markdown` to the `Problem` table without a default value. This is not possible if the table is not empty.
  - Added the required column `signature` to the `Problem` table without a default value. This is not possible if the table is not empty.
  - Added the required column `starterCodes` to the `Problem` table without a default value. This is not possible if the table is not empty.
  - Added the required column `testCases` to the `Problem` table without a default value. This is not possible if the table is not empty.
  - Added the required column `languageId` to the `Submission` table without a default value. This is not possible if the table is not empty.
  - Added the required column `sourceCode` to the `Submission` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `Submission` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "ProblemOfTheDay" DROP CONSTRAINT "ProblemOfTheDay_problemId_fkey";

-- DropIndex
DROP INDEX "Activity_userId_date_idx";

-- AlterTable
ALTER TABLE "Problem" DROP COLUMN "publicTestCases",
ADD COLUMN     "dailyDate" DATE,
ADD COLUMN     "markdown" TEXT NOT NULL,
ADD COLUMN     "signature" JSONB NOT NULL,
ADD COLUMN     "starterCodes" JSONB NOT NULL,
ADD COLUMN     "testCases" JSONB NOT NULL,
ALTER COLUMN "isHidden" SET DEFAULT true;

-- AlterTable
ALTER TABLE "Submission" DROP COLUMN "code",
DROP COLUMN "codeAnswer",
DROP COLUMN "codeOutput",
DROP COLUMN "errorMessage",
DROP COLUMN "language",
DROP COLUMN "lastTestCaseId",
ADD COLUMN     "actualOutput" VARCHAR(16000),
ADD COLUMN     "compileLog" VARCHAR(32000),
ADD COLUMN     "expectedOutput" VARCHAR(16000),
ADD COLUMN     "firstFailedTestCaseOrder" INTEGER,
ADD COLUMN     "languageId" TEXT NOT NULL,
ADD COLUMN     "sourceCode" TEXT NOT NULL,
ADD COLUMN     "stderr" VARCHAR(16000),
ADD COLUMN     "stdout" VARCHAR(16000),
ADD COLUMN     "totalTestCases" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "user" DROP COLUMN "solvedEasy",
DROP COLUMN "solvedHard",
DROP COLUMN "solvedMedium";

-- DropTable
DROP TABLE "ProblemOfTheDay";

-- DropEnum
DROP TYPE "Language";

-- CreateTable
CREATE TABLE "Language" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "extension" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Language_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Problem_dailyDate_key" ON "Problem"("dailyDate");

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_languageId_fkey" FOREIGN KEY ("languageId") REFERENCES "Language"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
