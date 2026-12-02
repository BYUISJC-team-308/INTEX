# M24 — service costs and ownership inventory

Checked November 30, 2026 (America/Denver), with R12/Cognito resource additions recorded December 2, 2026 from [the R12 migration record](R12_DEPLOYMENT.md) and [the Cognito setup record](COGNITO_STAFF_SETUP.md). This is a working inventory for [M24](https://trello.com/c/2saDXAZB), not a client-approved operating budget or proof that SRCA owns the services. The [official brief](https://intex.schuetzler.net/projects/intex-f26) asks for each paid service and monthly cost, a comparison with a budget set by SRCA, and SRCA ownership of accounts and domains. Lot confirmed on November 30 that SRCA has **not set a monthly budget**, he owns the AWS account. On November 30, Group 3-08 added a free instructor-owned class hostname for INTEX; SRCA still has **no domain it owns**.

## December 2 R12 and Cognito additions

The November 30 table below predates the parallel R12 environment and Cognito user pool created on December 1:

| Added INTEX resource | Verified configuration | Monthly cost driver to estimate |
| --- | --- | --- |
| R12 Beanstalk / EC2 | `intex-r12-production` (`e-nbpgyjjdmi`), two `t3.micro` instances across `us-west-2a`/`2b` | Two EC2 instance-months, two 8 GB `gp3` EBS volumes, and public IPv4 hours (while `intex-production` also stays up during rollback window). |
| R12 ALB | `awseb--AWSEB-5h5twbV9ihza` across two public subnets, ACM cert `fc4eb3c9-efa6-4d19-8867-4282c4ffed6e` | ALB hourly charge and LCU usage. |
| R12 RDS PostgreSQL | `intex-postgres-r12` restored into private subnets (`subnet-0819069da13467e60`, `subnet-073bf424c42730495`), Multi-AZ, managed secret, automated backups, PostgreSQL log export | Multi-AZ DB instance hours (2x Single-AZ compute), storage, backup storage, CloudWatch Logs ingestion/retention, and Secrets Manager secret. |
| Cognito user pool | `us-west-2_R3bK8iICf` (Essentials tier, managed login, 0 users at last check) | Monthly active user (MAU) tier pricing and any email/MFA delivery beyond free tier. |
| Expo / EAS (open PR #53) | Standalone Android app in `field-app-expo/` (preview APK / EAS Update) | Confirm with Jacob whether any paid EAS plan or build quota applies beyond the free tier. |

Note: During the R12 rollback window, both the legacy (`intex-production`, `intex-postgres`, CloudFront `E36N4NED0GV3EY`) and R12 stacks run in parallel. After cutover and stabilization, retiring the legacy stack removes duplicate EC2/RDS charges.

## Current AWS resources (November 30 baseline)

The following was read from AWS account `272175291884`, region `us-west-2`, on November 30. It describes what exists; it does not allocate the bill to INTEX.

| INTEX service | Observed configuration | Monthly cost driver to estimate |
| --- | --- | --- |
| Elastic Beanstalk / EC2 | `intex-production`, Ready/Green; one running `t3.micro` with a public IPv4 address | EC2 instance hours and public IPv4 hours. [Beanstalk has no additional service charge](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/Welcome.html#Welcome.Pricing). |
| EBS | One 8 GB `gp3` volume attached to the INTEX instance | Provisioned GB-month and any chargeable extras. |
| RDS PostgreSQL | `intex-postgres`, private, Single-AZ `db.t4g.micro`, 20 GB allocated storage, one-day backup retention | DB instance hours, storage, backup storage beyond the included allowance, and data transfer as applicable. |
| Secrets Manager | RDS-managed master secret referenced by `intex-postgres` | Secret storage and API calls as applicable. Do not copy the secret value into the repo. |
| S3 | Shared Elastic Beanstalk bucket `elasticbeanstalk-us-west-2-272175291884` | INTEX artifact storage and requests; the bucket also holds other application artifacts. |
| CloudFront | Enabled distribution `E36N4NED0GV3EY`, alias `intex.3-08.is404.net`, viewer HTTPS certificate and HTTP redirect; origin is still HTTP-only to Beanstalk | Requests and data transfer. Custom public HTTPS is live, but origin encryption and course-compliant ALB/VPC remain open. |
| VPC networking | INTEX instance and RDS are in `vpc-0d3f48405cae3e078`, CIDR `10.10.0.0/16`; one S3 gateway endpoint; no NAT gateway was found | Public IPv4 and any chargeable networking usage. The CIDR exactly overlaps the range excluded by the IS 404 brief, so a compliant VPC/migration is required. Reconcile the account's VPC billing line before assigning it to INTEX. |

The November 30 initial inspection found no INTEX load balancer, Route 53 hosted zone, INTEX ACM certificate, or SES sender identity. Later that day, the team created `intex.3-08.is404.net` in the class DNS portal and AWS ACM issued free, non-exportable certificates in `us-west-2` (future ALB) and `us-east-1` (CloudFront). CloudFront now serves the public hostname over HTTPS with an HTTP redirect. No INTEX load balancer, Route 53 zone, or SES identity was created. The only load balancer in this region belongs to the separate `cougarcalc-lab7-lot-env`. That lab also has its own running EC2 instance, EBS volume, Aurora database, and secrets. Keep its charges out of an INTEX estimate. The official IS 404 brief still requires a multi-AZ load-balanced Beanstalk environment, custom DNS, and HTTPS with redirect; these are open infrastructure tasks, not current M24 costs.

See [the domain and IS 404 decision plan](DOMAIN_AND_IS404_PLAN.md) for the verified VPC conflict, available domain options, current registration price, migration order, and evidence needed before R12/R14 can be accepted.

## Observed account spending and budget alert

Cost Explorer reported **$25.9924** in *estimated November 2026 account-wide gross unblended charges*, with credits and refunds excluded. These are not INTEX-only charges. Rounded service lines were: Elastic Load Balancing $6.98, VPC $5.96, EC2 compute $5.91, RDS $5.71, Secrets Manager $0.94, EC2 other $0.50, and S3 under $0.01. Line rounding may differ from the unrounded total. CloudFront had no positive line in that query; this does not establish a zero future cost.

The account's `aws-course-cost-budget` is a **$15 monthly alert**, not a spending cap or an SRCA-approved budget. AWS Budgets reported $25.305 actual spend and $26.482 forecast when last updated November 30; Budgets and Cost Explorer update at different times and are not directly reconciled here. The account also runs CougarCalc, so neither the budget's actual spend nor Cost Explorer's total is a valid INTEX monthly estimate on its own.

## Ownership and decisions still needed

- **SRCA budget:** obtain the client's actual monthly limit before claiming the solution fits it. Do not substitute the $15 course-account alert.
- **Account transfer:** Lot currently owns AWS account `272175291884`. Agree whether SRCA will receive its own AWS account or a documented transfer/handoff before claiming client ownership. Avoid sharing Lot's personal credentials.
- **Domain and email:** the temporary class hostname `intex.3-08.is404.net` serves the site over viewer HTTPS, with no registration or Route 53 hosted-zone charge. Confirm instructor permission for INTEX use. The hostname is not SRCA-owned; agree a client domain, registrar/DNS ownership, and sender before claiming C10/S7 delivery.
- **New services:** Bryce, Jacob, and Matthew should identify any paid services they introduce. Add their monthly rates, usage assumptions, free-tier/credit treatment, and account owner here before provider commitments.
- **INTEX estimate:** price the final topology separately from CougarCalc, including the required load balancer, HTTPS/custom domain, database, backups, storage, monitoring, email, and any chosen AI provider. Present a range with assumptions, then compare it with SRCA's confirmed budget.

Evidence: AWS Elastic Beanstalk, EC2, RDS, Secrets Manager, S3, CloudFront, Route 53, ACM, SES, and Cost Explorer readback on November 30; the IS 404 DNS portal and public CNAME lookups later that day; [official brief](https://intex.schuetzler.net/projects/intex-f26); Lot's budget and ownership clarification in the project chat. Recheck live AWS and pricing before the IS 404 handoff PDF.
