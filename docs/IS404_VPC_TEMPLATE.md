# IS 404 VPC foundation template

`infra/vpc-foundation.json` is a reproducible starting network for the INTEX application. The official INTEX brief requires a VPC that does not overlap the IS 404 lab range `10.10.0.0/16`. The template uses `10.20.0.0/16` and creates public subnets in two availability zones, private database subnets in the same two zones, an internet gateway and public route, security groups for a future load balancer, application, and database, and an RDS subnet group. It does not include a NAT gateway, RDS instance, Beanstalk environment, DNS record, or HTTPS listener.

The load balancer security group has no inbound rule by default. A later R12 change must set the reviewed HTTPS ingress policy when the load balancer and certificate exist. The application group admits port 80 only from the load balancer group; the database group admits PostgreSQL port 5432 only from the application group. The private database subnets have no default internet route. All security groups retain the AWS default outbound policy, which should be reviewed during the production cutover.

## Before creating a stack

1. Confirm the live Trello R12 owner, acceptance criteria, and review owner. The November 30 workflow snapshot assigns R12 to Lot, but the live card was unavailable when this draft was prepared.
2. Inspect the intended AWS account and region for VPCs or connected networks that overlap `10.20.0.0/16`, and confirm at least two available zones. The template's fixed CIDRs require an edit and review if that range is occupied.
3. Review the expected AWS charges and the proposed Beanstalk/RDS migration. The existing `$15` monthly budget is an alert, not a spending cap. Obtain the team's required production and billable-change approval before creating resources.
4. Validate the template with `cfn-lint infra/vpc-foundation.json` and AWS CloudFormation `ValidateTemplate`. A valid template still needs a test stack creation to establish that it functions in the target account.

## After an approved test creation

Record the stack ID and all outputs. Verify the VPC CIDR, both subnet availability zones, public route through the internet gateway, no default route in the private route table, and security-group ingress. Capture the course-required CloudShell VPC output and architecture diagram while the resources exist. Delete a disposable test stack after evidence is captured and confirm deletion succeeds. Do not import or migrate the current production Beanstalk environment or RDS database as part of a template test.

This template supports the optional one-point CloudFormation item in the brief. It does not complete R12: that card also requires a healthy load-balanced Beanstalk environment in the compliant VPC, with the later HTTPS and database work coordinated separately.
