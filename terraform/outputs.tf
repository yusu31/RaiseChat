output "url" {
  value = "https://${aws_cloudfront_distribution.main.domain_name}"
}

output "ecr_url" {
  value = aws_ecr_repository.app.repository_url
}

output "web_bucket" {
  value = aws_s3_bucket.this["web"].bucket
}

output "distribution_id" {
  value = aws_cloudfront_distribution.main.id
}
