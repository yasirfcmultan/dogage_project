BEGIN;

CREATE TABLE "TrafficDaily" (
  "day" DATE NOT NULL,
  "path" VARCHAR(180) NOT NULL,
  "views" INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT "TrafficDaily_pkey" PRIMARY KEY ("day", "path"),
  CONSTRAINT "TrafficDaily_positive_views_check" CHECK ("views" > 0)
);

CREATE INDEX "TrafficDaily_path_day_idx" ON "TrafficDaily" ("path", "day");

COMMIT;
