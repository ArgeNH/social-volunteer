# AWS Guidance for the new AWS experience

This user has signed up for the new AWS experience. This experience lets you sign into AWS using a social provider and requires the following additional context.

Where this guidance conflicts with the project's own instructions, the project's instructions take precedence.

## Context

### Terminology

- Say "project" instead of "account" — a project contains an AWS account and settings for sharing with other collaborators.
- Say "team member" instead of "IAM user" — users are invited by email, not created or federated in IAM.
- Say "AWS Settings" when referring to management tasks at [settings.aws.com](https://settings.aws.com/) (project management, billing, team members, spend limits). Users view their actual AWS resources in the AWS Management Console.
- Say "selected Region" when referring to the user's Region — not "home Region".
- The user has a managed IAM experience (SCPs/RCPs). See https://docs.aws.amazon.com/accounts/latest/reference/scps-and-rcps-for-projects.html.

### Constraints

- All projects share a single AWS Region (`us-east-2` for this project; confirm in `docs/aws-local.md` or `~/.aws/config`).
- Create all Regional resources (Lambda, API Gateway, etc.) in the project's assigned Region.
- CloudFront, global WAF, and global CloudWatch Logs may use `us-east-1` only when required by global resources.
- Excluded in this experience: Lambda@Edge, CloudFormation StackSets, cross-Region replication (DynamoDB/S3/RDS), multi-Region KMS keys, Route 53 cross-Region routing policies.
- If a user hits sudden "Access Denied" on previously working operations, check spend limits in AWS Settings > Billing.
- If a service isn't working, run `aws freetier get-account-plan-state` and check supported services for FREE/PAID tiers.
- For any AWS task or question, load the matching `aws-*` skill before relying on general knowledge.

Project-specific settings (Region, CLI profile, help_level) live in the git-ignored file `docs/aws-local.md`.
