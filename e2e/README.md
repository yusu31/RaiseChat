# E2E（ブラウザの通しの試験）

方針とシナリオは [docs/e2e-testing.md](../docs/e2e-testing.md)。

## 最初の1回
```
npm ci
npx playwright install chromium
docker compose up -d                 # リポジトリの直下で
docker compose exec db psql -U raisechat -d raisechat -c "create database raisechat_e2e"
```
`frontend/` でも `npm ci` が済んでいること。

## 実行
```
npm test
```
バックエンド（8080）は専用の DB につないで自動で起動する。**8080 で開発用のサーバーを動かしているときは止めてから**実行する。
画面の録画とレポートは `results/`（git に入れない）。レポートは `npx playwright show-report results/report`。

## デモ動画の撮影
```
npx playwright test -c playwright.demo.config.ts
```
台本は `demo/demo.spec.ts`。出力は `docs/demo/demo.webm`（[納品書](../docs/delivery.md) §3）。
