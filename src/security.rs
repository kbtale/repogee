use crate::types::PushCommit;
use axum::{
    body::Bytes,
    extract::FromRequest,
    http::{HeaderMap, Request, StatusCode, header::COOKIE},
};
use chrono::{DateTime, Duration, Utc};
use hmac::{Hmac, KeyInit, Mac};
use sha2::Sha256;
use std::collections::HashMap;
use std::sync::{Arc, RwLock};
use tracing::{error, warn};

type HmacSha256 = Hmac<Sha256>;

pub const SESSION_COOKIE_NAME: &str = "repogee_session";
pub const OAUTH_STATE_COOKIE_NAME: &str = "repogee_oauth_state";
pub const OAUTH_STATE_TTL_SECS: i64 = 600;
pub const SESSION_TTL_SECS: i64 = 604_800;
const DELIVERY_CACHE_TTL_SECS: i64 = 3600;
const DELIVERY_CACHE_MAX_ENTRIES: usize = 4096;

pub fn generate_random_hex(byte_len: usize) -> Result<String, anyhow::Error> {
    let mut bytes = vec![0u8; byte_len];
    getrandom::fill(&mut bytes)
        .map_err(|e| anyhow::anyhow!("Failed to generate cryptographically random bytes: {}", e))?;
    Ok(hex::encode(bytes))
}

#[derive(Clone, Default)]
pub struct OAuthStateStore {
    inner: Arc<RwLock<HashMap<String, DateTime<Utc>>>>,
}

impl OAuthStateStore {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn issue(&self) -> Result<String, anyhow::Error> {
        let token = generate_random_hex(32)?;
        let now = Utc::now();
        let expires_at = now + Duration::seconds(OAUTH_STATE_TTL_SECS);
        let mut map = self
            .inner
            .write()
            .map_err(|_| anyhow::anyhow!("OAuth state store lock poisoned"))?;
        map.retain(|_, exp| *exp > now);
        map.insert(token.clone(), expires_at);
        Ok(token)
    }

    pub fn consume(&self, state: &str) -> bool {
        let now = Utc::now();
        let Ok(mut map) = self.inner.write() else {
            return false;
        };
        map.retain(|_, exp| *exp > now);
        match map.remove(state) {
            Some(exp) => exp > now,
            None => false,
        }
    }
}

#[derive(Clone)]
struct SessionEntry {
    access_token: String,
    expires_at: DateTime<Utc>,
}

#[derive(Clone, Default)]
pub struct SessionStore {
    inner: Arc<RwLock<HashMap<String, SessionEntry>>>,
}

impl SessionStore {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn create(&self, access_token: String) -> Result<String, anyhow::Error> {
        let session_id = generate_random_hex(32)?;
        let now = Utc::now();
        let expires_at = now + Duration::seconds(SESSION_TTL_SECS);
        let mut map = self
            .inner
            .write()
            .map_err(|_| anyhow::anyhow!("Session store lock poisoned"))?;
        map.retain(|_, entry| entry.expires_at > now);
        map.insert(
            session_id.clone(),
            SessionEntry {
                access_token,
                expires_at,
            },
        );
        Ok(session_id)
    }

    pub fn get_token(&self, session_id: &str) -> Option<String> {
        let now = Utc::now();
        let map = self.inner.read().ok()?;
        let entry = map.get(session_id)?;
        if entry.expires_at > now {
            Some(entry.access_token.clone())
        } else {
            None
        }
    }

    pub fn remove(&self, session_id: &str) {
        if let Ok(mut map) = self.inner.write() {
            map.remove(session_id);
        }
    }
}

#[derive(Clone, Default)]
pub struct WebhookDeliveryCache {
    inner: Arc<RwLock<HashMap<String, DateTime<Utc>>>>,
}

impl WebhookDeliveryCache {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn record_if_new(&self, delivery_id: &str) -> bool {
        let now = Utc::now();
        let Ok(mut map) = self.inner.write() else {
            return true;
        };
        map.retain(|_, exp| *exp > now);
        if map.contains_key(delivery_id) {
            return false;
        }
        if map.len() >= DELIVERY_CACHE_MAX_ENTRIES {
            map.clear();
        }
        map.insert(
            delivery_id.to_string(),
            now + Duration::seconds(DELIVERY_CACHE_TTL_SECS),
        );
        true
    }
}

pub fn extract_cookie_value(headers: &HeaderMap, name: &str) -> Option<String> {
    for header_value in headers.get_all(COOKIE) {
        if let Ok(raw) = header_value.to_str() {
            for pair in raw.split(';') {
                let mut parts = pair.trim().splitn(2, '=');
                if let (Some(k), Some(v)) = (parts.next(), parts.next())
                    && k.trim() == name
                {
                    return Some(v.trim().to_string());
                }
            }
        }
    }
    None
}

pub fn build_cookie_header(name: &str, value: &str, max_age_secs: i64, secure: bool) -> String {
    let mut cookie = format!(
        "{}={}; HttpOnly; SameSite=Lax; Path=/; Max-Age={}",
        name, value, max_age_secs
    );
    if secure {
        cookie.push_str("; Secure");
    }
    cookie
}

pub fn validate_repo_slug(repo_full_name: &str) -> Option<(&str, &str)> {
    let mut parts = repo_full_name.split('/');
    let owner = parts.next()?;
    let repo = parts.next()?;
    if parts.next().is_some() {
        return None;
    }
    if is_valid_github_segment(owner) && is_valid_github_segment(repo) {
        Some((owner, repo))
    } else {
        None
    }
}

fn is_valid_github_segment(segment: &str) -> bool {
    !segment.is_empty()
        && segment != "."
        && segment != ".."
        && !segment.contains("..")
        && segment
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
}

pub fn is_bot_account(username: &str, extra_ignored: &[String]) -> bool {
    let normalized = username.trim().trim_start_matches('@').to_ascii_lowercase();
    if normalized.is_empty() {
        return true;
    }
    if normalized.ends_with("[bot]")
        || matches!(
            normalized.as_str(),
            "repogee-bot" | "repogee" | "github-actions" | "dependabot" | "renovate" | "codecov"
        )
    {
        return true;
    }
    extra_ignored.iter().any(|ignored| {
        ignored
            .trim()
            .trim_start_matches('@')
            .eq_ignore_ascii_case(&normalized)
    })
}

pub fn is_repogee_managed_file(path: &str) -> bool {
    let normalized = path
        .replace('\\', "/")
        .trim_start_matches("./")
        .to_ascii_lowercase();
    normalized == "score.md" || normalized == ".github/workflows/repogee.yml"
}

pub fn is_repogee_only_push(commits: &[PushCommit]) -> bool {
    if commits.is_empty() {
        return true;
    }
    let all_skip_ci = commits.iter().all(|c| {
        let lower_msg = c.message.to_ascii_lowercase();
        lower_msg.contains("[skip ci]") && lower_msg.contains("score.md")
            || lower_msg.contains("update repogee leaderboard")
    });
    if all_skip_ci {
        return true;
    }

    let mut has_any_file = false;
    for commit in commits {
        for file in commit
            .added
            .iter()
            .chain(commit.modified.iter())
            .chain(commit.removed.iter())
        {
            has_any_file = true;
            if !is_repogee_managed_file(file) {
                return false;
            }
        }
    }
    has_any_file
}

pub fn verify_signature(
    secret: &str,
    signature_header: &str,
    body: &[u8],
) -> Result<(), &'static str> {
    if !signature_header.starts_with("sha256=") {
        return Err("Signature header does not start with 'sha256='");
    }

    let hex_sig = &signature_header[7..];
    let received_bytes = hex::decode(hex_sig).map_err(|_| "Failed to decode signature hex")?;

    let mut mac = HmacSha256::new_from_slice(secret.as_bytes())
        .map_err(|_| "Failed to initialize HMAC key")?;
    mac.update(body);

    mac.verify_slice(&received_bytes)
        .map_err(|_| "HMAC verification failed")
}

pub struct VerifiedWebhookPayload(pub Bytes);

impl FromRequest<crate::AppState> for VerifiedWebhookPayload {
    type Rejection = (StatusCode, String);

    async fn from_request(
        req: Request<axum::body::Body>,
        state: &crate::AppState,
    ) -> Result<Self, Self::Rejection> {
        let (parts, body) = req.into_parts();

        let signature = parts
            .headers
            .get("x-hub-signature-256")
            .and_then(|v| v.to_str().ok())
            .map(|s| s.to_string())
            .ok_or_else(|| {
                warn!("Missing x-hub-signature-256 header");
                (
                    StatusCode::UNAUTHORIZED,
                    "Missing x-hub-signature-256 header".to_string(),
                )
            })?;

        let bytes = Bytes::from_request(Request::from_parts(parts, body), state)
            .await
            .map_err(|e| {
                error!("Failed to buffer request body: {:?}", e);
                (
                    StatusCode::BAD_REQUEST,
                    "Failed to read request body".to_string(),
                )
            })?;

        verify_signature(&state.webhook_secret, &signature, &bytes).map_err(|err| {
            warn!("Webhook verification failed: {}", err);
            (
                StatusCode::UNAUTHORIZED,
                format!("Invalid signature: {}", err),
            )
        })?;

        Ok(VerifiedWebhookPayload(bytes))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::types::CommitAuthor;
    use axum::http::HeaderValue;

    #[test]
    fn verifies_valid_hmac_signature_and_rejects_tampered_payload() {
        let secret = "super-secret";
        let body = br#"{"action":"opened"}"#;
        let mut mac = HmacSha256::new_from_slice(secret.as_bytes()).unwrap();
        mac.update(body);
        let sig = format!("sha256={}", hex::encode(mac.finalize().into_bytes()));

        assert!(verify_signature(secret, &sig, body).is_ok());
        assert!(verify_signature(secret, &sig, b"tampered").is_err());
        assert!(verify_signature(secret, "sha1=deadbeef", body).is_err());
    }

    #[test]
    fn detects_bot_accounts_and_custom_ignore_list() {
        assert!(is_bot_account("dependabot[bot]", &[]));
        assert!(is_bot_account("github-actions[bot]", &[]));
        assert!(is_bot_account("repogee-bot", &[]));
        assert!(is_bot_account("@Renovate[bot]", &[]));
        assert!(is_bot_account("ci-release", &["ci-release".to_string()]));
        assert!(!is_bot_account("octocat", &[]));
    }

    #[test]
    fn identifies_repogee_only_pushes_to_prevent_loops() {
        let score_only = vec![PushCommit {
            id: "1".to_string(),
            message: "chore: update leaderboard SCORE.md [skip ci]".to_string(),
            author: CommitAuthor {
                name: "repogee-bot".to_string(),
                username: Some("repogee-bot".to_string()),
            },
            added: vec![],
            removed: vec![],
            modified: vec!["SCORE.md".to_string()],
        }];
        assert!(is_repogee_only_push(&score_only));

        let workflow_only = vec![PushCommit {
            id: "2".to_string(),
            message: "chore: update workflow".to_string(),
            author: CommitAuthor {
                name: "dev".to_string(),
                username: Some("dev".to_string()),
            },
            added: vec![".github/workflows/repogee.yml".to_string()],
            removed: vec![],
            modified: vec![],
        }];
        assert!(is_repogee_only_push(&workflow_only));

        let real_code = vec![PushCommit {
            id: "3".to_string(),
            message: "feat: add engine".to_string(),
            author: CommitAuthor {
                name: "dev".to_string(),
                username: Some("dev".to_string()),
            },
            added: vec!["src/main.rs".to_string()],
            removed: vec![],
            modified: vec!["SCORE.md".to_string()],
        }];
        assert!(!is_repogee_only_push(&real_code));
    }

    #[test]
    fn validates_github_repo_slugs_strictly() {
        assert_eq!(
            validate_repo_slug("kbtale/repogee"),
            Some(("kbtale", "repogee"))
        );
        assert_eq!(
            validate_repo_slug("my-org/repo.rs"),
            Some(("my-org", "repo.rs"))
        );
        assert_eq!(validate_repo_slug("../etc/passwd"), None);
        assert_eq!(validate_repo_slug("owner/repo/extra"), None);
        assert_eq!(validate_repo_slug("owner/"), None);
        assert_eq!(validate_repo_slug("owner/bad repo"), None);
    }

    #[test]
    fn oauth_state_is_single_use_and_rejects_unknown_values() {
        let store = OAuthStateStore::new();
        let state = store.issue().unwrap();
        assert_eq!(state.len(), 64);
        assert!(store.consume(&state));
        assert!(!store.consume(&state));
        assert!(!store.consume("forged-state"));
    }

    #[test]
    fn session_store_creates_reads_and_revokes_tokens() {
        let store = SessionStore::new();
        let id = store.create("ghu_test_token".to_string()).unwrap();
        assert_eq!(store.get_token(&id).as_deref(), Some("ghu_test_token"));
        store.remove(&id);
        assert_eq!(store.get_token(&id), None);
    }

    #[test]
    fn delivery_cache_deduplicates_webhook_retries() {
        let cache = WebhookDeliveryCache::new();
        assert!(cache.record_if_new("delivery-123"));
        assert!(!cache.record_if_new("delivery-123"));
        assert!(cache.record_if_new("delivery-456"));
    }

    #[test]
    fn extracts_and_builds_secure_http_only_cookies() {
        let mut headers = HeaderMap::new();
        headers.insert(
            COOKIE,
            HeaderValue::from_static("theme=dark; repogee_session=abc123; other=1"),
        );
        assert_eq!(
            extract_cookie_value(&headers, SESSION_COOKIE_NAME).as_deref(),
            Some("abc123")
        );

        let header = build_cookie_header(SESSION_COOKIE_NAME, "abc123", 3600, true);
        assert!(header.contains("HttpOnly"));
        assert!(header.contains("SameSite=Lax"));
        assert!(header.contains("Secure"));
    }
}
