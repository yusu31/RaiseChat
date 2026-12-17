# 公開の構成（Terraform）

構成の理由は [ADR-0006](../docs/adr/0006-公開の構成と費用.md)、細部は [infrastructure.md](../docs/infrastructure.md)。

**`apply` はお金がかかるので、実行の直前に本人が確認する。** 動かしている間は約 $0.08／時。確かめたら `destroy` する。

## 作る順番
1. `terraform init`
2. 入れ物の置き場だけ先に作る: `terraform apply -target=aws_ecr_repository.app`
3. `backend/` で `docker build` して、`ecr_url` へ push する（タグは `latest`）
4. `terraform apply`（確認用の利用者を作る間だけ `-var registration_enabled=true`）
5. `frontend/` で `npm run build` して、`dist/` を `web_bucket` へ `aws s3 sync` する

イメージを入れ直したときは、タグが同じなので `aws ecs update-service --cluster raisechat --service raisechat --force-new-deployment` で入れ替える。

## 消す
`terraform destroy` の後、`terraform.tfstate*` を消す（秘密のヘッダーの値が平文で入っているため）。
