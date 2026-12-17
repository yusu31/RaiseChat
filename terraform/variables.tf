variable "region" {
  type    = string
  default = "ap-northeast-1"
}

variable "name" {
  type    = string
  default = "raisechat"
}

variable "registration_enabled" {
  description = "新規登録を受け付けるか。公開中は false（ADR-0007）。確認用の利用者を作る間だけ true にする"
  type        = bool
  default     = false
}

variable "task_cpu" {
  type    = number
  default = 256
}

variable "task_memory" {
  type    = number
  default = 512
}

variable "image_tag" {
  type    = string
  default = "latest"
}
