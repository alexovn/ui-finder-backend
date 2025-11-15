-- AlterTable
ALTER TABLE "Library"
RENAME COLUMN "githubRepo" TO "githubUrl";
ALTER TABLE "Library"
RENAME COLUMN "githubStars" TO "starsCount";
ALTER TABLE "Library"
RENAME COLUMN "link" TO "url";
ALTER TABLE "Library"
RENAME COLUMN "npmDownloads" TO "downloadsCount";
ALTER TABLE "Library"
RENAME COLUMN "npmPackage" TO "npmUrl";
ALTER TABLE "Library"
ADD COLUMN "archived" BOOLEAN DEFAULT false;
ALTER TABLE "Library"
ADD COLUMN "description" TEXT;
ALTER TABLE "Library"
ADD COLUMN "disabled" BOOLEAN DEFAULT false;
ALTER TABLE "Library"
ADD COLUMN "githubUpdatedAt" TIMESTAMP(3);