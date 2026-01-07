#!/bin/bash
set -euo pipefail

ENV="${1:-dev}"
ACTION="${2:-plan}"

cd "$(dirname "$0")/../environments/$ENV"

case "$ACTION" in
    init)
        terraform init -upgrade
        ;;
    plan)
        terraform init -upgrade
        terraform plan
        ;;
    apply)
        terraform init -upgrade
        terraform apply
        ;;
    destroy)
        terraform destroy
        ;;
    output)
        terraform output
        ;;
    *)
        echo "Usage: $0 [dev|prod] [init|plan|apply|destroy|output]"
        exit 1
        ;;
esac
