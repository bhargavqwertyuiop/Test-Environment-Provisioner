variable "environment_name" {
  description = "Name of the environment"
  type        = string
}

variable "environment_type" {
  description = "Type of environment (development, staging, testing, demo)"
  type        = string
  default     = "development"
  
  validation {
    condition     = contains(["development", "staging", "testing", "demo"], var.environment_type)
    error_message = "Environment type must be one of: development, staging, testing, demo."
  }
}

variable "branch" {
  description = "Git branch to deploy"
  type        = string
}

variable "repository" {
  description = "Git repository name"
  type        = string
}

variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "us-east-1"
}

variable "instance_type" {
  description = "EC2 instance type"
  type        = string
  default     = "t3.micro"
}

variable "docker_image" {
  description = "Docker image to use"
  type        = string
  default     = "node:16-alpine"
}

variable "app_port" {
  description = "Application port"
  type        = number
  default     = 3000
}

variable "db_port" {
  description = "Database port"
  type        = number
  default     = 5432
}

variable "include_database" {
  description = "Whether to include a database"
  type        = bool
  default     = false
}

variable "auto_destroy_hours" {
  description = "Hours after which to auto-destroy the environment"
  type        = number
  default     = 24
}

variable "tags" {
  description = "Additional tags"
  type        = map(string)
  default     = {}
}

variable "team" {
  description = "Team that owns this environment"
  type        = string
  default     = ""
}

variable "creator" {
  description = "User who created this environment"
  type        = string
  default     = ""
}