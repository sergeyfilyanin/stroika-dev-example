output "vpc_id" {
  value = module.vpc.vpc_id
}

output "ec2_instance_id" {
  value = module.ec2.instance_id
}

output "ec2_public_ip" {
  value = module.ec2.public_ip
}

output "ec2_public_dns" {
  value = module.ec2.public_dns
}

output "ssh_command" {
  value = "ssh -i ${replace(var.ssh_public_key_path, ".pub", "")} ec2-user@${module.ec2.public_ip}"
}

output "frontend_url" {
  value = "http://${module.ec2.public_ip}:3000"
}

output "backend_url" {
  value = "http://${module.ec2.public_ip}:8000"
}
