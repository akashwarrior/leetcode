-- Drop unused onboarding columns from user
ALTER TABLE "user"
  DROP COLUMN IF EXISTS "onboardedAt",
  DROP COLUMN IF EXISTS "preferences";
