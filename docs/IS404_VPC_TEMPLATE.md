# IS 404 VPC foundation template

`infra/vpc-foundation.json` defines the INTEX network. The official INTEX brief requires a VPC that does not overlap the IS 404 lab range `10.10.0.0/16`. The template uses `10.20.0.0/16` and creates public subnets in two availability zones, private database subnets in the same two zones, an internet gateway and public route, security groups for the load balancer, application, and database, and an RDS subnet group. It does not include a NAT gateway, RDS instance, Beanstalk environment, DNS record, or HTTPS listener.

The public load balancer group admits ports 80 (redirect only) and 443 (HTTPS) from the internet. The application group admits port 80 only from the load balancer group; the database group admits PostgreSQL port 5432 only from the application group. The private database subnets have no default internet route. All security groups retain the AWS default outbound policy.

## Live R12 network

On December 1, 2026, CloudFormation stack `intex-r12-vpc` reached `CREATE_COMPLETE` in account `272175291884`, `us-west-2`, after service validation and Lot's billable-setup authorization. Its VPC is `vpc-006c9cd41af5d906e`. Public subnets `subnet-01e77d6d6aa3e25ed` and `subnet-06b9d4d579610d57a` span `us-west-2a` and `us-west-2b`; private database subnets are `subnet-0819069da13467e60` and `subnet-073bf424c42730495`. A stack update added the reviewed port 80/443 ingress rules and reached `UPDATE_COMPLETE`. The current production website still routes through the old environment until the R12 cutover is verified.

## Before creating a stack

1. Confirm the live Trello R12 owner, acceptance criteria, and review owner. On December 1 the card was in Product Backlog, assigned to Lot with Bryce as reviewer.
2. Inspect the intended AWS account and region for VPCs or connected networks that overlap `10.20.0.0/16`, and confirm at least two available zones. The template's fixed CIDRs require an edit and review if that range is occupied.
3. Review the expected AWS charges and the proposed Beanstalk/RDS migration. The existing `$15` monthly budget is an alert, not a spending cap. Obtain the team's required production and billable-change approval before creating resources.
4. Validate the template with AWS CloudFormation `ValidateTemplate`; run `cfn-lint` and `cfn-guard` when available. The live stack creation established that this template functions in the target account.

## Verification and evidence

Record the stack ID and all outputs. Verify the VPC CIDR, both subnet availability zones, public route through the internet gateway, no default route in the private route table, and security-group ingress. Capture the course-required CloudShell VPC output and architecture diagram while the resources exist. This is the retained R12 network; do not delete it as a disposable test.

This template supports the optional one-point CloudFormation item in the brief. The separate Beanstalk, database, HTTPS, DNS and release checks determine whether R12 is complete.
