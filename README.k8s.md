# Kubernetes Deployment Guide

This project is configured to run on a Kubernetes cluster with Traefik as the Ingress controller.

## Prerequisites

1.  A Kubernetes cluster.
2.  `kubectl` configured to point to your cluster.
3.  Docker images built and pushed to a registry:
    ```bash
    # Build and load into local image store
    docker buildx build --load -t jdools05/power-playlist-api:latest -f Dockerfile.api .
    docker buildx build --load -t jdools05/power-playlist-web:latest -f Dockerfile.web .

    # If you get permission errors on some hosts, try adding --network=host:
    # docker buildx build --network=host --load ...
    ```

## Deployment Steps

1.  **Configure Secrets:**
    Edit `k8s/db-secret.yaml` and `k8s/api-secret.yaml` with your actual passwords and credentials (Google + Spotify OAuth, session secret).
    Apply them:
    ```bash
    kubectl apply -f k8s/db-secret.yaml
    kubectl apply -f k8s/api-secret.yaml
    ```

2.  **Deploy Database:**
    ```bash
    kubectl apply -f k8s/db-deployment.yaml
    ```

3.  **Deploy API and Web:**
    Ensure you update the `image` field in `k8s/api-deployment.yaml` and `k8s/web-deployment.yaml` to point to your registry.
    ```bash
    kubectl apply -f k8s/api-deployment.yaml
    kubectl apply -f k8s/web-deployment.yaml
    ```

## Database Migrations

After the API is running, you can run Prisma migrations:
```bash
kubectl exec -it deployment/power-playlist-api -- npx prisma migrate deploy
```

## Note on Environment Variables

Sensitive data is loaded from K8s Secrets as requested. 
- `power-playlist-db-secret` contains the DB password and the full connection string.
- `power-playlist-api-secret` contains the session secret and OAuth credentials.
- `power-playlist-api-config` contains the public-facing URLs and `SPOTIFY_REDIRECT_URI`.

## Building Docker Images

### Quick Build (Automated)
Use the provided build script which handles both API and Web images:
```bash
./build-and-push.sh
```

Before building, the script pulls live release values from your cluster:
- Secrets: `power-playlist-db-secret`, `power-playlist-api-secret`
- ConfigMap: `power-playlist-api-config`

You can override names/namespace with:
`K8S_NAMESPACE`, `K8S_DB_SECRET_NAME`, `K8S_API_SECRET_NAME`, `K8S_API_CONFIGMAP_NAME`, and `DOCKERHUB_USERNAME`.

**Note:** The build script uses `--network=host`, which is required on some networks/systems to allow package downloads during Docker builds.

### Manual Build
If you need to build manually:
```bash
# API Image
docker build --network=host -t jdools05/power-playlist-api:latest -f Dockerfile.api .
docker push jdools05/power-playlist-api:latest

# Web Image  
docker build --network=host -t jdools05/power-playlist-web:latest -f Dockerfile.web .
docker push jdools05/power-playlist-web:latest
```

### Why --network=host?
The \--network=host\ flag allows the Docker build process to use the host's network stack, which is necessary when:
- Building behind certain corporate firewalls
- Package registries (npm, etc.) require specific network configurations
- DNS resolution issues during build time
