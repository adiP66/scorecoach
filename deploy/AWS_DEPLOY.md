# Deploying ScoreCoach on AWS

ScoreCoach ships as a **single container** (`Dockerfile`) where FastAPI serves both `/api/*` and the built React (`frontend/dist`) SPA on port `8000` — zero CORS headaches, 1 URL to share for interviews and beta testers.

---

## Option 1 (Fastest Managed HTTPS): AWS App Runner (~5 mins)
Best if you want an official `https://...awsapprunner.com` URL without managing servers.

1. Push `sure-scorecoach` to a GitHub repo.
2. Push the container image to **Amazon ECR** (from a machine with `aws` + `docker` CLI, or via GitHub Actions):
   ```bash
   aws ecr create-repository --repository-name scorecoach --region ap-south-1
   aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com
   docker build -t scorecoach .
   docker tag scorecoach:latest <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/scorecoach:latest
   docker push <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/scorecoach:latest
   ```
3. Open **AWS App Runner** (`ap-south-1` Mumbai) → **Create service**:
   - Source: **Container registry → Amazon ECR** → pick `scorecoach:latest`
   - Port: **`8000`**
   - Health check path: **`/health`**
   - Environment variables: add `OPENROUTER_API_KEY` (and optional `OPENROUTER_MODEL=nvidia/nemotron-3.5-lightning:free`, or `GROQ_API_KEY` / `OPENAI_API_KEY` / `GEMINI_API_KEY`)
4. Deploy — App Runner gives you a live HTTPS URL automatically.

---

## Option 2 (AWS Free Tier): Single EC2 `t3.micro` / `t2.micro` (`ap-south-1`)
Best if you want to stay inside AWS Free Tier and persist the SQLite funnel DB cleanly across restarts.

1. Launch an **Ubuntu 24.04 `t3.micro` (`ap-south-1` Mumbai)** instance with Security Group inbound rules: `22 (SSH)`, `80 (HTTP)`, `443 (HTTPS)`.
2. SSH into the instance and install Docker:
   ```bash
   sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2 git
   sudo usermod -aG docker $USER && newgrp docker
   ```
3. Clone your repo & configure your LLM key:
   ```bash
   git clone <YOUR_GITHUB_REPO_URL> scorecoach && cd scorecoach
   cp backend/.env.example backend/.env
   nano backend/.env   # paste OPENROUTER_API_KEY (or GROQ_API_KEY / GEMINI_API_KEY)
   ```
4. Launch both FastAPI + React + Caddy:
   ```bash
   docker compose up -d --build
   ```
5. Open `http://<EC2_PUBLIC_IP>` (or point a subdomain in `deploy/Caddyfile` for automatic Let's Encrypt HTTPS).
