resource "aws_db_subnet_group" "main" {
  name       = var.name
  subnet_ids = aws_subnet.private[*].id
}

# パスワードは RDS が作って Secrets Manager に持つ（state にもコードにも書かない）
resource "aws_db_instance" "main" {
  identifier                  = var.name
  engine                      = "postgres"
  engine_version              = "18"
  instance_class              = "db.t4g.micro"
  allocated_storage           = 20
  storage_encrypted           = true
  db_name                     = "raisechat"
  username                    = "raisechat"
  manage_master_user_password = true
  db_subnet_group_name        = aws_db_subnet_group.main.name
  vpc_security_group_ids      = [aws_security_group.db.id]
  publicly_accessible         = false
  backup_retention_period     = 1
  # 確認期間だけ動かして消すため。戻す手順の確認（Phase 10）は destroy の前に行う
  skip_final_snapshot = true
}

resource "aws_s3_bucket" "this" {
  for_each = toset(["web", "files"])
  bucket   = "${var.name}-${each.key}-${data.aws_caller_identity.current.account_id}"
  # 中身が残っていても destroy で消せるようにする
  force_destroy = true
}

resource "aws_s3_bucket_public_access_block" "this" {
  for_each                = aws_s3_bucket.this
  bucket                  = each.value.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}
