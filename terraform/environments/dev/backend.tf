# Для remote state раскомментируйте:
# terraform {
#   backend "s3" {
#     bucket         = "stroika-terraform-state"
#     key            = "dev/terraform.tfstate"
#     region         = "eu-central-1"
#     encrypt        = true
#     dynamodb_table = "stroika-terraform-locks"
#   }
# }
