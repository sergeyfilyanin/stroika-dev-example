variable "project_name" {
  type = string
}

variable "environment" {
  type = string
}

variable "instance_type" {
  type    = string
  default = "t2.small"
}

variable "ami_id" {
  type    = string
  default = ""
}

variable "subnet_id" {
  type = string
}

variable "security_group_ids" {
  type = list(string)
}

variable "ssh_public_key" {
  type = string
}

variable "root_volume_size" {
  type    = number
  default = 30
}

variable "swap_size_gb" {
  type    = number
  default = 2
}

variable "create_iam_role" {
  type    = bool
  default = true
}

variable "create_elastic_ip" {
  type    = bool
  default = false
}

variable "tags" {
  type    = map(string)
  default = {}
}
