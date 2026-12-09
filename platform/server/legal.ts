// Public, server-rendered pages: readable before LINE consent and without JavaScript.
// This text is a starting point, not legal advice: have it reviewed for your own service before
// you publish, and set the operator and contact in platform/brand.ts.
import { SERVICE_NAMES, OPERATOR, OPERATOR_URL, CONTACT_URL } from '../brand.ts';
import type { GameModule } from './game.ts';
const languages = ['en', 'ja', 'zh-Hans', 'zh-Hant'] as const;
type Copy = readonly [string, string, string, string];
const titles: Record<'privacy' | 'terms' | 'about', Copy> = {
  privacy: ['Privacy policy', 'プライバシーポリシー', '隐私政策', '隱私權政策'],
  terms: ['Terms of use', '利用規約', '使用条款', '使用條款'],
  about: ['Service and operator', 'サービス・運営者について', '服务与运营方说明', '服務與營運方說明'],
};
const privacy: readonly (readonly [Copy, Copy])[] = [
  [['Operator and scope', '運営者と適用範囲', '运营者与适用范围', '營運者與適用範圍'],
   [`${OPERATOR} operates ${SERVICE_NAMES[0]}. This policy covers the game list and all games on this service.`, `${OPERATOR}は「${SERVICE_NAMES[1]}」を運営します。本方針は、このサービスのゲーム一覧と各ゲームに適用されます。`, `${OPERATOR}运营「${SERVICE_NAMES[2]}」。本政策适用于本服务的游戏列表及各款游戏。`, `${OPERATOR}營運「${SERVICE_NAMES[3]}」。本政策適用於本服務的遊戲列表及各款遊戲。`]],
  [['Information we process', '取り扱う情報', '处理的信息', '處理的資訊'],
   ['With LINE sign-in we receive a provider-scoped LINE user identifier, display name and profile image. We verify the LINE ID token for authentication. Guest play stores a chosen nickname and guest identifier. We also store sessions, scores, coins, game progress, friend links created through invitations and their timestamps.', 'LINE ログイン時に、Provider 内のユーザー識別子、表示名、プロフィール画像を取得し、ID トークンを認証に利用します。ゲスト利用時は入力した名前とゲスト識別子を保存します。セッション、成績、コイン、ゲームの進行、招待による友だち関係と日時も保存します。', 'LINE 登录时取得 Provider 内用户标识、显示名称和头像，并验证 ID token。访客模式保存昵称及访客标识；同时保存会话、成绩、金币、游戏进度、邀请建立的好友关系及时间。', 'LINE 登入時取得 Provider 內使用者識別碼、顯示名稱和頭像，並驗證 ID token。訪客模式儲存暱稱及訪客識別碼；同時儲存工作階段、成績、金幣、遊戲進度、邀請建立的好友關係及時間。']],
  [['Purpose and visibility', '利用目的と公開範囲', '用途及可见范围', '用途及可見範圍'],
   ['We use this information to sign players in, keep progress across games, calculate rankings, prevent cheating and handle support. Nicknames and scores appear on rankings. Invitation links contain your service user identifier and can establish an in-game friend link when opened by another signed-in player. We do not retrieve your LINE contact list or email address.', 'ログイン、ゲーム間の進行保存、ランキング、不正防止、お問い合わせ対応に利用します。ランキングには名前と成績が表示されます。招待リンクにはサービス内の識別子を含み、別のログイン済み利用者が開くとゲーム内の友だち関係が作られます。LINE の連絡先一覧やメールアドレスは取得しません。', '用于登录、跨游戏保存进度、排名、防作弊及支持。排行榜公开昵称和成绩。邀请链接含本服务用户标识，其他已登录玩家打开后可建立游戏内好友关系。不读取 LINE 通讯录或邮箱。', '用於登入、跨遊戲儲存進度、排名、防作弊及支援。排行榜公開暱稱和成績。邀請連結含本服務使用者識別碼，其他已登入玩家開啟後可建立遊戲內好友關係。不讀取 LINE 通訊錄或信箱。']],
  [['Browser storage and external services', '端末保存と外部サービス', '浏览器存储与外部服务', '瀏覽器儲存與外部服務'],
   ['Browser storage remembers your session, guest identifier and language. Signing out ends the session; clearing browser storage can remove access to an unlinked guest account. LINE login and sharing communicate with LY Corporation services under their own privacy policy. Sharing only occurs when you choose it; recipients can see the shared content.', 'ブラウザーにセッション、ゲスト識別子、言語設定を保存します。ログアウトでセッションを終了します。端末データを消すと未連携のゲスト記録にアクセスできなくなる場合があります。LINE 認証・共有では LINE ヤフー株式会社のサービスと通信し、同社の方針が適用されます。共有は利用者の操作時に行い、送信先に共有内容が表示されます。', '浏览器保存会话、访客标识和语言。退出登录结束会话；清除浏览器数据可能导致无法访问未绑定的访客记录。LINE 登录和分享会连接 LY Corporation 服务，适用其隐私政策。仅在你选择分享时发送，接收者可看到分享内容。', '瀏覽器儲存工作階段、訪客識別碼和語言。登出結束工作階段；清除瀏覽器資料可能導致無法存取未綁定的訪客紀錄。LINE 登入和分享會連接 LY Corporation 服務，適用其隱私權政策。僅在你選擇分享時傳送，接收者可看到分享內容。']],
  [['Maps and network requests', '地図と通信', '地图及网络请求', '地圖及網路請求'],
   ['The kick game loads map tiles and place names from the Geospatial Information Authority of Japan. Requests send the game’s map coordinates and normal connection information to that service. The game does not request your device GPS location.', 'キックゲームでは国土地理院の地図タイルと地名サービスを利用し、ゲーム内の座標と通常の通信情報を同サービスへ送信します。端末の GPS 位置情報は要求しません。', '踢飞游戏从日本国土地理院加载地图及地名，请求发送游戏地图坐标及通常的连接信息。不请求设备 GPS 位置。', '踢飛遊戲從日本國土地理院載入地圖及地名，請求傳送遊戲地圖座標及通常的連線資訊。不請求裝置 GPS 位置。']],
  [['Retention, rights and inquiries', '保存・権利とお問い合わせ', '保存、权利与联系', '儲存、權利與聯絡'],
   ['We retain account and game records as needed to provide the service and meet legal obligations, with access restricted to service operations. You may request access, correction, deletion or suspension of use through the contact below; we verify identity before handling requests under applicable law. Signing out alone does not delete records. Changes to this policy will be posted here.', 'サービスの提供と法令上必要な範囲で記録を保存し、業務上必要な者にアクセスを制限します。開示・訂正・削除・利用停止等は下記窓口からご請求ください。本人確認の上、関係法令に従って対応します。ログアウトのみでは記録は削除されません。方針の変更は本ページでお知らせします。', '在提供服务及法律要求所需范围内保存记录，并限制运营访问权限。可通过下方联系窗口申请查阅、更正、删除或停止使用；核实身份后依法处理。退出登录本身不删除记录。政策更新在此公布。', '在提供服務及法律要求所需範圍內儲存紀錄，並限制營運存取權限。可透過下方联系窗口申請查閱、更正、刪除或停止使用；核實身分後依法處理。登出本身不刪除紀錄。政策更新在此公布。']],
];
const terms: readonly (readonly [Copy, Copy])[] = [
  [['Using the service', 'サービスの利用', '使用本服务', '使用本服務'],
   [`These terms apply to ${SERVICE_NAMES[0]} operated by ${OPERATOR}. Please read these terms and our privacy policy before playing. Minors must obtain permission from a parent or guardian. LINE services are also subject to LINE’s own terms.`, `本規約は${OPERATOR}が運営する「${SERVICE_NAMES[1]}」に適用されます。利用前に本規約とプライバシーポリシーをご確認ください。未成年者は保護者の同意を得てご利用ください。LINE の利用には LINE の規約も適用されます。`, `本条款适用于${OPERATOR}运营的「${SERVICE_NAMES[2]}」。游玩前请阅读本条款与隐私政策；未成年人须取得监护人同意。使用 LINE 同时受其条款约束。`, `本條款適用於${OPERATOR}營運的「${SERVICE_NAMES[3]}」。遊玩前請閱讀本條款與隱私權政策；未成年人須取得監護人同意。使用 LINE 同時受其條款約束。`]],
  [['Accounts and game coins', 'アカウントとコイン', '账号与游戏金币', '帳號與遊戲金幣'],
   ['Keep your device and account secure. Games share one account and coin balance. Coins are in-game rewards, cannot be exchanged for money and have no cash value. Guest access depends on browser storage and may be lost when it is cleared. Do not share sign-in tokens or impersonate others.', '端末とアカウントを適切に管理してください。各ゲームはアカウントとコイン残高を共用します。コインはゲーム内報酬であり、換金できず、金銭的価値を持ちません。ゲストの利用は端末保存に依存し、消去すると利用できなくなる場合があります。認証情報の共有や他人へのなりすましを禁止します。', '请保护设备及账号。所有游戏共用账号和金币余额。金币为游戏内奖励，不可兑换现金，无现金价值。访客访问依赖浏览器存储，清除后可能无法恢复。禁止共享登录凭据或冒充他人。', '請保護裝置及帳號。所有遊戲共用帳號和金幣餘額。金幣為遊戲內獎勵，不可兌換現金，無現金價值。訪客存取依賴瀏覽器儲存，清除後可能無法恢復。禁止共用登入憑證或冒充他人。']],
  [['Fair play and sharing', '禁止事項と共有', '公平游玩与分享', '公平遊玩與分享'],
   ['Do not cheat, automate scores, attack the service, infringe rights or use abusive names or content. Share only with appropriate recipients. We may reject invalid scores or restrict abusive use to protect other players. Game materials belong to their respective rights holders; using the service does not transfer these rights.', '不正なスコア操作、自動化、攻撃、権利侵害、不適切な名前・内容の利用を禁止します。共有先は適切に選んでください。他の利用者を保護するため、不正な成績の除外や利用制限を行う場合があります。ゲーム素材の権利は各権利者に帰属し、利用によって移転しません。', '禁止作弊、自动刷分、攻击服务、侵权或使用侮辱性昵称和内容。请谨慎选择分享对象。为保护玩家，可拒绝无效成绩或限制滥用。游戏素材权利归各权利人，使用服务不转移权利。', '禁止作弊、自動刷分、攻擊服務、侵權或使用侮辱性暱稱和內容。請謹慎選擇分享對象。為保護玩家，可拒絕無效成績或限制濫用。遊戲素材權利歸各權利人，使用服務不轉移權利。']],
  [['Service changes and applicable law', '変更・責任と準拠法', '服务变更与适用法律', '服務變更與適用法律'],
   ['Maintenance or outages may interrupt play. Features and these terms may change; material changes will be announced on this service. Nothing here excludes liability that cannot legally be excluded, including liability for intentional misconduct or gross negligence. Japanese law applies, subject to mandatory consumer protections. Contact us using the contact below.', '保守・障害等により利用を中断する場合があります。機能や規約を変更する場合、重要な変更はサービス上でお知らせします。故意・重過失による責任その他法令上免責できない責任を免除するものではありません。強行的な消費者保護規定を妨げず、日本法を準拠法とします。お問い合わせは下記窓口へご連絡ください。', '维护或故障可能中断服务。功能及条款可能调整，重要变更在本服务公告。本条款不排除依法不得免除的责任，包括故意或重大过失。适用日本法律，并保留强制性消费者保护。请通过下方联系窗口联系。', '維護或故障可能中斷服務。功能及條款可能調整，重要變更在本服務公告。本條款不排除依法不得免除的責任，包括故意或重大過失。適用日本法律，並保留強制性消費者保護。請透過下方联系窗口聯絡。']],
];
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const about: readonly (readonly [Copy, Copy])[] = [
  [['Service provider', 'サービスの提供・運営', '服务提供与运营', '服務提供與營運'],
   [`${SERVICE_NAMES[0]} is a mini-game collection provided and operated by ${OPERATOR}. The game list and all games on this website are part of this service.`, `「${SERVICE_NAMES[1]}」は、${OPERATOR}が提供・運営するミニゲーム集です。本ウェブサイトのゲーム一覧と各ゲームは、当社が提供する同一サービスです。`, `「${SERVICE_NAMES[2]}」由${OPERATOR}提供与运营。本网站的游戏列表及各款游戏均属于本服务。`, `「${SERVICE_NAMES[3]}」由${OPERATOR}提供與營運。本網站的遊戲列表及各款遊戲均屬於本服務。`]],
  [['How to play', '提供するサービス', '服务内容', '服務內容'],
   ['Choose a game from the home page and play in LINE or a browser. Scores, rankings and game progress use one shared account and coin balance. Sharing with friends is optional.', 'ホーム画面からゲームを選び、LINEまたはブラウザーで遊べます。アカウントとコイン残高を各ゲームで共用し、成績・ランキング・ゲームの進行を記録します。友だちへの共有は利用者の操作で行います。', '从首页选择游戏，在 LINE 或浏览器内游玩。各游戏共用账号和金币余额，并记录成绩、排行榜和游戏进度。好友分享由玩家自行操作。', '從首頁選擇遊戲，在 LINE 或瀏覽器內遊玩。各遊戲共用帳號和金幣餘額，並記錄成績、排行榜和遊戲進度。好友分享由玩家自行操作。']],
  [['Price and game coins', '料金とゲーム内コイン', '费用和游戏金币', '費用和遊戲金幣'],
   ['The games are free to play. This service has no in-app purchases, coin sales or cash redemption. Game coins are rewards used within the service.', 'ゲームは無料で遊べます。本サービスではアプリ内課金、コイン販売、換金を行っていません。コインはゲーム内の報酬としてサービス内で使用します。', '游戏免费游玩。本服务没有应用内购买、金币销售或现金兑换。金币为本服务内使用的游戏奖励。', '遊戲免費遊玩。本服務沒有應用程式內購買、金幣銷售或現金兌換。金幣為本服務內使用的遊戲獎勵。']],
];

export function legalPage(kind: 'privacy' | 'terms' | 'about', requested: string | null, games: readonly GameModule[] = []): string {
  const index = languages.indexOf(requested as typeof languages[number]);
  const l = index < 0 ? 1 : index;
  const rows = kind === 'privacy' ? privacy : kind === 'terms' ? terms : about;
  const gameList = kind === 'about' ? `<section><h2>${['Games on this service', '本サービスのゲーム', '本服务的游戏', '本服務的遊戲'][l]}</h2><ul>${games.map(g => `<li><a href="/${encodeURIComponent(g.id)}/" lang="ja">${esc(g.title[1])}</a></li>`).join('')}</ul><p><a href="${OPERATOR_URL}">${['Operator website', '運営者の公式サイト', '运营方官网', '營運方官網'][l]}：${OPERATOR}</a></p></section>` : '';
  return `<!doctype html><html lang="${languages[l]}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titles[kind][l]} | ${esc(SERVICE_NAMES[l])}</title>
<style>*{box-sizing:border-box}body{margin:0;background:#f5eddb;color:#26201c;font:16px/1.85 system-ui,sans-serif}main{max-width:760px;margin:auto;padding:28px 20px 60px;overflow-wrap:anywhere}a{color:#93241e}nav{display:flex;flex-wrap:wrap;gap:12px}nav a{padding:8px 0}h1{font-size:28px;line-height:1.4}h2{font-size:20px;margin-top:30px}footer{border-top:1px solid #a99a86;margin-top:32px;padding-top:16px}a:focus-visible{outline:3px solid #ae2922;outline-offset:3px}</style></head><body><main>
<a href="/">← ${esc(SERVICE_NAMES[l])}</a><nav aria-label="Language">${languages.map((language, i) => `<a href="?lang=${language}" lang="${language}"${l === i ? ' aria-current="page"' : ''}>${['English', '日本語', '简体中文', '繁體中文'][i]}</a>`).join('')}</nav>
<h1>${titles[kind][l]}</h1><p>2026-12-04</p>${rows.map(([heading, body]) => `<section><h2>${esc(heading[l])}</h2><p>${esc(body[l])}</p></section>`).join('')}${gameList}
<footer><p>${OPERATOR} · <a href="${CONTACT_URL}">${['Contact / data requests', 'お問い合わせ・個人情報のご請求', '联系／个人信息申请', '聯絡／個人資訊申請'][l]}</a></p><nav><a href="/about/?lang=${languages[l]}">${titles.about[l]}</a><a href="/privacy/?lang=${languages[l]}">${titles.privacy[l]}</a><a href="/terms/?lang=${languages[l]}">${titles.terms[l]}</a>${kind === 'privacy' ? '<a href="https://www.lycorp.co.jp/ja/company/privacypolicy/">LINE / LY Privacy Policy</a>' : ''}</nav></footer></main></body></html>`;
}
