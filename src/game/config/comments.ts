export type CommentTag =
  | 'idle'
  | 'dark'
  | 'evidence'
  | 'ghost'
  | 'warning'
  | 'chase'
  | 'hit'
  | 'escape'

/** Reviewed pool. Lines react to the moment and never give away a solution. */
export const COMMENTS: Record<CommentTag, string[]> = {
  idle: [
    'baru gabung, udah sampe mana bang',
    'suara jangkriknya bikin merinding',
    'ini beneran sendirian??',
    'nonton sambil selimutan',
    'pelan pelan aja bang',
    'gw matiin lampu biar kerasa',
    'sinyalnya kuat juga di makam',
    'hati hati kesandung nisan',
    'absen dari Bekasi',
    'permisi dulu bang sebelum masuk',
  ],
  dark: ['gelap banget ga keliatan', 'senternya mana bang', 'layar gw apa emang gelap'],
  evidence: [
    'KEREKAM ITU KEREKAM',
    'clip it clip it',
    'gila dapet bukti',
    'fix bukan editan',
    'replay dong tadi',
  ],
  ghost: [
    'itu apa di belakang',
    'ADA YANG BERDIRI',
    'bang liat ga sih barusan',
    'gw ga kuat liatnya',
    'zoom bang zoom',
  ],
  warning: ['kok tiba tiba sepi', 'perasaan gw ga enak', 'bang mundur bang'],
  chase: ['LARIIII', 'JANGAN NENGOK', 'kameranya goyang parah', 'lari bang lari', 'jantung gw'],
  hit: ['ABANG GAPAPA??', 'aduh kena', 'udahan aja bang serius'],
  escape: ['selamet ga nih', 'napas dulu napas', 'dikit lagi bang', 'konten terbaik tahun ini'],
}

export const COMMENT_NAMES = [
  'rizal_ngopi',
  'dindaaa.putri',
  'warungbusur',
  'om_teguh77',
  'melati.senja',
  'bocilkompleks',
  'yusufhadi_',
  'takutgelap02',
  'nengirma',
  'pakrt_online',
  'sapi.terbang',
  'kopisachet3in1',
]
