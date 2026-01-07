#!/bin/bash
set -euo pipefail

ENV="${1:-dev}"
cd "$(dirname "$0")/../environments/$ENV"

IP=$(terraform output -raw ec2_public_ip)
ssh -i ~/.ssh/id_rsa ec2-user@"$IP"
