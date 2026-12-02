# R12 production migration

This is the operator record for the IS 404 compliant deployment in AWS account `272175291884`, Region `us-west-2`. The [live R12 card](https://trello.com/c/bJvBSJ41/68-r12-is-404-beanstalk-vpc-and-multi-az-load-balancing) is assigned to Lot, with Bryce reviewing. The temporary class domain is `intex.3-08.is404.net`; SRCA has not yet selected or acquired its own domain.

## Parallel resources

| Component | New resource | Purpose |
| --- | --- | --- |
| Network | CloudFormation `intex-r12-vpc`, VPC `vpc-006c9cd41af5d906e` (`10.20.0.0/16`) | Avoid the excluded `10.10.0.0/16` lab range. |
| Public subnets | `subnet-01e77d6d6aa3e25ed` in `us-west-2a`; `subnet-06b9d4d579610d57a` in `us-west-2b` | ALB and app instances in two zones. |
| Private database subnets | `subnet-0819069da13467e60`; `subnet-073bf424c42730495` | No direct internet route. |
| Beanstalk | `intex-r12-production`, ID `e-nbpgyjjdmi` | Load-balanced Node.js 22 environment; two `t3.micro` app instances. |
| ALB | `awseb--AWSEB-5h5twbV9ihza`, DNS `awseb--AWSEB-5h5twbV9ihza-243955688.us-west-2.elb.amazonaws.com` | Public HTTPS entry across two zones. |
| Certificate | ACM `fc4eb3c9-efa6-4d19-8867-4282c4ffed6e` in `us-west-2` | Exact class hostname on ALB port 443. |
| Database | Snapshot `intex-r12-seed-20261201`, restored RDS `intex-postgres-r12` | Copy production data into the private subnets. Keep the old instance for rollback. |

The Beanstalk target group checks `/api/health`. Only the load balancer can reach app port 80; only the app security group can reach database port 5432. The ALB sends port 80 to HTTPS with a 301 redirect. Do not enable staff login or public inquiry intake until the separate M11/S6 gates are met.

## Release and rollback order

1. Confirm `intex-r12-vpc` is `UPDATE_COMPLETE`, the new Beanstalk environment is Ready/Green, and both ALB targets are healthy. Confirm the new database is available, Multi-AZ, private, has a managed password secret and a successful `/api/db-health` through the new environment.
2. Probe the new ALB without changing public DNS: `curl --noproxy '*' --connect-to intex.3-08.is404.net:443:awseb--AWSEB-5h5twbV9ihza-243955688.us-west-2.elb.amazonaws.com:443 https://intex.3-08.is404.net/api/health`. Check `/`, `/admin`, `/field`, TLS verification, the port 80 redirect, and database health.
3. The reviewed GitHub deployment workflow targets `intex-r12-production` and probes the new ALB over HTTPS. Verify a fresh main-branch deployment succeeds before changing DNS. The GitHub OIDC deploy role needs read access to the app's Beanstalk embedded extensions and EC2 security-group descriptions; these permissions were added on December 2 after failed deployments identified them. Include the root `package-lock.json` in the Beanstalk bundle: Beanstalk installs production packages on each instance, and without the lockfile a fresh install resolved `@babel/code-frame@^7.29.17`, which npm could not find. A passing GitHub build alone did not catch that instance install failure.
4. Change the IS 404 DNS portal CNAME for `intex.3-08.is404.net` from CloudFront to `intex-r12-production.us-west-2.elasticbeanstalk.com`. Keep the ACM validation CNAME. Confirm public DNS, HTTPS certificate, redirect, routes, database health, and the deployed commit from outside AWS.
5. Keep `intex-production`, `intex-postgres`, and CloudFront distribution `E36N4NED0GV3EY` intact until the new path is stable. If the new entry fails before new database writes begin, point the class CNAME back to `di74k52b2hkpj.cloudfront.net` and restore the workflow target to `intex-production`. If writes have begun on the new database, plan a data reconciliation before routing traffic backward.

The DNS change needs access to the instructor's IS 404 portal; AWS credentials cannot edit that zone. The old and new environments overlap in cost during the rollback window. A submitted R14 handoff PDF still needs console or CloudShell evidence, the architecture diagram, saved configuration, custom URL, and an account-specific monthly cost range.
