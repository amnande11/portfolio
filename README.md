# Atharv Mangal Nande — Technical Portfolio

> Student Developer & Technology Enthusiast. Built to explore systems programming, cloud architecture, and interactive web simulations.

---

## 🚀 Projects Featured

### 1. CloudVault — Secure Private S3 Storage & EC2 Architecture
* **Status:** In Active Engineering // Cloud Staging
* **Stack:** AWS S3 (`ath1212bucket`), AWS EC2 (`t3.micro`), FastAPI (Python 3), Boto3 SDK, React + Vite, Nginx, Linux Systemd.
* **Architecture Highlights:**
  * Direct browser-to-S3 presigned URL uploads (zero EC2 payload bottleneck).
  * Zero hardcoded credentials; resolves temporary credentials via attached EC2 IAM Role (`LabRole`).
  * Defense-in-depth file sanitization (photos & PDFs only, XSS protection).
  * Linux Systemd sandboxed service (`MemoryMax=450M`, `NoNewPrivileges=true`).
  * Includes downloadable complete project archive (`cloudvault-s3-storage.zip`).

### 2. JavaScript30 — Advanced Engineering & Accessibility Benchmark Suite
* **Status:** 10 Benchmark Tasks Verified
* **Focus:** Responsive layout protection, asset error recovery, lifecycle isolation, deterministic browser test suites (Playwright), and WCAG 2.1 accessibility (`prefers-reduced-motion` and keyboard navigation).

### 3. Cursor-Following Lizard (Biomechanical Kinematics Simulation)
* **Status:** Simulation Active (Live on page background)
* **Tech:** Procedural animation, 2-bone analytical law-of-cosines inverse kinematics (IK), 16-segment constrained spine, canvas vector physics.

### 4. Mr. BOOMBASTIC
* **Status:** Completed Game
* **Tech:** First-person pseudo-3D horror game, patrol/detection AI state machine, spatial audio cues.

---

## 🛠️ Technical Skills & Tooling
* **Languages:** JavaScript (ES6+), Python 3, HTML5, CSS3, POSIX Shell, YAML
* **Cloud & Infrastructure:** AWS (EC2, S3, IAM), Nginx, Docker, Linux/Systemd, Git
* **Testing & Quality:** Playwright, Pytest, WCAG 2.1 Accessibility Standards
