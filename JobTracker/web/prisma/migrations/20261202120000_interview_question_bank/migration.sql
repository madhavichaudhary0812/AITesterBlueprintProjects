CREATE TABLE "InterviewQuestionContribution" (
    "id" TEXT NOT NULL,
    "question" VARCHAR(1500) NOT NULL,
    "category" TEXT NOT NULL,
    "difficulty" TEXT,
    "normalizedHash" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "flaggedForReview" BOOLEAN NOT NULL DEFAULT false,
    "submittedById" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "moderatedAt" TIMESTAMP(3),
    "moderatedBy" TEXT,

    CONSTRAINT "InterviewQuestionContribution_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "InterviewQuestionContribution_normalizedHash_key"
ON "InterviewQuestionContribution"("normalizedHash");

CREATE INDEX "InterviewQuestionContribution_status_submittedAt_idx"
ON "InterviewQuestionContribution"("status", "submittedAt");

ALTER TABLE "InterviewQuestionContribution"
ADD CONSTRAINT "InterviewQuestionContribution_submittedById_fkey"
FOREIGN KEY ("submittedById") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
