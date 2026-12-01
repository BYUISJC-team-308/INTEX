# Domain and IS 404 infrastructure decision

Checked November 30, 2026 (America/Denver) against the [official INTEX brief](https://intex.schuetzler.net/projects/intex-f26), live [R12](https://trello.com/c/bJvBSJ41), [R14](https://trello.com/c/3k1wGcLw) and [C10](https://trello.com/c/qjRuPkiM) cards, and AWS account `272175291884`. This is a reviewable plan, not a domain registration or infrastructure change.

## What the course and client require

- **IS 404 course requirement:** deploy on Elastic Beanstalk in a VPC whose CIDR does not overlap `10.10.0.0/16`; configure a load-balanced environment spanning multiple Availability Zones (minimum instance capacity may be one); use custom DNS that is not an AWS default hostname; serve HTTPS and redirect HTTP to HTTPS. The handoff PDF must show the custom URL, configuration, AWS evidence, and a monthly cost range.
- **Client wishlist:** SRCA owns the accounts and domain, receives a cost estimate within its own budget, and sends authenticated email from its domain using SPF, DKIM and DMARC. Lot currently owns the AWS account. SRCA has not set a monthly budget, and no domain exists in this AWS account. A class-only domain in Lot's account does not by itself fulfill SRCA ownership or final email delivery.

## Verified current state and blocking issue

`intex-production` is Ready/Green but is a **single-instance** Beanstalk environment with no INTEX load balancer. It and the private `intex-postgres` database use VPC `vpc-0d3f48405cae3e078`, CIDR **`10.10.0.0/16`**. This is exactly the course's excluded lab range. The existing public and private subnets in `us-west-2a`/`2b` are tagged for CougarCalc. The only Application Load Balancer in the VPC is for the separate CougarCalc environment. The existing CloudFront distribution has an AWS default hostname, no alias, redirects its viewers to HTTPS, and reaches the INTEX Beanstalk origin over HTTP. It does not satisfy R12 or the full R14 custom-domain handoff.

The infrastructure order is therefore **new non-overlapping VPC → two-AZ load-balanced Beanstalk environment and database path → custom DNS/certificate/redirect**. Merely buying a domain or pointing it at the current CloudFront URL leaves R12 open.

## Domain options

| Option | Course custom-DNS result | Ownership and email consequence | Recommendation |
| --- | --- | --- | --- |
| SRCA registers its approved brand domain in an SRCA-controlled account, then delegates the website DNS record | Best long-term fit if the client can act before the deadline | SRCA owns the name from day one; also supports the eventual SRCA sender domain | Preferred for real handoff, but currently no client domain or budget decision is documented. |
| Register a clearly temporary team domain in Lot's AWS account | Meets the course's custom-DNS criterion once connected and tested | Lot owns it; do not present it as the final SRCA domain or claim C10 complete | Practical course fallback if the team approves the exact name and charge. |
| Continue with the CloudFront or Beanstalk AWS hostname | Fails the custom-DNS criterion | No client-controlled sender domain | Temporary testing only. |

AWS Route 53 Domains reported `team308intex.org` and `intex308.org` **available** on November 30, with standard registration and renewal at **$16/year** for `.org`. `solomonriseandcare.org`, `solomonrisecare.org`, `solomonriseandcare.com`, and `srcasolomon.org` were reported unavailable. Availability and price must be checked again before payment. Route 53 public DNS is [**$0.50 per hosted zone per month** for the first 25 zones](https://aws.amazon.com/route53/pricing/); DNS queries may add a small usage charge. A non-exportable ACM public certificate for an integrated AWS load balancer has [no certificate fee](https://aws.amazon.com/certificate-manager/pricing/). The required ALB, EC2/RDS migration overlap, public IPv4, and other services have separate ongoing charges; the current $15 course-account budget is an alert, not an SRCA budget. Route 53 registration fees [cannot use AWS promotional credits](https://aws.amazon.com/route53/pricing/).

**Recommended course decision:** use `team308intex.org` only as a temporary course domain if Lot approves registration at the current quoted price. For the actual SRCA handoff, obtain an SRCA-approved name and have SRCA register/own it in its own account. AWS supports [transferring a Route 53 registration to another AWS account](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/domain-transfer-between-aws-accounts.html), but not within the first 14 days after registration, and the hosted zone needs a separate ownership plan. A short-lived team domain should not be treated as a substitute for that handoff.

## Proposed course deployment path after approvals

1. Prepare a new VPC such as `10.20.0.0/16` with public ALB/Beanstalk subnets in two Availability Zones and private database subnets. Verify no overlap with the existing `10.10.0.0/16` VPC. Plan least-privilege security groups and a database snapshot/restore or migration. This is new billable production infrastructure and needs a reviewed change and explicit approval before creation.
2. Create a new load-balanced Beanstalk environment in the compliant VPC, with an Application Load Balancer in both public subnets and minimum one instance. Restore/migrate the database into the new VPC; verify app and database health. Keep the current environment available during the cutover and account for temporary overlap costs. Update the GitHub deployment target through a reviewed PR.
3. Once the domain is controlled, request a DNS-validated ACM public certificate in `us-west-2` for the chosen web hostname, such as `team308intex.org`. Configure the new ALB's HTTPS 443 listener with that certificate and its HTTP 80 listener to redirect to HTTPS. [AWS documents this Beanstalk ALB pattern](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/configuring-https-httpredirect.html). Point a Route 53 alias A record at the new Beanstalk environment/ALB. Direct ALB access is simpler for the course than adding the existing CloudFront layer; it also avoids the current HTTP CloudFront-to-origin hop.
4. Verify the custom URL over HTTPS, certificate hostname/validity, HTTP redirect, Beanstalk health, VPC CIDR, subnet AZs, ALB target health, and database check. Capture the saved Beanstalk configuration and other required evidence for the IS 404 PDF. Only after cutover and rollback checks should the team consider retiring old resources.
5. Treat domain email as a separate C10/S7 gate: choose a provider, add SPF/DKIM/DMARC to the **actual SRCA-owned** sender domain, then test both messages with controlled recipients. The class web domain alone is not proof of SRCA-branded email.

Do not purchase, provision, change DNS, or switch production from this document alone. R12/R14 remain open until the deployed checks above are observed.
