import { expect, test } from '@playwright/test'
import { newId, signUp } from '../fixtures/users'

test('登録から招待・参加・リアルタイムの投稿・返信・検索まで画面だけで通る', async ({ browser }) => {
  const memberId = newId('e2eb')
  const owner = await signUp(browser, newId('e2ea'))
  const member = await signUp(browser, memberId)

  await owner.getByRole('button', { name: 'ワークスペースを作る' }).click()
  await owner.getByRole('dialog').getByLabel(/名前/).fill('通しの確認')
  await owner.getByRole('dialog').getByRole('button', { name: '作る' }).click()

  await owner.getByRole('button', { name: '＋ チャンネルを追加' }).click()
  await owner.getByRole('dialog').getByLabel(/名前/).fill('お知らせ')
  await owner.getByRole('dialog').getByRole('button', { name: '追加' }).click()
  await expect(owner.getByRole('link', { name: /お知らせ/ })).toBeVisible()

  await owner.getByRole('link', { name: 'メンバー', exact: true }).click()
  await owner.getByRole('button', { name: '招待する' }).click()
  await owner.getByRole('dialog').getByLabel('相手のユーザーID').fill(memberId)
  await owner.getByRole('dialog').getByRole('button', { name: '招待' }).click()
  await expect(owner.getByText(`@${memberId}`)).toBeVisible()
  await owner.getByRole('link', { name: /お知らせ/ }).click()

  await member.reload()
  await member.getByRole('link', { name: '公開チャンネルを探す' }).first().click()
  await member.getByRole('button', { name: '参加する' }).click()
  await member.getByRole('link', { name: /お知らせ/ }).click()

  // 相手の画面は読み込み直さずに届くこと
  await owner.locator('textarea').fill('明日の集合は9時です')
  await owner.locator('textarea').press('Enter')
  await expect(member.getByText('明日の集合は9時です')).toBeVisible()

  await member.getByRole('button', { name: '返信', exact: true }).click()
  const thread = member.getByRole('region', { name: 'スレッド' })
  await thread.locator('textarea').fill('わかりました')
  await thread.locator('textarea').press('Enter')
  await expect(owner.getByRole('button', { name: '返信 1 件' })).toBeVisible()

  await member.getByRole('searchbox', { name: 'メッセージを検索' }).fill('集合')
  await member.getByRole('searchbox', { name: 'メッセージを検索' }).press('Enter')
  // 移る前の画面にも同じ文があるので、検索の画面になってから数える
  await expect(member).toHaveURL(/\/search/)
  await expect(thread).toHaveCount(0)
  await expect(member.getByText('「集合」の検索結果 1 件')).toBeVisible()
  await expect(member.getByRole('link', { name: /明日の集合は9時です/ })).toBeVisible()
})
