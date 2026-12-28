# 公開の構成（Terraform）

構成の理由は [ADR-0006](../docs/adr/0006-公開の構成と費用.md)、細部は [infrastructure.md](../docs/infrastructure.md)。

**`apply` はお金がかかるので、実行の直前に本人が確認する。** 動かしている間は約 $0.08／時。確かめたら `destroy` する。

## 作る順番
0. ドメインを Route 53 で買う（初回だけ。**本人の承認の後**。自動更新は切る）。以下の `terraform` には `-var domain_name=<買ったドメイン>` を付ける（ADR-0014）
1. `terraform init`
2. 入れ物の置き場だけ先に作る: `terraform apply -target=aws_ecr_repository.app`
3. `backend/` で `docker build` して、`ecr_url` へ push する（タグは `latest`）
4. `terraform apply`（新規登録は 10 人まで受け付ける。止めるときは `-var registration_enabled=false`。ADR-0013）
5. `frontend/` で `npm run build` して、`dist/` を `web_bucket` へ `aws s3 sync` する

イメージを入れ直したときは、タグが同じなので `aws ecs update-service --cluster raisechat --service raisechat --force-new-deployment` で入れ替える。

## 消す
ドメインとホストゾーンは `destroy` では消えない。使い終わったら Route 53 でホストゾーンを消す（残すと月ごとに課金される）。

`terraform destroy` の後、`terraform.tfstate*` を消す（秘密のヘッダーの値が平文で入っているため）。
