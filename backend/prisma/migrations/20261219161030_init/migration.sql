-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "postgis";

-- CreateEnum
CREATE TYPE "DatasetType" AS ENUM ('STATE_INDICATORS', 'ENERGY_PROJECTS');

-- CreateEnum
CREATE TYPE "ProvenanceClass" AS ENUM ('DEMO', 'VERIFIED');

-- CreateEnum
CREATE TYPE "UploadStatus" AS ENUM ('VALIDATED', 'VALIDATION_FAILED', 'IMPORTED', 'PARTIALLY_IMPORTED', 'IMPORT_FAILED');

-- CreateEnum
CREATE TYPE "IssueSeverity" AS ENUM ('ERROR', 'WARNING');

-- CreateEnum
CREATE TYPE "ImportStatus" AS ENUM ('SUCCESS', 'PARTIAL', 'FAILED');

-- CreateEnum
CREATE TYPE "AdminRole" AS ENUM ('ADMIN', 'ANALYST');

-- CreateTable
CREATE TABLE "regions" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" VARCHAR(8) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "regions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "states" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "state_code" VARCHAR(16) NOT NULL,
    "iso_code" VARCHAR(8),
    "latitude" DECIMAL(9,6) NOT NULL,
    "longitude" DECIMAL(9,6) NOT NULL,
    "region_id" INTEGER NOT NULL,
    "boundary_geometry" geometry(MultiPolygon,4326),
    "boundary_source" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "energy_indicators" (
    "id" SERIAL NOT NULL,
    "state_id" INTEGER NOT NULL,
    "reporting_year" INTEGER NOT NULL,
    "population_millions" DECIMAL(8,3),
    "electricity_access_pct" DECIMAL(5,2),
    "grid_supply_reliability_pct" DECIMAL(5,2),
    "clean_cooking_access_pct" DECIMAL(5,2),
    "mini_grid_sites" INTEGER,
    "solar_public_facility_projects" INTEGER,
    "average_tariff_ngn_kwh" DECIMAL(10,2),
    "data_status" TEXT NOT NULL,
    "dataset_id" INTEGER NOT NULL,
    "source_row_number" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "energy_indicators_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "energy_projects" (
    "id" SERIAL NOT NULL,
    "project_id" VARCHAR(64) NOT NULL,
    "project_name" TEXT NOT NULL,
    "state_id" INTEGER NOT NULL,
    "project_type" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "capacity_kw" DECIMAL(12,2),
    "beneficiaries_estimate" INTEGER,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "location" geometry(Point,4326),
    "commissioning_year" INTEGER,
    "data_status" TEXT NOT NULL,
    "dataset_id" INTEGER NOT NULL,
    "source_row_number" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "energy_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "datasets" (
    "id" SERIAL NOT NULL,
    "filename" TEXT NOT NULL,
    "original_filename" TEXT NOT NULL,
    "file_type" VARCHAR(8) NOT NULL,
    "file_size_bytes" INTEGER NOT NULL,
    "sha256" VARCHAR(64) NOT NULL,
    "dataset_type" "DatasetType" NOT NULL,
    "sheet_name" TEXT,
    "description" TEXT,
    "reporting_year" INTEGER,
    "source" TEXT NOT NULL,
    "methodology" TEXT,
    "geographic_level" TEXT NOT NULL,
    "provenance" TEXT NOT NULL,
    "provenance_class" "ProvenanceClass" NOT NULL,
    "uploaded_by" INTEGER,
    "records_count" INTEGER NOT NULL DEFAULT 0,
    "successful_records" INTEGER NOT NULL DEFAULT 0,
    "failed_records" INTEGER NOT NULL DEFAULT 0,
    "upload_status" "UploadStatus" NOT NULL,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "imported_at" TIMESTAMP(3),

    CONSTRAINT "datasets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dataset_files" (
    "dataset_id" INTEGER NOT NULL,
    "content" BYTEA NOT NULL,
    "mime_type" TEXT NOT NULL,

    CONSTRAINT "dataset_files_pkey" PRIMARY KEY ("dataset_id")
);

-- CreateTable
CREATE TABLE "validation_issues" (
    "id" SERIAL NOT NULL,
    "dataset_id" INTEGER NOT NULL,
    "row_number" INTEGER,
    "column" TEXT,
    "value" TEXT,
    "message" TEXT NOT NULL,
    "severity" "IssueSeverity" NOT NULL,
    "code" VARCHAR(48) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "validation_issues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_logs" (
    "id" SERIAL NOT NULL,
    "dataset_id" INTEGER,
    "dataset_label" TEXT NOT NULL,
    "action" VARCHAR(16) NOT NULL DEFAULT 'IMPORT',
    "status" "ImportStatus" NOT NULL,
    "total_records" INTEGER NOT NULL,
    "successful_records" INTEGER NOT NULL,
    "failed_records" INTEGER NOT NULL,
    "skipped_records" INTEGER NOT NULL DEFAULT 0,
    "options" JSONB,
    "error_details" JSONB,
    "performed_by" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "import_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "administrators" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "AdminRole" NOT NULL DEFAULT 'ADMIN',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_login" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "administrators_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "revoked_tokens" (
    "jti" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "revoked_tokens_pkey" PRIMARY KEY ("jti")
);

-- CreateTable
CREATE TABLE "data_dictionary_entries" (
    "id" SERIAL NOT NULL,
    "field" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "unit_or_type" TEXT NOT NULL,
    "notes" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "data_dictionary_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "regions_name_key" ON "regions"("name");

-- CreateIndex
CREATE UNIQUE INDEX "regions_code_key" ON "regions"("code");

-- CreateIndex
CREATE UNIQUE INDEX "states_name_key" ON "states"("name");

-- CreateIndex
CREATE UNIQUE INDEX "states_state_code_key" ON "states"("state_code");

-- CreateIndex
CREATE UNIQUE INDEX "states_iso_code_key" ON "states"("iso_code");

-- CreateIndex
CREATE INDEX "states_region_id_idx" ON "states"("region_id");

-- CreateIndex
CREATE INDEX "energy_indicators_reporting_year_idx" ON "energy_indicators"("reporting_year");

-- CreateIndex
CREATE INDEX "energy_indicators_dataset_id_idx" ON "energy_indicators"("dataset_id");

-- CreateIndex
CREATE UNIQUE INDEX "energy_indicators_state_id_reporting_year_key" ON "energy_indicators"("state_id", "reporting_year");

-- CreateIndex
CREATE UNIQUE INDEX "energy_projects_project_id_key" ON "energy_projects"("project_id");

-- CreateIndex
CREATE INDEX "energy_projects_state_id_idx" ON "energy_projects"("state_id");

-- CreateIndex
CREATE INDEX "energy_projects_project_type_idx" ON "energy_projects"("project_type");

-- CreateIndex
CREATE INDEX "energy_projects_status_idx" ON "energy_projects"("status");

-- CreateIndex
CREATE INDEX "energy_projects_commissioning_year_idx" ON "energy_projects"("commissioning_year");

-- CreateIndex
CREATE INDEX "energy_projects_dataset_id_idx" ON "energy_projects"("dataset_id");

-- CreateIndex
CREATE INDEX "datasets_upload_status_idx" ON "datasets"("upload_status");

-- CreateIndex
CREATE INDEX "datasets_dataset_type_idx" ON "datasets"("dataset_type");

-- CreateIndex
CREATE INDEX "validation_issues_dataset_id_severity_idx" ON "validation_issues"("dataset_id", "severity");

-- CreateIndex
CREATE INDEX "import_logs_created_at_idx" ON "import_logs"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "administrators_email_key" ON "administrators"("email");

-- CreateIndex
CREATE INDEX "revoked_tokens_expires_at_idx" ON "revoked_tokens"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "data_dictionary_entries_field_key" ON "data_dictionary_entries"("field");

-- AddForeignKey
ALTER TABLE "states" ADD CONSTRAINT "states_region_id_fkey" FOREIGN KEY ("region_id") REFERENCES "regions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "energy_indicators" ADD CONSTRAINT "energy_indicators_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "states"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "energy_indicators" ADD CONSTRAINT "energy_indicators_dataset_id_fkey" FOREIGN KEY ("dataset_id") REFERENCES "datasets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "energy_projects" ADD CONSTRAINT "energy_projects_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "states"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "energy_projects" ADD CONSTRAINT "energy_projects_dataset_id_fkey" FOREIGN KEY ("dataset_id") REFERENCES "datasets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "datasets" ADD CONSTRAINT "datasets_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "administrators"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dataset_files" ADD CONSTRAINT "dataset_files_dataset_id_fkey" FOREIGN KEY ("dataset_id") REFERENCES "datasets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "validation_issues" ADD CONSTRAINT "validation_issues_dataset_id_fkey" FOREIGN KEY ("dataset_id") REFERENCES "datasets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_logs" ADD CONSTRAINT "import_logs_dataset_id_fkey" FOREIGN KEY ("dataset_id") REFERENCES "datasets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_logs" ADD CONSTRAINT "import_logs_performed_by_fkey" FOREIGN KEY ("performed_by") REFERENCES "administrators"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ─── Spatial indexes (PostGIS GiST) ─────────────────────────────────────────
CREATE INDEX "states_boundary_geometry_gist" ON "states" USING GIST ("boundary_geometry");
CREATE INDEX "energy_projects_location_gist" ON "energy_projects" USING GIST ("location");

-- ─── Database-level integrity checks (defence in depth; the import pipeline
--     validates the same rules and reports them per row) ──────────────────────
ALTER TABLE "states"
  ADD CONSTRAINT "states_lat_range" CHECK ("latitude" BETWEEN -90 AND 90),
  ADD CONSTRAINT "states_lng_range" CHECK ("longitude" BETWEEN -180 AND 180);

ALTER TABLE "energy_indicators"
  ADD CONSTRAINT "ei_year_range"        CHECK ("reporting_year" BETWEEN 1990 AND 2100),
  ADD CONSTRAINT "ei_population_nonneg" CHECK ("population_millions" IS NULL OR "population_millions" >= 0),
  ADD CONSTRAINT "ei_access_pct"        CHECK ("electricity_access_pct" IS NULL OR "electricity_access_pct" BETWEEN 0 AND 100),
  ADD CONSTRAINT "ei_reliability_pct"   CHECK ("grid_supply_reliability_pct" IS NULL OR "grid_supply_reliability_pct" BETWEEN 0 AND 100),
  ADD CONSTRAINT "ei_cooking_pct"       CHECK ("clean_cooking_access_pct" IS NULL OR "clean_cooking_access_pct" BETWEEN 0 AND 100),
  ADD CONSTRAINT "ei_minigrid_nonneg"   CHECK ("mini_grid_sites" IS NULL OR "mini_grid_sites" >= 0),
  ADD CONSTRAINT "ei_solar_nonneg"      CHECK ("solar_public_facility_projects" IS NULL OR "solar_public_facility_projects" >= 0),
  ADD CONSTRAINT "ei_tariff_nonneg"     CHECK ("average_tariff_ngn_kwh" IS NULL OR "average_tariff_ngn_kwh" >= 0);

ALTER TABLE "energy_projects"
  ADD CONSTRAINT "ep_capacity_nonneg"      CHECK ("capacity_kw" IS NULL OR "capacity_kw" >= 0),
  ADD CONSTRAINT "ep_beneficiaries_nonneg" CHECK ("beneficiaries_estimate" IS NULL OR "beneficiaries_estimate" >= 0),
  ADD CONSTRAINT "ep_lat_range"            CHECK ("latitude" IS NULL OR "latitude" BETWEEN -90 AND 90),
  ADD CONSTRAINT "ep_lng_range"            CHECK ("longitude" IS NULL OR "longitude" BETWEEN -180 AND 180),
  ADD CONSTRAINT "ep_year_range"           CHECK ("commissioning_year" IS NULL OR "commissioning_year" BETWEEN 1950 AND 2100);
