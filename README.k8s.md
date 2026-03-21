# Kubernetes Deployment Guide

This project is configured to run on a Kubernetes cluster with Traefik as the Ingress controller.

## Prerequisites

1.  A Kubernetes cluster.
2.  `kubectl` configured to point to your cluster.
3.  Docker images built and pushed to a registry:
    ```bash
    docker build -t your-registry/power-playlist-api:latest -f Dockerfile.api .
    docker push your-registry/power-playlist-api:latest

    docker build -t your-registry/power-playlist-web:latest -f Dockerfile.web .
    docker push your-registry/power-playlist-web:latest
    ```

## Deployment Steps

1.  **Configure Secrets:**
    Edit `k8s/db-secret.yaml` and `k8s/api-secret.yaml` with your actual passwords and credentials (like Google OAuth).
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
- `power-playlist-api-secret` contains the session secret and Google OAuth credentials.
- `power-playlist-api-config` contains the public-facing URLs.
