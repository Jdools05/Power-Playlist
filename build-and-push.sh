#!/bin/bash

set -euo pipefail

USERNAME="${DOCKERHUB_USERNAME:-jdools05}"
K8S_NAMESPACE="${K8S_NAMESPACE:-default}"
DB_SECRET_NAME="${K8S_DB_SECRET_NAME:-power-playlist-db-secret}"
API_SECRET_NAME="${K8S_API_SECRET_NAME:-power-playlist-api-secret}"
API_CONFIGMAP_NAME="${K8S_API_CONFIGMAP_NAME:-power-playlist-api-config}"

API_IMAGE="$USERNAME/power-playlist-api:latest"
WEB_IMAGE="$USERNAME/power-playlist-web:latest"

require_command() {
  local command_name="$1"
  if ! command -v "$command_name" >/dev/null 2>&1; then
    echo "❌ Required command not found: $command_name" >&2
    exit 1
  fi
}

decode_base64() {
  if base64 --help 2>&1 | grep -q -- '--decode'; then
    base64 --decode
  else
    base64 -D
  fi
}

get_secret_value() {
  local secret_name="$1"
  local key="$2"
  local required="${3:-true}"
  local encoded_value

  if ! encoded_value=$(kubectl get secret "$secret_name" -n "$K8S_NAMESPACE" -o "jsonpath={.data['$key']}"); then
    echo "❌ Failed to read secret '$secret_name' in namespace '$K8S_NAMESPACE'." >&2
    exit 1
  fi

  if [[ -z "$encoded_value" ]]; then
    if [[ "$required" == "true" ]]; then
      echo "❌ Missing required key '$key' in secret '$secret_name'." >&2
      exit 1
    fi
    echo ""
    return 0
  fi

  printf '%s' "$encoded_value" | decode_base64
}

get_configmap_value() {
  local configmap_name="$1"
  local key="$2"
  local value

  if ! value=$(kubectl get configmap "$configmap_name" -n "$K8S_NAMESPACE" -o "jsonpath={.data['$key']}"); then
    echo "❌ Failed to read config map '$configmap_name' in namespace '$K8S_NAMESPACE'." >&2
    exit 1
  fi

  if [[ -z "$value" ]]; then
    echo "❌ Missing required key '$key' in config map '$configmap_name'." >&2
    exit 1
  fi

  printf '%s' "$value"
}

require_command docker
require_command kubectl
require_command base64

echo "🚀 Starting build and push for $USERNAME..."
echo "🔐 Pulling release config from Kubernetes namespace '$K8S_NAMESPACE'..."

DATABASE_URL="$(get_secret_value "$DB_SECRET_NAME" "database-url")"
SESSION_SECRET="$(get_secret_value "$API_SECRET_NAME" "session-secret")"
GOOGLE_CLIENT_ID="$(get_secret_value "$API_SECRET_NAME" "google-client-id")"
GOOGLE_CLIENT_SECRET="$(get_secret_value "$API_SECRET_NAME" "google-client-secret")"
SPOTIFY_CLIENT_ID="$(get_secret_value "$API_SECRET_NAME" "spotify-client-id" "false")"
SPOTIFY_CLIENT_SECRET="$(get_secret_value "$API_SECRET_NAME" "spotify-client-secret" "false")"
SPOTIFY_REDIRECT_URI="$(get_configmap_value "$API_CONFIGMAP_NAME" "SPOTIFY_REDIRECT_URI")"
VITE_API_BASE_URL="$(get_configmap_value "$API_CONFIGMAP_NAME" "VITE_API_BASE_URL")"
VITE_FRONTEND_BASE_URL="$(get_configmap_value "$API_CONFIGMAP_NAME" "VITE_FRONTEND_BASE_URL")"
VITE_IS_PRODUCTION="$(get_configmap_value "$API_CONFIGMAP_NAME" "VITE_IS_PRODUCTION")"

export DATABASE_URL SESSION_SECRET GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET
export SPOTIFY_CLIENT_ID SPOTIFY_CLIENT_SECRET SPOTIFY_REDIRECT_URI
export VITE_API_BASE_URL VITE_FRONTEND_BASE_URL VITE_IS_PRODUCTION

if [[ -z "$SPOTIFY_CLIENT_ID" || -z "$SPOTIFY_CLIENT_SECRET" ]]; then
  echo "⚠️ Spotify credentials are not fully configured in '$API_SECRET_NAME'."
fi

echo "✅ Kubernetes configuration loaded."

echo "📦 Building API image: $API_IMAGE..."
docker build --network=host -t "$API_IMAGE" -f Dockerfile.api .

echo "📦 Building Web image: $WEB_IMAGE..."
docker build --network=host \
  --build-arg VITE_API_BASE_URL="$VITE_API_BASE_URL" \
  --build-arg VITE_FRONTEND_BASE_URL="$VITE_FRONTEND_BASE_URL" \
  --build-arg VITE_IS_PRODUCTION="$VITE_IS_PRODUCTION" \
  -t "$WEB_IMAGE" \
  -f Dockerfile.web .

echo "📤 Pushing API image..."
docker push "$API_IMAGE"

echo "📤 Pushing Web image..."
docker push "$WEB_IMAGE"

echo "✅ All images built and pushed successfully!"
echo "🔄 Restarting Kubernetes deployments to pull new images..."

kubectl rollout restart deployment/power-playlist-api -n "$K8S_NAMESPACE"
kubectl rollout restart deployment/power-playlist-web -n "$K8S_NAMESPACE"

echo "🚀 Done! Check your pods with 'kubectl get pods -n $K8S_NAMESPACE'"
