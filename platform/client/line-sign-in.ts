/** Shared feedback for the lobby and every game's LINE login entry. */
export const LINE_SIGN_IN_TEXT = {
  pending: ['Signing in…', 'ログイン中…', '正在登录…'],
  init: ['Could not connect to LINE. Please try again or close and reopen the mini app.', 'LINEに接続できませんでした。再試行するか、ミニアプリを閉じて開き直してください。', '无法连接 LINE，请重试，或关闭小程序后重新打开。'],
  session: ['LINE sign-in was not completed. Please try again or close and reopen the mini app.', 'LINEログインが完了しませんでした。再試行するか、ミニアプリを閉じて開き直してください。', 'LINE 登录未完成，请重试，或关闭小程序后重新打开。'],
} as const;
