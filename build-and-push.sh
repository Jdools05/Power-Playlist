#!/bin/bash

# Exit on error
set -e

USERNAME="jdools05"
API_IMAGE="$USERNAME/power-playlist-api:latest"
WEB_IMAGE="$USERNAME/power-playlist-web:latest"

echo "🚀 Starting build and push for $USERNAME..."

# 1. Build API
echo "📦 Building API image: $API_IMAGE..."
docker build --network=host -t $API_IMAGE -f Dockerfile.api .

# 2. Build Web
echo "📦 Building Web image: $WEB_IMAGE..."
docker build --network=host -t $WEB_IMAGE -f Dockerfile.web .

# 3. Push API
echo "📤 Pushing API image..."
docker push $API_IMAGE

# 4. Push Web
echo "📤 Pushing Web image..."
docker push $WEB_IMAGE

echo "✅ All images built and pushed successfully!"
echo "🔄 Restarting Kubernetes deployments to pull new images..."

kubectl rollout restart deployment/power-playlist-api
kubectl rollout restart deployment/power-playlist-web

echo "🚀 Done! Check your pods with 'kubectl get pods'"
