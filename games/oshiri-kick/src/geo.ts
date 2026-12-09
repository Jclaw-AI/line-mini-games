// Real-world geography for the kick: start points, landmarks along the way, and where you land.
// 1 game metre of flight = 1 real kilometre. Coordinates are approximate (station-level).

export type Names = readonly [en: string, ja: string, zh: string];
export interface Place { id: string; names: Names; lat: number; lng: number }
export interface Start extends Place { heading: number; spot: Names }

/** Compass headings in 45° steps; index 0 is north, going clockwise. */
export const HEADINGS: readonly Names[] = [
  ['North', '北', '北'], ['Northeast', '北東', '东北'], ['East', '東', '东'], ['Southeast', '南東', '东南'],
  ['South', '南', '南'], ['Southwest', '南西', '西南'], ['West', '西', '西'], ['Northwest', '北西', '西北'],
];

const s = (id: string, en: string, ja: string, zh: string, lat: number, lng: number, heading: number, spot: Names): Start =>
  ({ id, names: [en, ja, zh], lat, lng, heading, spot });

export interface City { id: string; names: Names; lat: number; lng: number; landmarks: readonly Start[] }
const city = (id: string, en: string, ja: string, zh: string, landmarks: Start[]): City =>
  ({ id, names: [en, ja, zh], lat: landmarks[0].lat, lng: landmarks[0].lng, landmarks });

/**
 * Cities, each with a few landmarks to kick from. Ids of the original twelve starts are kept,
 * since stored runs refer to them. Default headings point along land toward somewhere fun.
 */
export const CITIES: readonly City[] = [
  city('tokyo', 'Tokyo', '東京', '东京', [
    s('tokyo', 'Tokyo Station', '東京駅', '东京站', 35.6812, 139.7671, 5, ['Marunouchi exit', '丸の内口', '丸之内口']),
    s('shibuya', 'Shibuya Crossing', '渋谷スクランブル交差点', '涩谷十字路口', 35.6595, 139.7005, 5, ['Hachiko square', 'ハチ公前', '八公像前']),
    s('shinjuku', 'Shinjuku Station', '新宿駅', '新宿站', 35.6896, 139.7006, 6, ['East exit', '東口', '东口']),
    s('asakusa', 'Kaminarimon', '浅草 雷門', '浅草雷门', 35.7111, 139.7964, 2, ['Under the lantern', '大提灯の下', '大灯笼下']),
    s('towertop', 'Tokyo Tower', '東京タワー', '东京塔', 35.6586, 139.7454, 5, ['Foot of the tower', 'タワーの足元', '塔下']),
    s('akiba', 'Akihabara', '秋葉原', '秋叶原', 35.6984, 139.7731, 0, ['Electric Town exit', '電気街口', '电器街口']),
  ]),
  city('yokohama', 'Yokohama', '横浜', '横滨', [
    s('yokohama', 'Minato Mirai', 'みなとみらい', '港未来', 35.4575, 139.6326, 5, ['Harbour promenade', '臨港パーク', '临港公园']),
    s('chinatown', 'Chinatown', '横浜中華街', '横滨中华街', 35.4437, 139.6466, 4, ['Zenrinmon gate', '善隣門', '善邻门']),
    s('yokohamasta', 'Yokohama Station', '横浜駅', '横滨站', 35.4658, 139.6223, 6, ['West exit', '西口', '西口']),
  ]),
  city('osaka', 'Osaka', '大阪', '大阪', [
    s('osaka', 'Dotonbori', '道頓堀', '道顿堀', 34.6687, 135.5013, 1, ['Ebisu bridge', '戎橋', '戎桥']),
    s('osakajo', 'Osaka Castle', '大阪城', '大阪城', 34.6873, 135.5262, 1, ['Castle park', '城公園', '城公园']),
    s('tsutenkaku', 'Tsutenkaku', '通天閣', '通天阁', 34.6525, 135.5063, 4, ['Shinsekai', '新世界', '新世界']),
    s('umeda', 'Umeda', '梅田', '梅田', 34.7025, 135.4959, 2, ['Grand Front', 'グランフロント前', '大前庭']),
  ]),
  city('kyoto', 'Kyoto', '京都', '京都', [
    s('kyoto', 'Kyoto Station', '京都駅', '京都站', 34.9858, 135.7588, 5, ['Karasuma exit', '烏丸口', '乌丸口']),
    s('kiyomizu', 'Kiyomizu-dera', '清水寺', '清水寺', 34.9949, 135.7850, 5, ['The stage', '清水の舞台', '清水舞台']),
    s('inari', 'Fushimi Inari', '伏見稲荷大社', '伏见稻荷大社', 34.9671, 135.7727, 4, ['Thousand gates', '千本鳥居', '千本鸟居']),
    s('arashiyama', 'Arashiyama', '嵐山', '岚山', 35.0094, 135.6668, 2, ['Togetsukyo bridge', '渡月橋', '渡月桥']),
  ]),
  city('kobe', 'Kobe', '神戸', '神户', [
    s('kobe', 'Sannomiya', '三宮', '三宫', 34.6946, 135.1956, 2, ['Center street', 'センター街', '中央街']),
    s('porttower', 'Kobe Port Tower', '神戸ポートタワー', '神户港塔', 34.6826, 135.1867, 2, ['Meriken park', 'メリケンパーク', '美利坚公园']),
  ]),
  city('nagoya', 'Nagoya', '名古屋', '名古屋', [
    s('nagoya', 'Nagoya Station', '名古屋駅', '名古屋站', 35.1709, 136.8815, 7, ['Golden clock', '金時計', '金时钟']),
    s('nagoyajo', 'Nagoya Castle', '名古屋城', '名古屋城', 35.1856, 136.8991, 0, ['Golden dolphins', '金シャチ前', '金鯱前']),
    s('sakae', 'Sakae', '栄', '荣', 35.1700, 136.9086, 3, ['TV tower', 'テレビ塔', '电视塔']),
  ]),
  city('sendai', 'Sendai', '仙台', '仙台', [
    s('sendai', 'Sendai Station', '仙台駅', '仙台站', 38.2601, 140.8823, 1, ['Pedestrian deck', 'ペデストリアンデッキ', '步行天桥']),
    s('aobajo', 'Aoba Castle', '青葉城跡', '青叶城遗址', 38.2530, 140.8565, 1, ['Date Masamune statue', '政宗像前', '政宗像前']),
  ]),
  city('sapporo', 'Sapporo', '札幌', '札幌', [
    s('sapporo', 'Sapporo Clock Tower', '札幌時計台', '札幌钟楼', 43.0626, 141.3536, 7, ['Clock tower lawn', '時計台前', '钟楼前']),
    s('odori', 'Odori Park', '大通公園', '大通公园', 43.0598, 141.3478, 7, ['Snow festival site', '雪まつり会場', '雪祭会场']),
    s('susukino', 'Susukino', 'すすきの', '薄野', 43.0556, 141.3530, 3, ['Neon crossing', 'ネオン交差点', '霓虹路口']),
  ]),
  city('fukuoka', 'Fukuoka', '福岡', '福冈', [
    s('fukuoka', 'Tenjin', '天神', '天神', 33.5903, 130.3990, 1, ['Tenjin crossing', '天神交差点', '天神路口']),
    s('hakata', 'Hakata Station', '博多駅', '博多站', 33.5902, 130.4207, 1, ['Hakata exit', '博多口', '博多口']),
    s('nakasu', 'Nakasu', '中洲', '中洲', 33.5930, 130.4045, 2, ['Yatai street', '屋台通り', '屋台街']),
  ]),
  city('naha', 'Naha', '那覇', '那霸', [
    s('naha', 'Kokusai-dori', '国際通り', '国际通', 26.2155, 127.6853, 1, ['Makishi market', '牧志公設市場', '牧志公设市场']),
    s('shuri', 'Shuri Castle', '首里城', '首里城', 26.2170, 127.7195, 1, ['Shureimon gate', '守礼門', '守礼门']),
  ]),
];

/** Every landmark you can kick from, across all cities. */
export const STARTS: readonly Start[] = CITIES.flatMap(c => c.landmarks);
export const cityOf = (start: Start): City => CITIES.find(c => c.landmarks.includes(start)) ?? CITIES[0];

/** Bearing from a to b, snapped to the nearest of the eight compass headings. */
export function headingTo(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const p1 = a.lat * RAD, p2 = b.lat * RAD, dl = (b.lng - a.lng) * RAD;
  const deg = Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / RAD;
  return ((Math.round(deg / 45) % 8) + 8) % 8;
}

/** Japan's rough bounding box, for checking relay start points. */
export function inJapan(p: { lat: number; lng: number }): boolean {
  return p.lat >= 24 && p.lat <= 46 && p.lng >= 122 && p.lng <= 154;
}

type Row = readonly [string, string, string | 0, number, number];
// [en, ja, zh (0 = same as ja), lat, lng]
const ROWS: readonly Row[] = [
  // Tokyo and Kanagawa
  ['Tokyo Sta.', '東京駅', '东京站', 35.6812, 139.7671], ['Yurakucho', '有楽町', 0, 35.6751, 139.7630], ['Shimbashi', '新橋', '新桥', 35.6663, 139.7583],
  ['Hamamatsucho', '浜松町', '滨松町', 35.6555, 139.7570], ['Tamachi', '田町', 0, 35.6457, 139.7476], ['Shinagawa', '品川', 0, 35.6285, 139.7388],
  ['Oimachi', '大井町', 0, 35.6064, 139.7347], ['Omori', '大森', 0, 35.5884, 139.7279], ['Kamata', '蒲田', 0, 35.5626, 139.7161],
  ['Kawasaki', '川崎', 0, 35.5313, 139.6970], ['Tsurumi', '鶴見', '鹤见', 35.5085, 139.6765], ['Yokohama Sta.', '横浜駅', '横滨站', 35.4658, 139.6223],
  ['Sakuragicho', '桜木町', '樱木町', 35.4510, 139.6310], ['Kannai', '関内', '关内', 35.4440, 139.6360], ['Ofuna', '大船', 0, 35.3540, 139.5310],
  ['Fujisawa', '藤沢', '藤泽', 35.3389, 139.4875], ['Kamakura', '鎌倉', '镰仓', 35.3192, 139.5506], ['Chigasaki', '茅ヶ崎', '茅崎', 35.3305, 139.4067],
  ['Hiratsuka', '平塚', '平冢', 35.3277, 139.3497], ['Odawara', '小田原', 0, 35.2562, 139.1552], ['Atami', '熱海', '热海', 35.1036, 139.0779],
  ['Yokosuka', '横須賀', '横须贺', 35.2836, 139.6623], ['Shibuya', '渋谷', '涩谷', 35.6580, 139.7016], ['Shinjuku', '新宿', 0, 35.6896, 139.7006],
  ['Ikebukuro', '池袋', 0, 35.7295, 139.7109], ['Ueno', '上野', 0, 35.7138, 139.7773], ['Akihabara', '秋葉原', 0, 35.6984, 139.7731],
  ['Asakusa', '浅草', 0, 35.7118, 139.7966], ['Tokyo Skytree', '東京スカイツリー', '东京晴空塔', 35.7101, 139.8107],
  ['Futako-Tamagawa', '二子玉川', 0, 35.6115, 139.6268], ['Kichijoji', '吉祥寺', 0, 35.7030, 139.5797], ['Mitaka', '三鷹', '三鹰', 35.7027, 139.5607],
  ['Tachikawa', '立川', 0, 35.6980, 139.4137], ['Hachioji', '八王子', 0, 35.6556, 139.3389], ['Mt. Takao', '高尾山', 0, 35.6251, 139.2437],
  ['Machida', '町田', 0, 35.5420, 139.4455], ['Haneda Airport', '羽田空港', '羽田机场', 35.5494, 139.7798], ['Odaiba', 'お台場', '台场', 35.6270, 139.7753],
  ['Maihama', '舞浜', '舞滨', 35.6366, 139.8833], ['Funabashi', '船橋', '船桥', 35.7016, 139.9853], ['Chiba', '千葉', '千叶', 35.6131, 140.1134],
  ['Narita Airport', '成田空港', '成田机场', 35.7720, 140.3929], ['Kisarazu', '木更津', 0, 35.3813, 139.9255], ['Kashiwa', '柏', 0, 35.8622, 139.9709],
  ['Matsudo', '松戸', 0, 35.7843, 139.9013], ['Omiya', '大宮', 0, 35.9064, 139.6237], ['Urawa', '浦和', 0, 35.8587, 139.6571],
  ['Kawagoe', '川越', 0, 35.9073, 139.4826], ['Tokorozawa', '所沢', '所泽', 35.7877, 139.4730], ['Akabane', '赤羽', 0, 35.7777, 139.7208],
  ['Kita-Senju', '北千住', 0, 35.7497, 139.8049], ['Kinshicho', '錦糸町', '锦糸町', 35.6966, 139.8140], ['Utsunomiya', '宇都宮', '宇都宫', 36.5590, 139.8984],
  ['Takasaki', '高崎', 0, 36.3229, 139.0127], ['Mito', '水戸', '水户', 36.3708, 140.4764], ['Tsukuba', 'つくば', '筑波', 36.0827, 140.1112],
  // Kansai
  ['Umeda', '梅田', 0, 34.7025, 135.4959], ['Namba', '難波', '难波', 34.6666, 135.5005], ['Tennoji', '天王寺', 0, 34.6466, 135.5138],
  ['Shin-Osaka', '新大阪', 0, 34.7334, 135.5002], ['Osaka Castle', '大阪城', 0, 34.6873, 135.5262], ['Universal City', 'ユニバーサルシティ', '环球影城', 34.6654, 135.4323],
  ['Kansai Airport', '関西空港', '关西机场', 34.4320, 135.2304], ['Sakai', '堺', 0, 34.5734, 135.4830], ['Kyoto Sta.', '京都駅', '京都站', 34.9858, 135.7588],
  ['Kinkakuji', '金閣寺', '金阁寺', 35.0394, 135.7292], ['Arashiyama', '嵐山', '岚山', 35.0094, 135.6668], ['Fushimi Inari', '伏見稲荷', '伏见稻荷', 34.9671, 135.7727],
  ['Nara', '奈良', 0, 34.6851, 135.8048], ['Sannomiya', '三宮', '三宫', 34.6946, 135.1956], ['Himeji', '姫路', '姬路', 34.8269, 134.6907],
  ['Wakayama', '和歌山', 0, 34.2329, 135.1911], ['Otsu', '大津', 0, 35.0036, 135.8646], ['Koshien', '甲子園', '甲子园', 34.7211, 135.3617],
  ['Takarazuka', '宝塚', '宝冢', 34.8104, 135.3438], ['Hirakata', '枚方', 0, 34.8146, 135.6505],
  // Chubu
  ['Nagoya Sta.', '名古屋駅', '名古屋站', 35.1709, 136.8815], ['Nagoya Castle', '名古屋城', 0, 35.1856, 136.8991], ['Sakae', '栄', '荣', 35.1700, 136.9086],
  ['Gifu', '岐阜', 0, 35.4096, 136.7566], ['Toyohashi', '豊橋', '丰桥', 34.7631, 137.3817], ['Hamamatsu', '浜松', '滨松', 34.7038, 137.7350],
  ['Shizuoka', '静岡', '静冈', 34.9719, 138.3890], ['Mt. Fuji', '富士山', 0, 35.3606, 138.7274], ['Yokkaichi', '四日市', 0, 34.9654, 136.6181],
  ['Ise Grand Shrine', '伊勢神宮', '伊势神宫', 34.4551, 136.7256], ['Chubu Airport', '中部空港', '中部机场', 34.8584, 136.8054],
  ['Kanazawa', '金沢', '金泽', 36.5781, 136.6478], ['Nagano', '長野', '长野', 36.6432, 138.1890], ['Matsumoto', '松本', 0, 36.2309, 137.9643],
  ['Niigata', '新潟', '新潟', 37.9115, 139.0618], ['Toyama', '富山', 0, 36.7012, 137.2133],
  // Hokkaido
  ['Sapporo Sta.', '札幌駅', '札幌站', 43.0687, 141.3508], ['Otaru', '小樽', 0, 43.1979, 140.9940], ['New Chitose Airport', '新千歳空港', '新千岁机场', 42.7752, 141.6923],
  ['Asahikawa', '旭川', 0, 43.7631, 142.3582], ['Hakodate', '函館', '函馆', 41.7737, 140.7265], ['Tomakomai', '苫小牧', 0, 42.6375, 141.6050],
  ['Chitose', '千歳', '千岁', 42.8282, 141.6519], ['Ebetsu', '江別', '江别', 43.1039, 141.5359], ['Ishikari', '石狩', 0, 43.1714, 141.3159],
  // Kyushu
  ['Hakata', '博多', 0, 33.5902, 130.4207], ['Tenjin', '天神', 0, 33.5903, 130.3990], ['Fukuoka Airport', '福岡空港', '福冈机场', 33.5859, 130.4510],
  ['Dazaifu', '太宰府', 0, 33.5214, 130.5349], ['Kokura', '小倉', '小仓', 33.8868, 130.8829], ['Kurume', '久留米', 0, 33.3202, 130.5039],
  ['Munakata', '宗像', 0, 33.8056, 130.5406], ['Saga', '佐賀', '佐贺', 33.2639, 130.2972], ['Nagasaki', '長崎', '长崎', 32.7520, 129.8693],
  ['Kumamoto', '熊本', 0, 32.7899, 130.6886], ['Oita', '大分', 0, 33.2333, 131.6066], ['Beppu', '別府', '别府', 33.2795, 131.5004],
  ['Kagoshima', '鹿児島', '鹿儿岛', 31.5838, 130.5414], ['Miyazaki', '宮崎', '宫崎', 31.9157, 131.4322],
  // Tohoku
  ['Sendai Sta.', '仙台駅', '仙台站', 38.2601, 140.8823], ['Shiogama', '塩竈', '盐灶', 38.3144, 141.0220], ['Matsushima', '松島', '松岛', 38.3681, 141.0637],
  ['Ishinomaki', '石巻', '石卷', 38.4253, 141.3050], ['Yamagata', '山形', 0, 38.2486, 140.3275], ['Fukushima', '福島', '福岛', 37.7541, 140.4594],
  ['Morioka', '盛岡', '盛冈', 39.7015, 141.1365], ['Furukawa', '古川', 0, 38.5707, 140.9670],
  // Okinawa
  ['Naha Airport', '那覇空港', '那霸机场', 26.2066, 127.6465], ['Shuri Castle', '首里城', 0, 26.2170, 127.7195], ['Chatan', '北谷', 0, 26.3160, 127.7590],
  ['Okinawa City', '沖縄市', '冲绳市', 26.3343, 127.8055], ['Uruma', 'うるま', '宇流麻', 26.3790, 127.8574], ['Nago', '名護', '名护', 26.5915, 127.9775],
  ['Churaumi Aquarium', '美ら海水族館', '美丽海水族馆', 26.6943, 127.8779],
  // Chugoku and Shikoku
  ['Hiroshima', '広島', '广岛', 34.3976, 132.4757], ['Miyajima', '宮島', '宫岛', 34.2960, 132.3197], ['Okayama', '岡山', '冈山', 34.6661, 133.9180],
  ['Takamatsu', '高松', 0, 34.3503, 134.0467], ['Matsuyama', '松山', 0, 33.8392, 132.7655], ['Kochi', '高知', 0, 33.5667, 133.5436],
  ['Tokushima', '徳島', '德岛', 34.0745, 134.5513], ['Awaji Island', '淡路島', '淡路岛', 34.3405, 134.8900],
];
export const LANDMARKS: readonly Place[] = ROWS.map(([en, ja, zh, lat, lng], i) => ({ id: `l${i}`, names: [en, ja, zh || ja], lat, lng }));

/** Prefecture by the first two digits of a municipality code (JIS X 0401). */
export const PREFS: readonly Names[] = [
  ['Hokkaido', '北海道', '北海道'], ['Aomori', '青森県', '青森县'], ['Iwate', '岩手県', '岩手县'], ['Miyagi', '宮城県', '宫城县'],
  ['Akita', '秋田県', '秋田县'], ['Yamagata', '山形県', '山形县'], ['Fukushima', '福島県', '福岛县'], ['Ibaraki', '茨城県', '茨城县'],
  ['Tochigi', '栃木県', '栃木县'], ['Gunma', '群馬県', '群马县'], ['Saitama', '埼玉県', '埼玉县'], ['Chiba', '千葉県', '千叶县'],
  ['Tokyo', '東京都', '东京都'], ['Kanagawa', '神奈川県', '神奈川县'], ['Niigata', '新潟県', '新潟县'], ['Toyama', '富山県', '富山县'],
  ['Ishikawa', '石川県', '石川县'], ['Fukui', '福井県', '福井县'], ['Yamanashi', '山梨県', '山梨县'], ['Nagano', '長野県', '长野县'],
  ['Gifu', '岐阜県', '岐阜县'], ['Shizuoka', '静岡県', '静冈县'], ['Aichi', '愛知県', '爱知县'], ['Mie', '三重県', '三重县'],
  ['Shiga', '滋賀県', '滋贺县'], ['Kyoto', '京都府', '京都府'], ['Osaka', '大阪府', '大阪府'], ['Hyogo', '兵庫県', '兵库县'],
  ['Nara', '奈良県', '奈良县'], ['Wakayama', '和歌山県', '和歌山县'], ['Tottori', '鳥取県', '鸟取县'], ['Shimane', '島根県', '岛根县'],
  ['Okayama', '岡山県', '冈山县'], ['Hiroshima', '広島県', '广岛县'], ['Yamaguchi', '山口県', '山口县'], ['Tokushima', '徳島県', '德岛县'],
  ['Kagawa', '香川県', '香川县'], ['Ehime', '愛媛県', '爱媛县'], ['Kochi', '高知県', '高知县'], ['Fukuoka', '福岡県', '福冈县'],
  ['Saga', '佐賀県', '佐贺县'], ['Nagasaki', '長崎県', '长崎县'], ['Kumamoto', '熊本県', '熊本县'], ['Oita', '大分県', '大分县'],
  ['Miyazaki', '宮崎県', '宫崎县'], ['Kagoshima', '鹿児島県', '鹿儿岛县'], ['Okinawa', '沖縄県', '冲绳县'],
];

const R = 6371;
const RAD = Math.PI / 180;

export function startById(id: unknown): Start | undefined {
  return STARTS.find(st => st.id === id);
}

/** Point reached from `from` after `km` along compass heading index `heading` (great circle). */
export function destination(from: { lat: number; lng: number }, heading: number, km: number): { lat: number; lng: number } {
  const theta = heading * 45 * RAD, d = km / R, p1 = from.lat * RAD, l1 = from.lng * RAD;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(theta));
  const l2 = l1 + Math.atan2(Math.sin(theta) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return { lat: p2 / RAD, lng: ((l2 / RAD + 540) % 360) - 180 };
}

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dp = (b.lat - a.lat) * RAD, dl = (b.lng - a.lng) * RAD;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Where a point is, in words: the landmark itself within 3 km, "near X" within 8 km, and
 * otherwise "30 km east of X", so a far landing is never passed off as being near a landmark.
 */
export function whereIs(p: { lat: number; lng: number }): { names: Names; at: boolean } {
  const n = nearest(p);
  const [en, ja, zh] = n.place.names;
  if (n.km < 3) return { names: [`at ${en}`, ja, zh], at: true };
  if (n.km < 8) return { names: [`near ${en}`, `${ja}付近`, `${zh}附近`], at: false };
  const h = HEADINGS[headingTo(n.place, p)];
  const km = Math.round(n.km);
  return { names: [`${km} km ${h[0].toLowerCase()} of ${en}`, `${ja}の${h[1]}${km}km`, `${zh}以${h[2]}${km}公里`], at: false };
}

/** Closest landmark to a point, with how far it is. */
export function nearest(p: { lat: number; lng: number }): { place: Place; km: number } {
  let best = LANDMARKS[0], km = Infinity;
  for (const l of LANDMARKS) {
    const d = distanceKm(p, l);
    if (d < km) { km = d; best = l; }
  }
  return { place: best, km };
}

/**
 * Landmarks close to the flight line, as signs along the street: x is the distance in game units
 * (100 per km). Gaps longer than 10 km get plain kilometre posts.
 */
export function routeStops(start: Pick<Start, 'lat' | 'lng' | 'names'>, heading: number, maxKm = 140): { x: number; names: Names }[] {
  const theta = heading * 45 * RAD, sx = Math.sin(theta), sy = Math.cos(theta);
  const kx = Math.cos(start.lat * RAD) * 111.32, ky = 110.57;
  const found: { km: number; names: Names }[] = [];
  for (const l of LANDMARKS) {
    const dx = (l.lng - start.lng) * kx, dy = (l.lat - start.lat) * ky;
    const along = dx * sx + dy * sy, across = Math.abs(dx * sy - dy * sx);
    // tan(22.5°): every landmark falls in the sector of its nearest 45° heading.
    if (along > 0.8 && along < maxKm && across < Math.max(2.5, along * 0.414)) found.push({ km: along, names: l.names });
  }
  found.sort((a, b) => a.km - b.km);
  const stops: { x: number; names: Names }[] = [{ x: 0, names: start.names }];
  const post = (km: number) => stops.push({ x: km * 100, names: [`${km} km`, `${km} km`, `${km} 公里`] });
  let last = 0;
  for (const f of found) {
    // Fill long empty stretches with round kilometre posts.
    for (let k = Math.floor(last / 10) * 10 + 10; f.km - k > 3 && k - last > 3; k += 10) { post(k); last = k; }
    if (f.km - last < 1.5) continue;
    stops.push({ x: Math.round(f.km * 100), names: f.names });
    last = f.km;
  }
  for (let k = Math.floor(last / 10) * 10 + 10; k <= maxKm; k += 10) if (k - last > 3) post(k);
  return stops;
}
