variable "region" {
  type    = string
  default = "ap-northeast-1"
}

variable "name" {
  type    = string
  default = "raisechat"
}

variable "domain_name" {
  description = "Route 53 で買ったドメイン（例: example.click）。CloudFront と ALB の間の証明書に使う（ADR-0014）"
  type        = string
}

variable "registration_enabled" {
  description = "新規登録を受け付けるか。知らない人の登録が続いたら false にして止める（ADR-0013）"
  type        = bool
  default     = true
}

variable "registration_max_users" {
  description = "登録できる人数の上限（確認用の 3 人を含む。ADR-0013）。0 は上限なしになるので、公開では使わせない"
  type        = number
  default     = 10

  validation {
    condition     = var.registration_max_users >= 1
    error_message = "公開では 1 以上にする（0 は上限なし）。"
  }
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
