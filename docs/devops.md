# BookVibe DevOps and Launch Runbook

## Environments

- Local: synthetic data, local services or provider test mode.
- Staging: free pilot infrastructure, separate database and test credentials.
- Production: paid always-on infrastructure, private KYC storage, backups, monitoring and live provider credentials.

Never share databases or secrets between environments.

## Current free pilot deployment

- Frontend: Netlify Free static deployment.
- Backend: Render Free Docker Web Service.
- Verification: temporary internal/private service only; free pilot may use CNIC OCR plus manual admin review.
- Database: MongoDB Atlas free development tier.
- Redis: managed free allowance when available.
- Public images: Cloudinary free allowance.
- Registry: Docker Hub.
- Payments: Stripe test mode only.
- Dependency security: `python-dotenv` is pinned to patched `1.2.2` after the GitHub Dependabot alert for versions below `1.2.2`; GitHub rescan/alert closure remains a release check.

Render Free services can sleep and use ephemeral filesystems, so this environment is suitable for staging, demos and invited pilots only. It must not be presented as always-on commercial production.

## P0 integration test environment

The booking concurrency integration test is intentionally opt-in and requires an isolated test database and Redis instance. Never point these variables at production:

```text
P0_INTEGRATION=1
P0_TEST_ALLOW_DB_MUTATION=1
MONGO_URL=<isolated-test-mongodb-url>
REDIS_URL=<isolated-test-redis-url>
P0_TEST_PROPERTY_ID=<test-property-id>
P0_TEST_USER_ID=<test-user-id>
```

Run from `backend` with `npm test`. The test creates two future booking attempts, asserts one lock winner, and removes only the booking IDs it created.

## Container requirements

- Add `.dockerignore` for every service.
- Use pinned supported base images and `npm ci`/locked Python dependencies.
- Run as a non-root user.
- Keep secrets out of images and build arguments.
- Add health/readiness checks.
- Scan images before deployment.
- Tag images with release version and Git commit SHA.
- Store uploaded files outside the container filesystem.

## CI/CD target

For every pull request:

1. Install from lockfiles.
2. Run frontend lint and build.
3. Run backend tests and syntax checks.
4. Run Python tests and compile checks.
5. Run dependency and secret scans.
6. Build Docker images.
7. Scan images.
8. Publish artifacts only after all required checks pass.

For staging, deploy the exact image built by CI. For production, require approval, database migration review, smoke tests and a rollback plan.

## Current CI evidence

- `.github/workflows/ci.yml` runs backend tests/syntax/audit, frontend lint/build and Python dependency/compile verification.
- The latest hosted run for the hardening changes passed all 3 jobs.
- Docker build, image scan, registry publication and deployment smoke tests are still pending; they must not be described as completed until a Docker-enabled run produces evidence.

## Next DevOps slice

`DEVOPS-DOCKER-001` is the next DevOps task after local Docker is available: verify all three images, add Docker build and scanning to CI, record health/smoke results, and keep Docker Hub publication restricted to an approved release workflow.

## Monitoring and recovery

- Health endpoint for every service.
- Structured logs with request IDs and redacted secrets.
- Error tracking and uptime alerting.
- Payment/webhook failure alerts.
- KYC provider failure alerts.
- Queue/job age alerts when workers are added.
- Automated encrypted database backups.
- Documented RPO/RTO and a restore drill.
- Secret rotation and base-image update schedule.

## Launch gates

- [ ] Security review complete.
- [ ] Automated critical-path tests pass.
- [ ] Staging smoke test passes.
- [ ] Backup restore verified.
- [ ] Stripe live-mode review approved.
- [ ] KYC cost and privacy review approved.
- [ ] Support and dispute process ready.
- [ ] Terms, privacy and refund policy reviewed.
- [ ] Monitoring and rollback tested.

