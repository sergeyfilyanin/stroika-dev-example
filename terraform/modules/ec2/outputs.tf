output "instance_id" {
  value = aws_instance.main.id
}

output "public_ip" {
  value = var.create_elastic_ip ? aws_eip.main[0].public_ip : aws_instance.main.public_ip
}

output "public_dns" {
  value = aws_instance.main.public_dns
}

output "private_ip" {
  value = aws_instance.main.private_ip
}

output "key_pair_name" {
  value = aws_key_pair.main.key_name
}

output "elastic_ip" {
  value = var.create_elastic_ip ? aws_eip.main[0].public_ip : null
}
