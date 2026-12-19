BEGIN;

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX "App_name_search_idx" ON "App" USING GIN ("name" gin_trgm_ops);
CREATE INDEX "App_developer_search_idx" ON "App" USING GIN ("developer" gin_trgm_ops);
CREATE INDEX "App_packageName_search_idx" ON "App" USING GIN ("packageName" gin_trgm_ops);
CREATE INDEX "Post_title_search_idx" ON "Post" USING GIN ("title" gin_trgm_ops);
CREATE INDEX "Category_name_search_idx" ON "Category" USING GIN ("name" gin_trgm_ops);

ALTER TABLE "User"
  ADD CONSTRAINT "User_normalized_email_check" CHECK ("email" = lower(btrim("email"))),
  ADD CONSTRAINT "User_nonnegative_session_version_check" CHECK ("sessionVersion" >= 0);

ALTER TABLE "Post"
  ADD CONSTRAINT "Post_schedule_check" CHECK ("status" <> 'SCHEDULED' OR "publishedAt" IS NOT NULL);

ALTER TABLE "Page"
  ADD CONSTRAINT "Page_schedule_check" CHECK ("status" <> 'SCHEDULED' OR "publishedAt" IS NOT NULL);

ALTER TABLE "Service"
  ADD CONSTRAINT "Service_schedule_check" CHECK ("status" <> 'SCHEDULED' OR "publishedAt" IS NOT NULL);

ALTER TABLE "App"
  ADD CONSTRAINT "App_nonnegative_download_count_check" CHECK ("downloadCount" >= 0),
  ADD CONSTRAINT "App_min_android_api_check" CHECK ("minAndroidApi" > 0),
  ADD CONSTRAINT "App_faq_array_check" CHECK (jsonb_typeof("faqs") = 'array');

ALTER TABLE "AppVersion"
  ADD CONSTRAINT "AppVersion_size_bytes_check" CHECK ("sizeBytes" > 0),
  ADD CONSTRAINT "AppVersion_min_android_api_check" CHECK ("minAndroidApi" > 0);

ALTER TABLE "DownloadFile"
  ADD CONSTRAINT "DownloadFile_size_bytes_check" CHECK ("sizeBytes" > 0),
  ADD CONSTRAINT "DownloadFile_hash_check" CHECK ("sha256" ~ '^[a-f0-9]{64}$'),
  ADD CONSTRAINT "DownloadFile_activation_check" CHECK (
    NOT "isActive" OR (
      "distributionVerifiedAt" IS NOT NULL
      AND length(btrim("authorizationEvidence")) > 0
      AND (
        ("kind" = 'HOSTED'
          AND "scanStatus" = 'CLEAN' AND "scannedAt" IS NOT NULL
          AND "objectKey" IS NOT NULL AND "objectKey" LIKE 'releases/%'
          AND "sha256" IS NOT NULL AND "sizeBytes" IS NOT NULL)
        OR
        ("kind" = 'EXTERNAL' AND "scanStatus" = 'NOT_APPLICABLE'
          AND "externalUrl" IS NOT NULL AND "externalUrl" ~ '^https://[^/[:space:]]')
      )
    )
  );

ALTER TABLE "Review" ADD CONSTRAINT "Review_rating_check" CHECK ("rating" BETWEEN 1 AND 5);

ALTER TABLE "SeoMetadata"
  ADD CONSTRAINT "SeoMetadata_single_parent_check" CHECK (num_nonnulls("postId", "pageId", "serviceId", "categoryId") = 1);

ALTER TABLE "Redirect"
  ADD CONSTRAINT "Redirect_status_code_check" CHECK ("statusCode" IN (301, 302)),
  ADD CONSTRAINT "Redirect_no_self_redirect_check" CHECK ("sourcePath" <> "targetPath");

ALTER TABLE "HomepageSection"
  ADD CONSTRAINT "HomepageSection_limit_check" CHECK ("limit" > 0),
  ADD CONSTRAINT "HomepageSection_settings_object_check" CHECK (jsonb_typeof("settings") = 'object');

ALTER TABLE "_RelatedApps" ADD CONSTRAINT "RelatedApps_no_self_link_check" CHECK ("A" <> "B");

COMMIT;
