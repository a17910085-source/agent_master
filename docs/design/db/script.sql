-- =============================================================================
-- 辰光 Agent 平台 — 建库建表脚本
-- =============================================================================
-- 版本：V3.0（对应 PROJECT_PRD_V3）
-- 日期：2026-12-02
-- 目标数据库：
--   1) MVP / 本地开发：SQLite 3（本文件上半部分，默认执行）
--   2) 生产上线：MySQL 8.0+（本文件下半部分注释块，按说明启用）
--
-- 使用方式（SQLite）：
--   sqlite3 chenguang.db < docs/design/db/script.sql
--   sqlite3 chenguang.db < docs/design/db/init_data.sql
--
-- 使用方式（MySQL）：
--   1. 复制本文件末尾 "MySQL 8 建库建表语句" 注释块；
--   2. 取消注释后执行；
--   3. 将 init_data.sql 中的 `INSERT OR IGNORE` 替换为 `INSERT IGNORE`。
--
-- 约定：
--   * 表名复数 + snake_case；主键统一 id；金额/比率使用定点小数。
--   * 所有业务表含 created_at / updated_at，由数据库默认值 + 触发器维护。
--   * created_by 存储十进制用户 ID 字符串（如 '1'），不建外键，允许孤儿资源。
--   * JSON 字段在 SQLite 中存 TEXT 并用 json_valid 校验；MySQL 使用 JSON 类型。
--   * 时间统一按 UTC 存储，展示层按用户时区转换。
--   * 脚本幂等：仅使用 CREATE ... IF NOT EXISTS，不删除已有数据。
-- =============================================================================

PRAGMA foreign_keys = ON;

-- =============================================================================
-- 第一部分：SQLite（MVP，默认执行）
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. 用户与 RBAC
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS users (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    username        VARCHAR(50)  NOT NULL,
    email           VARCHAR(100) NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    is_active       BOOLEAN      NOT NULL DEFAULT 1,
    is_superuser    BOOLEAN      NOT NULL DEFAULT 0,
    token_version   INTEGER      NOT NULL DEFAULT 0,
    last_login      DATETIME     NULL,
    created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_users_username UNIQUE (username),
    CONSTRAINT uq_users_email    UNIQUE (email),
    CONSTRAINT ck_users_active        CHECK (is_active IN (0, 1)),
    CONSTRAINT ck_users_superuser     CHECK (is_superuser IN (0, 1)),
    CONSTRAINT ck_users_token_version CHECK (token_version >= 0)
);

CREATE INDEX IF NOT EXISTS idx_users_is_active    ON users (is_active);
CREATE INDEX IF NOT EXISTS idx_users_is_superuser ON users (is_superuser);

CREATE TABLE IF NOT EXISTS roles (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    code        VARCHAR(100) NOT NULL,
    name        VARCHAR(100) NOT NULL,
    description VARCHAR(200) NULL,
    data_scope  VARCHAR(20)  NOT NULL DEFAULT 'own',
    is_system   BOOLEAN      NOT NULL DEFAULT 0,
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_roles_code UNIQUE (code),
    CONSTRAINT ck_roles_data_scope CHECK (data_scope IN ('all', 'own')),
    CONSTRAINT ck_roles_is_system  CHECK (is_system IN (0, 1))
);

CREATE INDEX IF NOT EXISTS idx_roles_is_system ON roles (is_system);

CREATE TABLE IF NOT EXISTS permissions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    code        VARCHAR(100) NOT NULL,
    name        VARCHAR(100) NOT NULL,
    description VARCHAR(200) NULL,
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_permissions_code UNIQUE (code)
);

CREATE TABLE IF NOT EXISTS user_roles (
    user_id INTEGER NOT NULL,
    role_id INTEGER NOT NULL,
    PRIMARY KEY (user_id, role_id),
    CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_user_roles_role_id ON user_roles (role_id);

CREATE TABLE IF NOT EXISTS role_permissions (
    role_id       INTEGER NOT NULL,
    permission_id INTEGER NOT NULL,
    PRIMARY KEY (role_id, permission_id),
    CONSTRAINT fk_role_permissions_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE,
    CONSTRAINT fk_role_permissions_permission FOREIGN KEY (permission_id) REFERENCES permissions (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_role_permissions_permission_id ON role_permissions (permission_id);

-- -----------------------------------------------------------------------------
-- 2. 模型与供应商（平台资源）
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS model_providers (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        VARCHAR(100) NOT NULL,
    type        VARCHAR(50)  NOT NULL,
    status      VARCHAR(50)  NOT NULL DEFAULT 'disconnected',
    endpoint    VARCHAR(500) NOT NULL,
    api_key     TEXT         NULL,
    description VARCHAR(500) NULL,
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_model_providers_type   ON model_providers (type);
CREATE INDEX IF NOT EXISTS idx_model_providers_status ON model_providers (status);

CREATE TABLE IF NOT EXISTS models (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    name           VARCHAR(100) NOT NULL,
    model_id       VARCHAR(100) NOT NULL,
    provider_id    INTEGER      NOT NULL,
    capabilities   VARCHAR(500) NULL,
    context_length INTEGER      NOT NULL DEFAULT 4096,
    status         VARCHAR(50)  NOT NULL DEFAULT 'available',
    input_price    NUMERIC(10, 6) NOT NULL DEFAULT 0,
    output_price   NUMERIC(10, 6) NOT NULL DEFAULT 0,
    currency       VARCHAR(10)  NOT NULL DEFAULT 'USD',
    is_default     BOOLEAN      NOT NULL DEFAULT 0,
    description    TEXT         NULL,
    created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_models_model_id UNIQUE (model_id),
    CONSTRAINT fk_models_provider FOREIGN KEY (provider_id) REFERENCES model_providers (id) ON DELETE CASCADE,
    CONSTRAINT ck_models_is_default CHECK (is_default IN (0, 1))
);

CREATE INDEX IF NOT EXISTS idx_models_provider_id ON models (provider_id);
CREATE INDEX IF NOT EXISTS idx_models_status      ON models (status);
CREATE INDEX IF NOT EXISTS idx_models_is_default  ON models (is_default);

-- -----------------------------------------------------------------------------
-- 3. Agent（个人资源）与版本
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS agents (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          VARCHAR(200) NOT NULL,
    description   TEXT         NULL,
    type          VARCHAR(50)  NOT NULL,
    status        VARCHAR(50)  NOT NULL DEFAULT 'draft',
    model_id      INTEGER      NULL,
    config        TEXT         NULL,
    success_rate  NUMERIC(5, 2) NOT NULL DEFAULT 0,
    call_count_7d INTEGER      NOT NULL DEFAULT 0,
    version       VARCHAR(50)  NOT NULL DEFAULT 'v0.1',
    created_by    VARCHAR(100) NULL,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_agents_model FOREIGN KEY (model_id) REFERENCES models (id) ON DELETE SET NULL,
    CONSTRAINT ck_agents_config_json CHECK (config IS NULL OR json_valid(config)),
    CONSTRAINT ck_agents_success_rate CHECK (success_rate >= 0 AND success_rate <= 100)
);

CREATE INDEX IF NOT EXISTS idx_agents_created_by ON agents (created_by);
CREATE INDEX IF NOT EXISTS idx_agents_status     ON agents (status);
CREATE INDEX IF NOT EXISTS idx_agents_type       ON agents (type);
CREATE INDEX IF NOT EXISTS idx_agents_model_id   ON agents (model_id);

CREATE TABLE IF NOT EXISTS agent_versions (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    agent_id     INTEGER      NOT NULL,
    version      VARCHAR(50)  NOT NULL,
    config       TEXT         NULL,
    changelog    VARCHAR(500) NULL,
    is_current   BOOLEAN      NOT NULL DEFAULT 0,
    published_by VARCHAR(100) NULL,
    published_at DATETIME     NULL,
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_agent_versions_agent FOREIGN KEY (agent_id) REFERENCES agents (id) ON DELETE CASCADE,
    CONSTRAINT ck_agent_versions_config_json CHECK (config IS NULL OR json_valid(config)),
    CONSTRAINT ck_agent_versions_is_current CHECK (is_current IN (0, 1))
);

CREATE INDEX IF NOT EXISTS idx_agent_versions_is_current ON agent_versions (agent_id, is_current);

-- -----------------------------------------------------------------------------
-- 4. Prompt（个人资源）与版本
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS prompts (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        VARCHAR(200) NOT NULL,
    description VARCHAR(500) NULL,
    category    VARCHAR(50)  NOT NULL DEFAULT 'general',
    tags        TEXT         NULL,
    content     TEXT         NOT NULL,
    variables   TEXT         NULL,
    version     VARCHAR(50)  NOT NULL DEFAULT 'v0.1',
    status      VARCHAR(50)  NOT NULL DEFAULT 'draft',
    created_by  VARCHAR(100) NULL,
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_prompts_tags_json      CHECK (tags IS NULL OR json_valid(tags)),
    CONSTRAINT ck_prompts_variables_json CHECK (variables IS NULL OR json_valid(variables))
);

CREATE INDEX IF NOT EXISTS idx_prompts_created_by ON prompts (created_by);
CREATE INDEX IF NOT EXISTS idx_prompts_status     ON prompts (status);
CREATE INDEX IF NOT EXISTS idx_prompts_category   ON prompts (category);

CREATE TABLE IF NOT EXISTS prompt_versions (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    prompt_id    INTEGER      NOT NULL,
    version      VARCHAR(50)  NOT NULL,
    content      TEXT         NOT NULL,
    changelog    VARCHAR(500) NULL,
    is_current   BOOLEAN      NOT NULL DEFAULT 0,
    published_by VARCHAR(100) NULL,
    published_at DATETIME     NULL,
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_prompt_versions_prompt FOREIGN KEY (prompt_id) REFERENCES prompts (id) ON DELETE CASCADE,
    CONSTRAINT ck_prompt_versions_is_current CHECK (is_current IN (0, 1))
);

CREATE INDEX IF NOT EXISTS idx_prompt_versions_is_current ON prompt_versions (prompt_id, is_current);

-- -----------------------------------------------------------------------------
-- 5. 知识库（个人资源）、文档与分段
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS knowledge_bases (
    id                   INTEGER PRIMARY KEY AUTOINCREMENT,
    name                 VARCHAR(200) NOT NULL,
    description          VARCHAR(500) NULL,
    status               VARCHAR(50)  NOT NULL DEFAULT 'empty',
    document_count       INTEGER      NOT NULL DEFAULT 0,
    segment_count        INTEGER      NOT NULL DEFAULT 0,
    embedding_model      VARCHAR(100) NOT NULL DEFAULT 'text-embedding-ada-002',
    chunk_method         VARCHAR(20)  NOT NULL DEFAULT 'fixed',
    chunk_size           INTEGER      NOT NULL DEFAULT 500,
    chunk_overlap        INTEGER      NOT NULL DEFAULT 50,
    retrieval_strategy   VARCHAR(20)  NOT NULL DEFAULT 'hybrid',
    top_k                INTEGER      NOT NULL DEFAULT 5,
    similarity_threshold FLOAT        NOT NULL DEFAULT 0.7,
    created_by           VARCHAR(100) NULL,
    created_at           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_kb_chunk_size   CHECK (chunk_size > 0),
    CONSTRAINT ck_kb_chunk_overlap CHECK (chunk_overlap >= 0 AND chunk_overlap < chunk_size),
    CONSTRAINT ck_kb_top_k        CHECK (top_k > 0),
    CONSTRAINT ck_kb_threshold    CHECK (similarity_threshold >= 0 AND similarity_threshold <= 1)
);

CREATE INDEX IF NOT EXISTS idx_knowledge_bases_created_by ON knowledge_bases (created_by);
CREATE INDEX IF NOT EXISTS idx_knowledge_bases_status     ON knowledge_bases (status);

CREATE TABLE IF NOT EXISTS documents (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    knowledge_base_id INTEGER      NOT NULL,
    file_name         VARCHAR(500) NOT NULL,
    file_type         VARCHAR(50)  NOT NULL,
    file_size         VARCHAR(50)  NULL,
    minio_path        VARCHAR(1000) NULL,
    status            VARCHAR(50)  NOT NULL DEFAULT 'pending',
    segment_count     INTEGER      NOT NULL DEFAULT 0,
    word_count        INTEGER      NOT NULL DEFAULT 0,
    error_message     TEXT         NULL,
    uploaded_by       VARCHAR(100) NULL,
    processed_at      DATETIME     NULL,
    created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_documents_kb FOREIGN KEY (knowledge_base_id) REFERENCES knowledge_bases (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_documents_knowledge_base_id ON documents (knowledge_base_id);
CREATE INDEX IF NOT EXISTS idx_documents_status            ON documents (status);
CREATE INDEX IF NOT EXISTS idx_documents_uploaded_by       ON documents (uploaded_by);

CREATE TABLE IF NOT EXISTS segments (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    knowledge_base_id INTEGER NOT NULL,
    document_id       INTEGER NOT NULL,
    position          INTEGER NOT NULL,
    content           TEXT    NOT NULL,
    word_count        INTEGER NOT NULL DEFAULT 0,
    token_count       INTEGER NOT NULL DEFAULT 0,
    hit_count         INTEGER NOT NULL DEFAULT 0,
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_segments_kb       FOREIGN KEY (knowledge_base_id) REFERENCES knowledge_bases (id) ON DELETE CASCADE,
    CONSTRAINT fk_segments_document FOREIGN KEY (document_id) REFERENCES documents (id) ON DELETE CASCADE,
    CONSTRAINT uq_segments_doc_position UNIQUE (document_id, position),
    CONSTRAINT ck_segments_position CHECK (position > 0)
);

CREATE INDEX IF NOT EXISTS idx_segments_knowledge_base_id ON segments (knowledge_base_id);

-- -----------------------------------------------------------------------------
-- 6. 工具（builtin 为平台资源，其余为个人资源）
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS tools (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    name                VARCHAR(200) NOT NULL,
    description         TEXT         NULL,
    type                VARCHAR(50)  NOT NULL,
    status              VARCHAR(50)  NOT NULL DEFAULT 'disabled',
    config              TEXT         NULL,
    function_definition TEXT         NULL,
    call_count_7d       INTEGER      NOT NULL DEFAULT 0,
    success_rate        NUMERIC(5, 2) NOT NULL DEFAULT 0,
    avg_latency         INTEGER      NOT NULL DEFAULT 0,
    created_by          VARCHAR(100) NULL,
    created_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_tools_name UNIQUE (name),
    CONSTRAINT ck_tools_config_json CHECK (config IS NULL OR json_valid(config)),
    CONSTRAINT ck_tools_function_json CHECK (function_definition IS NULL OR json_valid(function_definition)),
    CONSTRAINT ck_tools_success_rate CHECK (success_rate >= 0 AND success_rate <= 100)
);

CREATE INDEX IF NOT EXISTS idx_tools_created_by ON tools (created_by);
CREATE INDEX IF NOT EXISTS idx_tools_type       ON tools (type);
CREATE INDEX IF NOT EXISTS idx_tools_status     ON tools (status);

-- -----------------------------------------------------------------------------
-- 7. 审计日志（P1，只追加）
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS audit_logs (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    operator_id   INTEGER      NULL,
    operator_name VARCHAR(100) NOT NULL,
    action        VARCHAR(50)  NOT NULL,
    module        VARCHAR(50)  NOT NULL,
    target_type   VARCHAR(50)  NULL,
    target_id     INTEGER      NULL,
    detail        TEXT         NULL,
    ip_address    VARCHAR(45)  NULL,
    result        VARCHAR(20)  NOT NULL,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_audit_logs_result CHECK (result IN ('success', 'denied', 'failed')),
    CONSTRAINT ck_audit_logs_detail_json CHECK (detail IS NULL OR json_valid(detail))
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at  ON audit_logs (created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_operator_id ON audit_logs (operator_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_result      ON audit_logs (result);
CREATE INDEX IF NOT EXISTS idx_audit_logs_module      ON audit_logs (module);

-- -----------------------------------------------------------------------------
-- 8. 系统管理扩展（P1）
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS system_settings (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    setting_key   VARCHAR(100) NOT NULL,
    setting_value TEXT         NOT NULL,
    description   VARCHAR(200) NULL,
    updated_by    INTEGER      NULL,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_system_settings_key UNIQUE (setting_key),
    CONSTRAINT ck_system_settings_value_json CHECK (json_valid(setting_value))
);

CREATE TABLE IF NOT EXISTS api_keys (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    name             VARCHAR(100) NOT NULL,
    key_prefix       VARCHAR(20)  NOT NULL,
    key_hash         VARCHAR(128) NOT NULL,
    status           VARCHAR(20)  NOT NULL DEFAULT 'active',
    permission_scope TEXT         NULL,
    rate_limit       INTEGER      NOT NULL DEFAULT 100,
    usage_count      INTEGER      NOT NULL DEFAULT 0,
    last_used_at     DATETIME     NULL,
    expires_at       DATETIME     NULL,
    created_by       VARCHAR(100) NULL,
    created_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_api_keys_hash UNIQUE (key_hash),
    CONSTRAINT ck_api_keys_status CHECK (status IN ('active', 'disabled', 'revoked')),
    CONSTRAINT ck_api_keys_scope_json CHECK (permission_scope IS NULL OR json_valid(permission_scope)),
    CONSTRAINT ck_api_keys_rate_limit CHECK (rate_limit > 0)
);

CREATE INDEX IF NOT EXISTS idx_api_keys_status     ON api_keys (status);
CREATE INDEX IF NOT EXISTS idx_api_keys_created_by ON api_keys (created_by);

CREATE TABLE IF NOT EXISTS alert_rules (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    name             VARCHAR(100) NOT NULL,
    metric           VARCHAR(50)  NOT NULL,
    operator         VARCHAR(10)  NOT NULL,
    threshold        NUMERIC(10, 2) NOT NULL,
    duration_seconds INTEGER      NOT NULL,
    severity         VARCHAR(20)  NOT NULL DEFAULT 'warning',
    status           VARCHAR(20)  NOT NULL DEFAULT 'enabled',
    created_by       VARCHAR(100) NULL,
    created_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_alert_rules_operator CHECK (operator IN ('gt', 'gte', 'lt', 'lte', 'eq')),
    CONSTRAINT ck_alert_rules_status   CHECK (status IN ('enabled', 'disabled')),
    CONSTRAINT ck_alert_rules_duration CHECK (duration_seconds > 0)
);

CREATE INDEX IF NOT EXISTS idx_alert_rules_status ON alert_rules (status);
CREATE INDEX IF NOT EXISTS idx_alert_rules_metric ON alert_rules (metric);

-- -----------------------------------------------------------------------------
-- 9. SQLite updated_at 触发器
--    ORM 已使用 onupdate=func.now()；触发器保证直接 SQL 更新也刷新 updated_at。
-- -----------------------------------------------------------------------------

CREATE TRIGGER IF NOT EXISTS trg_users_updated_at
AFTER UPDATE ON users FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE users SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_roles_updated_at
AFTER UPDATE ON roles FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE roles SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_permissions_updated_at
AFTER UPDATE ON permissions FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE permissions SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_model_providers_updated_at
AFTER UPDATE ON model_providers FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE model_providers SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_models_updated_at
AFTER UPDATE ON models FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE models SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_agents_updated_at
AFTER UPDATE ON agents FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE agents SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_agent_versions_updated_at
AFTER UPDATE ON agent_versions FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE agent_versions SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_prompts_updated_at
AFTER UPDATE ON prompts FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE prompts SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_prompt_versions_updated_at
AFTER UPDATE ON prompt_versions FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE prompt_versions SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_knowledge_bases_updated_at
AFTER UPDATE ON knowledge_bases FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE knowledge_bases SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_documents_updated_at
AFTER UPDATE ON documents FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE documents SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_segments_updated_at
AFTER UPDATE ON segments FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE segments SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_tools_updated_at
AFTER UPDATE ON tools FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE tools SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_system_settings_updated_at
AFTER UPDATE ON system_settings FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE system_settings SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_api_keys_updated_at
AFTER UPDATE ON api_keys FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE api_keys SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_alert_rules_updated_at
AFTER UPDATE ON alert_rules FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE alert_rules SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id; END;

-- =============================================================================
-- 第二部分：MySQL 8 建库建表语句（生产环境使用，默认注释）
-- =============================================================================
/*
SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS chenguang
    DEFAULT CHARACTER SET utf8mb4
    DEFAULT COLLATE utf8mb4_unicode_ci;

USE chenguang;

CREATE TABLE IF NOT EXISTS users (
    id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    username        VARCHAR(50)  NOT NULL,
    email           VARCHAR(100) NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    is_active       TINYINT(1)   NOT NULL DEFAULT 1,
    is_superuser    TINYINT(1)   NOT NULL DEFAULT 0,
    token_version   INT UNSIGNED NOT NULL DEFAULT 0,
    last_login      DATETIME     NULL,
    created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_username (username),
    UNIQUE KEY uq_users_email (email),
    KEY idx_users_is_active (is_active),
    KEY idx_users_is_superuser (is_superuser),
    CONSTRAINT ck_users_token_version CHECK (token_version >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS roles (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    code        VARCHAR(100) NOT NULL,
    name        VARCHAR(100) NOT NULL,
    description VARCHAR(200) NULL,
    data_scope  VARCHAR(20)  NOT NULL DEFAULT 'own',
    is_system   TINYINT(1)   NOT NULL DEFAULT 0,
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_roles_code (code),
    KEY idx_roles_is_system (is_system),
    CONSTRAINT ck_roles_data_scope CHECK (data_scope IN ('all', 'own'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS permissions (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    code        VARCHAR(100) NOT NULL,
    name        VARCHAR(100) NOT NULL,
    description VARCHAR(200) NULL,
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_permissions_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_roles (
    user_id BIGINT UNSIGNED NOT NULL,
    role_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (user_id, role_id),
    KEY idx_user_roles_role_id (role_id),
    CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS role_permissions (
    role_id       BIGINT UNSIGNED NOT NULL,
    permission_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (role_id, permission_id),
    KEY idx_role_permissions_permission_id (permission_id),
    CONSTRAINT fk_role_permissions_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE,
    CONSTRAINT fk_role_permissions_permission FOREIGN KEY (permission_id) REFERENCES permissions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS model_providers (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name        VARCHAR(100) NOT NULL,
    type        VARCHAR(50)  NOT NULL,
    status      VARCHAR(50)  NOT NULL DEFAULT 'disconnected',
    endpoint    VARCHAR(500) NOT NULL,
    api_key     TEXT NULL,
    description VARCHAR(500) NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_model_providers_type (type),
    KEY idx_model_providers_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS models (
    id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name           VARCHAR(100) NOT NULL,
    model_id       VARCHAR(100) NOT NULL,
    provider_id    BIGINT UNSIGNED NOT NULL,
    capabilities   VARCHAR(500) NULL,
    context_length INT NOT NULL DEFAULT 4096,
    status         VARCHAR(50) NOT NULL DEFAULT 'available',
    input_price    DECIMAL(10, 6) NOT NULL DEFAULT 0,
    output_price   DECIMAL(10, 6) NOT NULL DEFAULT 0,
    currency       VARCHAR(10) NOT NULL DEFAULT 'USD',
    is_default     TINYINT(1) NOT NULL DEFAULT 0,
    description    TEXT NULL,
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_models_model_id (model_id),
    KEY idx_models_provider_id (provider_id),
    KEY idx_models_status (status),
    KEY idx_models_is_default (is_default),
    CONSTRAINT fk_models_provider FOREIGN KEY (provider_id) REFERENCES model_providers (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS agents (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name          VARCHAR(200) NOT NULL,
    description   TEXT NULL,
    type          VARCHAR(50) NOT NULL,
    status        VARCHAR(50) NOT NULL DEFAULT 'draft',
    model_id      BIGINT UNSIGNED NULL,
    config        JSON NULL,
    success_rate  DECIMAL(5, 2) NOT NULL DEFAULT 0,
    call_count_7d INT NOT NULL DEFAULT 0,
    version       VARCHAR(50) NOT NULL DEFAULT 'v0.1',
    created_by    VARCHAR(100) NULL,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_agents_created_by (created_by),
    KEY idx_agents_status (status),
    KEY idx_agents_type (type),
    KEY idx_agents_model_id (model_id),
    CONSTRAINT fk_agents_model FOREIGN KEY (model_id) REFERENCES models (id) ON DELETE SET NULL,
    CONSTRAINT ck_agents_success_rate CHECK (success_rate >= 0 AND success_rate <= 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS agent_versions (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    agent_id     BIGINT UNSIGNED NOT NULL,
    version      VARCHAR(50) NOT NULL,
    config       JSON NULL,
    changelog    VARCHAR(500) NULL,
    is_current   TINYINT(1) NOT NULL DEFAULT 0,
    published_by VARCHAR(100) NULL,
    published_at DATETIME NULL,
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_agent_versions_is_current (agent_id, is_current),
    CONSTRAINT fk_agent_versions_agent FOREIGN KEY (agent_id) REFERENCES agents (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS prompts (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name        VARCHAR(200) NOT NULL,
    description VARCHAR(500) NULL,
    category    VARCHAR(50) NOT NULL DEFAULT 'general',
    tags        JSON NULL,
    content     LONGTEXT NOT NULL,
    variables   JSON NULL,
    version     VARCHAR(50) NOT NULL DEFAULT 'v0.1',
    status      VARCHAR(50) NOT NULL DEFAULT 'draft',
    created_by  VARCHAR(100) NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_prompts_created_by (created_by),
    KEY idx_prompts_status (status),
    KEY idx_prompts_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS prompt_versions (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    prompt_id    BIGINT UNSIGNED NOT NULL,
    version      VARCHAR(50) NOT NULL,
    content      LONGTEXT NOT NULL,
    changelog    VARCHAR(500) NULL,
    is_current   TINYINT(1) NOT NULL DEFAULT 0,
    published_by VARCHAR(100) NULL,
    published_at DATETIME NULL,
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_prompt_versions_is_current (prompt_id, is_current),
    CONSTRAINT fk_prompt_versions_prompt FOREIGN KEY (prompt_id) REFERENCES prompts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS knowledge_bases (
    id                   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name                 VARCHAR(200) NOT NULL,
    description          VARCHAR(500) NULL,
    status               VARCHAR(50) NOT NULL DEFAULT 'empty',
    document_count       INT NOT NULL DEFAULT 0,
    segment_count        INT NOT NULL DEFAULT 0,
    embedding_model      VARCHAR(100) NOT NULL DEFAULT 'text-embedding-ada-002',
    chunk_method         VARCHAR(20) NOT NULL DEFAULT 'fixed',
    chunk_size           INT NOT NULL DEFAULT 500,
    chunk_overlap        INT NOT NULL DEFAULT 50,
    retrieval_strategy   VARCHAR(20) NOT NULL DEFAULT 'hybrid',
    top_k                INT NOT NULL DEFAULT 5,
    similarity_threshold DOUBLE NOT NULL DEFAULT 0.7,
    created_by           VARCHAR(100) NULL,
    created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_knowledge_bases_created_by (created_by),
    KEY idx_knowledge_bases_status (status),
    CONSTRAINT ck_kb_chunk_size CHECK (chunk_size > 0),
    CONSTRAINT ck_kb_chunk_overlap CHECK (chunk_overlap >= 0 AND chunk_overlap < chunk_size),
    CONSTRAINT ck_kb_top_k CHECK (top_k > 0),
    CONSTRAINT ck_kb_threshold CHECK (similarity_threshold >= 0 AND similarity_threshold <= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS documents (
    id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    knowledge_base_id BIGINT UNSIGNED NOT NULL,
    file_name         VARCHAR(500) NOT NULL,
    file_type         VARCHAR(50) NOT NULL,
    file_size         VARCHAR(50) NULL,
    minio_path        VARCHAR(1000) NULL,
    status            VARCHAR(50) NOT NULL DEFAULT 'pending',
    segment_count     INT NOT NULL DEFAULT 0,
    word_count        INT NOT NULL DEFAULT 0,
    error_message     TEXT NULL,
    uploaded_by       VARCHAR(100) NULL,
    processed_at      DATETIME NULL,
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_documents_knowledge_base_id (knowledge_base_id),
    KEY idx_documents_status (status),
    KEY idx_documents_uploaded_by (uploaded_by),
    CONSTRAINT fk_documents_kb FOREIGN KEY (knowledge_base_id) REFERENCES knowledge_bases (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS segments (
    id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    knowledge_base_id BIGINT UNSIGNED NOT NULL,
    document_id       BIGINT UNSIGNED NOT NULL,
    position          INT NOT NULL,
    content           LONGTEXT NOT NULL,
    word_count        INT NOT NULL DEFAULT 0,
    token_count       INT NOT NULL DEFAULT 0,
    hit_count         INT NOT NULL DEFAULT 0,
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_segments_doc_position (document_id, position),
    KEY idx_segments_knowledge_base_id (knowledge_base_id),
    CONSTRAINT fk_segments_kb FOREIGN KEY (knowledge_base_id) REFERENCES knowledge_bases (id) ON DELETE CASCADE,
    CONSTRAINT fk_segments_document FOREIGN KEY (document_id) REFERENCES documents (id) ON DELETE CASCADE,
    CONSTRAINT ck_segments_position CHECK (position > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tools (
    id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name                VARCHAR(200) NOT NULL,
    description         TEXT NULL,
    type                VARCHAR(50) NOT NULL,
    status              VARCHAR(50) NOT NULL DEFAULT 'disabled',
    config              JSON NULL,
    function_definition JSON NULL,
    call_count_7d       INT NOT NULL DEFAULT 0,
    success_rate        DECIMAL(5, 2) NOT NULL DEFAULT 0,
    avg_latency         INT NOT NULL DEFAULT 0,
    created_by          VARCHAR(100) NULL,
    created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_tools_name (name),
    KEY idx_tools_created_by (created_by),
    KEY idx_tools_type (type),
    KEY idx_tools_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    operator_id   BIGINT UNSIGNED NULL,
    operator_name VARCHAR(100) NOT NULL,
    action        VARCHAR(50) NOT NULL,
    module        VARCHAR(50) NOT NULL,
    target_type   VARCHAR(50) NULL,
    target_id     BIGINT UNSIGNED NULL,
    detail        JSON NULL,
    ip_address    VARCHAR(45) NULL,
    result        VARCHAR(20) NOT NULL,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_audit_logs_created_at (created_at),
    KEY idx_audit_logs_operator_id (operator_id),
    KEY idx_audit_logs_result (result),
    KEY idx_audit_logs_module (module),
    CONSTRAINT ck_audit_logs_result CHECK (result IN ('success', 'denied', 'failed'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS system_settings (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    setting_key   VARCHAR(100) NOT NULL,
    setting_value JSON NOT NULL,
    description   VARCHAR(200) NULL,
    updated_by    BIGINT UNSIGNED NULL,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_system_settings_key (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS api_keys (
    id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name             VARCHAR(100) NOT NULL,
    key_prefix       VARCHAR(20) NOT NULL,
    key_hash         VARCHAR(128) NOT NULL,
    status           VARCHAR(20) NOT NULL DEFAULT 'active',
    permission_scope JSON NULL,
    rate_limit       INT NOT NULL DEFAULT 100,
    usage_count      BIGINT NOT NULL DEFAULT 0,
    last_used_at     DATETIME NULL,
    expires_at       DATETIME NULL,
    created_by       VARCHAR(100) NULL,
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_api_keys_hash (key_hash),
    KEY idx_api_keys_status (status),
    KEY idx_api_keys_created_by (created_by),
    CONSTRAINT ck_api_keys_status CHECK (status IN ('active', 'disabled', 'revoked')),
    CONSTRAINT ck_api_keys_rate_limit CHECK (rate_limit > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS alert_rules (
    id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name             VARCHAR(100) NOT NULL,
    metric           VARCHAR(50) NOT NULL,
    operator         VARCHAR(10) NOT NULL,
    threshold        DECIMAL(10, 2) NOT NULL,
    duration_seconds INT NOT NULL,
    severity         VARCHAR(20) NOT NULL DEFAULT 'warning',
    status           VARCHAR(20) NOT NULL DEFAULT 'enabled',
    created_by       VARCHAR(100) NULL,
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_alert_rules_status (status),
    KEY idx_alert_rules_metric (metric),
    CONSTRAINT ck_alert_rules_operator CHECK (operator IN ('gt', 'gte', 'lt', 'lte', 'eq')),
    CONSTRAINT ck_alert_rules_status CHECK (status IN ('enabled', 'disabled')),
    CONSTRAINT ck_alert_rules_duration CHECK (duration_seconds > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
*/
