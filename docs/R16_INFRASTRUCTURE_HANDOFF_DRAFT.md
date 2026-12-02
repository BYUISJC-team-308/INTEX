# R16 infrastructure handoff — evidence draft

Owner: Lot. Reviewer: Bryce. Prepared December 2, 2026 from the checked-in [R12 migration record](R12_DEPLOYMENT.md), [VPC template](../infra/vpc-foundation.json), [cost inventory](COSTS_AND_OWNERSHIP.md), [S15/R13 verification PR](https://github.com/BYUISJC-team-308/INTEX/pull/72), and the dated [Lot workflow](LOT-WORKFLOW.txt). The [R16 Trello card](https://trello.com/c/LCjWWxut) and [official portal](https://intex.schuetzler.net/projects/intex-f26) must be checked before finalizing the PDF; neither was accessible in this drafting session. The final PDF still needs the complete sanitized CloudShell/console outputs. This file is a handoff source, **not the submitted PDF**.

## System and traffic

Public URL: <https://intex.3-08.is404.net/>. AWS account `272175291884`, Region `us-west-2`. The class hostname is instructor-owned; SRCA has not acquired its own domain. The team reports the R12 cutover is live. Revalidate the precise deployed revision and topology when attaching CloudShell outputs.

```mermaid
flowchart TB
    visitor[Visitor / staff browser] -->|HTTPS 443; HTTP 80 redirects 301| dns[intex.3-08.is404.net]
    dns --> alb[Public Application Load Balancer<br/>ACM TLS; /api/health target check]
    subgraph vpc[INTEX VPC 10.20.0.0/16 — us-west-2]
      subgraph azA[Availability Zone us-west-2a]
        pubA[Public subnet 10.20.0.0/24<br/>subnet-01e77d6d6aa3e25ed]
        appA[Beanstalk EC2 target A<br/>t3.micro; app port 80]
        dbA[Private DB subnet 10.20.10.0/24<br/>subnet ID / AZ mapping: verify from CloudShell]
      end
      subgraph azB[Availability Zone us-west-2b]
        pubB[Public subnet 10.20.1.0/24<br/>subnet-06b9d4d579610d57a]
        appB[Beanstalk EC2 target B<br/>t3.micro; app port 80]
        dbB[Private DB subnet 10.20.11.0/24<br/>subnet ID / AZ mapping: verify from CloudShell]
      end
      alb --> pubA --> appA
      alb --> pubB --> appB
      appA -->|PostgreSQL 5432; app SG only| rds[(Multi-AZ RDS PostgreSQL<br/>intex-postgres-r12)]
      appB -->|PostgreSQL 5432; app SG only| rds
      rds --- dbA
      rds --- dbB
    end
    github[GitHub main / Actions] -->|OIDC deploy role; reviewed PR| eb[Elastic Beanstalk<br/>intex-r12-production]
    eb -. manages .-> appA
    eb -. manages .-> appB
```

The template creates private DB subnets `subnet-0819069da13467e60` and `subnet-073bf424c42730495`. Their exact AZ-to-ID pairing needs the live `describe-subnets` output; the CIDRs and placement shown above follow the template's A/B definitions. The ALB and instances use public subnets across two AZs; the database subnet group uses the two private subnets. The private route table has no internet default route. The security groups admit internet traffic to ALB ports 80/443, ALB-only traffic to app port 80, and app-only traffic to DB port 5432. Confirm these properties in the saved AWS outputs rather than relying on the diagram alone.

## Trust, security, reliability, and scaling

- **Trust boundary:** public HTTPS terminates at the ALB. The class DNS CNAME targets `intex-r12-production.us-west-2.elasticbeanstalk.com`. The app connects to private RDS; phones and browsers do not connect directly to PostgreSQL. Protected APIs still depend on verified staff authentication, MFA, roles, and migration activation, so a healthy web page alone does not prove those workflows.
- **Credentials and roles:** GitHub Actions uses the repo/main-restricted AWS OIDC deploy role. The RDS administrative role is `intexadmin`; the Beanstalk application uses the separate least-privilege `intex_app` role via Secrets Manager. [PR #72](https://github.com/BYUISJC-team-308/INTEX/pull/72) records R8 base plus reviewed migrations producing **39 tables** and `intex_app` DML grants on all 39. Attach the sanitized SQL grants/role output to the PDF without passwords, tokens, connection strings, or beneficiary data. List actual role attributes and grants from that output; do not infer them from the names alone.
- **Reliability:** two app targets across AZs, ALB health checks, and Multi-AZ RDS reduce single-AZ failure risk. Automated RDS backups are configured for seven days. [PR #72](https://github.com/BYUISJC-team-308/INTEX/pull/72) records an S15 isolated restore into `intex-postgres-r12-s15-test`, matching 39 tables, 39 granted tables, 3 pillars, and 5 support types, followed by deletion of the temporary instance. Attach the underlying snapshot/restore/cleanup outputs and times to the final PDF.
- **Scalability:** the load-balanced Beanstalk environment can spread requests across targets. This is a topology statement, not a load-test result. Record current min/max instance settings, target health, DB class/storage, and any scaling policy from saved configuration before making capacity claims.
- **Cost and ownership:** use the [M24 inventory](COSTS_AND_OWNERSHIP.md) for EC2, ALB/LCU, Multi-AZ RDS/storage/backups, public IPv4, secrets, and logging cost drivers. Attach an account-specific monthly estimate and assumptions. SRCA has not provided a monthly budget or its own AWS account/domain; Lot currently owns the AWS account. Call out temporary costs while legacy and R12 stacks overlap.

## Evidence to attach to the PDF

| Evidence | Required observation | Status |
| --- | --- | --- |
| Public URL and TLS | Browser screenshot, certificate hostname, HTTP 301, HTTPS 200 | Team reports live; capture dated final proof |
| Saved Beanstalk configuration | Environment ID, platform, capacity, AZ/subnet list, ALB listeners/targets, health | Await Antigravity CloudShell/console output |
| Network outputs | VPC CIDR, all four subnet IDs/AZs/CIDRs, route tables, three security groups | Await Antigravity output |
| Database screenshot/output | Private Multi-AZ RDS, subnet group, backup retention, DB health | PR #72 records install; attach outputs |
| Database roles/grants | `intexadmin` and `intex_app`, explicit table/sequence/schema grants and default grants | PR #72 records 39 DML grants; attach complete sanitized SQL output |
| Backup recovery | S15 isolated snapshot restore, row comparison, deletion of temporary instance | PR #72 records pass and cleanup; attach underlying outputs |
| Release evidence | Merged PR URL, main commit, successful check/deploy run, live version | Capture from final release |
| Monthly costs | Account-specific estimate, usage assumptions, rollback overlap, no SRCA budget | Estimate pending |
| Troubleshooting | Failed health/DB/auth paths, exact operator checks and rollback trigger | Use [team runbook](RUNBOOK.md), then test with an unfamiliar teammate |

Before export, reconcile this draft with the live R16 card and portal rubric, insert the complete official CloudShell outputs and screenshots, generate a PDF, open it, and visually check each page. Do not include secret values or private report contents.
