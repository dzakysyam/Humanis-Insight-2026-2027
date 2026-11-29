-- CreateEnum
CREATE TYPE "ModuleStatus" AS ENUM ('AWAITING_SPECIFICATION', 'IN_DEVELOPMENT', 'ACTIVE', 'PAUSED');

-- CreateEnum
CREATE TYPE "ReportingPeriodKind" AS ENUM ('MONTHLY', 'SEMESTER', 'ANNUAL');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'LOCKED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "nip" TEXT,
    "nisn" TEXT,
    "displayName" TEXT NOT NULL,
    "passwordHash" TEXT,
    "ssoProvider" TEXT NOT NULL DEFAULT 'INTERNAL_NIP',
    "ssoSubject" TEXT,
    "studentId" TEXT,
    "className" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "modules" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "status" "ModuleStatus" NOT NULL DEFAULT 'AWAITING_SPECIFICATION',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "modules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "isActionApproved" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "id" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "moduleId" UUID NOT NULL,
    "permissionId" UUID NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "grantedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "grantNote" TEXT,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "revokedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMPTZ(6),

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_years" (
    "id" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "startYear" INTEGER NOT NULL,
    "endYear" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "academic_years_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizational_units" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "parentId" UUID,

    CONSTRAINT "organizational_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reporting_periods" (
    "id" UUID NOT NULL,
    "periodKey" TEXT NOT NULL,
    "kind" "ReportingPeriodKind" NOT NULL,
    "academicYearId" UUID,
    "calendarYear" INTEGER,
    "calendarMonth" INTEGER,
    "semesterSequence" INTEGER,
    "definition" JSONB NOT NULL,
    "startsAt" TIMESTAMPTZ(6),
    "endsAt" TIMESTAMPTZ(6),
    "isProvisional" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reporting_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reports" (
    "id" UUID NOT NULL,
    "moduleId" UUID NOT NULL,
    "reportingPeriodId" UUID NOT NULL,
    "organizationalUnitId" UUID NOT NULL,
    "authorUserId" UUID NOT NULL,
    "status" "ReportStatus" NOT NULL DEFAULT 'DRAFT',
    "content" JSONB NOT NULL,
    "metricDefinitions" JSONB,
    "submittedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_revisions" (
    "id" UUID NOT NULL,
    "reportId" UUID NOT NULL,
    "revision" INTEGER NOT NULL,
    "status" "ReportStatus" NOT NULL,
    "content" JSONB NOT NULL,
    "changedByUserId" UUID NOT NULL,
    "changeNote" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "report_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_events" (
    "id" UUID NOT NULL,
    "actorUserId" UUID,
    "actorLabel" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT,
    "requestId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "oidc_clients" (
    "id" UUID NOT NULL,
    "clientId" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "redirectUris" JSONB NOT NULL,
    "postLogoutUris" JSONB NOT NULL,
    "allowedScopes" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "oidc_clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "oidc_authorization_codes" (
    "id" UUID NOT NULL,
    "codeHash" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "redirectUri" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "codeChallenge" TEXT NOT NULL,
    "codeChallengeMethod" TEXT NOT NULL DEFAULT 'S256',
    "nonce" TEXT,
    "sid" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "consumedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "oidc_authorization_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "login_rate_limits" (
    "bucketKey" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "windowStart" TIMESTAMPTZ(6) NOT NULL,
    "lockedUntil" TIMESTAMPTZ(6),
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "login_rate_limits_pkey" PRIMARY KEY ("bucketKey")
);

-- CreateTable
CREATE TABLE "humanis_periods" (
    "id" TEXT NOT NULL,
    "academicYear" TEXT NOT NULL,
    "semester" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "humanis_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "humanis_fields" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "humanis_fields_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "humanis_kpis" (
    "id" TEXT NOT NULL,
    "fieldId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "weightPercent" INTEGER NOT NULL,
    "targetOperator" TEXT NOT NULL,
    "targetValue" DOUBLE PRECISION NOT NULL,
    "unit" TEXT NOT NULL,
    "priority" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "picUserId" TEXT NOT NULL,
    "picDisplayName" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "humanis_kpis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "humanis_submissions" (
    "id" TEXT NOT NULL,
    "kpiId" TEXT NOT NULL,
    "fieldId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "authorUserId" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "progressPercent" INTEGER NOT NULL,
    "humanisValue" TEXT NOT NULL,
    "evidenceUrl" TEXT,
    "evidenceLabel" TEXT,
    "reflection" TEXT NOT NULL,
    "followUpPlan" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "reviewNote" TEXT,
    "reviewedByName" TEXT,
    "reviewedAt" TIMESTAMPTZ(6),
    "submittedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "humanis_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "humanis_executive_reflections" (
    "periodId" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "updatedByName" TEXT NOT NULL,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "humanis_executive_reflections_pkey" PRIMARY KEY ("periodId")
);

-- CreateTable
CREATE TABLE "humanis_school_profiles" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "schoolName" TEXT NOT NULL,
    "schoolType" TEXT NOT NULL,
    "motto" TEXT NOT NULL,
    "npsn" TEXT NOT NULL,
    "globalQualityTarget" INTEGER NOT NULL,
    "academicYearLabel" TEXT NOT NULL,
    "major1" TEXT NOT NULL,
    "major2" TEXT NOT NULL,
    "principalName" TEXT NOT NULL,
    "principalNrks" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "website" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "reportHeaderNote" TEXT NOT NULL,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "humanis_school_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "field_report_snapshots" (
    "id" UUID NOT NULL,
    "sourceSystem" TEXT NOT NULL,
    "sourceReportId" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "previousVersion" INTEGER,
    "status" TEXT NOT NULL,
    "summary" JSONB NOT NULL,
    "payloadHash" TEXT NOT NULL,
    "idempotencyKey" TEXT,
    "sourceUpdatedAt" TIMESTAMPTZ(6) NOT NULL,
    "receivedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "field_report_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "field_report_decisions" (
    "id" UUID NOT NULL,
    "decisionId" TEXT NOT NULL,
    "snapshotId" UUID NOT NULL,
    "sourceSystem" TEXT NOT NULL,
    "sourceReportId" TEXT NOT NULL,
    "expectedVersion" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "feedback" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "syncState" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "receiptVersion" INTEGER,
    "confirmedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "field_report_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_nip_key" ON "users"("nip");

-- CreateIndex
CREATE UNIQUE INDEX "users_nisn_key" ON "users"("nisn");

-- CreateIndex
CREATE UNIQUE INDEX "users_ssoSubject_key" ON "users"("ssoSubject");

-- CreateIndex
CREATE UNIQUE INDEX "users_studentId_key" ON "users"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "roles_key_key" ON "roles"("key");

-- CreateIndex
CREATE UNIQUE INDEX "modules_key_key" ON "modules"("key");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_key_key" ON "permissions"("key");

-- CreateIndex
CREATE INDEX "role_permissions_moduleId_idx" ON "role_permissions"("moduleId");

-- CreateIndex
CREATE INDEX "role_permissions_roleId_idx" ON "role_permissions"("roleId");

-- CreateIndex
CREATE UNIQUE INDEX "role_permissions_roleId_moduleId_permissionId_key" ON "role_permissions"("roleId", "moduleId", "permissionId");

-- CreateIndex
CREATE INDEX "user_roles_roleId_idx" ON "user_roles"("roleId");

-- CreateIndex
CREATE UNIQUE INDEX "user_roles_userId_roleId_key" ON "user_roles"("userId", "roleId");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_tokenHash_key" ON "sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");

-- CreateIndex
CREATE INDEX "sessions_expiresAt_idx" ON "sessions"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "academic_years_label_key" ON "academic_years"("label");

-- CreateIndex
CREATE UNIQUE INDEX "organizational_units_code_key" ON "organizational_units"("code");

-- CreateIndex
CREATE INDEX "organizational_units_parentId_idx" ON "organizational_units"("parentId");

-- CreateIndex
CREATE UNIQUE INDEX "reporting_periods_periodKey_key" ON "reporting_periods"("periodKey");

-- CreateIndex
CREATE INDEX "reporting_periods_kind_calendarYear_calendarMonth_idx" ON "reporting_periods"("kind", "calendarYear", "calendarMonth");

-- CreateIndex
CREATE INDEX "reporting_periods_academicYearId_kind_idx" ON "reporting_periods"("academicYearId", "kind");

-- CreateIndex
CREATE INDEX "reports_moduleId_status_idx" ON "reports"("moduleId", "status");

-- CreateIndex
CREATE INDEX "reports_reportingPeriodId_idx" ON "reports"("reportingPeriodId");

-- CreateIndex
CREATE UNIQUE INDEX "reports_moduleId_reportingPeriodId_organizationalUnitId_key" ON "reports"("moduleId", "reportingPeriodId", "organizationalUnitId");

-- CreateIndex
CREATE INDEX "report_revisions_changedByUserId_idx" ON "report_revisions"("changedByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "report_revisions_reportId_revision_key" ON "report_revisions"("reportId", "revision");

-- CreateIndex
CREATE INDEX "audit_events_createdAt_idx" ON "audit_events"("createdAt");

-- CreateIndex
CREATE INDEX "audit_events_actorUserId_action_idx" ON "audit_events"("actorUserId", "action");

-- CreateIndex
CREATE INDEX "audit_events_targetType_targetId_idx" ON "audit_events"("targetType", "targetId");

-- CreateIndex
CREATE UNIQUE INDEX "oidc_clients_clientId_key" ON "oidc_clients"("clientId");

-- CreateIndex
CREATE UNIQUE INDEX "oidc_authorization_codes_codeHash_key" ON "oidc_authorization_codes"("codeHash");

-- CreateIndex
CREATE INDEX "oidc_authorization_codes_expiresAt_idx" ON "oidc_authorization_codes"("expiresAt");

-- CreateIndex
CREATE INDEX "oidc_authorization_codes_userId_idx" ON "oidc_authorization_codes"("userId");

-- CreateIndex
CREATE INDEX "login_rate_limits_windowStart_idx" ON "login_rate_limits"("windowStart");

-- CreateIndex
CREATE UNIQUE INDEX "humanis_periods_academicYear_semester_key" ON "humanis_periods"("academicYear", "semester");

-- CreateIndex
CREATE UNIQUE INDEX "humanis_fields_code_key" ON "humanis_fields"("code");

-- CreateIndex
CREATE INDEX "humanis_kpis_periodId_fieldId_idx" ON "humanis_kpis"("periodId", "fieldId");

-- CreateIndex
CREATE INDEX "humanis_kpis_picUserId_idx" ON "humanis_kpis"("picUserId");

-- CreateIndex
CREATE INDEX "humanis_submissions_periodId_status_idx" ON "humanis_submissions"("periodId", "status");

-- CreateIndex
CREATE INDEX "humanis_submissions_kpiId_submittedAt_idx" ON "humanis_submissions"("kpiId", "submittedAt");

-- CreateIndex
CREATE INDEX "field_report_snapshots_sourceSystem_status_idx" ON "field_report_snapshots"("sourceSystem", "status");

-- CreateIndex
CREATE INDEX "field_report_snapshots_receivedAt_idx" ON "field_report_snapshots"("receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "field_report_snapshots_sourceSystem_sourceReportId_version_key" ON "field_report_snapshots"("sourceSystem", "sourceReportId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "field_report_decisions_decisionId_key" ON "field_report_decisions"("decisionId");

-- CreateIndex
CREATE INDEX "field_report_decisions_snapshotId_syncState_idx" ON "field_report_decisions"("snapshotId", "syncState");

-- CreateIndex
CREATE INDEX "field_report_decisions_sourceSystem_sourceReportId_idx" ON "field_report_decisions"("sourceSystem", "sourceReportId");

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "modules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizational_units" ADD CONSTRAINT "organizational_units_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "organizational_units"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reporting_periods" ADD CONSTRAINT "reporting_periods_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "modules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_reportingPeriodId_fkey" FOREIGN KEY ("reportingPeriodId") REFERENCES "reporting_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_organizationalUnitId_fkey" FOREIGN KEY ("organizationalUnitId") REFERENCES "organizational_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_revisions" ADD CONSTRAINT "report_revisions_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_revisions" ADD CONSTRAINT "report_revisions_changedByUserId_fkey" FOREIGN KEY ("changedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "oidc_authorization_codes" ADD CONSTRAINT "oidc_authorization_codes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "humanis_kpis" ADD CONSTRAINT "humanis_kpis_fieldId_fkey" FOREIGN KEY ("fieldId") REFERENCES "humanis_fields"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "humanis_kpis" ADD CONSTRAINT "humanis_kpis_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "humanis_periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "humanis_submissions" ADD CONSTRAINT "humanis_submissions_kpiId_fkey" FOREIGN KEY ("kpiId") REFERENCES "humanis_kpis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "humanis_submissions" ADD CONSTRAINT "humanis_submissions_fieldId_fkey" FOREIGN KEY ("fieldId") REFERENCES "humanis_fields"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "humanis_submissions" ADD CONSTRAINT "humanis_submissions_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "humanis_periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "field_report_decisions" ADD CONSTRAINT "field_report_decisions_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "field_report_snapshots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
